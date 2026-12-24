/**
 * Trek Marathon - Backend API Server
 * Node.js + Express + PostgreSQL (pg driver)
 * Security-hardened for production with multi-admin support
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { Pool } from 'pg';
import crypto from 'crypto';
import { verifyHcaptcha } from './utils/hcaptcha.js';

// Chargily configuration
// CHARGILY_API_BASE must be set to the correct Chargily API endpoint:
// - Production: https://api.chargily.com
// - Test/Sandbox: set by Chargily (check your dashboard for the sandbox URL)
const CHARGILY_API_KEY = process.env.CHARGILY_API_KEY || '';
const CHARGILY_API_BASE = process.env.CHARGILY_API_BASE || 'https://api.chargily.com';
const CHARGILY_PRICE_ID = process.env.CHARGILY_PRICE_ID || ''; // Pre-created price in Chargily dashboard
const CHARGILY_SUCCESS_URL = process.env.CHARGILY_SUCCESS_URL || 'https://caps25-trek.vercel.app/success';
const CHARGILY_FAILURE_URL = process.env.CHARGILY_FAILURE_URL || 'https://caps25-trek.vercel.app/failure';
const CHARGILY_MODE = process.env.CHARGILY_MODE || 'test'; // 'test' or 'live' (informational only)

// Initialize Express app
const app = express();
// Trust Render's reverse proxy so req.ip reflects the real client IP
// (required for IP-based rate limiting to work behind the load balancer).
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_PROD = NODE_ENV === 'production';

// Get __dirname equivalent for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------------------------------------------------------------------------
// Security configuration
// ---------------------------------------------------------------------------

// Pepper for password hashing. Must be set in production.
const PEPPER = process.env.SESSION_SECRET || '';
if (!PEPPER && IS_PROD) {
  console.error('SECURITY: SESSION_SECRET must be set in production');
  process.exit(1);
}

// Default admin credentials from env vars (used only to seed the first admin).
// In production the values MUST come from environment variables; weak built-in
// defaults are only allowed in development.
const DEFAULT_ADMIN_USERNAME = IS_PROD ? process.env.ADMIN_USERNAME : (process.env.ADMIN_USERNAME || 'admin');
const DEFAULT_ADMIN_PASSWORD = IS_PROD ? process.env.ADMIN_PASSWORD : (process.env.ADMIN_PASSWORD || 'admin123');

// In-memory session store (production: use Redis or database)
const sessions = new Map(); // token -> { username, role, createdAt, expiresAt }
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// Rate limiting stores
const loginAttemptStore = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const LOGIN_MAX_ATTEMPTS = 10;

const rateLimitStore = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 30;

// Login rate limit (brute-force protection)
function loginRateLimit(req, res, next) {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const now = Date.now();

  if (!loginAttemptStore.has(ip)) {
    loginAttemptStore.set(ip, { count: 0, resetTime: now + LOGIN_WINDOW_MS });
  }

  const record = loginAttemptStore.get(ip);

  if (now > record.resetTime) {
    record.count = 0;
    record.resetTime = now + LOGIN_WINDOW_MS;
  }

  if (record.count >= LOGIN_MAX_ATTEMPTS) {
    return res.status(429).json({
      error: 'Too many login attempts. Please try again later.',
    });
  }

  record.count++;
  next();
}

// General rate limiting middleware
function rateLimit(req, res, next) {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const now = Date.now();

  if (!rateLimitStore.has(ip)) {
    rateLimitStore.set(ip, { count: 0, resetTime: now + RATE_LIMIT_WINDOW_MS });
  }

  const record = rateLimitStore.get(ip);

  if (now > record.resetTime) {
    record.count = 0;
    record.resetTime = now + RATE_LIMIT_WINDOW_MS;
  }

  record.count++;

  if (record.count > RATE_LIMIT_MAX_REQUESTS) {
    res.setHeader('Retry-After', Math.ceil((record.resetTime - now) / 1000));
    return res.status(429).json({
      error: 'Too many requests. Please try again later.',
    });
  }

  next();
}

// Password hashing with pbkdf2 + random salt (built into Node, no extra dependency).
// The pepper (SESSION_SECRET) is mixed in as an additional secret input.
const PBKDF2_ITERATIONS = 100000;
const PBKDF2_KEY_LEN = 64;
const PBKDF2_SALT_LEN = 16;

function hashPassword(password) {
  const salt = crypto.randomBytes(PBKDF2_SALT_LEN).toString('hex');
  const derived = crypto.pbkdf2Sync(
    password + PEPPER,
    salt,
    PBKDF2_ITERATIONS,
    PBKDF2_KEY_LEN,
    'sha256'
  );
  return `pbkdf2:${salt}:${PBKDF2_ITERATIONS}:${derived.toString('hex')}`;
}

function verifyPassword(password, stored) {
  const parts = String(stored).split(':');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const [, salt, iterations, key] = parts;
  const derived = crypto.pbkdf2Sync(
    password + PEPPER,
    salt,
    parseInt(iterations, 10),
    PBKDF2_KEY_LEN,
    'sha256'
  );
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), derived);
}

function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

// Authentication middleware for protected routes
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.substring(7);
  const session = sessions.get(token);

  if (!session || Date.now() > session.expiresAt) {
    sessions.delete(token);
    return res.status(401).json({ error: 'Invalid or expired session' });
  }

  // Refresh session expiry
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  sessions.set(token, session);

  req.adminUser = session.username;
  req.adminRole = session.role;
  req.adminId = session.adminId;
  next();
}

// Require admin role (not manager) for sensitive operations like managing other admins or deleting submissions
function requireAdminRole(req, res, next) {
  if (req.adminRole !== 'admin') {
    return res.status(403).json({ error: 'Admin role required' });
  }
  next();
}

// Clean up expired sessions every hour
setInterval(() => {
  const now = Date.now();
  for (const [token, session] of sessions.entries()) {
    if (now > session.expiresAt) {
      sessions.delete(token);
    }
  }
}, 60 * 60 * 1000);

// ---------------------------------------------------------------------------
// Security headers middleware
// ---------------------------------------------------------------------------
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  if (IS_PROD) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  // Strict CSP: no unsafe-inline. The print popup injects its stylesheet via
  // document.write from opener code (no inline scripts), and inline style
  // attributes were replaced with CSS classes.
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; " +
    "script-src 'self' https://js.hcaptcha.com; " +
    "style-src 'self'; " +
    "img-src 'self' data:; " +
    "connect-src 'self' https://*.hcaptcha.com; " +
    "frame-ancestors 'none'"
  );
  next();
});

// ---------------------------------------------------------------------------
// PostgreSQL connection pool
// ---------------------------------------------------------------------------
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.on('connect', () => {
  console.log('📦 Connected to PostgreSQL database');
});
pool.on('error', (err) => {
  console.error('❌ PostgreSQL pool error:', err.message);
});

// ---------------------------------------------------------------------------
// Database initialization - seed default admin if none exists
// ---------------------------------------------------------------------------
async function ensureDefaultAdmin() {
  try {
    if (!DEFAULT_ADMIN_USERNAME || !DEFAULT_ADMIN_PASSWORD) {
      console.warn('⚠️  ADMIN_USERNAME / ADMIN_PASSWORD not set; skipping default admin seed');
      return;
    }

    const passwordHash = hashPassword(DEFAULT_ADMIN_PASSWORD);
    const result = await pool.query(
      `INSERT INTO admins (id, username, password_hash, role, created_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (username) DO NOTHING
       RETURNING id, username`,
      [crypto.randomUUID(), DEFAULT_ADMIN_USERNAME, passwordHash, 'admin']
    );

    if (result.rows.length > 0) {
      console.log(`👤 Seeded default admin: ${DEFAULT_ADMIN_USERNAME}`);
    }
  } catch (error) {
    // Table might not exist yet - that's OK, user needs to create it
    console.warn('⚠️  Could not seed default admin (admins table may not exist):', error.message);
  }
}

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------
const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
const corsOrigins = [frontendUrl, 'http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5500', 'http://127.0.0.1:5500'];

app.use(cors({
  origin: corsOrigins,
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static frontend files
app.use(express.static(__dirname));

// Serve login.html at /login route
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'login.html'));
});

// Serve dashboard.html at /dashboard route
app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'dashboard.html'));
});

// ---------------------------------------------------------------------------
// Authentication routes
// ---------------------------------------------------------------------------

// Login - verify admin credentials against database and return session token
app.post(
  '/api/auth/login',
  loginRateLimit,
  express.json(),
  async (req, res) => {
    try {
      const { username, password, hcaptchaToken } = req.body || {};

      if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
      }

      // Look up admin in database
      const result = await pool.query(
        'SELECT id, username, password_hash, role FROM admins WHERE username = $1',
        [username]
      );

      if (result.rows.length === 0) {
        // Always return 401 without revealing which part was wrong
        return res.status(401).json({ error: 'Invalid username or password' });
      }

      const admin = result.rows[0];

      if (!verifyPassword(password, admin.password_hash)) {
        return res.status(401).json({ error: 'Invalid username or password' });
      }

      // Destroy any token presented with the login request (session fixation protection)
      const incomingToken = req.headers.authorization?.substring(7);
      if (incomingToken) {
        sessions.delete(incomingToken);
      }

      const token = generateSessionToken();
      sessions.set(token, {
        username: admin.username,
        role: admin.role,
        adminId: admin.id,
        createdAt: Date.now(),
        expiresAt: Date.now() + SESSION_TTL_MS,
      });

      return res.json({
        token,
        username: admin.username,
        role: admin.role,
        expiresIn: SESSION_TTL_MS,
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Login failed' });
    }
  }
);

// Verify session token
app.get('/api/auth/verify', (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.substring(7);
  const session = sessions.get(token);

  if (!session || Date.now() > session.expiresAt) {
    sessions.delete(token);
    return res.status(401).json({ error: 'Invalid or expired session' });
  }

  res.json({ valid: true, username: session.username, role: session.role });
});

// Logout - invalidate session
app.post('/api/auth/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    sessions.delete(authHeader.substring(7));
  }
  res.json({ success: true });
});

// ---------------------------------------------------------------------------
// Admin management routes (protected)
// ---------------------------------------------------------------------------

// List all admins (exclude password hashes)
app.get('/api/admins', requireAuth, rateLimit, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, username, role, created_at FROM admins ORDER BY created_at DESC'
    );
    res.json({ admins: result.rows });
  } catch (error) {
    console.error('Error listing admins:', error);
    res.status(500).json({ error: 'Failed to list admins' });
  }
});

// Create a new admin (admin role only)
app.post('/api/admins', requireAuth, requireAdminRole, rateLimit, express.json(), async (req, res) => {
  try {
    const { username, password, role } = req.body || {};

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    if (!role || !['admin', 'manager'].includes(role)) {
      return res.status(400).json({ error: 'Role must be: admin or manager' });
    }

    const passwordHash = hashPassword(password);
    const result = await pool.query(
      `INSERT INTO admins (id, username, password_hash, role, created_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (username) DO NOTHING
       RETURNING id, username, role, created_at`,
      [crypto.randomUUID(), username, passwordHash, role]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({ error: 'Username already exists' });
    }

    res.status(201).json({ admin: result.rows[0] });
  } catch (error) {
    console.error('Error creating admin:', error);
    res.status(500).json({ error: 'Failed to create admin' });
  }
});

// Delete an admin (admin role only, cannot delete self, cannot delete last admin)
app.delete('/api/admins/:id', requireAuth, requireAdminRole, rateLimit, async (req, res) => {
  try {
    const adminId = req.params.id;

    // Cannot delete yourself (compare by ID)
    if (adminId === req.adminId) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    // Prevent deleting the last admin (lockout protection)
    const adminCount = await pool.query(
      "SELECT COUNT(*) AS cnt FROM admins WHERE role = 'admin'"
    );
    const adminCountNum = parseInt(adminCount.rows[0].cnt, 10);

    const targetAdmin = await pool.query(
      'SELECT role FROM admins WHERE id = $1',
      [adminId]
    );

    if (targetAdmin.rows.length === 0) {
      return res.status(404).json({ error: 'Admin not found' });
    }

    if (targetAdmin.rows[0].role === 'admin' && adminCountNum <= 1) {
      return res.status(400).json({ error: 'Cannot delete the last admin account' });
    }

    const result = await pool.query(
      'DELETE FROM admins WHERE id = $1 RETURNING id, username, role',
      [adminId]
    );

    res.json({ success: true, deleted: result.rows[0] });
  } catch (error) {
    console.error('Error deleting admin:', error);
    res.status(500).json({ error: 'Failed to delete admin' });
  }
});

// ---------------------------------------------------------------------------
// Health check endpoint
// ---------------------------------------------------------------------------
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', timestamp: new Date().toISOString(), database: 'connected' });
  } catch (error) {
    res.json({ status: 'ok', timestamp: new Date().toISOString(), database: 'disconnected' });
  }
});

// ---------------------------------------------------------------------------
// Chargily helper: create checkout session
// ---------------------------------------------------------------------------
async function createChargilyCheckout({ firstName, lastName, dateOfBirth, amount }) {
  if (!CHARGILY_API_KEY) {
    throw new Error('Chargily API key not configured');
  }
  if (!CHARGILY_PRICE_ID) {
    throw new Error('Chargily price ID not configured');
  }

  const response = await fetch(`${CHARGILY_API_BASE}/v1/checkout`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${CHARGILY_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      items: [
        {
          price_id: CHARGILY_PRICE_ID,
          quantity: 1,
        },
      ],
      success_url: CHARGILY_SUCCESS_URL,
      failure_url: CHARGILY_FAILURE_URL,
      payment_method: 'edahabia',
      locale: 'en',
      metadata: {
        first_name: firstName,
        last_name: lastName,
        date_of_birth: dateOfBirth,
      },
    }),
  });

  const responseText = await response.text();

  let data;
  try {
    data = JSON.parse(responseText);
  } catch (parseError) {
    throw new Error(`Chargily API returned unexpected response (HTTP ${response.status}): ${responseText.substring(0, 200)}`);
  }

  if (!response.ok || !data.id) {
    throw new Error(data.error || data.message || `Chargily API error (HTTP ${response.status})`);
  }

  return data;
}

// ---------------------------------------------------------------------------
// Chargily checkout creation - public route
// ---------------------------------------------------------------------------
app.post('/api/payments/checkout', rateLimit, express.json(), async (req, res) => {
  try {
    const { firstName, lastName, dateOfBirth, amount } = req.body || {};

    if (!firstName || !lastName || !dateOfBirth) {
      return res.status(400).json({ error: 'Missing required fields: firstName, lastName, dateOfBirth' });
    }

    // Validate name format
    const nameRegex = /^[A-Za-zÀ-ÿ\u0600-\u06FF\s'-]{2,50}$/;
    if (!nameRegex.test(firstName.trim()) || !nameRegex.test(lastName.trim())) {
      return res.status(400).json({ error: 'Invalid name format' });
    }

    // Validate date of birth
    const dob = new Date(dateOfBirth);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (isNaN(dob) || dob > today) {
      return res.status(400).json({ error: 'Date of birth must be a valid date in the past' });
    }

    const ageMs = today - dob;
    const ageYears = ageMs / (1000 * 60 * 60 * 24 * 365.25);
    if (ageYears < 8) {
      return res.status(400).json({ error: 'You must be at least 8 years old to subscribe' });
    }

    // Check for duplicate (same name + DOB, regardless of payment status)
    const existing = await pool.query(
      `SELECT id, payment_status, chargily_checkout_id FROM submission
       WHERE first_name = $1 AND last_name = $2 AND date_of_birth = $3
       LIMIT 1`,
      [firstName.trim(), lastName.trim(), dob]
    );

    if (existing.rows.length > 0) {
      const sub = existing.rows[0];
      // If there's already an accepted submission, reject
      if (sub.payment_status === 'accepted') {
        return res.status(409).json({
          error: 'A registration with this name and date of birth is already accepted.',
          existingId: sub.id,
        });
      }
      // If there's a pending submission with a checkout, return its checkout URL
      if (sub.chargily_checkout_id) {
        return res.json({
          submissionId: sub.id,
          checkoutUrl: null, // frontend should re-redirect to existing checkout
          message: 'A pending registration already exists. Please complete the payment.',
        });
      }
    }

    // Create Chargily checkout session
    let chargilyData;
    try {
      chargilyData = await createChargilyCheckout({ firstName, lastName, dateOfBirth, amount });
    } catch (err) {
      console.error('Chargily checkout error:', err);
      return res.status(500).json({ error: 'Failed to create payment session', details: err.message });
    }

    const id = crypto.randomUUID();
    const now = new Date();

    // Create submission as pending with Chargily checkout ID
    const insertResult = await pool.query(
      `INSERT INTO submission (id, first_name, last_name, date_of_birth, submitted_at, payment_status, chargily_checkout_id, chargily_amount)
       VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7)
       RETURNING
         id,
         first_name AS "firstName",
         last_name AS "lastName",
         date_of_birth AS "dateOfBirth",
         submitted_at AS "submittedAt",
         payment_status AS "paymentStatus",
         chargily_checkout_id AS "chargilyCheckoutId"`,
      [id, firstName.trim(), lastName.trim(), dob, now, chargilyData.id, amount]
    );

    res.status(201).json({
      submissionId: id,
      checkoutUrl: chargilyData.checkout_url || chargilyData.url,
      submission: insertResult.rows[0],
    });
  } catch (error) {
    console.error('Error creating checkout:', error);
    res.status(500).json({ error: 'Failed to create payment session', details: error.message });
  }
});

// ---------------------------------------------------------------------------
// Chargily webhook - handles payment status updates
// ---------------------------------------------------------------------------
app.post('/api/webhooks/chargily', express.json(), async (req, res) => {
  try {
    const { event, data } = req.body || {};

    // Chargily sends events like 'payment.paid', 'payment.failed', 'checkout.completed'
    const checkoutId = data?.checkout_id || data?.id;
    const paymentId = data?.payment_id || data?.id;
    const paymentStatus = data?.status || data?.payment_status;

    if (!checkoutId) {
      return res.status(400).json({ error: 'Missing checkout_id' });
    }

    // Find the submission by Chargily checkout ID
    const result = await pool.query(
      'SELECT id, payment_status FROM submission WHERE chargily_checkout_id = $1',
      [checkoutId]
    );

    if (result.rows.length === 0) {
      console.warn(`Chargily webhook: no submission found for checkout ${checkoutId}`);
      return res.status(404).json({ error: 'Submission not found' });
    }

    const submission = result.rows[0];

    // Determine new status based on Chargily event
    let newStatus;
    if (paymentStatus === 'paid' || event === 'payment.paid' || event === 'checkout.completed') {
      newStatus = 'accepted';
    } else if (paymentStatus === 'failed' || event === 'payment.failed' || event === 'checkout.failed') {
      newStatus = 'denied';
    } else {
      // Unknown status, ignore
      return res.status(200).json({ received: true });
    }

    // Only update if status is changing
    if (submission.payment_status === newStatus) {
      return res.status(200).json({ received: true, status: newStatus });
    }

    await pool.query(
      `UPDATE submission
       SET payment_status = $1, chargily_payment_id = $2, chargily_paid_at = NOW()
       WHERE chargily_checkout_id = $3`,
      [newStatus, paymentId, checkoutId]
    );

    console.log(`💰 Chargily webhook: submission ${submission.id} updated to ${newStatus} (checkout ${checkoutId})`);
    res.status(200).json({ received: true, status: newStatus });
  } catch (error) {
    console.error('Chargily webhook error:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

// ---------------------------------------------------------------------------
// Submission routes (public read, protected write)
// ---------------------------------------------------------------------------

// Get submission stats (counts by status) - admin only
app.get('/api/submissions/stats', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE payment_status = 'pending') AS pending,
        COUNT(*) FILTER (WHERE payment_status = 'accepted') AS accepted,
        COUNT(*) FILTER (WHERE payment_status = 'denied') AS denied,
        COUNT(*) AS total
      FROM submission
    `);
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// Get all submissions with optional filters - admin only
app.get('/api/submissions', requireAuth, async (req, res) => {
  try {
    const { status, search, page = 1, limit = 10 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    let whereSql = '';
    const params = [];
    let paramNum = 1;

    if (status && ['pending', 'accepted', 'denied'].includes(status)) {
      whereSql += `WHERE payment_status = $${paramNum++}`;
      params.push(status);
    }

    if (search) {
      const searchTerm = `%${String(search).toLowerCase()}%`;
      const clause = whereSql ? ' AND ' : 'WHERE ';
      whereSql += `${clause}(LOWER(first_name) LIKE $${paramNum++} OR LOWER(last_name) LIKE $${paramNum++} OR LOWER(date_of_birth::text) LIKE $${paramNum++})`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    const querySql = `
      SELECT
        id,
        first_name AS "firstName",
        last_name AS "lastName",
        date_of_birth AS "dateOfBirth",
        submitted_at AS "submittedAt",
        payment_proof AS "paymentProof",
        payment_status AS "paymentStatus"
      FROM submission
      ${whereSql}
      ORDER BY submitted_at DESC
      LIMIT $${paramNum++} OFFSET $${paramNum++}
    `;
    params.push(limitNum, skip);

    const countSql = `
      SELECT COUNT(*) AS total FROM submission
      ${whereSql}
    `;
    const countParams = params.slice(0, params.length - 2);

    const [submissionsResult, countResult] = await Promise.all([
      pool.query(querySql, params),
      pool.query(countSql, countParams),
    ]);

    const submissions = submissionsResult.rows || [];
    const total = parseInt(countResult.rows[0]?.total || '0', 10);

    res.json({
      submissions,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error('Error fetching submissions:', error);
    res.status(500).json({ error: 'Failed to fetch submissions' });
  }
});

// Get single submission by ID - admin only
app.get('/api/submissions/:id', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        id,
        first_name AS "firstName",
        last_name AS "lastName",
        date_of_birth AS "dateOfBirth",
        submitted_at AS "submittedAt",
        payment_proof AS "paymentProof",
        payment_status AS "paymentStatus"
      FROM submission
      WHERE id = $1
      LIMIT 1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching submission:', error);
    res.status(500).json({ error: 'Failed to fetch submission' });
  }
});

// Create new submission (rate limited, public)
// Note: With Chargily integration, submissions are created via /api/payments/checkout.
// This endpoint is kept for compatibility but no longer requires payment proof.
app.post('/api/submissions', rateLimit, express.json(), async (req, res) => {
  try {
    const { firstName, lastName, dateOfBirth, hcaptchaToken } = req.body || {};

    // hCaptcha verification (fail closed when configured)
    const hcaptchaConfigured =
      process.env.HCAPTCHA_SECRET_KEY &&
      process.env.HCAPTCHA_SECRET_KEY !== 'your_secret_key_here' &&
      process.env.HCAPTCHA_SECRET_KEY.length > 0;
    if (hcaptchaConfigured) {
      if (!hcaptchaToken) {
        return res.status(403).json({ error: 'hCaptcha verification is required' });
      }
      const hcaptchaVerified = await verifyHcaptcha(hcaptchaToken);
      if (!hcaptchaVerified) {
        return res.status(403).json({ error: 'hCaptcha verification failed' });
      }
    }

    if (!firstName || !lastName || !dateOfBirth) {
      return res.status(400).json({ error: 'Missing required fields: firstName, lastName, dateOfBirth' });
    }

    const nameRegex = /^[A-Za-zÀ-ÿ\u0600-\u06FF\s'-]{2,50}$/;
    if (!nameRegex.test(firstName.trim()) || !nameRegex.test(lastName.trim())) {
      return res.status(400).json({ error: 'Invalid name format' });
    }

    const dob = new Date(dateOfBirth);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (isNaN(dob) || dob > today) {
      return res.status(400).json({ error: 'Date of birth must be a valid date in the past' });
    }

    const ageMs = today - dob;
    const ageYears = ageMs / (1000 * 60 * 60 * 24 * 365.25);
    if (ageYears < 8) {
      return res.status(400).json({ error: 'You must be at least 8 years old to subscribe' });
    }

    // Check for duplicate (same name + DOB with accepted status)
    const existing = await pool.query(
      `SELECT id, payment_status FROM submission
       WHERE first_name = $1 AND last_name = $2 AND date_of_birth = $3
       LIMIT 1`,
      [firstName.trim(), lastName.trim(), dob]
    );

    if (existing.rows.length > 0 && existing.rows[0].payment_status === 'accepted') {
      return res.status(409).json({
        error: 'A registration with this name and date of birth is already accepted.',
        existingId: existing.rows[0].id,
      });
    }

    const id = crypto.randomUUID();
    const now = new Date();

    const insertResult = await pool.query(
      `INSERT INTO submission (id, first_name, last_name, date_of_birth, submitted_at, payment_status)
       VALUES ($1, $2, $3, $4, $5, 'pending')
       RETURNING
         id,
         first_name AS "firstName",
         last_name AS "lastName",
         date_of_birth AS "dateOfBirth",
         submitted_at AS "submittedAt",
         payment_status AS "paymentStatus"`,
      [id, firstName.trim(), lastName.trim(), dob, now]
    );

    res.status(201).json(insertResult.rows[0]);
  } catch (error) {
    console.error('Error creating submission:', error);
    res.status(500).json({ error: 'Failed to create submission' });
  }
});

// Update submission status (protected - any authenticated admin/manager)
app.patch('/api/submissions/:id', requireAuth, rateLimit, async (req, res) => {
  try {
    const { paymentStatus } = req.body;

    if (!paymentStatus || !['pending', 'accepted', 'denied'].includes(paymentStatus)) {
      return res.status(400).json({ error: 'Invalid paymentStatus' });
    }

    const result = await pool.query(
      `UPDATE submission
       SET payment_status = $1
       WHERE id = $2
       RETURNING
         id,
         first_name AS "firstName",
         last_name AS "lastName",
         date_of_birth AS "dateOfBirth",
         submitted_at AS "submittedAt",
         payment_proof AS "paymentProof",
         payment_status AS "paymentStatus"`,
      [paymentStatus, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating submission:', error);
    res.status(500).json({ error: 'Failed to update submission' });
  }
});

// Delete submission (protected - admin role only)
app.delete('/api/submissions/:id', requireAuth, requireAdminRole, rateLimit, async (req, res) => {
  try {
    const result = await pool.query(
      `DELETE FROM submission
       WHERE id = $1
       RETURNING *`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting submission:', error);
    res.status(500).json({ error: 'Failed to delete submission' });
  }
});

// ---------------------------------------------------------------------------
// Error handling middleware (masked)
// ---------------------------------------------------------------------------
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Start server
app.listen(PORT, async () => {
  console.log(`🚀 Trek Marathon API server running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
  await ensureDefaultAdmin();
});

export default app;
/**
 * Trek Marathon - Backend API Server
 * Node.js + Express + PostgreSQL (pg driver)
 * Security-hardened for production
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { Pool } from 'pg';
import crypto from 'crypto';

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_PROD = NODE_ENV === 'production';

// Get __dirname equivalent for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------------------------------------------------------------------------
// Security configuration
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Admin credentials (environment variables ONLY — no hardcoded fallbacks)
// ---------------------------------------------------------------------------
const ADMIN_USERNAME = process.env.ADMIN_USERNAME;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

// Pepper for password hashing. Must be set in production.
const PEPPER = process.env.SESSION_SECRET || '';
if (!PEPPER && IS_PROD) {
  console.error('SECURITY: SESSION_SECRET must be set in production');
}

// In-memory session store (production: use Redis or database)
const sessions = new Map(); // token -> { username, createdAt, expiresAt }
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// Fail fast in production if admin credentials are missing
if (IS_PROD && (!ADMIN_USERNAME || !ADMIN_PASSWORD)) {
  console.error('SECURITY: ADMIN_USERNAME and ADMIN_PASSWORD must be set in production');
  process.exit(1);
}
if (!ADMIN_USERNAME || !ADMIN_PASSWORD) {
  console.warn(
    'SECURITY WARNING: ADMIN_USERNAME / ADMIN_PASSWORD not set. Admin login is disabled until they are configured in .env'
  );
}

// Rate limiting store (ip -> { count, resetTime })
const rateLimitStore = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 30; // max submissions per minute per IP

// Rate limiting middleware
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
    return res.status(429).json({
      error: 'Too many requests. Please try again later.',
    });
  }

  next();
}

// Simple hash for password verification (production: use bcrypt)
function hashPassword(password) {
  return crypto.createHash('sha256').update(password + SESSION_SECRET).digest('hex');
}

// Pre-compute password hash on server startup (after hashPassword is defined)
const ADMIN_PASSWORD_HASH = hashPassword(ADMIN_PASSWORD);

function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

// Authentication middleware for write operations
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
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline'; " +
    "style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data:; " +
    "connect-src 'self'"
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

// Login - verify admin credentials and return session token
app.post('/api/auth/login', express.json(), async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const passwordHash = hashPassword(password);

    if (username === ADMIN_USERNAME && passwordHash === ADMIN_PASSWORD_HASH) {
      const token = generateSessionToken();
      sessions.set(token, {
        username,
        createdAt: Date.now(),
        expiresAt: Date.now() + SESSION_TTL_MS,
      });
      return res.json({ token, username, expiresIn: SESSION_TTL_MS });
    }

    // Always return 401 without revealing which part was wrong
    return res.status(401).json({ error: 'Invalid username or password' });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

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

  res.json({ valid: true, username: session.username });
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
// Submission routes (public read, protected write)
// ---------------------------------------------------------------------------

// Get submission stats (counts by status)
app.get('/api/submissions/stats', async (req, res) => {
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

// Get all submissions with optional filters
app.get('/api/submissions', async (req, res) => {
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

// Get single submission by ID
app.get('/api/submissions/:id', async (req, res) => {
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
app.post('/api/submissions', rateLimit, upload.single('paymentProof'), async (req, res) => {
  try {
    const { firstName, lastName, dateOfBirth } = req.body;
    const file = req.file;

    if (!firstName || !lastName || !dateOfBirth) {
      return res.status(400).json({ error: 'Missing required fields: firstName, lastName, dateOfBirth' });
    }

    if (!file) {
      return res.status(400).json({ error: 'Payment proof image is required' });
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

    const paymentProofBase64 = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;

    const existingResult = await pool.query(
      `SELECT * FROM submission
       WHERE first_name = $1 AND last_name = $2 AND date_of_birth = $3 AND payment_proof = $4
       LIMIT 1`,
      [firstName.trim(), lastName.trim(), dob, paymentProofBase64]
    );

    if (existingResult.rows.length > 0) {
      return res.status(409).json({
        error: 'A registration with the same name, date of birth, and payment proof already exists.',
        existingId: existingResult.rows[0].id,
      });
    }

    const id = crypto.randomUUID();
    const now = new Date();

    const insertResult = await pool.query(
      `INSERT INTO submission (id, first_name, last_name, date_of_birth, submitted_at, payment_proof, payment_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING
         id,
         first_name AS "firstName",
         last_name AS "lastName",
         date_of_birth AS "dateOfBirth",
         submitted_at AS "submittedAt",
         payment_proof AS "paymentProof",
         payment_status AS "paymentStatus"`,
      [id, firstName.trim(), lastName.trim(), dob, now, paymentProofBase64, 'pending']
    );

    res.status(201).json(insertResult.rows[0]);
  } catch (error) {
    console.error('Error creating submission:', error);

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'File size exceeds 5MB limit' });
      }
      return res.status(400).json({ error: 'File upload error' });
    }

    if (error.message && error.message.includes('Invalid file type')) {
      return res.status(400).json({ error: 'Invalid file type' });
    }

    res.status(500).json({ error: 'Failed to create submission' });
  }
});

// Update submission status (protected)
app.patch('/api/submissions/:id', requireAuth, async (req, res) => {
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

// Delete submission (protected)
app.delete('/api/submissions/:id', requireAuth, async (req, res) => {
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
app.listen(PORT, () => {
  console.log(`🚀 Trek Marathon API server running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
});

export default app;
/**
 * Trek Marathon - Backend API Server
 * Node.js + Express + PostgreSQL (pg driver)
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { Pool } from 'pg';

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Get __dirname equivalent for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Test database connection on startup
pool.on('connect', () => {
  console.log('📦 Connected to PostgreSQL database');
});
pool.on('error', (err) => {
  console.error('❌ PostgreSQL pool error:', err.message);
});

// Middleware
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

// Configure multer for file uploads (store in memory for base64 conversion)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, and WEBP images are allowed.'), false);
    }
  }
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', timestamp: new Date().toISOString(), database: 'connected' });
  } catch (error) {
    res.json({ status: 'ok', timestamp: new Date().toISOString(), database: 'disconnected', error: error.message });
  }
});

// Get submission stats (counts by status) - no pagination/filter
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
    res.status(500).json({ error: 'Failed to fetch stats', details: error.message });
  }
});

// Get all submissions with optional filters
app.get('/api/submissions', async (req, res) => {
  try {
    const { status, search, page = 1, limit = 10 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    // Build WHERE clause with parameterized values (snake_case columns)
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
    res.status(500).json({ error: 'Failed to fetch submissions', details: error.message });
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
    res.status(500).json({ error: 'Failed to fetch submission', details: error.message });
  }
});

// Create new submission
app.post('/api/submissions', upload.single('paymentProof'), async (req, res) => {
  try {
    const { firstName, lastName, dateOfBirth } = req.body;
    const file = req.file;

    // Validate required fields
    if (!firstName || !lastName || !dateOfBirth) {
      return res.status(400).json({ error: 'Missing required fields: firstName, lastName, dateOfBirth' });
    }

    if (!file) {
      return res.status(400).json({ error: 'Payment proof image is required' });
    }

    // Validate name format
    const nameRegex = /^[A-Za-zÀ-ÿ\u0600-\u06FF\s'-]{2,50}$/;
    if (!nameRegex.test(firstName.trim()) || !nameRegex.test(lastName.trim())) {
      return res.status(400).json({ error: 'Invalid name format. Names must be 2-50 characters, letters only (plus spaces, hyphens, apostrophes).' });
    }

    // Validate date of birth
    const dob = new Date(dateOfBirth);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (isNaN(dob) || dob > today) {
      return res.status(400).json({ error: 'Date of birth must be a valid date in the past.' });
    }

    const ageMs = today - dob;
    const ageYears = ageMs / (1000 * 60 * 60 * 24 * 365.25);
    if (ageYears < 8) {
      return res.status(400).json({ error: 'You must be at least 8 years old to subscribe.' });
    }

    // Convert file to base64 for storage
    const paymentProofBase64 = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;

    // Check for duplicates: same first_name + last_name + date_of_birth + payment_proof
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

    // Create submission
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
      return res.status(400).json({ error: error.message });
    }

    if (error.message && error.message.includes('Invalid file type')) {
      return res.status(400).json({ error: error.message });
    }

    res.status(500).json({ error: 'Failed to create submission', details: error.message });
  }
});

// Update submission status (accept/deny)
app.patch('/api/submissions/:id', async (req, res) => {
  try {
    const { paymentStatus } = req.body;

    if (!paymentStatus || !['pending', 'accepted', 'denied'].includes(paymentStatus)) {
      return res.status(400).json({ error: 'Invalid paymentStatus. Must be: pending, accepted, or denied' });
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
    res.status(500).json({ error: 'Failed to update submission', details: error.message });
  }
});

// Delete submission (optional - for admin cleanup)
app.delete('/api/submissions/:id', async (req, res) => {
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
    res.status(500).json({ error: 'Failed to delete submission', details: error.message });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error', details: err.message });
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
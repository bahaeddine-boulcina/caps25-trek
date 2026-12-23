/**
 * Trek Marathon - Backend API Server
 * Node.js + Express + Prisma ORM 8 (PostgreSQL)
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { db } from './src/prisma/db.js';

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Get __dirname equivalent for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
const corsOrigins = [frontendUrl, 'http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5500', 'http://127.0.0.1:5500'];
if (process.env.NODE_ENV === 'production' && frontendUrl !== 'http://localhost:3000') {
  corsOrigins.push(frontendUrl);
}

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
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Get all submissions with optional filters
app.get('/api/submissions', async (req, res) => {
  try {
    const { status, search, page = 1, limit = 50 } = req.query;
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    // Build where clause for Prisma 8 ORM fluent API
    const where = {};

    if (status && ['pending', 'accepted', 'denied'].includes(status)) {
      where.paymentStatus = status;
    }

    // Prisma 8 ORM fluent API: .where().limit().offset()
    let query = db.orm.public.Submission;

    if (Object.keys(where).length > 0) {
      query = query.where(where);
    }

    if (search) {
      const searchTerm = search.toString().toLowerCase();
      query = query.or([
        { firstName: { contains: searchTerm, mode: 'insensitive' } },
        { lastName: { contains: searchTerm, mode: 'insensitive' } },
      ]);
    }

    query = query.orderBy({ submittedAt: 'desc' });

    // Get total count
    const totalQuery = db.orm.public.Submission;
    if (Object.keys(where).length > 0) {
      // Need to replicate where for count - Prisma 8 count API
      const countResult = await db.orm.public.Submission.where(where).count();
      const total = typeof countResult === 'object' && countResult !== null && 'count' in countResult
        ? countResult.count
        : Number(countResult);

      const submissions = await query.limit(limitNum).offset(skip);

      res.json({
        submissions,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        },
      });
      return;
    }

    const totalResult = await db.orm.public.Submission.count();
    const total = typeof totalResult === 'object' && totalResult !== null && 'count' in totalResult
      ? totalResult.count
      : Number(totalResult);

    const submissions = await query.limit(limitNum).offset(skip);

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
    const submission = await db.orm.public.Submission.where({ id: req.params.id }).first();

    if (!submission) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    res.json(submission);
  } catch (error) {
    console.error('Error fetching submission:', error);
    res.status(500).json({ error: 'Failed to fetch submission' });
  }
});

// Create new submission
app.post('/api/submissions', upload.single('paymentProof'), async (req, res) => {
  try {
    const { firstName, lastName, dateOfBirth /*, hcaptchaToken */ } = req.body;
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

    // Convert file to base64 for storage and duplicate check
    const paymentProofBase64 = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;

    // Check for duplicates: same firstName + lastName + dob + paymentProof
    const existingSubmission = await db.orm.public.Submission
      .where({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        dateOfBirth: dob,
        paymentProof: paymentProofBase64,
      })
      .first();

    if (existingSubmission) {
      return res.status(409).json({
        error: 'A registration with the same name, date of birth, and payment proof already exists.',
        existingId: existingSubmission.id,
      });
    }

    // Create submission using Prisma 8 ORM create API
    const submission = await db.orm.public.Submission.create({
      data: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        dateOfBirth: dob,
        paymentProof: paymentProofBase64,
        paymentStatus: 'pending',
      },
    });

    res.status(201).json(submission);
  } catch (error) {
    console.error('Error creating submission:', error);

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'File size exceeds 5MB limit' });
      }
      return res.status(400).json({ error: error.message });
    }

    if (error.message.includes('Invalid file type')) {
      return res.status(400).json({ error: error.message });
    }

    res.status(500).json({ error: 'Failed to create submission' });
  }
});

// Update submission status (accept/deny)
app.patch('/api/submissions/:id', async (req, res) => {
  try {
    const { paymentStatus } = req.body;

    if (!paymentStatus || !['pending', 'accepted', 'denied'].includes(paymentStatus)) {
      return res.status(400).json({ error: 'Invalid paymentStatus. Must be: pending, accepted, or denied' });
    }

    // Check submission exists using Prisma 8 ORM
    const existing = await db.orm.public.Submission.where({ id: req.params.id }).first();
    if (!existing) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    const updated = await db.orm.public.Submission
      .where({ id: req.params.id })
      .patch({ paymentStatus });

    res.json(updated);
  } catch (error) {
    console.error('Error updating submission:', error);
    res.status(500).json({ error: 'Failed to update submission' });
  }
});

// Delete submission (optional - for admin cleanup)
app.delete('/api/submissions/:id', async (req, res) => {
  try {
    const existing = await db.orm.public.Submission.where({ id: req.params.id }).first();
    if (!existing) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    await db.orm.public.Submission.where({ id: req.params.id }).delete();

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting submission:', error);
    res.status(500).json({ error: 'Failed to delete submission' });
  }
});

// Error handling middleware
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
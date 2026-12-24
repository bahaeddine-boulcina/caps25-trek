# Trek Marathon - Setup Guide

## Prerequisites

- **Node.js 18+** (already installed)
- **PostgreSQL 15+** (required for database)
- **Git** (optional, for version control)

## Quick Start (Windows)

### Option 1: PostgreSQL via Docker (Recommended)

If you have Docker Desktop installed:

```bash
# Start PostgreSQL container
docker compose up -d

# Verify it's running
docker compose ps
```

### Option 2: Install PostgreSQL Locally

1. Download PostgreSQL from https://www.postgresql.org/download/windows/
2. Run the installer (choose a strong password for the `postgres` user)
3. Update `.env` with your connection string and that password

### Option 3: Use Cloud PostgreSQL (Easiest for Sharing)

Free tier options:
- **Neon** (https://neon.tech) - Serverless PostgreSQL
- **Supabase** (https://supabase.com) - PostgreSQL + Auth + API
- **Railway** (https://railway.app) - Simple deployment

Create a database and copy the connection string to `.env`. Never paste connection strings containing passwords into chat, tickets, or source code.

## Configuration

1. Copy `.env.example` to `.env` (already done)
2. Open `.env` and replace every `CHANGE_ME` / placeholder value with a real secret:
   - `DATABASE_URL` — your PostgreSQL connection string (with its password)
   - `ADMIN_PASSWORD` — password used to log into the admin dashboard
   - `SESSION_SECRET` — random string used for password hashing/session tokens
   - `HCAPTCHA_SECRET_KEY` / `HCAPTCHA_SITE_KEY` — from https://hcaptcha.com (required in production)
3. **Never commit `.env` to git** — it is listed in `.gitignore` and contains secrets.
4. When deploying to Render/Railway/etc., set these as environment variables in the hosting dashboard, not in the repo.

## Database Setup

```bash
# Initialize database tables
npm run db:init

# Or if using Prisma migrate:
npm run db:push
```

## Running the Application

### Development Mode (both frontend and backend)

**Terminal 1 - Backend API:**
```bash
npm run dev
```
Server runs at http://localhost:3000

**Terminal 2 - Frontend (optional, for live reload):**
```bash
# Using any static file server, e.g.:
npx serve .
# Or with VS Code Live Server extension
```
Frontend runs at http://localhost:3000 (same as API) or http://localhost:5500

### Production Build

The frontend is plain HTML/CSS/JS - no build step needed. Just serve the files with any static file server.

For the backend:
```bash
npm start
```

## Testing the Full Flow

1. **Open the registration form**: http://localhost:3000/index.html
2. **Fill out the form** with test data
3. **Complete hCaptcha** (if configured) or skip in dev mode
4. **Submit** - should show success message
5. **Open admin dashboard**: http://localhost:3000/dashboard.html
6. **View the submission** in the list
7. **Click "View Details"** to see payment proof
8. **Click the image** to expand fullscreen
9. **Click "Accept" or "Deny"** to change status
10. **Use filter tabs** to see Pending/Accepted/Denied
11. **Click "Print List"** to print current view

## Project Structure

```
trek/
├── index.html          # Public registration form
├── dashboard.html      # Admin dashboard
├── style.css           # Shared styles
├── script.js           # Form logic + API calls
├── dashboard.js        # Dashboard logic + API calls
├── server.js           # Express API server
├── utils/
│   └── hcaptcha.js     # hCaptcha verification
├── src/prisma/
│   ├── contract.prisma # Database schema
│   ├── contract.json   # Generated contract
│   ├── contract.d.ts   # TypeScript types
│   └── db.ts           # Database client
├── prisma/             # Prisma config
├── docker-compose.yml  # PostgreSQL container
├── .env                # Environment variables
├── package.json        # Dependencies & scripts
└── SETUP.md           # This file
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| GET | `/api/submissions` | List submissions (with filters) |
| GET | `/api/submissions/:id` | Get single submission |
| POST | `/api/submissions` | Create submission (multipart) |
| PATCH | `/api/submissions/:id` | Update status (accept/deny) |
| DELETE | `/api/submissions/:id` | Delete submission |

### Query Parameters for GET /api/submissions
- `status` - Filter by status: `pending`, `accepted`, `denied`
- `search` - Search by name or date of birth
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 50, max: 100)

## Security checklist (read before shipping)

- [ ] `.env` is **not** committed to git (it is in `.gitignore`) and contains no default passwords.
- [ ] `ADMIN_PASSWORD`, `SESSION_SECRET`, and `DATABASE_URL` were changed from the `.env.example` placeholders.
- [ ] The postgres password in `docker-compose.yml`/`SETUP.md` history was rotated — the old `postgres:postgres` credential existed in git history (commit `7241f8f`) and must be considered compromised.
- [ ] In production, `NODE_ENV=production` is set, `HCAPTCHA_SECRET_KEY` and `HCAPTCHA_SITE_KEY` are real keys, and the hCaptcha widget is enabled (uncommented in `index.html`).
- [ ] Admin credentials are set as environment variables on the hosting platform (Render/Railway/etc.) — never in source code.
- [ ] API endpoints that read or modify submissions require a valid admin session (`/api/auth/login` sets a Bearer token; `login.js` stores it in `sessionStorage`).
- [ ] Admin passwords are hashed server-side with pbkdf2 (100k iterations + pepper). No passwords are stored in frontend code.

## Deployment Options

### Frontend (Static Hosting)
- **Netlify**: Drag & drop the folder or connect Git repo
- **Vercel**: Import Git repo
- **GitHub Pages**: Enable in repo settings
- **Cloudflare Pages**: Connect Git repo
- **Firebase Hosting**: `firebase deploy`

### Backend + Database
- **Railway**: Connect Git repo, add PostgreSQL plugin
- **Render**: Web service + PostgreSQL
- **Fly.io**: `fly launch` with Dockerfile
- **Heroku**: Container registry or buildpacks
- **DigitalOcean App Platform**: Connect Git repo

### All-in-One (Easiest for Sharing)
1. **Railway**: 
   - Connect GitHub repo
   - Add PostgreSQL database
   - Set environment variables
   - Deploy automatically

2. **Render**:
   - Create Web Service from repo
   - Create PostgreSQL database
   - Link them via environment variables

## Troubleshooting

### "Database connection failed"
- Check PostgreSQL is running: `docker compose ps` or Services.msc
- Verify `DATABASE_URL` in `.env` matches your setup
- Check firewall/antivirus not blocking port 5432

### "hCaptcha verification failed"
- In development, hCaptcha is skipped if keys not configured
- For production, verify site key matches domain
- Check browser console for errors

### "CORS error"
- Backend allows localhost origins by default
- For production, update `cors` origin in `server.js`

### "Port 3000 already in use"
- Change `PORT` in `.env`
- Or kill existing process: `npx kill-port 3000`

## Sharing with Others

### Local Network Testing
1. Find your IP: `ipconfig` (look for IPv4 Address)
2. Access from other device: `http://YOUR_IP:3000`
3. Make sure Windows Firewall allows port 3000

### Quick Cloud Deploy (Railway - 5 minutes)
1. Push code to GitHub
2. Go to railway.app → New Project → Deploy from GitHub
3. Add PostgreSQL database
4. Set environment variables from `.env`
5. Share the generated URL

## Features Implemented

✅ **Database**: PostgreSQL with Prisma ORM  
✅ **CAPTCHA**: hCaptcha integration (spam protection)  
✅ **Duplicate Prevention**: Same name OK, different DOB + payment proof required  
✅ **Admin Dashboard**: View, search, filter all registrations  
✅ **Status Management**: Accept/Deny/Mark Pending  
✅ **Filter Tabs**: All / Pending / Accepted / Denied  
✅ **Print Lists**: Organized print preview for each filter  
✅ **Fullscreen Image**: Click payment proof to expand  
✅ **Responsive Design**: Mobile-first, works on all devices  
✅ **Multi-language**: English, French, Arabic (RTL)  
✅ **Modern UI**: Clean, organized, accessible  

## Next Steps (Optional Enhancements)

- [ ] Admin authentication (password protection for dashboard)
- [ ] Email notifications on status change
- [ ] Export to CSV/Excel
- [ ] Pagination for large datasets
- [ ] Audit log for admin actions
- [ ] Rate limiting on API
- [ ] Automated backups
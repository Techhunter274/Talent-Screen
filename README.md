# TalentScreen — Candidate Screening Platform

A full-stack recruitment screening platform built with Node.js, Express, SQLite, React, and Recharts.

---

## Requirements

- **Node.js 18+** — https://nodejs.org (download the LTS version)
- That's it. No database server, no Docker, no cloud account required.

---

## Quickstart (3 steps)

### Step 1 — Install dependencies

Open a terminal in the `talent-screen` folder:

```bash
npm run install:all
```

This installs both backend and frontend dependencies (~2 minutes).

### Step 2 — Build the frontend

```bash
npm run build
```

This compiles the React app into static files the server will serve.

### Step 3 — Start the platform

```bash
npm start
```

Open your browser at: **http://localhost:3001**

The SQLite database (`talentscreen.db`) is created automatically on first run.

---

## Development Mode (live reload)

If you want to make code changes and see them instantly:

```bash
# Terminal 1 — Start the API server
npm run dev:server

# Terminal 2 — Start the React dev server
npm run dev:client
```

Then open: **http://localhost:5173** (the frontend proxies API calls to port 3001)

---

## Project Structure

```
talent-screen/
├── server.js              # Express server entry point
├── db.js                  # SQLite database setup & schema
├── package.json           # Backend dependencies
├── talentscreen.db        # Auto-created SQLite database
│
├── routes/
│   ├── candidates.js      # Candidate CRUD + notes + stage API
│   ├── fields.js          # Custom fields API
│   └── reports.js         # Analytics & reporting API
│
└── client/                # React frontend
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── App.jsx         # Router + toast system
        ├── api.js          # API utility functions
        ├── index.css       # Design system & global styles
        ├── components/
        │   └── Layout.jsx  # Sidebar navigation
        └── pages/
            ├── Dashboard.jsx       # Overview & recent screenings
            ├── Candidates.jsx      # Candidate list + filters
            ├── CandidateForm.jsx   # New/edit screening form
            ├── CandidateDetail.jsx # Full profile + stage + notes
            ├── Reports.jsx         # Analytics (4 tabs)
            └── Admin.jsx           # Custom field management
```

---

## Features

### Screening Form
Captures all 23 fields from the original requirements document:
- Personal: Name, Email, LinkedIn
- Demographics: Gender, Race, Province, Relocation
- Education & Experience
- Employment: Company, Reason for Leaving, Notice Period
- Compensation: Current Salary, Benefits, Expectation
- Role: Business Unit, Roles Considered, Notes
- Internal: TAS, TSS, Source, Agency

### Candidate Tracking
Stages: **Screened → Shortlisted → Interviewed → Offer → Hired** (or Rejected / Withdrawn)
- Click any stage on a candidate's profile to move them
- Optional note for each stage change
- Full stage history with timestamps

### Notes
- Free-text notes per candidate
- Author name captured
- Stored centrally, visible on the candidate profile

### Reports & Analytics (4 tabs)
- **Overview** — totals, stage distribution, business unit breakdown
- **Demographics** — race, gender, province, education, experience charts
- **Compensation** — salary analysis by BU, notice period breakdown
- **Pipeline** — funnel, conversion rate, source breakdown, relocation data

### Custom Fields (Admin)
- Add new screening fields without any code changes
- Field types: text, textarea, number, radio choices
- Activate/deactivate fields (data is retained)
- Sort order control

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/candidates` | List all (with filters: stage, search, business_unit, location) |
| GET | `/api/candidates/:id` | Single candidate + notes + history |
| POST | `/api/candidates` | Create candidate |
| PUT | `/api/candidates/:id` | Update candidate |
| DELETE | `/api/candidates/:id` | Delete candidate |
| POST | `/api/candidates/:id/notes` | Add note |
| DELETE | `/api/candidates/:id/notes/:noteId` | Delete note |
| POST | `/api/candidates/:id/stage` | Update stage |
| GET | `/api/fields` | Active custom fields |
| GET | `/api/fields/all` | All custom fields incl. inactive |
| POST | `/api/fields` | Create custom field |
| PUT | `/api/fields/:id` | Update custom field |
| DELETE | `/api/fields/:id` | Deactivate custom field |
| GET | `/api/reports/summary` | Dashboard summary |
| GET | `/api/reports/demographics` | Demographic breakdown |
| GET | `/api/reports/salary` | Salary analytics |
| GET | `/api/reports/pipeline` | Pipeline metrics |

---

## Changing the Port

Set the `PORT` environment variable before starting:

```bash
PORT=8080 npm start
```

Or on Windows:
```cmd
set PORT=8080 && npm start
```

---

## Running on a Shared Server / VM

To keep the process running after you close your terminal, use **PM2**:

```bash
# Install PM2 globally
npm install -g pm2

# Build first
npm run build

# Start with PM2
pm2 start server.js --name talentscreen

# Auto-restart on reboot
pm2 save
pm2 startup
```

Access via: `http://YOUR_SERVER_IP:3001`

---

## Backup

The entire database is a single file:

```bash
# Backup
cp talentscreen.db talentscreen.db.backup

# Restore
cp talentscreen.db.backup talentscreen.db
```

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| API Server | Node.js + Express |
| Database | SQLite (via better-sqlite3) |
| Frontend | React 18 + React Router |
| Build Tool | Vite |
| Charts | Recharts |
| Fonts | Syne + DM Sans (Google Fonts) |

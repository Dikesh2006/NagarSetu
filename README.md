# NagarSetu — Smart City Civic Issue Reporting & Resolution Platform

**Smart India Hackathon Problem Statement ID: SIH25031**  
*"Crowdsourced Civic Issue Reporting and Resolution System"*

NagarSetu is a full-stack MERN (MongoDB, Express.js, React, Node.js) Smart City operations and civic engagement platform connecting citizens, municipal administrators, and municipal field departments. Demonstrated with Bhopal municipal localities and OpenStreetMap street telemetry.

---

## Core Architecture & Portals

### 1. Public Portal (`/`, `/explore`, `/issues/:id`)
- Urban Pilot dark-themed landing experience paired with a normal light-colored **OpenStreetMap** (`react-leaflet`) city map.
- Live database city metrics (`Total Reports`, `Resolved Issues`, `Pending Issues`, `Active Citizens`), hotspot overlays, and searchable public issue directory.

### 2. Citizen Portal (`/login`, `/register`, `/citizen/*`)
- **Citizen Dashboard (`/citizen`)**: Personal complaint overview (`Total`, `Resolved`, `In Progress`, `Pending`), live Bhopal map, and recent activity timeline.
- **Live Camera-Only Complaint Submission (`/citizen/report`)**:
  - **Camera-only capture (`getUserMedia()`)**: Rear camera preferred (`facingMode: environment`), live preview, Retake & Confirm controls, and multi-photo capture (no gallery/saved photo uploads).
  - **Automatic GPS Detection**: Real browser geolocation (`navigator.geolocation`) automatically visible on a light OpenStreetMap view with coordinates, accuracy circle, and retry support.
  - **AI Photo Verification & Duplicate Check**: Pre-analyzes captured photos using Gemini / OpenAI Vision (when configured) or a clearly labelled **Demo / Mock Mode** fallback, alongside location consistency and duplicate complaint checks.
  - **Optional Voice Note**: Browser `MediaRecorder` audio capture with preview playback.
- **7-Stage Live Resolution Lifecycle (`/citizen/complaints/:id`)**: Tracks `Submitted` → `AI Verification` → `Department Assigned` → `Department Accepted` → `Work in Progress` → `Work Completed` → `Verified & Closed`, plus resolution photos, timeline, and 1–5 star citizen feedback.

### 3. Municipal Admin Portal (`/admin/login`, `/admin/*`)
- **Environment-Bootstrapped Auth**: Initial administrator account is provisioned securely on startup via `server/.env` (`ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`). Separate `/admin/login` blocks citizens and department staff.
- **Operations Command Center (`/admin/dashboard`)**: Real-time MongoDB metrics (`Total`, `Pending`, `AI Verified`, `In Progress`, `Resolved`, `Rejected`, `Manual Verification Required`), priority watchlist, live map, department SLA table, and Recharts analytics.
- **AI Verification Desk (`/admin/ai-verification`)**: Inspects AI Verified, Needs Manual Review, Rejected, and Potential Duplicate queues with confidence scores and human approval/rejection/info-request overrides.
- **Department-Wise Assignment & Monitoring (`/admin/complaints/:id`, `/admin/departments`)**:
  - Auto-suggests the responsible municipal department based on complaint category while allowing manual override and custom assignment instructions.
  - Tracks assignment timestamps, department acceptance status (`Pending Acceptance` / `Accepted` / `Returned`), field work progress history, completion camera evidence, and final completion verification & closure.
  - Admin-only creation and management of the 6 municipal divisions and authorized department login accounts.
- **Reports & Analytics (`/admin/reports`)**: Date-filtered (`startDate` / `endDate`) category, area, trend, aging, and department SLA charts with **Download CSV** and **Download PDF** exports.

### 4. Department Operations Portal (`/department/login`, `/department/*`)
- Strictly isolated per department (`role: 'staff'`): a department can only view, accept, update, and complete complaints assigned to its own division.
- **Department Dashboard (`/department/dashboard`)**: Displays `Total Assigned`, `New Complaints`, `In Progress`, `Resolved`, and `Rejected / Returned` metrics plus handled issue scope and SLA targets.
- **Field Execution & Completion (`/department/complaints/:id`)**:
  - **Accept Assignment** or **Return to Admin** (with reason for reassignment).
  - Post **Work Progress Updates** logged to both `workProgress.history` and `ComplaintActivity`.
  - Capture **Completion Evidence Photos** using the live device camera (`getUserMedia()`) and mark work completed for Admin verification.

---

## Municipal Departments

| Code | Department | Handled Civic Issues |
| :--- | :--- | :--- |
| `PWD` | **Public Works Department** | Potholes, Damaged Roads, Broken Footpaths |
| `SAN` | **Sanitation Department** | Garbage Collection, Overflowing Dustbins, Waste Management |
| `WSD` | **Water Supply Department** | Water Leakage, Broken Water Pipelines, Water Supply Problems |
| `ELC` | **Electricity Department** | Broken Streetlights, Electricity Infrastructure Issues |
| `DRN` | **Drainage Department** | Blocked Drains, Sewage Problems, Waterlogging |
| `PID` | **Public Infrastructure Department** | Damaged Public Property, Broken Public Facilities |

---

## Project Structure

```text
Nagarsetu/
├── client/                         # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── api/                    # Axios client with JWT interceptor
│   │   ├── components/
│   │   │   ├── common/             # Badges, modals, protected routes, spinners
│   │   │   ├── layout/             # Public navbar/footer & role-aware DashboardLayout
│   │   │   └── map/                # Light OpenStreetMap issue & GPS picker maps
│   │   ├── context/                # AuthContext & authenticated SocketContext
│   │   ├── pages/
│   │   │   ├── admin/              # Admin login, overview, complaints, AI queue, departments, reports
│   │   │   ├── auth/               # Citizen login & registration
│   │   │   ├── citizen/            # Citizen overview, camera reporting, tracking, notifications
│   │   │   ├── department/         # Department login, dashboard, queue, completion camera UI
│   │   │   └── public/             # Landing page & explore issues directory
│   │   └── utils/                  # Shared constants, status/acceptance metadata, media helpers
│   ├── .env.example                # Client environment template
│   └── package.json
├── server/                         # Node.js + Express + MongoDB backend
│   ├── config/                     # DB connection, env config, Multer & Cloudinary upload
│   ├── controllers/                # Auth, complaints, departments, staff, users, analytics, feedback
│   ├── middleware/                 # JWT protection, role authorization, error handling
│   ├── models/                     # User, Complaint, Department, Staff, ComplaintActivity, Notification, Feedback, SystemSetting
│   ├── routes/                     # REST API route modules
│   ├── seed/                       # Startup admin bootstrapper & Bhopal dataset seeder
│   ├── services/                   # AI vision verifier, routing engine, smart scoring, Socket.IO, notifications
│   ├── uploads/                    # Local media fallback directory (gitignored)
│   ├── .env.example                # Server environment template
│   ├── package.json
│   └── server.js
├── .gitignore
├── ARCHITECTURE.md                 # System diagrams, RBAC boundaries, and ER schema
├── package.json                    # Root monorepo scripts (concurrently)
└── README.md
```

> See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for Mermaid diagrams covering the full system topology, RBAC boundaries, complaint state lifecycle, and MongoDB ER schema.

---

## Technology Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router v7, Axios, Lucide React, Recharts, Leaflet & React-Leaflet, Socket.IO Client, jsPDF + jspdf-autotable.
- **Backend**: Node.js, Express.js, MongoDB & Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, Socket.IO, Multer, Cloudinary (optional with automatic local `server/uploads` fallback), Helmet, `express-rate-limit`.

---

## Installation & Local Setup

### Prerequisites
- Node.js v18+
- MongoDB running locally on `127.0.0.1:27017` (or a MongoDB connection URI)

### 1. Install All Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Variables

Create `server/.env` from `server/.env.example`:
```bash
cp server/.env.example server/.env
```

Update `server/.env` with your own local values:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/nagarsetu
JWT_SECRET=replace_with_strong_random_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173

# Optional Cloudinary (leave empty to store uploads locally in server/uploads)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Optional AI Vision API (leave empty to use clearly labelled Demo/Mock Mode)
AI_PROVIDER=auto
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
AI_TIMEOUT_MS=15000

# Initial Municipal Administrator Account (bootstrapped on startup)
ADMIN_NAME=Municipal Administrator
ADMIN_EMAIL=admin@example.gov.in
ADMIN_PASSWORD=replace_with_strong_admin_password
```

Create `client/.env` from `client/.env.example`:
```bash
cp client/.env.example client/.env
```

### 3. Initialize Core Departments & Admin Setup
Make sure `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set in `server/.env`, then run:
```bash
npm run seed
```
This initializes the 6 municipal departments (`PWD`, `SAN`, `WSD`, `ELC`, `DRN`, `PID`), default routing settings, and your `.env` Admin account cleanly without inserting demo citizen reports or dummy users. Core defaults are also bootstrapped automatically on server startup.

### 4. Start Development Servers
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api`
- Build frontend for production check: `npm run build`

---

## REST API Reference

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new citizen account (`role: 'citizen'`)
- `POST /api/auth/login` — Authenticate citizen or portal user
- `POST /api/auth/admin-login` — Strictly authenticate Municipal Admin (`role: 'admin'`)
- `POST /api/auth/department-login` — Strictly authenticate Department Officer (`role: 'staff'`)
- `GET /api/auth/me` — Get authenticated user & department profile
- `PUT /api/auth/profile` — Update user profile details
- `PUT /api/auth/password` — Change account password

### Complaints (`/api/complaints`)
- `GET /api/complaints` — List complaints with filters (`status`, `aiStatus`, `acceptanceStatus`, `category`, `priority`, `departmentId`, `area`, `search`, `startDate`, `endDate`); department staff are automatically scoped to their own department
- `GET /api/complaints/my` — Citizen's submitted complaints & status counts
- `GET /api/complaints/department-dashboard` — Department metrics & recent assigned queue (Department Staff)
- `GET /api/complaints/map` — Geo-markers and computed spatial hotspots
- `GET /api/complaints/:id` — Detailed complaint record, timeline, and feedback (enforces department isolation)
- `POST /api/complaints` — Submit complaint (`multipart/form-data` with live camera `images`, optional `voiceNote`, and `photoMetadata`)
- `POST /api/complaints/verify-photo` — Pre-submission AI image & GPS consistency check
- `POST /api/complaints/suggest-category` — Rule-based category suggestion
- `POST /api/complaints/check-duplicates` — Nearby open complaint duplicate detection
- `GET /api/complaints/ai-verification` — AI Verification & duplicate queue (Admin/Staff)
- `PATCH /api/complaints/:id/ai-review` — Approve, reject, or request info on verification (Admin)
- `PATCH /api/complaints/:id/assign-department` — Assign or reassign department with instructions (Admin)
- `PATCH /api/complaints/:id/department-action` — Accept, return, update progress, or upload camera completion evidence (Department Staff)
- `PATCH /api/complaints/:id` — Update complaint status, priority, staff, remarks, or verify completion closure (Admin)
- `DELETE /api/complaints/:id` — Delete complaint (Admin)

### Departments, Staff & Citizens (`/api/departments`, `/api/staff`, `/api/users`)
- `GET /api/departments` — List departments with handled issues & SLA/acceptance metrics
- `POST /api/departments`, `PUT /api/departments/:id`, `DELETE /api/departments/:id` — Manage departments (Admin)
- `GET /api/staff`, `POST /api/staff`, `PUT /api/staff/:id`, `DELETE /api/staff/:id` — Provision & manage department officer accounts
- `GET /api/users/citizens`, `PATCH /api/users/:id/toggle-status` — Citizen directory & status control (Admin)

### Notifications, Analytics & Feedback (`/api/notifications`, `/api/analytics`, `/api/feedback`)
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all` — Real-time notifications
- `GET /api/analytics/public` — Public statistics and recent issues
- `GET /api/analytics/admin` — Date-filtered administrative analytics and hotspots
- `GET /api/analytics/export` — Export CSV report
- `GET /api/analytics/settings`, `PUT /api/analytics/settings` — Automated routing & hotspot rules (Admin)
- `POST /api/feedback`, `GET /api/feedback/:complaintId` — Citizen post-resolution rating & feedback

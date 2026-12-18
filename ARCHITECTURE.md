# NagarSetu — System & Software Architecture (SIH25031)

**NagarSetu** is a full-stack MERN Smart City Civic Issue Reporting & Resolution Platform built with strict role-based isolation across four portals (**Public**, **Citizen**, **Municipal Admin**, and **Department Operations**), live device camera & GPS capture, AI-assisted image verification, automated department routing, and real-time Socket.IO updates.

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (React 18 + Vite + Tailwind CSS)"]
        direction TB
        Public["Public Portal (Landing, Explore, Map)"]
        Citizen["Citizen Portal (Camera Capture, Auto-GPS, Tracking)"]
        Admin["Admin Command Center (Triage, AI Review, Dept Assign, Reports)"]
        Dept["Department Portal (Accept, Progress, Completion Camera)"]
        Contexts["AuthContext + Authenticated SocketContext + Axios Client"]
        Maps["Light OpenStreetMap Tiles (React-Leaflet)"]
        Charts["Recharts + jsPDF / CSV Export"]
    end

    subgraph Edge["Express Security & Transport Layer (server.js)"]
        Security["Helmet + CORS + Express Rate Limiter (600 req / 15m)"]
        JWT["JWT Auth Middleware (protect, optionalAuth, authorize)"]
        Multer["Multer Multipart Parser (8MB limit, MIME filter)"]
        SocketAuth["Socket.IO JWT Handshake Middleware (socketService.js)"]
    end

    subgraph API["REST Controllers & Core Engines (Node.js + Express)"]
        AuthCtrl["authController (login, adminLogin, departmentLogin)"]
        CompCtrl["complaintController (lifecycle, assign, dept actions)"]
        DeptCtrl["departmentController + staffController + userController"]
        AnalyticsCtrl["analyticsController (aggregations, CSV export, settings)"]
        AIVerify["AI Verification Service (Gemini / OpenAI / Demo Mock Fallback)"]
        SmartEng["Smart Engine (Priority Scoring, Duplicates, Hotspots)"]
        RoutingEng["Automated Routing Engine (Category + Area + Staff Load)"]
        NotifSvc["Notification Service (MongoDB + Socket Room Emitters)"]
    end

    subgraph Data["Storage & External Services"]
        Mongo[("MongoDB 8.x (Mongoose ODM)")]
        Cloud["Cloudinary CDN (Optional)"]
        LocalFS["Local Disk Storage (server/uploads fallback)"]
        VisionAPI["Gemini / OpenAI Vision API (Optional)"]
    end

    Client -->|HTTPS / REST JSON & Multipart| Security
    Contexts <-->|WebSocket + JWT Auth| SocketAuth
    Security --> JWT --> API
    Security --> Multer --> CompCtrl
    SocketAuth --> NotifSvc

    CompCtrl --> AIVerify
    CompCtrl --> SmartEng
    CompCtrl --> RoutingEng
    CompCtrl --> NotifSvc

    AIVerify -->|Live AI if configured| VisionAPI
    CompCtrl -->|Media persist| Cloud
    CompCtrl -->|Dev fallback| LocalFS
    API <-->|Queries & Aggregations| Mongo
```

---

## 2. Role-Based Portals & Access Boundaries

| Portal | Frontend Routes | Auth Endpoint | Allowed Roles | Isolation & Security Rules |
| :--- | :--- | :--- | :--- | :--- |
| **Public** | `/`, `/explore`, `/issues/:id` | Public / `optionalAuth` | Guest / Any | Read-only public issues, city stats, and light OpenStreetMap map; internal admin notes are stripped. |
| **Citizen** | `/login`, `/register`, `/citizen/*` | `POST /api/auth/login` & `/register` | `citizen` | Registration enforces `role: 'citizen'`. Blocked (`403`) from `/admin/*` and `/department/*` APIs. |
| **Municipal Admin** | `/admin/login`, `/admin/*` | `POST /api/auth/admin-login` | `admin` | Bootstrapped securely from `server/.env` via [`ensureAdmin.js`](server/seed/ensureAdmin.js). Full cross-department visibility, AI overrides, department creation, and closure verification. |
| **Department Portal** | `/department/login`, `/department/*` | `POST /api/auth/department-login` | `staff` | Accounts provisioned strictly by Admin (`POST /api/staff`). Backend enforces `req.user.departmentId === complaint.departmentId` (`403` on cross-department read/write). |

---

## 3. End-to-End Complaint Lifecycle & Workflow

```mermaid
sequenceDiagram
    actor Citizen
    participant UI as "Report Page (Camera + GPS + Map)"
    participant API as "Complaint Controller"
    participant AI as "AI Verification & Smart Engine"
    participant Admin as "Admin Command Center"
    participant Dept as "Department Portal"

    Citizen->>UI: Open page (Auto-GPS + Light OSM Map)
    Citizen->>UI: Capture live photo via getUserMedia()
    UI->>API: POST /api/complaints/verify-photo
    API->>AI: Analyze image, category & GPS consistency
    AI-->>UI: ai_verified / needs_manual_review / rejected

    Citizen->>UI: Submit complaint (images, GPS, audio)
    UI->>API: POST /api/complaints
    API->>AI: Priority score (0-100) + Duplicate check + Auto-route
    API-->>Citizen: Complaint ID (NS-2026-XXXX) + Notification

    Admin->>API: Review AI verification & duplicates
    Admin->>API: PATCH /api/complaints/:id/assign-department
    Note right of API: Sets departmentId, assignedDepartmentName,<br/>assignedByAdminId, assignedAt, instructions

    Dept->>API: GET /api/complaints/department-dashboard
    Dept->>API: PATCH /api/complaints/:id/department-action (accept)
    Dept->>API: PATCH /api/complaints/:id/department-action (progress)
    Dept->>API: PATCH /api/complaints/:id/department-action (complete + camera photo)
    Note right of API: Sets status = work_completed,<br/>saves resolutionEvidence & notifies Admin

    Admin->>API: Verify completion evidence -> PATCH /api/complaints/:id (resolved)
    API-->>Citizen: Socket.IO real-time notification + 7-stage progress tracker
    Citizen->>API: POST /api/feedback (1-5 star rating)
```

---

## 4. Complaint Status State Machine

```mermaid
stateDiagram-v2
    [*] --> submitted : Citizen submits (unrouted)
    [*] --> under_verification : AI flags manual review or rejected
    [*] --> assigned : AI verified & auto-routed

    under_verification --> approved : Admin approves verification
    under_verification --> assigned : Admin approves + assigns dept
    under_verification --> rejected : Admin rejects invalid report

    submitted --> assigned : Admin assigns department
    approved --> assigned : Admin assigns department

    assigned --> in_progress : Department accepts / posts progress
    assigned --> approved : Department returns (with reason)
    in_progress --> work_completed : Dept uploads camera completion evidence
    in_progress --> approved : Department returns for reassignment

    work_completed --> resolved : Admin verifies completion & closes
    work_completed --> in_progress : Admin requests rework
    resolved --> [*]
    rejected --> [*]
```

---

## 5. MongoDB Database Schema & Entity Relationships

```mermaid
erDiagram
    USER ||--o{ COMPLAINT : "submits (citizenId)"
    USER ||--o| STAFF : "links profile (userId)"
    DEPARTMENT ||--o{ STAFF : "employs (departmentId)"
    DEPARTMENT ||--o{ COMPLAINT : "handles (departmentId)"
    STAFF ||--o{ COMPLAINT : "field officer (assignedStaffId)"
    COMPLAINT ||--o{ COMPLAINT_ACTIVITY : "logs audit trail"
    COMPLAINT ||--o| FEEDBACK : "receives rating"
    USER ||--o{ NOTIFICATION : "receives alerts"
    COMPLAINT ||--o{ NOTIFICATION : "triggers alerts"

    USER {
        ObjectId _id
        String name
        String email
        String passwordHash
        String role "citizen | admin | staff"
        ObjectId departmentId
        Boolean isActive
    }

    DEPARTMENT {
        ObjectId _id
        String name
        String code "PWD | SAN | WSD | ELC | DRN | PID"
        Array categories
        Array handledIssues
        Array coverageAreas
        Number slaHours
        Boolean isActive
    }

    COMPLAINT {
        ObjectId _id
        String complaintId "NS-2026-XXXX"
        ObjectId citizenId
        String category
        String priority "low | medium | high | critical"
        Number priorityScore
        String status
        GeoJSON location "2dsphere Point [lng, lat]"
        Object aiVerification
        ObjectId departmentId
        String assignedDepartmentName
        ObjectId assignedByAdminId
        Date assignedAt
        Object departmentAcceptance
        Object workProgress
        Array resolutionEvidence
        Date resolvedAt
    }

    COMPLAINT_ACTIVITY {
        ObjectId _id
        ObjectId complaintId
        ObjectId actorId
        String actorRole
        String action
        Boolean isInternal
        Date createdAt
    }
```

---

## 6. Key Backend Modules & File Map

- **Entry & Middleware**: [`server.js`](server/server.js), [`env.js`](server/config/env.js), [`db.js`](server/config/db.js), [`upload.js`](server/config/upload.js), [`authMiddleware.js`](server/middleware/authMiddleware.js), [`errorMiddleware.js`](server/middleware/errorMiddleware.js)
- **Domain Services**:
  - [`aiVerificationService.js`](server/services/aiVerificationService.js): Vision verification (Gemini / OpenAI with labelled Demo/Mock fallback), SHA-256 duplicate image hashing, and Bhopal bounding-box GPS consistency checks.
  - [`smartEngine.js`](server/services/smartEngine.js): Category suggestion, `0–100` priority breakdown calculator, geospatial duplicate proximity check, and density hotspot clustering.
  - [`routingEngine.js`](server/services/routingEngine.js): Auto-routes by category, locality coverage, department active status, and lowest open staff workload.
  - [`socketService.js`](server/services/socketService.js) & [`notificationService.js`](server/services/notificationService.js): JWT-authenticated Socket.IO rooms (`user:<id>`, `role:admin`, `dept:<id>`) and persistent notification delivery.
- **API Controllers**: [`authController.js`](server/controllers/authController.js), [`complaintController.js`](server/controllers/complaintController.js), [`departmentController.js`](server/controllers/departmentController.js), [`staffController.js`](server/controllers/staffController.js), [`userController.js`](server/controllers/userController.js), [`analyticsController.js`](server/controllers/analyticsController.js), [`feedbackController.js`](server/controllers/feedbackController.js), [`notificationController.js`](server/controllers/notificationController.js).

---

## 7. Frontend Architecture Map

- **Core Shell & Auth**: [`App.jsx`](client/src/App.jsx), [`AuthContext.jsx`](client/src/context/AuthContext.jsx), [`SocketContext.jsx`](client/src/context/SocketContext.jsx), [`ProtectedRoute.jsx`](client/src/components/common/ProtectedRoute.jsx), [`DashboardLayout.jsx`](client/src/components/layout/DashboardLayout.jsx)
- **Geospatial Components**: [`CityIssueMap.jsx`](client/src/components/map/CityIssueMap.jsx), [`LocationPickerMap.jsx`](client/src/components/map/LocationPickerMap.jsx) (standard light OpenStreetMap street tiles inside the Urban Pilot dark UI)
- **Portal Modules**:
  - **Citizen**: [`CitizenOverviewPage.jsx`](client/src/pages/citizen/CitizenOverviewPage.jsx), [`ReportIssuePage.jsx`](client/src/pages/citizen/ReportIssuePage.jsx), [`MyComplaintsPage.jsx`](client/src/pages/citizen/MyComplaintsPage.jsx), [`ComplaintDetailsPage.jsx`](client/src/pages/citizen/ComplaintDetailsPage.jsx)
  - **Admin**: [`AdminLoginPage.jsx`](client/src/pages/admin/AdminLoginPage.jsx), [`AdminOverviewPage.jsx`](client/src/pages/admin/AdminOverviewPage.jsx), [`AdminComplaintsPage.jsx`](client/src/pages/admin/AdminComplaintsPage.jsx), [`AiVerificationPage.jsx`](client/src/pages/admin/AiVerificationPage.jsx), [`DepartmentsPage.jsx`](client/src/pages/admin/DepartmentsPage.jsx), [`AnalyticsPage.jsx`](client/src/pages/admin/AnalyticsPage.jsx)
  - **Department**: [`DepartmentLoginPage.jsx`](client/src/pages/department/DepartmentLoginPage.jsx), [`DepartmentDashboardPage.jsx`](client/src/pages/department/DepartmentDashboardPage.jsx), [`DepartmentComplaintsPage.jsx`](client/src/pages/department/DepartmentComplaintsPage.jsx), [`DepartmentComplaintDetailsPage.jsx`](client/src/pages/department/DepartmentComplaintDetailsPage.jsx)

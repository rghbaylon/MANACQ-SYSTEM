# CHMSU Student Relationship Management System (CHMSU-SRMS)

A web-based **Student Relationship Management System** developed for **Carlos Hilado Memorial State University (CHMSU)**, based directly on the approved research proposal and project requirements by **Ron Gabriel H. Baylon** (*Lead HEI: Carlos Hilado Memorial State University, General Category: Information Systems Development and Digital Transformation*).

---

## 🌟 Key Highlights & Features

### 1. Multi-Office Concern Routing & Category Classification
- Supports 8 Core CHMSU Departments:
  - **Office of the University Registrar** (TOR, Certificate of Grades, Honorable Dismissal, Clearances)
  - **Office of Student Affairs and Services (OSAS)** (Student IDs, Organization Permits, Scholarships)
  - **Guidance & Counseling Center** (Confidential Psychological Sessions, RA 10173 Protected)
  - **Management Information System (MIS) / IT Services** (Portal Access, Google Workspace, Campus Wi-Fi)
  - **Cashier & Accounting Services** (Tuition Ledger, Promissory Notes, TES/TDP Grants)
  - **University Health Services (Clinic)** (Medical Clearances, Health Consultations)
  - **University Library Services** (Book Loans, EBSCO/IEEE Database Access)
  - **College Dean's Office (CICS)** (Curriculum Advising, Capstone/Thesis Committee Compliance)

### 2. Request Tracking with Secure Reference Numbers (Section 3.4.1 #4)
- Automated generation of reference codes (e.g. `CHMSU-2026-0101`) and a 4-digit security PIN.
- Self-service public tracking without requiring a password, protecting student privacy under the **Data Privacy Act of 2012 (RA 10173)**.
- Real-time 5-stage visual progress stepper:
  $$\text{Submitted} \longrightarrow \text{Under Review} \longrightarrow \text{In Progress} \longrightarrow \text{Resolved} \longrightarrow \text{Closed}$$

### 3. Direct Document Scanning & Camera Capture (Pre-Oral Defense Recommendation)
- Built-in webcam / camera capture tool allowing students and staff to directly snap photos of official receipts, clearances, or identification cards straight into the system without requiring third-party scanners.

### 4. Interactive Office Triage & Staff Workspace
- Filterable **Table List layout** (Pre-Oral Defense recommendation).
- Assign specific officers to tickets with status milestone tracking.
- Two-way conversation thread between students and staff, featuring an **Internal Personnel Memo** mode for private staff deliberation.

### 5. Citizen / Student Satisfaction (CSAT) Survey (Section 3.4.1 #13)
- Triggered automatically upon ticket resolution.
- 5-Star rating system evaluating **Processing Timeliness**, **Staff Courtesy**, and **Resolution Clarity** aligned with **Anti-Red Tape Authority (ARTA / RA 11032)** standards.

### 6. Institutional Analytics & Executive Dashboard
- Real-time KPI summaries: Total tickets, active queue, urgent tickets, resolved ratio, and average CSAT score.
- Dynamic Status Donut Chart & SLA Performance Gauge.
- Department Workload & Resolution Efficiency comparative bar charts.
- One-click CSV Data Export and Print-Ready Official University Accomplishment Report.

### 7. Immutable Audit Trail & RA 10173 Compliance (Section 3.4.1 #12 & 3.12)
- Chronological immutable logging of all student submissions, personnel assignments, status changes, resolution notes, and evaluations with timestamps and IP records.

---

## 🎭 Interactive Demo Persona Switcher

The system includes a 1-click Demo Persona Switcher at the top of the portal:

| Persona | Name | Role | Email | Key Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| **🎓 Student** | Ron Gabriel H. Baylon | Student | `student@chmsu.edu.ph` | File concerns, track status, view ticket thread, submit CSAT ratings |
| **📋 Registrar Head** | Prof. Maria Elena Santos | Office Head | `registrar@chmsu.edu.ph` | Triage registrar tickets, assign staff, upload TOR resolutions |
| **🏢 OSAS Dean** | Dean Alex Ramos | Office Head | `osas@chmsu.edu.ph` | Manage ID validation, student permits, student welfare concerns |
| **🩺 Guidance Counselor** | Dr. Carmela Fernandez, RGC | Office Head | `guidance@chmsu.edu.ph` | Manage confidential counseling sessions with privacy safeguards |
| **💻 MIS Director** | Engr. John Paul Silva | Office Head | `mis@chmsu.edu.ph` | Handle portal resets, Google Workspace, server and LMS issues |
| **👑 Superadmin** | Dr. Roberto Gomez | University Director | `admin@chmsu.edu.ph` | Full institutional analytics, audit trail, compliance exports |

---

## 🚀 Running the System Locally

1. **Install Dependencies** (already installed in workspace):
   ```bash
   npm install
   ```

2. **Start the Web Application**:
   ```bash
   npm start
   ```
   *(or `node server.js`)*

3. **Access the Application**:
   Open your browser to:
   [http://localhost:3000](http://localhost:3000)

---

## 📂 Project Directory Structure

```
compliance/
├── db.js                     # SQLite database setup, schemas, and realistic CHMSU seed data
├── database.sqlite           # Persistent SQLite database
├── server.js                 # Express REST API server (auth, tickets, triage, analytics, audit)
├── package.json              # Project scripts and dependencies
├── uploads/                  # Secure storage for attachments and webcam snapshots
├── public/                   # Frontend SPA client
│   ├── index.html            # Semantic HTML5 single-page application
│   ├── css/
│   │   └── styles.css        # Premium Vanilla CSS design system (CHMSU green, gold, slate)
│   └── js/
│       ├── api.js            # REST API client
│       ├── charts.js         # Pure SVG charting library (Donuts, SLA gauges, bar charts)
│       └── app.js            # Main application controller, state, and routing
└── README.md                 # System overview and defense documentation
```

---

## 📑 Pre-Oral Defense Compliance Verification

| Panel Recommendation / Proposal Requirement | Action Taken in Developed System | Status |
| :--- | :--- | :--- |
| **Direct Document Scanning** | Implemented webcam/camera capture directly inside the submission modal to snap receipts/clearances into database. | **Complied** |
| **Table List Layout** | Streamlined tabular triage queue with status, priority, and SLA due date countdowns. | **Complied** |
| **Centralized Concern Filing** | 8-department routing with tailored categories, priority levels, and file attachment support. | **Complied** |
| **Request Reference Codes** | `CHMSU-2026-XXXX` format with 4-digit PIN for self-service lookups without login. | **Complied** |
| **Two-Way Communication** | Real-time conversation thread with timestamps and staff internal memos. | **Complied** |
| **CSAT Satisfaction Survey** | Post-resolution 5-star evaluation covering Timeliness, Courtesy, and Resolution Quality. | **Complied** |
| **Data Privacy Act (RA 10173)** | Mandatory consent notice, Guidance confidentiality flag, and role-based access restrictions. | **Complied** |
| **Audit Logging** | Immutable chronological logs recording user, action, target, timestamp, and IP address. | **Complied** |

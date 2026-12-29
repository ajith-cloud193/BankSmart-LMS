# BankSmart LMS — Intelligent Banking Learning & Compliance Management System

A complete, independent, full-stack enterprise **Banking Learning Management System** featuring **five distinct role-based dashboards**, **eight core banking & compliance course categories**, **online assessments with automatic certification**, **strict security & branch-level isolation**, and **grounded AI capabilities with demo fallback**.

> **Important:** BankSmart LMS is a completely standalone project using **synthetic demo data only**. It does not process real customer information, banking credentials, or financial transactions.

---

## Key Features

### Five Role-Based Dashboards
- **Super Admin** — Platform governance console, admins, branches, departments, interactive RBAC matrix, security audit logs, and global settings.
- **Bank Admin** — Workforce management, dedicated KYC & AML compliance monitors, bulk mandatory course assignment, branch compliance rankings, and overdue reminders.
- **Trainer** — Course studio, module & lesson builder, PDF/video file uploads, learner submission tracker, AI Quiz Generator, and mandatory human approval workflow for AI draft questions.
- **Branch Manager** — Strictly branch-isolated operations command view, employee roster, pending mandatory tracker, targeted reminders, and CSV branch report export.
- **Employee** — Personalized learner hub, assigned courses, PDF/video/article player, timed online assessments, instant scoring, printable/downloadable certificates, AI Skill Gap insights, and grounded AI Learning Assistant.

### AI-Powered Capabilities (Modular + Grounded Demo Mode)
- **AI Learning Assistant** — Answers grounded strictly in the user's authorized course materials with source citations; refuses requests for real KYC, AML, fraud, or lending decisions.
- **AI Quiz Generator** — Generates draft MCQs from actual course lessons saved strictly as `DRAFT` until approved by a human Trainer.
- **AI Skill Gap Analysis** — Identifies overdue modules and below-threshold scores to prioritize remediation.
- **AI Learning Recommendations** — Suggests remediation and next-skill courses tailored to learning history.

---

## Technology Stack
- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS 3, React Router 6, Lucide React, Recharts, Axios
- **Backend:** Node.js, Express 4, TypeScript, Zod Validation, Helmet, Rate Limiting, JWT Sessions, bcryptjs, Multer
- **Database:** PostgreSQL 16, Prisma ORM 5
- **Testing:** Vitest, Supertest
- **Containers:** Docker & Docker Compose (Multi-stage builds + Nginx)

---

## Demo Login Credentials

All synthetic seeded demo accounts share the password: **`Password@123`**

| Role | Name | Email | Scope |
|------|------|-------|-------|
| **Super Admin** | Aarav Mehta | `superadmin@banksmart.demo` | Platform-wide Governance |
| **Bank Admin** | Priya Nair | `bankadmin@banksmart.demo` | Workforce & Compliance |
| **Trainer** | Rohan Kulkarni | `trainer@banksmart.demo` | Courses, Quizzes & AI Drafts |
| **Branch Manager** | Sneha Reddy | `manager@banksmart.demo` | Tech Corridor Branch (`BLR-002`) only |
| **Employee** | Karthik Sharma | `employee@banksmart.demo` | Assigned Learning & AI Assistant |

You can also use the **One-Click Role Demo Login** buttons right on the login screen.

---

## Quick Start (Option A: Docker Compose — Recommended)

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL, Backend, and Frontend:
   ```bash
   docker compose up --build -d
   ```
   The backend container automatically pushes the Prisma schema and seeds the demo database on first boot.
3. Open the app:
   - Frontend: `http://localhost:5173`
   - Backend API Health: `http://localhost:4000/api/health`

---

## Quick Start (Option B: Local Development)

1. Ensure PostgreSQL is running (or start just Postgres via `docker compose up -d postgres`).
2. Copy `.env.example` to `.env` and verify `DATABASE_URL`.
3. Install dependencies:
   ```bash
   npm run install:all
   ```
4. Generate Prisma client, push schema, and seed synthetic demo data:
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```
5. Run both Backend (`:4000`) and Frontend (`:5173`):
   ```bash
   npm run dev
   ```

---

## Scripts
- `npm run dev` — Run backend and frontend concurrently
- `npm run build` — Production TypeScript build (backend) + Vite bundle (frontend)
- `npm run typecheck` — Strict TypeScript checks across backend & frontend
- `npm test` — Run Vitest + Supertest security, RBAC, branch-isolation, assessment & AI test suites
- `npm run db:generate` / `db:push` / `db:migrate` / `db:seed` — Prisma database workflow

---

## Security Highlights
- Password hashing via `bcryptjs`
- Revocable JWT sessions stored in `UserSession` (true logout + deactivation invalidation)
- Login rate limiting (`express-rate-limit`) & HTTP hardening (`helmet`)
- Strict Zod validation on request payloads
- Role-Based Access Control (RBAC) + Branch Manager isolation (`resolveBranchScope`)
- Employee-only self access to enrollments, progress, and certificates
- Assessment answer integrity (`correctIndex` hidden from learners until graded)
- Audit trail logging & CSV formula-injection escaping
- Zero API keys or secrets exposed in frontend code

---

## Documentation
- [Project Overview](docs/PROJECT_OVERVIEW.md)
- [Database Design](docs/DATABASE_DESIGN.md)
- [API Documentation](docs/API_DOCUMENTATION.md)

## Development & Contribution Guidelines

### Project Structure
- `frontend/` - React frontend application
- `backend/` - Backend API services
- `database/` - Database configuration and resources
- `docs/` - Project documentation
- `tests/` - Application test files

### Git Workflow
1. Create a feature branch from master.
2. Make focused code or documentation changes.
3. Review changes before committing.
4. Use meaningful commit messages.
5. Push the feature branch to GitHub.
6. Create a Pull Request for review.
7. Merge approved changes into master.

### Pull Request Checklist
- [ ] Changes are related to the PR description.
- [ ] Existing functionality is preserved.
- [ ] No real customer data or credentials are included.
- [ ] Relevant tests are completed.
- [ ] Documentation is updated when necessary.


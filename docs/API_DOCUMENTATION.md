# BankSmart LMS — API Documentation

Base URL: `http://localhost:4000/api`  
Authentication: `Authorization: Bearer <JWT>` (except `/health`, `/auth/login`, `/auth/demo-accounts`).

## Authentication
- `GET /api/health` — API health status.
- `GET /api/auth/demo-accounts` — Public synthetic demo role metadata (no passwords/tokens).
- `POST /api/auth/login` — Rate-limited login returning JWT + sanitized user profile + creates `UserSession`.
- `POST /api/auth/logout` — Revokes active session token JTI.
- `GET /api/auth/me` — Returns current authenticated user with role & permissions.

## Users & Organization
- `GET /api/users` — List users (search/role/branch/status filters). **Branch Manager restricted to own branch.**
- `GET /api/users/:id` — User detail. **Employees restricted to self; Branch Managers to own branch.**
- `POST /api/users` — Create user (`SUPER_ADMIN`, `BANK_ADMIN`).
- `PUT /api/users/:id` — Update/deactivate user (revokes sessions on deactivation).
- `GET /api/branches` / `POST /api/branches` / `PUT /api/branches/:id` — Branch CRUD (scoped for Branch Managers).
- `GET /api/branches/departments` / `POST /api/branches/departments` — Department CRUD.
- `GET /api/roles` / `PUT /api/roles/:id/permissions` — RBAC permissions matrix (`SUPER_ADMIN` write).

## Courses, Enrollments & Progress
- `GET /api/courses/categories` — Lists the 8 banking course categories.
- `GET /api/courses` — Searchable/filterable catalog.
- `GET /api/courses/:id` — Course curriculum, user enrollment, lesson progress, certificates & draft AI count.
- `POST /api/courses` / `PUT /api/courses/:id` — Course authoring (`SUPER_ADMIN`, `BANK_ADMIN`, `TRAINER`).
- `POST /api/courses/:id/modules` — Add module.
- `POST /api/courses/modules/:moduleId/lessons` — Add lesson.
- `POST /api/courses/upload` — Upload learning material (validated extensions & size).
- `GET /api/enrollments/my` — Current learner's enrollments.
- `GET /api/enrollments` — Organization or branch-scoped enrollments.
- `POST /api/enrollments/self-enroll` — Employee self-enrollment.
- `POST /api/enrollments/assign` — Bulk assign course by branch/dept/users with notifications.
- `POST /api/progress/lessons/:lessonId` — Toggle lesson completion & recalculate course progress.

## Assessments & Certificates
- `GET /api/assessments/:id` — Fetch quiz (hides `correctIndex` & `explanation` from learners).
- `POST /api/assessments/:id/questions` — Trainer adds question.
- `PATCH /api/assessments/questions/:questionId/status` — Approve/Reject AI-generated draft question.
- `POST /api/assessments/:id/submit` — Automatic grading, pass evaluation, updates enrollment, issues certificate on pass.
- `GET /api/assessments/submissions/recent` — Recent learner submissions (branch-scoped for Branch Managers).
- `GET /api/certificates` / `GET /api/certificates/:id` — Scoped certificates access.

## Analytics, Notifications, Audit & Settings
- `GET /api/analytics/dashboard` — Role-specific KPIs, charts, compliance breakdown.
- `GET /api/analytics/export/compliance` — CSV compliance report download (formula-injection safe).
- `GET /api/notifications` / `PATCH /api/notifications/:id/read` / `PATCH /api/notifications/read-all`.
- `POST /api/notifications/send` — Targeted or overdue-only reminders (branch-isolated for Branch Managers).
- `GET /api/audit` — Searchable audit logs (`SUPER_ADMIN`, `BANK_ADMIN`).
- `GET /api/settings` / `PUT /api/settings` — Platform settings (`SUPER_ADMIN` write).

## AI Endpoints
- `GET /api/ai/status` — Active AI provider (`demo` or `openai`) and safety flags.
- `POST /api/ai/assistant` — Source-cited answers restricted to authorized courses; refuses real banking decisions.
- `GET /api/ai/history` — Current user's AI chat history.
- `POST /api/ai/generate-quiz` — Generates draft MCQs saved strictly as `DRAFT` pending human approval (`TRAINER`/Admin).
- `GET /api/ai/skill-gaps` — Analyzes progress & quiz scores to surface gaps and course recommendations.

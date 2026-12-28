# BankSmart LMS — Database Design

Database: **PostgreSQL 16** managed via **Prisma ORM** (`database/schema.prisma`).

## Entity Summary (20 Models)
| Model | Purpose | Key Constraints / Indexes |
|-------|---------|---------------------------|
| `Role` | 5 system roles (`SUPER_ADMIN`, `BANK_ADMIN`, `TRAINER`, `BRANCH_MANAGER`, `EMPLOYEE`) | `name` unique |
| `Permission` | Fine-grained RBAC capability codes | `code` unique, indexed on `module` |
| `RolePermission` | Join table mapping roles to permissions | `@@unique([roleId, permissionId])` |
| `Branch` | Bank branch hierarchy & region metadata | `code` unique, indexed on `region`, `isActive` |
| `Department` | Organizational departments optionally linked to branches | `code` unique, indexed on `branchId` |
| `User` | Staff accounts with bcrypt password hashes | `employeeCode` & `email` unique, indexed on `roleId`, `branchId`, `departmentId` |
| `UserSession` | Active JWT session tracking for revocation & expiry | `tokenJti` unique, indexed on `userId`, `expiresAt` |
| `Course` | Banking & compliance courses across 8 enum categories | `code` unique, indexed on `category`, `status`, `isMandatory` |
| `CourseModule` | Ordered modules within a course | `@@unique([courseId, orderIndex])` |
| `Lesson` | Learning units (`PDF`, `VIDEO`, `ARTICLE`, `DOCUMENT`) | `@@unique([moduleId, orderIndex])` |
| `Enrollment` | User course assignments, due dates, progress, status | `@@unique([userId, courseId])`, indexed on `status`, `dueDate` |
| `LessonProgress` | Per-lesson completion, watch time, notes | `@@unique([userId, lessonId])` |
| `Assessment` | Online quiz settings per course | indexed on `courseId`, `isPublished` |
| `Question` | MCQ items with `DRAFT`/`APPROVED`/`REJECTED` workflow | indexed on `assessmentId`, `status` |
| `Submission` | Attempted quizzes with score, answers JSON, pass flag | indexed on `assessmentId`, `userId`, `passed`, `submittedAt` |
| `Certificate` | Auto-issued certificates upon passing | `certificateNumber` & `verificationCode` unique, `@@unique([userId, courseId])` |
| `Notification` | User inbox alerts & compliance reminders | indexed on `[userId, isRead]`, `createdAt` |
| `AuditLog` | Immutable trail of critical security/admin actions | indexed on `actorId`, `entityType`, `action`, `createdAt` |
| `AIInteraction` | Logged AI assistant chats, quiz generations & providers | indexed on `userId`, `courseId`, `interactionType` |
| `PlatformSetting` | Key-value global governance configuration | `key` unique |

## Seeding (`database/seed.ts`)
Seeds all 17 permissions, 5 roles, 4 branches, 6 departments, 15 synthetic users (5 primary demo logins + branch staff), 8 published courses covering all 8 required banking categories, modules, lessons, assessments, approved questions, 2 AI-generated `DRAFT` questions awaiting review, enrollments (including completed & overdue), submissions, certificates, notifications, audit logs, AI history, and platform settings.

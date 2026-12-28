# BankSmart LMS — Project Overview

**Full Name:** Intelligent Banking Learning & Compliance Management System

## 1. Purpose
BankSmart LMS is an independent, full-stack enterprise banking training platform designed for a single bank. It centralizes mandatory compliance education, banking operations courses, assessments, certificates, analytics, and grounded AI learning assistance.

> **Synthetic Demo Notice:** All users, branches, courses, materials, scores, and certificates are synthetic demo data. No real customer information, banking credentials, or financial transactions are processed.

## 2. Five Role-Based Portals
1. **Super Admin (`SUPER_ADMIN`)** — Platform governance console, admins, branches, departments, RBAC permission matrix, security audit logs, and global settings.
2. **Bank Admin (`BANK_ADMIN`)** — Workforce lifecycle management, KYC & AML mandatory compliance monitoring, bulk course assignments, branch-wise reporting, and automated overdue reminders.
3. **Trainer (`TRAINER`)** — Course authoring studio, module/lesson management, file uploads (PDF/video/reference), learner assessment tracking, AI Quiz Generator, and mandatory human approval of AI draft MCQs.
4. **Branch Manager (`BRANCH_MANAGER`)** — Strictly branch-isolated operations command view for assigned branch staff, pending mandatory tracker, CSV branch export, and targeted reminders.
5. **Employee (`EMPLOYEE`)** — Personalized learning hub with assigned courses, PDF/video/article player, timed online assessments, instant auto-scoring, printable certificates, AI Skill Gap insights, and grounded AI Learning Assistant.

## 3. Eight Core Banking Course Categories
1. Banking Operations (`BNK-OPS-101`)
2. KYC Awareness (`KYC-AWR-201`)
3. AML Awareness (`AML-AWR-202`)
4. Cybersecurity Awareness (`CYB-SEC-301`)
5. Customer Service (`CX-SRV-104`)
6. Loan and Deposit Fundamentals (`LND-DEP-205`)
7. Regulatory and Compliance Training (`REG-CMP-302`)
8. Data Privacy and Information Security (`DPR-INF-303`)

## 4. AI Architecture & Safety Boundaries
- Modular provider abstraction inside `backend/src/modules/ai/aiService.ts`.
- Runs cleanly in **Grounded Demo Mode** when `OPENAI_API_KEY` is not set; optionally calls OpenAI server-side when configured (never exposing keys to frontend).
- AI Assistant strictly retrieves from the authenticated user's authorized courses and cites exact course, module, and lesson sources.
- Refuses requests asking for real KYC, AML, fraud, lending, or customer account decisions.
- AI Quiz Generator persists questions strictly as `DRAFT`; trainers must explicitly approve before learners see them.

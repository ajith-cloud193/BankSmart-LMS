import { Router } from 'express';
import { authRouter } from '../modules/auth/auth.routes';
import { usersRouter } from '../modules/users/users.routes';
import { branchesRouter } from '../modules/branches/branches.routes';
import { rolesRouter } from '../modules/roles/roles.routes';
import { coursesRouter } from '../modules/courses/courses.routes';
import { enrollmentsRouter } from '../modules/enrollments/enrollments.routes';
import { progressRouter } from '../modules/progress/progress.routes';
import { assessmentsRouter } from '../modules/assessments/assessments.routes';
import { certificatesRouter } from '../modules/certificates/certificates.routes';
import { notificationsRouter } from '../modules/notifications/notifications.routes';
import { analyticsRouter } from '../modules/analytics/analytics.routes';
import { auditRouter } from '../modules/audit/audit.routes';
import { settingsRouter } from '../modules/settings/settings.routes';
import { aiRouter } from '../modules/ai/ai.routes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'BankSmart LMS API', timestamp: new Date().toISOString() });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/branches', branchesRouter);
apiRouter.use('/roles', rolesRouter);
apiRouter.use('/courses', coursesRouter);
apiRouter.use('/enrollments', enrollmentsRouter);
apiRouter.use('/progress', progressRouter);
apiRouter.use('/assessments', assessmentsRouter);
apiRouter.use('/certificates', certificatesRouter);
apiRouter.use('/notifications', notificationsRouter);
apiRouter.use('/analytics', analyticsRouter);
apiRouter.use('/audit', auditRouter);
apiRouter.use('/settings', settingsRouter);
apiRouter.use('/ai', aiRouter);

import { Router } from 'express';
import { EnrollmentStatus, RoleName } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requireRoles, resolveBranchScope } from '../../middleware/rbac';
import { toCsv } from '../../utils/csv';

export const analyticsRouter = Router();
analyticsRouter.use(authenticate);

// Unified role-tailored dashboard KPIs endpoint
analyticsRouter.get('/dashboard', async (req, res, next) => {
  try {
    const role = req.user!.role;
    const branchId = req.user!.branchId;

    if (role === RoleName.EMPLOYEE) {
      const [enrollments, certificates, submissions, unreadNotifications] = await Promise.all([
        prisma.enrollment.findMany({
          where: { userId: req.user!.id },
          include: {
            course: {
              select: {
                id: true, code: true, title: true, category: true, isMandatory: true, durationMinutes: true, thumbnailColor: true,
                assessments: { select: { id: true } },
              },
            },
          },
          orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
        }),
        prisma.certificate.findMany({
          where: { userId: req.user!.id },
          include: { course: { select: { code: true, title: true } } },
          orderBy: { issuedAt: 'desc' },
        }),
        prisma.submission.findMany({
          where: { userId: req.user!.id },
          include: { assessment: { select: { title: true, course: { select: { code: true, title: true, category: true } } } } },
          orderBy: { submittedAt: 'desc' },
          take: 10,
        }),
        prisma.notification.count({ where: { userId: req.user!.id, isRead: false } }),
      ]);

      const completed = enrollments.filter((e) => e.status === EnrollmentStatus.COMPLETED).length;
      const overdue = enrollments.filter((e) => e.status === EnrollmentStatus.OVERDUE).length;
      const inProgress = enrollments.filter((e) => e.status === EnrollmentStatus.IN_PROGRESS).length;
      const avgProgress = enrollments.length > 0 ? Math.round(enrollments.reduce((s, e) => s + e.progressPercent, 0) / enrollments.length) : 0;
      const avgScore = submissions.length > 0 ? Math.round(submissions.reduce((s, x) => s + x.score, 0) / submissions.length) : 0;

      return res.json({
        role,
        summary: {
          assignedCourses: enrollments.length,
          completedCourses: completed,
          inProgressCourses: inProgress,
          overdueCourses: overdue,
          certificatesEarned: certificates.length,
          avgProgress,
          avgAssessmentScore: avgScore,
          unreadNotifications,
        },
        enrollments,
        certificates,
        recentSubmissions: submissions,
      });
    }

    // Scoped branch filter for Branch Manager
    const scopedBranchId = role === RoleName.BRANCH_MANAGER ? branchId || undefined : undefined;
    const userWhere = scopedBranchId ? { branchId: scopedBranchId } : {};
    const enrollWhere = scopedBranchId ? { user: { branchId: scopedBranchId } } : {};

    const [
      totalUsers,
      activeEmployees,
      totalBranches,
      totalCourses,
      publishedCourses,
      enrollments,
      certificatesCount,
      submissions,
      draftQuestionsCount,
      recentAuditLogs,
      branches,
    ] = await Promise.all([
      prisma.user.count({ where: userWhere }),
      prisma.user.count({ where: { ...userWhere, isActive: true, role: { name: RoleName.EMPLOYEE } } }),
      prisma.branch.count({ where: scopedBranchId ? { id: scopedBranchId } : {} }),
      prisma.course.count(),
      prisma.course.count({ where: { status: 'PUBLISHED' } }),
      prisma.enrollment.findMany({
        where: enrollWhere,
        include: {
          course: { select: { id: true, code: true, title: true, category: true, isMandatory: true } },
          user: { select: { id: true, fullName: true, employeeCode: true, branchId: true, branch: { select: { id: true, name: true, code: true } } } },
        },
      }),
      prisma.certificate.count({ where: scopedBranchId ? { user: { branchId: scopedBranchId } } : {} }),
      prisma.submission.findMany({
        where: scopedBranchId ? { user: { branchId: scopedBranchId } } : {},
        include: { assessment: { select: { course: { select: { category: true, code: true, title: true } } } } },
      }),
      prisma.question.count({ where: { status: 'DRAFT' } }),
      role === RoleName.SUPER_ADMIN || role === RoleName.BANK_ADMIN
        ? prisma.auditLog.findMany({
            include: { actor: { select: { fullName: true, role: { select: { displayName: true } } } } },
            orderBy: { createdAt: 'desc' },
            take: 8,
          })
        : Promise.resolve([]),
      prisma.branch.findMany({
        where: scopedBranchId ? { id: scopedBranchId } : {},
        select: { id: true, code: true, name: true, city: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const completed = enrollments.filter((e) => e.status === EnrollmentStatus.COMPLETED).length;
    const overdue = enrollments.filter((e) => e.status === EnrollmentStatus.OVERDUE).length;
    const inProgress = enrollments.filter((e) => e.status === EnrollmentStatus.IN_PROGRESS).length;
    const complianceRate = enrollments.length > 0 ? Math.round((completed / enrollments.length) * 100) : 0;
    const avgScore = submissions.length > 0 ? Math.round(submissions.reduce((s, x) => s + x.score, 0) / submissions.length) : 0;
    const passRate = submissions.length > 0 ? Math.round((submissions.filter((s) => s.passed).length / submissions.length) * 100) : 0;

    // Branch-wise compliance breakdown
    const branchMetrics = branches.map((b) => {
      const bEnroll = enrollments.filter((e) => e.user.branchId === b.id);
      const bDone = bEnroll.filter((e) => e.status === EnrollmentStatus.COMPLETED).length;
      const bOverdue = bEnroll.filter((e) => e.status === EnrollmentStatus.OVERDUE).length;
      return {
        branchId: b.id,
        branchCode: b.code,
        branchName: b.name,
        city: b.city,
        totalEnrollments: bEnroll.length,
        completed: bDone,
        overdue: bOverdue,
        complianceRate: bEnroll.length > 0 ? Math.round((bDone / bEnroll.length) * 100) : 0,
      };
    });

    // Category compliance breakdown (highlights KYC & AML!)
    const categoryBuckets = new Map<string, { total: number; completed: number; overdue: number }>();
    for (const e of enrollments) {
      const cat = e.course.category;
      const bucket = categoryBuckets.get(cat) ?? { total: 0, completed: 0, overdue: 0 };
      bucket.total++;
      if (e.status === EnrollmentStatus.COMPLETED) bucket.completed++;
      if (e.status === EnrollmentStatus.OVERDUE) bucket.overdue++;
      categoryBuckets.set(cat, bucket);
    }
    const categoryMetrics = Array.from(categoryBuckets.entries()).map(([category, v]) => ({
      category,
      label: category.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()).replace('Kyc', 'KYC').replace('Aml', 'AML').replace('Infosec', 'InfoSec'),
      total: v.total,
      completed: v.completed,
      overdue: v.overdue,
      completionRate: v.total > 0 ? Math.round((v.completed / v.total) * 100) : 0,
    }));

    // Trainer-specific course roster summary
    let trainerCourses: any[] = [];
    if (role === RoleName.TRAINER || role === RoleName.SUPER_ADMIN || role === RoleName.BANK_ADMIN) {
      trainerCourses = await prisma.course.findMany({
        select: {
          id: true,
          code: true,
          title: true,
          category: true,
          status: true,
          isMandatory: true,
          _count: { select: { enrollments: true, certificates: true, modules: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 10,
      });
    }

    // Overdue employees list (for Branch Manager / Bank Admin quick action)
    const overdueEnrollments = enrollments
      .filter((e) => e.status === EnrollmentStatus.OVERDUE)
      .slice(0, 12)
      .map((e) => ({
        id: e.id,
        userId: e.user.id,
        employeeName: e.user.fullName,
        employeeCode: e.user.employeeCode,
        branchName: e.user.branch?.name ?? '—',
        courseId: e.course.id,
        courseCode: e.course.code,
        courseTitle: e.course.title,
        progressPercent: e.progressPercent,
        dueDate: e.dueDate,
      }));

    res.json({
      role,
      summary: {
        totalUsers,
        activeEmployees,
        totalBranches,
        totalCourses,
        publishedCourses,
        totalEnrollments: enrollments.length,
        completedEnrollments: completed,
        inProgressEnrollments: inProgress,
        overdueEnrollments: overdue,
        complianceRate,
        certificatesIssued: certificatesCount,
        avgAssessmentScore: avgScore,
        assessmentPassRate: passRate,
        draftQuestionsPending: draftQuestionsCount,
      },
      branchMetrics,
      categoryMetrics,
      recentAuditLogs,
      trainerCourses,
      overdueEnrollments,
      statusDistribution: [
        { name: 'Completed', value: completed, color: '#0d9488' },
        { name: 'In Progress', value: inProgress, color: '#2563eb' },
        { name: 'Assigned', value: enrollments.length - completed - inProgress - overdue, color: '#64748b' },
        { name: 'Overdue', value: overdue, color: '#dc2626' },
      ],
    });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get(
  '/export/compliance',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.BRANCH_MANAGER, RoleName.TRAINER),
  async (req, res, next) => {
    try {
      const scopedBranchId = resolveBranchScope(req, req.query.branchId ? String(req.query.branchId) : undefined);
      const enrollments = await prisma.enrollment.findMany({
        where: scopedBranchId ? { user: { branchId: scopedBranchId } } : {},
        include: {
          user: { select: { employeeCode: true, fullName: true, email: true, branch: { select: { code: true, name: true } }, department: { select: { name: true } } } },
          course: { select: { code: true, title: true, category: true, isMandatory: true } },
        },
        orderBy: [{ status: 'asc' }],
      });

      const csv = toCsv(
        ['EmployeeCode', 'EmployeeName', 'Branch', 'Department', 'CourseCode', 'CourseTitle', 'Category', 'Mandatory', 'Status', 'ProgressPercent', 'DueDate'],
        enrollments.map((e) => ({
          EmployeeCode: e.user.employeeCode,
          EmployeeName: e.user.fullName,
          Branch: e.user.branch?.name ?? 'N/A',
          Department: e.user.department?.name ?? 'N/A',
          CourseCode: e.course.code,
          CourseTitle: e.course.title,
          Category: e.course.category,
          Mandatory: e.isMandatory ? 'Yes' : 'No',
          Status: e.status,
          ProgressPercent: `${e.progressPercent}%`,
          DueDate: e.dueDate ? e.dueDate.toISOString().slice(0, 10) : '',
        }))
      );

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="banksmart-compliance-report.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  }
);

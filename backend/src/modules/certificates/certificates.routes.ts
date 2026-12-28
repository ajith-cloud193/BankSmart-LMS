import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { forbidden, notFound } from '../../utils/errors';

export const certificatesRouter = Router();
certificatesRouter.use(authenticate);

certificatesRouter.get('/', async (req, res, next) => {
  try {
    const where: any = {};
    if (req.user!.role === RoleName.EMPLOYEE) {
      where.userId = req.user!.id;
    } else if (req.user!.role === RoleName.BRANCH_MANAGER && req.user!.branchId) {
      where.user = { branchId: req.user!.branchId };
    }

    const certificates = await prisma.certificate.findMany({
      where,
      include: {
        user: { select: { id: true, fullName: true, employeeCode: true, jobTitle: true, branch: { select: { name: true, code: true } } } },
        course: { select: { id: true, code: true, title: true, category: true, complianceTag: true } },
      },
      orderBy: { issuedAt: 'desc' },
    });

    res.json({ certificates });
  } catch (err) {
    next(err);
  }
});

certificatesRouter.get('/:id', async (req, res, next) => {
  try {
    const cert = await prisma.certificate.findUnique({
      where: { id: req.params.id },
      include: {
        user: { select: { id: true, fullName: true, employeeCode: true, jobTitle: true, branchId: true, branch: { select: { name: true, code: true } } } },
        course: { select: { id: true, code: true, title: true, category: true, complianceTag: true, durationMinutes: true } },
      },
    });
    if (!cert) throw notFound('Certificate not found');

    if (req.user!.role === RoleName.EMPLOYEE && cert.userId !== req.user!.id) {
      throw forbidden('Employees may only access their own certificates');
    }
    if (req.user!.role === RoleName.BRANCH_MANAGER && cert.user.branchId !== req.user!.branchId) {
      throw forbidden('Branch Managers may only access certificates for their branch');
    }

    res.json({ certificate: cert });
  } catch (err) {
    next(err);
  }
});

import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requireRoles } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAudit } from '../../middleware/audit';

export const settingsRouter = Router();
settingsRouter.use(authenticate);

settingsRouter.get('/', requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN), async (_req, res, next) => {
  try {
    const settings = await prisma.platformSetting.findMany({ orderBy: [{ category: 'asc' }, { key: 'asc' }] });
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

const updateSettingsSchema = z.object({
  settings: z.array(z.object({ key: z.string(), value: z.string().max(500) })),
});

settingsRouter.put(
  '/',
  requireRoles(RoleName.SUPER_ADMIN),
  validateBody(updateSettingsSchema),
  async (req, res, next) => {
    try {
      for (const s of req.body.settings) {
        await prisma.platformSetting.upsert({
          where: { key: s.key },
          update: { value: s.value },
          create: { key: s.key, value: s.value, category: 'general' },
        });
      }
      await recordAudit({
        actorId: req.user!.id,
        action: 'SETTINGS_UPDATED',
        entityType: 'PlatformSetting',
        summary: `Updated ${req.body.settings.length} platform setting(s)`,
        metadata: { keys: req.body.settings.map((x: { key: string }) => x.key) },
        ipAddress: req.ip,
      });
      const updated = await prisma.platformSetting.findMany({ orderBy: [{ category: 'asc' }, { key: 'asc' }] });
      res.json({ settings: updated });
    } catch (err) {
      next(err);
    }
  }
);

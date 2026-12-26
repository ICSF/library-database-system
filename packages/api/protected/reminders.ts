import { prisma, Prisma } from '@library/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { protectedProcedure, rethrowDbError, router } from '../context.js';

const reminderSettingsUpdateInput = z.object({
  autoemail: z.boolean(),
  pre_overdue_days: z.number().int().min(1),
  overdue_interval_days: z.number().int().min(1),
});

const reminderSettingsSelect = {
  autoemail: true,
  pre_overdue_days: true,
  overdue_interval_days: true,
} as const;

export const remindersRouter = router({
  reminderSettingsGet: protectedProcedure.query(async () => {
    try {
      const settings = await prisma.reminder_settings.findFirst({
        where: { singleton: true },
        select: reminderSettingsSelect,
      });

      if (!settings) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Reminder settings are not configured.',
        });
      }

      return settings;
    } catch (err) {
      if (err instanceof TRPCError) throw err;
      rethrowDbError(
        err,
        'reminderSettingsGet',
        'Failed to load reminder settings.',
      );
    }
  }),

  reminderSettingsUpdate: protectedProcedure
    .input(reminderSettingsUpdateInput)
    .mutation(async ({ input }) => {
      try {
        return await prisma.reminder_settings.update({
          where: { singleton: true },
          data: input,
          select: reminderSettingsSelect,
        });
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2025'
        ) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Reminder settings are not configured.',
          });
        }
        rethrowDbError(
          err,
          'reminderSettingsUpdate',
          'Failed to update reminder settings.',
        );
      }
    }),
});

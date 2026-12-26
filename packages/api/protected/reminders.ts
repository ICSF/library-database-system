import { prisma, Prisma } from '@library/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { protectedProcedure, rethrowDbError, router } from '../context.js';

const memberAutoEmailInput = z.object({
  member_id: z.uuid(),
  autoemail: z.boolean(),
});

const reminderSettingsUpdateInput = z.object({
  autoemail: z.boolean(),
  pre_overdue_days: z.number().int().min(1),
  overdue_interval_days: z.number().int().min(1),
  members: z.array(memberAutoEmailInput).optional(),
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
        return await prisma.$transaction(async (tx) => {
          const existing = await tx.reminder_settings.findFirst({
            where: { singleton: true },
            select: { autoemail: true },
          });

          if (!existing) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Reminder settings are not configured.',
            });
          }

          const settings = await tx.reminder_settings.update({
            where: { singleton: true },
            data: {
              autoemail: input.autoemail,
              pre_overdue_days: input.pre_overdue_days,
              overdue_interval_days: input.overdue_interval_days,
            },
            select: reminderSettingsSelect,
          });

          if (input.autoemail !== existing.autoemail) {
            await tx.members.updateMany({
              data: { autoemail: input.autoemail },
            });
          }

          if (input.members?.length) {
            const enabledIds = input.members
              .filter((member) => member.autoemail)
              .map((member) => member.member_id);
            const disabledIds = input.members
              .filter((member) => !member.autoemail)
              .map((member) => member.member_id);

            if (enabledIds.length > 0) {
              await tx.members.updateMany({
                where: { member_id: { in: enabledIds } },
                data: { autoemail: true },
              });
            }
            if (disabledIds.length > 0) {
              await tx.members.updateMany({
                where: { member_id: { in: disabledIds } },
                data: { autoemail: false },
              });
            }
          }

          return settings;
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

import { prisma, type Prisma } from '@library/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { protectedProcedure, rethrowDbError, router } from '../context.js';

const NON_REMINDER_TEMPLATE_NAMES = new Set(['signature']);

const memberAutoEmailInput = z.object({
  member_id: z.uuid(),
  autoemail: z.boolean(),
});

const reminderTemplateSelectionsInput = z.object({
  pre_overdue_template: z.string().trim().min(1).nullable(),
  overdue_1_template: z.string().trim().min(1).nullable(),
  overdue_2_template: z.string().trim().min(1).nullable(),
  overdue_more_template: z.string().trim().min(1).nullable(),
});

const reminderSettingsUpdateInput = reminderTemplateSelectionsInput.extend({
  autoemail: z.boolean(),
  pre_overdue_days: z.number().int().min(1),
  overdue_interval_days: z.number().int().min(1),
  members: z.array(memberAutoEmailInput).optional(),
});

const reminderSettingsSelect = {
  autoemail: true,
  pre_overdue_days: true,
  overdue_interval_days: true,
  pre_overdue_template: true,
  overdue_1_template: true,
  overdue_2_template: true,
  overdue_more_template: true,
} as const;

type ReminderKind = 'pre_overdue' | 'overdue';

type ReminderRow = {
  loan_id: string;
  title: string;
  member_name: string;
  member_email: string;
  due_at: string;
  days_until_due: number;
  notes: string | null;
  kind: ReminderKind;
  occurrence: number;
};

type PendingReminderRow = ReminderRow & {
  automatic: boolean;
};

function throwSettingsNotConfigured(): never {
  throw new TRPCError({
    code: 'NOT_FOUND',
    message: 'Reminder settings are not configured.',
  });
}

async function validateTemplateSelections(
  tx: Prisma.TransactionClient,
  templateSelections: Array<string | null>,
  requireAll: boolean,
): Promise<void> {
  if (requireAll && templateSelections.some((name) => !name)) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message:
        'Select an email template for every reminder type before enabling autoemail.',
    });
  }

  const selectedTemplateNames = [
    ...new Set(
      templateSelections.filter((name): name is string => name !== null),
    ),
  ];

  const unavailableTemplateName = selectedTemplateNames.find((name) =>
    NON_REMINDER_TEMPLATE_NAMES.has(name),
  );
  if (unavailableTemplateName) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: `The "${unavailableTemplateName}" template cannot be used for reminder emails.`,
    });
  }

  if (selectedTemplateNames.length > 0) {
    const existingTemplates = await tx.email_templates.findMany({
      where: { name: { in: selectedTemplateNames } },
      select: { name: true },
    });

    if (existingTemplates.length !== selectedTemplateNames.length) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'One or more selected email templates do not exist.',
      });
    }
  }
}

function todayInLondon(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const part = (type: string) =>
    parts.find((value) => value.type === type)?.value ?? '';

  return `${part('year')}-${part('month')}-${part('day')}`;
}

function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function differenceInDays(from: string, to: string): number {
  const [fromYear, fromMonth, fromDay] = from.split('-').map(Number);
  const [toYear, toMonth, toDay] = to.split('-').map(Number);
  return (
    (Date.UTC(toYear, toMonth - 1, toDay) -
      Date.UTC(fromYear, fromMonth - 1, fromDay)) /
    (24 * 60 * 60 * 1000)
  );
}

function compareReminderRows(
  a: Pick<ReminderRow, 'kind' | 'due_at'>,
  b: Pick<ReminderRow, 'kind' | 'due_at'>,
): number {
  if (a.kind !== b.kind) {
    return a.kind === 'overdue' ? -1 : 1;
  }
  return a.due_at.localeCompare(b.due_at);
}

async function loadOpenLoansWithSentReminders() {
  return prisma.loans.findMany({
    where: { returned_at: null },
    select: {
      loan_id: true,
      due_at: true,
      notes: true,
      items: { select: { title: true } },
      members: {
        select: {
          first_name: true,
          last_name: true,
          email: true,
          autoemail: true,
        },
      },
      loan_reminders: {
        where: { status: 'sent' },
        select: {
          due_at: true,
          kind: true,
          occurrence: true,
          sent_at: true,
        },
      },
    },
  });
}

async function loadReminderData() {
  const [settings, loans] = await Promise.all([
    prisma.reminder_settings.findFirst({
      where: { singleton: true },
      select: reminderSettingsSelect,
    }),
    loadOpenLoansWithSentReminders(),
  ]);

  if (!settings) {
    throwSettingsNotConfigured();
  }

  return { settings, loans, today: todayInLondon() };
}

type OpenReminderLoan = Awaited<
  ReturnType<typeof loadOpenLoansWithSentReminders>
>[number];

function describeLoan(loan: OpenReminderLoan, today: string) {
  const dueDate = toDateOnly(loan.due_at);
  const daysUntilDue = differenceInDays(today, dueDate);
  const currentDueReminders = loan.loan_reminders.filter(
    (reminder) => toDateOnly(reminder.due_at) === dueDate,
  );
  const base = {
    loan_id: loan.loan_id.toString(),
    title: loan.items.title,
    member_name: `${loan.members.first_name} ${loan.members.last_name}`,
    member_email: loan.members.email,
    due_at: loan.due_at.toISOString(),
    days_until_due: daysUntilDue,
    notes: loan.notes,
  };

  return { daysUntilDue, currentDueReminders, base };
}

function isReminderKind(kind: string): kind is ReminderKind {
  return kind === 'pre_overdue' || kind === 'overdue';
}

export const remindersRouter = router({
  reminderSettingsGet: protectedProcedure.query(async () => {
    try {
      const settings = await prisma.reminder_settings.findFirst({
        where: { singleton: true },
        select: reminderSettingsSelect,
      });

      if (!settings) {
        throwSettingsNotConfigured();
      }

      return settings;
    } catch (err) {
      rethrowDbError(
        err,
        'reminderSettingsGet',
        'Failed to load reminder settings.',
      );
    }
  }),

  reminderListPending: protectedProcedure.query(async () => {
    try {
      const { settings, loans, today } = await loadReminderData();
      const rows: PendingReminderRow[] = [];

      for (const loan of loans) {
        const { daysUntilDue, currentDueReminders, base } = describeLoan(
          loan,
          today,
        );
        const automatic = settings.autoemail && loan.members.autoemail;

        if (daysUntilDue >= 0 && daysUntilDue <= settings.pre_overdue_days) {
          const preOverdueSent = currentDueReminders.some(
            (reminder) => reminder.kind === 'pre_overdue',
          );

          if (!preOverdueSent) {
            rows.push({
              ...base,
              kind: 'pre_overdue',
              occurrence: 1,
              automatic,
            });
          }
        }

        if (daysUntilDue <= -1) {
          const daysOverdue = -daysUntilDue;
          const requiredOccurrence =
            Math.floor((daysOverdue - 1) / settings.overdue_interval_days) + 1;
          const latestSentOccurrence = currentDueReminders
            .filter((reminder) => reminder.kind === 'overdue')
            .reduce(
              (latest, reminder) => Math.max(latest, reminder.occurrence),
              0,
            );

          if (latestSentOccurrence < requiredOccurrence) {
            rows.push({
              ...base,
              kind: 'overdue',
              occurrence: requiredOccurrence,
              automatic,
            });
          }
        }
      }

      return rows.sort(compareReminderRows);
    } catch (err) {
      rethrowDbError(
        err,
        'reminderListPending',
        'Failed to load reminders to send.',
      );
    }
  }),

  reminderListSent: protectedProcedure.query(async () => {
    try {
      const { settings, loans, today } = await loadReminderData();
      const rows: ReminderRow[] = [];

      for (const loan of loans) {
        const { daysUntilDue, currentDueReminders, base } = describeLoan(
          loan,
          today,
        );

        if (daysUntilDue > settings.pre_overdue_days) {
          continue;
        }

        const latestSentReminder = currentDueReminders.sort((a, b) => {
          const timeDiff =
            (b.sent_at?.getTime() ?? 0) - (a.sent_at?.getTime() ?? 0);
          if (timeDiff !== 0) {
            return timeDiff;
          }
          return b.occurrence - a.occurrence;
        })[0];

        if (!latestSentReminder || !isReminderKind(latestSentReminder.kind)) {
          continue;
        }

        rows.push({
          ...base,
          kind: latestSentReminder.kind,
          occurrence: latestSentReminder.occurrence,
        });
      }

      return rows.sort(compareReminderRows);
    } catch (err) {
      rethrowDbError(err, 'reminderListSent', 'Failed to load sent reminders.');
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
            throwSettingsNotConfigured();
          }

          await validateTemplateSelections(
            tx,
            [
              input.pre_overdue_template,
              input.overdue_1_template,
              input.overdue_2_template,
              input.overdue_more_template,
            ],
            input.autoemail,
          );

          const { count } = await tx.reminder_settings.updateMany({
            where: { singleton: true },
            data: {
              autoemail: input.autoemail,
              pre_overdue_days: input.pre_overdue_days,
              overdue_interval_days: input.overdue_interval_days,
              pre_overdue_template: input.pre_overdue_template,
              overdue_1_template: input.overdue_1_template,
              overdue_2_template: input.overdue_2_template,
              overdue_more_template: input.overdue_more_template,
            },
          });

          if (count === 0) {
            throwSettingsNotConfigured();
          }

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

          return {
            autoemail: input.autoemail,
            pre_overdue_days: input.pre_overdue_days,
            overdue_interval_days: input.overdue_interval_days,
            pre_overdue_template: input.pre_overdue_template,
            overdue_1_template: input.overdue_1_template,
            overdue_2_template: input.overdue_2_template,
            overdue_more_template: input.overdue_more_template,
          };
        });
      } catch (err) {
        rethrowDbError(
          err,
          'reminderSettingsUpdate',
          'Failed to update reminder settings.',
        );
      }
    }),

  reminderTemplateAssignmentsUpdate: protectedProcedure
    .input(reminderTemplateSelectionsInput)
    .mutation(async ({ input }) => {
      try {
        return await prisma.$transaction(async (tx) => {
          const existing = await tx.reminder_settings.findFirst({
            where: { singleton: true },
            select: { autoemail: true },
          });

          if (!existing) {
            throwSettingsNotConfigured();
          }

          await validateTemplateSelections(
            tx,
            [
              input.pre_overdue_template,
              input.overdue_1_template,
              input.overdue_2_template,
              input.overdue_more_template,
            ],
            existing.autoemail,
          );

          const { count } = await tx.reminder_settings.updateMany({
            where: { singleton: true },
            data: {
              pre_overdue_template: input.pre_overdue_template,
              overdue_1_template: input.overdue_1_template,
              overdue_2_template: input.overdue_2_template,
              overdue_more_template: input.overdue_more_template,
            },
          });

          if (count === 0) {
            throwSettingsNotConfigured();
          }

          return {
            pre_overdue_template: input.pre_overdue_template,
            overdue_1_template: input.overdue_1_template,
            overdue_2_template: input.overdue_2_template,
            overdue_more_template: input.overdue_more_template,
          };
        });
      } catch (err) {
        rethrowDbError(
          err,
          'reminderTemplateAssignmentsUpdate',
          'Failed to update reminder template assignments.',
        );
      }
    }),
});

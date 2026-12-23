import { prisma, Prisma } from '@library/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { protectedProcedure, rethrowDbError, router } from '../context.js';
import { LOAN_LENGTH_DAYS, MAX_LOAN_DUE_MONTHS } from '../constants.js';
import { pagedSearchInput } from '../pagination.js';

const itemLoanStatusInput = z.object({
  item_id: z.number().int().positive(),
});

const loanCreateInput = z.object({
  item_id: z.number().int().positive(),
  member_id: z.uuid(),
  notes: z.string().trim().nullable(),
  // optional override for the default due date (YYYY-MM-DD, date-only)
  due_at: z.iso.date().optional(),
});

const loanManageInput = z.object({
  loan_id: z.string().trim().regex(/^\d+$/, 'Invalid loan id.'),
});

const loanRenewInput = loanManageInput.extend({
  due_at: z.iso.date().optional(),
});

const loanUpdateNotesInput = loanManageInput.extend({
  notes: z.string().trim().nullable(),
});

function addLoanLengthDays(date: Date): Date {
  const due = new Date(date);
  due.setDate(due.getDate() + LOAN_LENGTH_DAYS);
  return due;
}

function addMonthsUtc(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  const targetMonth = month + months;
  const lastDay = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, targetMonth, Math.min(day, lastDay)));
}

// Validates an explicit date-only due date against the allowed range
// (today through MAX_LOAN_DUE_MONTHS months from today).
function validateRequestedDueDate(requestedDueAt: string, now: Date): Date {
  const today = new Date(now);
  today.setUTCHours(0, 0, 0, 0);
  const maxDueAt = addMonthsUtc(today, MAX_LOAN_DUE_MONTHS);
  // z.iso.date() guarantees a valid YYYY-MM-DD date, parsed as UTC midnight
  const dueAt = new Date(requestedDueAt);

  if (dueAt < today) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Due date cannot be in the past.',
    });
  }

  if (dueAt > maxDueAt) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: `Due date cannot be more than ${MAX_LOAN_DUE_MONTHS} months from today.`,
    });
  }

  return dueAt;
}

function resolveDueDate(
  requestedDueAt: string | undefined,
  issuedAt: Date,
): Date {
  return requestedDueAt === undefined
    ? addLoanLengthDays(issuedAt)
    : validateRequestedDueDate(requestedDueAt, issuedAt);
}

function issuedByRole(
  committee: { role: string | null } | null | undefined,
): string {
  return committee?.role ?? 'Unknown';
}

export const loansRouter = router({
  // Returns whether an item currently has an open loan, and the loan details
  itemLoanStatus: protectedProcedure
    .input(itemLoanStatusInput)
    .query(async ({ input }) => {
      try {
        const openLoan = await prisma.loans.findFirst({
          where: { item_id: input.item_id, returned_at: null },
          select: {
            loan_id: true,
            issued_at: true,
            due_at: true,
            notes: true,
            times_renewed: true,
            member_id: true,
            members: {
              select: { first_name: true, last_name: true, email: true },
            },
            committee_loans_issued_byTocommittee: {
              select: {
                role: true,
              },
            },
          },
        });

        if (!openLoan) {
          return { onLoan: false as const };
        }

        return {
          onLoan: true as const,
          loan_id: openLoan.loan_id.toString(),
          issued_at: openLoan.issued_at.toISOString(),
          due_at: openLoan.due_at.toISOString(),
          notes: openLoan.notes,
          times_renewed: openLoan.times_renewed,
          member_id: openLoan.member_id,
          member_name: `${openLoan.members.first_name} ${openLoan.members.last_name}`,
          member_email: openLoan.members.email,
          issued_by: issuedByRole(
            openLoan.committee_loans_issued_byTocommittee,
          ),
        };
      } catch (err) {
        rethrowDbError(err, 'itemLoanStatus', 'Failed to load loan status.');
      }
    }),

  // Paginated, searchable list of every currently-open loan
  // Always scoped to open loans only
  // Sort by due_at ascending
  loanList: protectedProcedure
    .input(pagedSearchInput)
    .query(async ({ input }) => {
      const { search, page, pageSize } = input;

      const where: Prisma.loansWhereInput = {
        returned_at: null,
        ...(search
          ? {
              OR: [
                {
                  items: {
                    title: { contains: search, mode: 'insensitive' as const },
                  },
                },
                {
                  items: {
                    authors: {
                      name: { contains: search, mode: 'insensitive' as const },
                    },
                  },
                },
                {
                  members: {
                    first_name: {
                      contains: search,
                      mode: 'insensitive' as const,
                    },
                  },
                },
                {
                  members: {
                    last_name: {
                      contains: search,
                      mode: 'insensitive' as const,
                    },
                  },
                },
              ],
            }
          : {}),
      };

      try {
        const [rows, total] = await Promise.all([
          prisma.loans.findMany({
            where,
            select: {
              loan_id: true,
              item_id: true,
              issued_at: true,
              due_at: true,
              notes: true,
              times_renewed: true,
              items: {
                select: {
                  title: true,
                  authors: { select: { name: true } },
                },
              },
              members: {
                select: { first_name: true, last_name: true, email: true },
              },
              committee_loans_issued_byTocommittee: {
                select: { role: true },
              },
            },
            orderBy: { due_at: 'asc' },
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
          prisma.loans.count({ where }),
        ]);

        const loans = rows.map((row) => ({
          // loan_id (BigInt) and item_id are both converted for the wire -
          // item_id is a plain Int already, kept as-is for the Return link.
          loan_id: row.loan_id.toString(),
          item_id: row.item_id,
          title: row.items.title,
          author_name: row.items.authors.name,
          member_name: `${row.members.first_name} ${row.members.last_name}`,
          member_email: row.members.email,
          issued_by: issuedByRole(row.committee_loans_issued_byTocommittee),
          issued_at: row.issued_at.toISOString(),
          due_at: row.due_at.toISOString(),
          notes: row.notes,
          times_renewed: row.times_renewed,
        }));

        return { loans, total };
      } catch (err) {
        rethrowDbError(err, 'loanList', 'Unable to load loans.');
      }
    }),

  // Issues a new loan. issued_at is always server-side; due_at defaults to
  // LOAN_LENGTH_DAYS from today but can be overridden within the allowed
  // range (today through MAX_LOAN_DUE_MONTHS months from today).
  // issued_by comes from the authenticated committee user
  // Member_id must belong to a CURRENT member - this is enforced here as
  // an explicit pre-check
  loanCreate: protectedProcedure
    .input(loanCreateInput)
    .mutation(async ({ input, ctx }) => {
      try {
        // Confirms the item exists and can be borrowed, giving a clean
        // NOT_FOUND/BAD_REQUEST instead of a raw constraint violation.
        const item = await prisma.items.findUnique({
          where: { item_id: input.item_id },
          select: {
            item_id: true,
            is_borrowable: true,
            is_damaged: true,
            is_awol: true,
            is_retired: true,
          },
        });

        if (!item) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Item not found.',
          });
        }

        if (
          !item.is_borrowable ||
          item.is_damaged ||
          item.is_awol ||
          item.is_retired
        ) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'This item is not available for loan.',
          });
        }

        // Only current (paid-up, non-disabled) members can borrow
        const currentMember = await prisma.current_members.findFirst({
          where: { member_id: input.member_id },
          select: { member_id: true },
        });

        if (!currentMember) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Selected member is not a current member.',
          });
        }

        const issuedAt = new Date();
        const dueAt = resolveDueDate(input.due_at, issuedAt);
        const loan = await prisma.loans.create({
          data: {
            item_id: input.item_id,
            member_id: input.member_id,
            issued_at: issuedAt,
            due_at: dueAt,
            returned_at: null,
            issued_by: ctx.user.id,
            returned_by: null,
            notes: input.notes,
            times_renewed: 0,
          },
          select: { loan_id: true },
        });

        return { loan_id: loan.loan_id.toString() };
      } catch (err) {
        // Partial unique index (loans_one_open_loan_per_item_idx) violation
        // - someone else issued a loan for this same item in the tiny
        // window between the frontend's status check and this mutation.
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2002'
        ) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: 'This item is already on loan.',
            cause: err,
          });
        }

        rethrowDbError(err, 'loanCreate', 'Failed to issue loan.');
      }
    }),

  // marks a loan as returned (sets returned_at and returned_by)
  loanReturn: protectedProcedure
    .input(loanManageInput)
    .mutation(async ({ input, ctx }) => {
      const loanId = BigInt(input.loan_id);

      try {
        const { count } = await prisma.loans.updateMany({
          where: { loan_id: loanId, returned_at: null },
          data: {
            returned_at: new Date(),
            returned_by: ctx.user.id,
          },
        });

        // db conflict
        if (count === 0) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: 'This loan has already been returned.',
          });
        }

        return { success: true as const };
      } catch (err) {
        rethrowDbError(err, 'loanReturn', 'Failed to return item.');
      }
    }),

  // updates the notes on a currently-open loan
  loanUpdateNotes: protectedProcedure
    .input(loanUpdateNotesInput)
    .mutation(async ({ input }) => {
      const loanId = BigInt(input.loan_id);
      const notes = input.notes === '' ? null : input.notes;

      try {
        const { count } = await prisma.loans.updateMany({
          where: { loan_id: loanId, returned_at: null },
          data: { notes },
        });

        if (count === 0) {
          throw new TRPCError({
            code: 'CONFLICT',
            message:
              'This loan is no longer open (it may have already been returned).',
          });
        }

        return { notes };
      } catch (err) {
        rethrowDbError(err, 'loanUpdateNotes', 'Failed to update loan notes.');
      }
    }),

  loanRenew: protectedProcedure
    .input(loanRenewInput)
    .mutation(async ({ input }) => {
      const loanId = BigInt(input.loan_id);

      try {
        const openLoan = await prisma.loans.findFirst({
          where: { loan_id: loanId, returned_at: null },
          select: { due_at: true },
        });

        if (!openLoan) {
          throw new TRPCError({
            code: 'CONFLICT',
            message:
              'This loan is no longer open (it may have already been returned).',
          });
        }

        const newDueAt =
          input.due_at === undefined
            ? addLoanLengthDays(openLoan.due_at)
            : validateRequestedDueDate(input.due_at, new Date());

        // Guarded on returned_at IS NULL again here, in case it was returned
        // in the moment between the check above and this write.
        const { count } = await prisma.loans.updateMany({
          where: { loan_id: loanId, returned_at: null },
          data: {
            due_at: newDueAt,
            times_renewed: { increment: 1 },
          },
        });

        if (count === 0) {
          throw new TRPCError({
            code: 'CONFLICT',
            message:
              'This loan is no longer open (it may have already been returned).',
          });
        }

        return { due_at: newDueAt.toISOString() };
      } catch (err) {
        rethrowDbError(err, 'loanRenew', 'Failed to renew loan.');
      }
    }),
});

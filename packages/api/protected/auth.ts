import { prisma } from '@library/db';
import { TRPCError } from '@trpc/server';
import { protectedProcedure, rethrowDbError, router } from '../context.js';

export const authRouter = router({
  // who's signed in + committee role + access role
  me: protectedProcedure.query(async ({ ctx }) => {
    try {
      const committeeRow = await prisma.committee.findUnique({
        where: { user_id: ctx.user.id },
        select: { role: true, isHeadLibrarian: true },
      });

      if (!committeeRow) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'No committee record found for this account.',
        });
      }

      return {
        id: ctx.user.id,
        email: ctx.user.email,
        isHead: committeeRow.isHeadLibrarian,
        role: committeeRow.role,
      };
    } catch (err) {
      rethrowDbError(err, 'me', 'Failed to load user profile.');
    }
  }),
});

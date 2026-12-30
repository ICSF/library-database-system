import { prisma, Prisma } from '@library/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { protectedProcedure, rethrowDbError, router } from '../context.js';

const emailTemplateInput = z.object({
  name: z.string().trim().min(1, 'Name is required.'),
  title: z.string().trim().min(1, 'Title is required.'),
  template: z.string().trim().min(1, 'Template is required.'),
});

export const templatesRouter = router({
  emailTemplatesGet: protectedProcedure.query(async () => {
    try {
      return await prisma.email_templates.findMany({
        select: {
          name: true,
          title: true,
          template: true,
        },
        orderBy: { name: 'asc' },
      });
    } catch (err) {
      rethrowDbError(
        err,
        'emailTemplatesGet',
        'Failed to load email templates.',
      );
    }
  }),

  emailTemplateAdd: protectedProcedure
    .input(emailTemplateInput)
    .mutation(async ({ input }) => {
      try {
        return await prisma.email_templates.create({
          data: input,
          select: {
            name: true,
            title: true,
            template: true,
          },
        });
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2002'
        ) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: `An email template named "${input.name}" already exists.`,
            cause: err,
          });
        }

        rethrowDbError(
          err,
          'emailTemplateAdd',
          'Failed to add email template.',
        );
      }
    }),

  emailTemplatesUpdate: protectedProcedure
    .input(emailTemplateInput)
    .mutation(async ({ input }) => {
      try {
        const existing = await prisma.email_templates.findUnique({
          where: { name: input.name },
          select: { name: true },
        });

        if (!existing) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Email template not found.',
          });
        }

        return await prisma.email_templates.update({
          where: { name: input.name },
          data: {
            title: input.title,
            template: input.template,
          },
          select: {
            name: true,
            title: true,
            template: true,
          },
        });
      } catch (err) {
        rethrowDbError(
          err,
          'emailTemplatesUpdate',
          'Failed to update email template.',
        );
      }
    }),
});

import { mergeRouters } from './context.js';
import { publicRouter } from './public/public.js';
import { authRouter } from './protected/auth.js';
import { membersRouter } from './protected/members.js';
import { itemsRouter } from './protected/items.js';
import { loansRouter } from './protected/loans.js';
import { remindersRouter } from './protected/reminders.js';
import { templatesRouter } from './protected/templates.js';

export { createContext } from './context.js';
export { CATALOGUE_LIST_PATH } from './public/public.js';

export const API_BASE_PATH = '/api/';

// mergeRouters keeps every procedure at the top level
export const appRouter = mergeRouters(
  publicRouter,
  authRouter,
  membersRouter,
  itemsRouter,
  loansRouter,
  remindersRouter,
  templatesRouter,
);

export type AppRouter = typeof appRouter;

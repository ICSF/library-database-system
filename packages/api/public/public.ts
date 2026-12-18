import { prisma } from '@library/db';
import { publicProcedure, rethrowDbError, router } from '../context.js';

export const CATALOGUE_LIST_PATH = 'catalogueList' as const;

export const publicRouter = router({
  // Catalogue List endpoint: returns a list of catalogue items, from the catalogue_search view
  [CATALOGUE_LIST_PATH]: publicProcedure.query(async () => {
    try {
      const rows = await prisma.catalogue_search.findMany({
        select: {
          title: true,
          series: true,
          series_num: true,
          author_name: true,
          isbn: true,
        },
        orderBy: [
          { author_name: 'asc' },
          { series: 'asc' },
          { series_num: 'asc' },
          { title: 'asc' },
        ],
      });
      return rows;
    } catch (err) {
      rethrowDbError(err, 'catalogueList', 'Unable to load catalogue');
    }
  }),
});

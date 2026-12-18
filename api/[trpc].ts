import {
  appRouter,
  createContext,
  API_BASE_PATH,
  CATALOGUE_LIST_PATH,
} from '@library/api';
import { getEnv } from '@library/config';
import { createHTTPHandler } from '@trpc/server/adapters/standalone';
import cors from 'cors';
import type { IncomingMessage, ServerResponse } from 'node:http';

const env = getEnv();

const corsMiddleware = cors({
  origin: env.ALLOWED_ORIGINS,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'], // for auth
});

const trpcHandler = createHTTPHandler({
  router: appRouter,
  basePath: API_BASE_PATH,
  createContext, // supabase jwt verification per request
  responseMeta(opts) {
    // cache just the public catalogue listing
    const isCatalogueList =
      opts.info?.calls.every((call) => call.path === CATALOGUE_LIST_PATH) ??
      false;
    const allOk = opts.errors.length === 0;

    if (isCatalogueList && allOk) {
      return {
        headers: {
          // cache for 1 hour in the browser, 1 day in the CDN, and allow stale data for 7 days
          'Cache-Control':
            'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
          // Access-Control-Allow-Origin reflects the request origin, so caches must
          // store a separate copy per origin instead of sharing one across origins.
          Vary: 'Origin',
        },
      };
    }
    return {};
  },
});

// Vercel entry point: attach CORS response headers and delegate to the tRPC handler
export default function handler(
  req: IncomingMessage,
  res: ServerResponse,
): void {
  corsMiddleware(req, res, () => {
    void trpcHandler(req, res);
  });
}

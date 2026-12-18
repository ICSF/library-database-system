// server setup for local development

import { getEnv } from '@library/config';
import { disconnectPrisma } from '@library/db';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import cors from 'cors';

import { appRouter, createContext, API_BASE_PATH } from './index.js';

const env = getEnv();

const server = createHTTPServer({
  router: appRouter,
  basePath: API_BASE_PATH,
  createContext,
  middleware: cors({ origin: env.ALLOWED_ORIGINS }),
});

server.listen(env.PORT, () => {
  console.log(`API server running on http://localhost:${env.PORT}`);
});

// clean shutdown function to close HTTP and database connections when stopped
async function shutdown(): Promise<void> {
  server.close();
  server.closeAllConnections();

  try {
    await disconnectPrisma();
  } finally {
    process.exit();
  }
}

process.once('SIGINT', () => void shutdown());
process.once('SIGTERM', () => void shutdown());

import {z} from 'zod';
import {parseEnv} from './parse.js';

// database-only env used by Prisma CLI commands such as generate and migrate
export const dbEnvSchema = z.object({
  // database url must exist and be a non-empty string
  DATABASE_URL: z.string().min(1),
});

export const dbEnv = parseEnv(dbEnvSchema);

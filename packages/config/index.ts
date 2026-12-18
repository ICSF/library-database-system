import {z} from 'zod';
import {dbEnvSchema} from './db.js';
import {parseEnv} from './parse.js';

// validates a single CORS origin and normalizes it to scheme://host[:port]
const originSchema = z.string().transform((origin, ctx) => {
  let url: URL;

  try {
    url = new URL(origin);
  } catch {
    ctx.addIssue({ code: 'custom', message: 'must be a valid origin URL' });
    return origin;
  }

  if (url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    ctx.addIssue({
      code: 'custom',
      message: 'must be an origin (scheme://host[:port]) with no path, query, or credentials',
    });
    return origin;
  }

  return url.origin;
});

// defines the environment variables that the backend accepts.
// if you add a new environment variable, you must add it here.
const envSchema = dbEnvSchema.extend({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  SUPABASE_URL: z.string().url(),
  // supabase secret key - server-only
  SUPABASE_SECRET_KEY: z.string().min(1),
  // comma-separated list of browser origins allowed to call the API cross-origin
  ALLOWED_ORIGINS: z
    .string()
    .default('https://icsf.github.io,http://localhost:5173')
    .transform((origins) =>
      origins
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    )
    .pipe(z.array(originSchema)),
});

export {dbEnv} from './db.js';
export const env = parseEnv(envSchema);

const { z } = require('zod');

const emptyToUndefined = (value) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalString = z.preprocess(emptyToUndefined, z.string().trim().min(1).optional());
const optionalPort = z.preprocess(emptyToUndefined, z.coerce.number().int().positive().optional());
const optionalPoolMax = z.preprocess(emptyToUndefined, z.coerce.number().int().positive().optional());
const optionalDatabaseUrl = z.preprocess(
  emptyToUndefined,
  z.string().trim()
    .refine((value) => /^postgres(ql)?:\/\//i.test(value), 'must start with postgres:// or postgresql://')
    .optional()
);

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  NODE_ENV: z.string().default('development'),
  DATABASE_URL: optionalDatabaseUrl,
  DB_HOST: optionalString,
  DB_PORT: optionalPort,
  DB_NAME: optionalString,
  DB_USER: optionalString,
  DB_PASSWORD: optionalString,
  DB_SSL: z.preprocess(
    emptyToUndefined,
    z.enum(['true', 'false']).optional().default('false').transform((value) => value === 'true')
  ),
  DB_POOL_MAX: optionalPoolMax,
  JWT_SECRET: z.string().min(32),
  // Only the seed script needs these, and it checks them itself.
  ADMIN_EMAIL: optionalString,
  ADMIN_PASSWORD: optionalString,
  // Accept a bare host such as "example.netlify.app" by assuming https.
  CLIENT_ORIGIN: z.preprocess(
    (value) => {
      const v = emptyToUndefined(value);
      if (typeof v !== 'string') return v;
      const trimmed = v.trim().replace(/\/+$/, '');
      return /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : 'https://' + trimmed;
    },
    z.string().url().default('http://localhost:3000')
  ),
  S3_REGION: z.string().min(1).optional(),
  S3_BUCKET: z.string().min(1).optional(),
  S3_ACCESS_KEY_ID: z.string().min(1).optional(),
  S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  CLOUDINARY_CLOUD_NAME: z.string().min(1).optional(),
  CLOUDINARY_API_KEY: z.string().min(1).optional(),
  CLOUDINARY_API_SECRET: z.string().min(1).optional(),
  // Set explicitly in isolated tests only; NODE_ENV never disables protection.
  DISABLE_RATE_LIMIT: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  MOMO_ENV: z.enum(['sandbox', 'production']).optional().default('sandbox'),
  MOMO_BASE_URL: z.string().url().optional(),
  MOMO_CONSUMER_KEY: z.string().optional(),
  MOMO_CONSUMER_SECRET: z.string().optional(),
  MOMO_MERCHANT_ID: z.string().optional(),
  MOMO_API_USER: z.string().optional(),
  MOMO_API_KEY: z.string().optional(),
  MOMO_WEBHOOK_SECRET: z.string().optional()
}).superRefine((data, ctx) => {
  if (data.DATABASE_URL) return;
  const required = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
  for (const key of required) {
    if (data[key] === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: [key],
        message: 'set DATABASE_URL or all DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD values'
      });
    }
  }
});

function validateEnv(source) {
  return schema.safeParse(source);
}

module.exports = { validateEnv };

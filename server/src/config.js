import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: process.env.REFRAME_ENV_FILE ?? path.resolve(__dirname, '../../.env')
});

const hasSupabaseConfig = Boolean(
  process.env.SUPABASE_URL &&
    process.env.SUPABASE_PUBLISHABLE_KEY &&
    process.env.SUPABASE_SECRET_KEY
);

const requestedStorageMode = process.env.STORAGE_MODE?.toLowerCase();
const storageMode =
  requestedStorageMode === 'supabase'
    ? 'supabase'
    : requestedStorageMode === 'local'
      ? 'local'
      : hasSupabaseConfig
        ? 'supabase'
        : 'local';

if (storageMode === 'supabase' && !hasSupabaseConfig) {
  throw new Error('Supabase storage requires the server credentials.');
}

export const config = {
  host: process.env.HOST ?? (storageMode === 'local' ? '127.0.0.1' : null),
  trustedProxyHops: Number(process.env.TRUSTED_PROXY_HOPS || 0),
  port: Number(process.env.PORT ?? 3001),
  storageMode,
  hasSupabaseConfig,
  supabaseUrl: process.env.SUPABASE_URL ?? null,
  supabasePublishableKey: process.env.SUPABASE_PUBLISHABLE_KEY ?? null,
  supabaseSecretKey: process.env.SUPABASE_SECRET_KEY ?? null,
  uploadPassword: process.env.CELSTROKE_UPLOAD_PASSWORD || '',
  openaiApiKey: process.env.OPENAI_API_KEY ?? null,
  aiFallbackEnabled: process.env.AI_FALLBACK_ENABLED !== 'false',
  appBaseUrl: process.env.APP_BASE_URL ?? `http://localhost:${process.env.PORT ?? 3001}`,
  billingSandbox: process.env.NODE_ENV === 'development' &&
    process.env.CELSTROKE_TEST_CHECKOUT === 'true' && storageMode === 'local' &&
    !process.versions.electron && (!process.env.HOST || process.env.HOST === '127.0.0.1'),
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? null,
  stripePriceId: process.env.STRIPE_PRICE_ID ?? null,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? null,
  monthlyPriceUsd: Number(process.env.MONTHLY_PRICE_USD ?? 18),
  annotationBucketMs: 250,
  bucketName: 'translate-videos',
  uploadDirectory:
    process.env.REFRAME_UPLOAD_DIR ?? path.resolve(__dirname, '../uploads'),
  localDataDirectory:
    process.env.REFRAME_DATA_DIR ?? path.resolve(__dirname, '../data'),
  clientDistDirectory:
    process.env.REFRAME_CLIENT_DIST_DIR ??
    path.resolve(__dirname, '../../client/dist')
};

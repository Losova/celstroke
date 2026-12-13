import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';

const directory = await mkdtemp(path.join(tmpdir(), 'celstroke-test-'));
after(() => rm(directory, { recursive: true, force: true }));
const origin = 'http://127.0.0.1:37817';
Object.assign(process.env, {
  HOST: '127.0.0.1', STORAGE_MODE: 'local', APP_BASE_URL: origin, REFRAME_ENV_FILE: path.join(directory, '.env'),
  REFRAME_DATA_DIR: directory, REFRAME_UPLOAD_DIR: path.join(directory, 'uploads'),
  OPENAI_API_KEY: '', AI_FALLBACK_ENABLED: 'true', STRIPE_SECRET_KEY: '',
  SUPABASE_SECRET_KEY: ''
});
await mkdir(process.env.REFRAME_UPLOAD_DIR);
const { createApp } = await import('./app.js');
const { config } = await import('./config.js');
const { isStripeConfigured } = await import('./stripe.js');
const app = createApp();
const api = request(app);
const header = Buffer.from('000000186674797069736F6D0000000069736F6D61766331', 'hex');

async function upload() {
  const result = await api.post('/api/uploads').set('Origin', origin)
    .field('clientEmail', 'test@example.org')
    .attach('video', header, 'test.mp4').expect(201);
  return result.body;
}

test('desktop origin can upload and private fields stay in the owner view', async () => {
  const { shareId, ownerToken, shareUrl } = await upload();
  assert.equal(shareUrl, origin + '/v/' + shareId);
  const url = '/api/projects/' + shareId;
  const guest = await api.get(url).expect(200);
  assert.equal(guest.body.project.isOwner, false);
  assert.equal(guest.body.project.clientEmail, undefined);
  assert.equal(guest.body.project.ownerToken, undefined);
  assert.match(guest.headers['cache-control'], /no-store/);
  const owner = await api.get(url).set('X-Owner-Token', ownerToken).expect(200);
  assert.equal(owner.body.project.isOwner, true);
  assert.equal(owner.body.project.clientEmail, 'test@example.org');
  assert.equal(owner.body.project.ownerToken, undefined);
});

test('local playback supports seeking and only serves video files', async () => {
  const { project } = await upload();
  await api.get(new URL(project.playbackUrl).pathname).set('Range', 'bytes=0-7').expect(206);
  await api.get('/media/metadata.json').expect(404);
});

test('unsupported formats return a client error', async () => {
  await api.post('/api/uploads').attach('video', Buffer.from('test'), 'test.txt').expect(400);
  await api.post('/api/uploads').attach('video', Buffer.alloc(0), 'test.mp4').expect(400);
});

test('reviewers can approve but only the owner can change final delivery', async () => {
  const { shareId, ownerToken } = await upload();
  const url = '/api/projects/' + shareId + '/status';
  await api.patch(url).send({ status: 'approved' }).expect(200);
  await api.patch(url).send({ status: 'final_delivered' }).expect(403);
  await api.patch(url).set('X-Owner-Token', ownerToken).send({ status: 'final_delivered' }).expect(200);
  await api.patch(url).send({ status: 'changes_requested' }).expect(403);
});

test('simultaneous saves retain every note and translation uses the saved text', async () => {
  const { shareId, ownerToken } = await upload();
  const url = '/api/videos/' + shareId + '/notes';
  await Promise.all(Array.from({ length: 8 }, (_, i) => api.post(url)
    .send({ timestampSeconds: i, sessionId: 'tester', noteText: 'Timing ' + i }).expect(201)));
  const { body: { notes } } = await api.get(url).expect(200);
  assert.deepEqual(notes.map(n => n.timestampSeconds), [0,1,2,3,4,5,6,7]);
  const route = url + '/' + notes[0].id + '/translation';
  await api.post(route).expect(401);
  const translated = await api.post(route).set('X-Owner-Token', ownerToken).expect(200);
  assert.match(translated.body.aiTranslation.summary, /Timing 0/);
});

test('unavailable and expired reviews are closed for notes and playback', async () => {
  const id = randomUUID();
  const expired = request(createApp({ services: {
    getProjectByShareId: async () => ({ linkExpiresAt: '2000-01-01T00:00:00Z' })
  } }));
  for (const client of [api, expired]) {
    await client.get('/api/videos/' + id + '/notes').expect(404);
    await client.get('/media/videos/' + id + '.mp4').expect(404);
  }
});

test('hosted playback redirects to a short lived URL without contacting a provider', async () => {
  const id = randomUUID();
  const cloud = request(createApp({
    runtimeConfig: { ...config, storageMode: 'supabase', supabaseUrl: 'https://example.org' },
    services: {
      getProjectByShareId: async () => ({ shareId: id }),
      signVideo: async (shareId, seconds) => {
        assert.equal(shareId, id);
        assert.equal(seconds, 900);
        return 'https://example.org/video';
      }
    }
  }));
  await cloud.get('/media/videos/' + id + '.mp4').expect(307).expect('Location', 'https://example.org/video');
});

test('live billing remains off until fulfillment exists', () => {
  assert.equal(isStripeConfigured({ stripeSecretKey: 'live', stripePriceId: 'sample' }), false);
});

test('a hosted studio requires a separate upload password before processing files', async () => {
  const password = randomUUID();
  const studio = request(createApp({ runtimeConfig: {
    ...config, host: '0.0.0.0', uploadPassword: password
  } }));
  const result = await studio.get('/api/config').expect(200);
  assert.equal(result.body.requiresPassword, true);
  assert.equal(result.text.includes(password), false);
  await studio.post('/api/uploads').expect(403);
  await studio.post('/api/uploads').set('X-Upload-Password', password)
    .attach('video', header, 'test.mp4').expect(201);
});

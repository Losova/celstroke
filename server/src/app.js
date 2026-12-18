import crypto from 'node:crypto';
import { open, unlink } from 'node:fs/promises';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { config } from './config.js';
import {
  isValidAiTranslation,
  translateNoteOffline,
  translateNoteWithOpenAI
} from './openai.js';
import {
  constructStripeWebhookEvent,
  createSubscriptionCheckoutSession,
  isStripeConfigured
} from './stripe.js';
import * as localStoreServices from './localStore.js';
import {
  createProject,
  createTimestampedNote,
  createVideoAnnotation,
  deleteVideoAnnotation,
  deleteStoredVideo,
  deleteReviewRecords,
  getProjectByShareId,
  getProjectWithOwnerTokenByShareId,
  getStoredVideo,
  listTimestampedNotes,
  listVideoAnnotations,
  signVideo,
  updateProjectStatus,
  updateTimestampedNoteTranslation,
  uploadVideoToStorage
} from './supabase.js';

const SUPPORTED_ANNOTATION_TYPES = new Set(['pen', 'circle', 'arrow']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_NOTE_LENGTH = 2_000;
const MAX_PROJECT_TITLE_LENGTH = 120;
const MAX_SESSION_ID_LENGTH = 128;
const MAX_WORKSPACE_NAME_LENGTH = 80;
const MAX_CLIENT_FIELD_LENGTH = 120;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const PROJECT_STATUSES = new Set([
  'draft',
  'in_review',
  'changes_requested',
  'approved',
  'final_delivered'
]);

const supabaseServices = {
  createProject,
  createTimestampedNote,
  createVideoAnnotation,
  deleteVideoAnnotation,
  deleteStoredVideo,
  deleteReviewRecords,
  getProjectByShareId,
  getProjectWithOwnerTokenByShareId,
  getStoredVideo,
  listTimestampedNotes,
  listVideoAnnotations,
  signVideo,
  updateProjectStatus,
  updateTimestampedNoteTranslation,
  uploadVideoToStorage
};

function getDefaultServices(runtimeConfig) {
  return runtimeConfig.storageMode === 'local'
    ? localStoreServices
    : supabaseServices;
}

function buildBaseUrl(runtimeConfig) {
  return new URL(runtimeConfig.appBaseUrl).origin;
}

export function buildShareUrl(shareId, runtimeConfig = config) {
  return `${buildBaseUrl(runtimeConfig)}/v/${shareId}`;
}

export function buildOwnerUrl(shareId, ownerToken, runtimeConfig = config) {
  return `${buildBaseUrl(runtimeConfig)}/o/${shareId}#${ownerToken}`;
}

export function buildPlaybackUrl(playbackPath, runtimeConfig = config) {
  const encodedPlaybackPath = String(playbackPath)
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

  return `${buildBaseUrl(runtimeConfig)}/media/${encodedPlaybackPath}`;
}

export function buildProjectResponse(project, request, runtimeConfig = config) {
  const { ownerToken, clientEmail, originalFilename, workspaceId, ...safeProject } = project;
  if (ownerToken && getOwnerTokenFromRequest(request) === ownerToken) {
    safeProject.originalFilename = originalFilename;
    if (clientEmail) safeProject.clientEmail = clientEmail;
  }

  return {
    ...safeProject,
    playbackUrl: buildPlaybackUrl(project.playbackPath, runtimeConfig),
    shareUrl: buildShareUrl(project.shareId, runtimeConfig)
  };
}

export function deriveProjectTitle(filename) {
  const baseName = path.parse(filename ?? '').name;
  const normalized = baseName
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return normalized || 'Untitled Review';
}

// Only the flat Fabric shapes produced by Celstroke can be rehydrated.
function validDrawing(tool, payload) {
  const circle = tool === 'circle';
  if (!payload || payload.type !== (circle ? 'Circle' : 'Path')) return false;
  for (const [key, value] of Object.entries(payload)) {
    if (key === 'path' && !circle) continue;
    if (['__proto__', 'constructor', 'prototype'].includes(key)) return false;
    if (value !== null && typeof value === 'object') return false;
    if (typeof value === 'number' && (!Number.isFinite(value) || Math.abs(value) > 1e6)) return false;
  }
  if (circle) return Number.isFinite(payload.radius) && payload.radius > 0;
  return Array.isArray(payload.path) && payload.path.length > 0 &&
    payload.path.every(segment => Array.isArray(segment) &&
      ['M', 'L', 'Q', 'C', 'Z'].includes(segment[0]) &&
      segment.length === ({ M: 3, L: 3, Q: 5, C: 7, Z: 1 })[segment[0]] &&
      segment.slice(1).every(n => Number.isFinite(n) && Math.abs(n) <= 1e6));
}

function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

function isValidSessionId(value) {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.trim().length <= MAX_SESSION_ID_LENGTH
  );
}

function isValidUUID(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}

function isValidEmail(value) {
  return typeof value === 'string' && EMAIL_RE.test(value.trim());
}

export function normalizeProjectTitle(value, fallbackTitle = 'Untitled Review') {
  if (typeof value !== 'string') {
    return fallbackTitle;
  }

  const normalized = value.replace(/\s+/g, ' ').trim();

  if (!normalized) {
    return fallbackTitle;
  }

  return normalized.slice(0, MAX_PROJECT_TITLE_LENGTH);
}

function normalizeOptionalText(value, maxLength = MAX_CLIENT_FIELD_LENGTH) {
  if (typeof value !== 'string') {
    return null;
  }

  const normalized = value.replace(/\s+/g, ' ').trim();

  if (!normalized) {
    return null;
  }

  return normalized.slice(0, maxLength);
}

function normalizeBrandAccent(value) {
  if (typeof value !== 'string') {
    return '#d6a15f';
  }

  const normalized = value.trim();

  return HEX_COLOR_RE.test(normalized) ? normalized : '#d6a15f';
}

function getOwnerTokenFromRequest(request) {
  const headerValue = request.get('x-owner-token');

  if (typeof headerValue !== 'string' || headerValue.trim().length === 0) {
    return '';
  }

  return headerValue.trim();
}

export function createApp({
  runtimeConfig = config,
  services: providedServices = {}
} = {}) {
  const services = {
    ...getDefaultServices(runtimeConfig),
    ...providedServices
  };

  const app = express();

  const local = runtimeConfig.storageMode === 'local';
  const origin = buildBaseUrl(runtimeConfig);
  const password = runtimeConfig.uploadPassword || '';
  const requiresPassword = !local || !['127.0.0.1', 'localhost', '::1'].includes(runtimeConfig.host);
  const uploadsEnabled = !requiresPassword || password.length >= 16;
  function authorizeUpload(request, response, next) {
    if (!requiresPassword) return next();
    if (!uploadsEnabled) {
      return response.status(503).json({ message: 'The server needs an upload password.' });
    }
    const digest = value => crypto.createHash('sha256').update(value).digest();
    if (!crypto.timingSafeEqual(digest(request.get('X-Upload-Password') || ''), digest(password))) {
      return response.status(403).json({ message: 'Incorrect upload password.' });
    }
    next();
  }
  const allowedOrigins = new Set([origin]);
  if (local && ['localhost', '127.0.0.1'].includes(new URL(origin).hostname)) {
    const alternate = new URL(origin);
    alternate.hostname = alternate.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
    allowedOrigins.add(alternate.origin);
  }
  if (process.env.ALLOWED_ORIGIN) allowedOrigins.add(process.env.ALLOWED_ORIGIN);
  if (process.env.NODE_ENV !== 'production' && !process.versions.electron && local) {
    allowedOrigins.add('http://localhost:5173');
    allowedOrigins.add('http://127.0.0.1:5173');
  }

  app.set('trust proxy', runtimeConfig.trustedProxyHops || false);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        'media-src': ["'self'", 'blob:', ...(local ? [] : [new URL(runtimeConfig.supabaseUrl).origin])],
        'style-src': ["'self'", "'unsafe-inline'"],
        'font-src': ["'self'", 'data:'],
        'upgrade-insecure-requests': null,
        'frame-ancestors': ["'none'"]
      }
    }
  }));
  app.use((request, response, next) => {
    response.set('Cache-Control', 'private, no-store');
    const source = request.get('origin');
    if (local && !requiresPassword && !['127.0.0.1', 'localhost', '[::1]'].includes(request.hostname)) {
      return response.sendStatus(403);
    }
    if (source && !allowedOrigins.has(source)) {
      return response.status(403).json({ message: 'Origin not allowed.' });
    }
    next();
  });

  app.use(
    cors({
      origin: [...allowedOrigins],
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'X-Owner-Token', 'X-Upload-Password', 'X-Upload-Terms', 'X-Translation-Consent']
    })
  );

  app.post(
    '/api/billing/webhook',
    express.raw({ type: 'application/json' }),
    (request, response, next) => {
      if (!isStripeConfigured(runtimeConfig)) return response.sendStatus(404);
      const signature = request.get('stripe-signature');

      if (!signature) {
        response.status(400).json({ message: 'Missing Stripe signature.' });
        return;
      }

      try {
        const event = constructStripeWebhookEvent({
          body: request.body,
          runtimeConfig,
          signature
        });

        // The SaaS schema stores Stripe IDs. Wire workspace entitlement updates here
        // once authentication is connected and customer IDs are attached to users.
        response.json({ received: true, type: event.type });
      } catch (error) {
        next(error);
      }
    }
  );

  // Frequent infrastructure probes must not consume the shared API quota.
  app.get('/healthz', (_request, response) => response.status(200).type('text').send('ok'));

  app.use(express.json({ limit: '64kb' }));
  async function loadReview(shareId) {
    const project = await services.getProjectByShareId(shareId);
    if (project) return project;
    const legacy = await services.getStoredVideo(shareId);
    return legacy && { ...legacy, isLegacy: true, title: 'Untitled Review',
      id: null, createdAt: null, originalFilename: null };
  }

  function isExpired(project) {
    return project.linkExpiresAt != null && !(Date.parse(project.linkExpiresAt) > Date.now());
  }

  app.get('/media/videos/:filename', async (request, response, next) => {
    const { filename } = request.params;
    const shareId = filename.slice(0, -4);
    if (!filename.endsWith('.mp4') || !isValidUUID(shareId)) return response.sendStatus(404);
    const project = await loadReview(shareId);
    if (!project || isExpired(project)) return response.sendStatus(404);
    if (!local) {
      const ttl = project.linkExpiresAt
        ? Math.min(900, Math.floor((Date.parse(project.linkExpiresAt) - Date.now()) / 1000))
        : 900;
      if (ttl < 1) return response.sendStatus(404);
      return response.redirect(307, await services.signVideo(shareId, ttl));
    }
    response.sendFile(filename, {
      root: path.join(runtimeConfig.localDataDirectory, 'videos'),
      cacheControl: false
    }, error => {
      if (error?.status === 404) return response.sendStatus(404);
      if (error) next(error);
    });
  });
  app.use('/media', (_request, response) => response.sendStatus(404));

  const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many requests. Please slow down.' }
  });

  const uploadLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Upload limit reached. Try again in an hour.' }
  });

  const translateLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 50,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'AI translation limit reached. Try again in an hour.' }
  });

  const billingLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many billing attempts. Please slow down.' }
  });

  app.use('/api', generalLimiter);

  const storage = multer.diskStorage({
    destination: (_request, _file, callback) => {
      callback(null, runtimeConfig.uploadDirectory);
    },
    filename: (_request, _file, callback) => {
      callback(null, `${Date.now()}-${crypto.randomUUID()}.mp4`);
    }
  });

  const upload = multer({
    storage,
    limits: { fileSize: 524_288_000, files: 1, fields: 16, fieldSize: 8192, parts: 18 },
    fileFilter: (_request, file, callback) => {
      const ext = path.extname(file.originalname).toLowerCase();

      if (file.mimetype !== 'video/mp4' || ext !== '.mp4') {
        callback(Object.assign(new Error('Only .mp4 files are accepted.'), { statusCode: 400 }));
        return;
      }

      callback(null, true);
    }
  });

  app.get('/api/config', (_request, response) => {
    response.json({
      annotationBucketMs: runtimeConfig.annotationBucketMs,
      appName: 'Celstroke',
      requiresPassword,
      uploadsEnabled,
      billingConfigured: isStripeConfigured(runtimeConfig),
      monthlyPriceUsd: runtimeConfig.monthlyPriceUsd,
      openAiConfigured: Boolean(
        runtimeConfig.openaiApiKey || runtimeConfig.aiFallbackEnabled
      ),
      remoteTranslation: Boolean(runtimeConfig.openaiApiKey),
      storageMode: runtimeConfig.storageMode
    });
  });

  app.post('/api/billing/checkout', billingLimiter, async (request, response, next) => {
    if (!isStripeConfigured(runtimeConfig)) return response.sendStatus(404);
    const { email, workspaceName } = request.body ?? {};

    if (!isValidEmail(email)) {
      return response.status(400).json({ message: 'A valid email is required.' });
    }

    if (typeof workspaceName !== 'string' || workspaceName.trim().length === 0) {
      return response.status(400).json({ message: 'Workspace name is required.' });
    }

    if (workspaceName.trim().length > MAX_WORKSPACE_NAME_LENGTH) {
      return response
        .status(400)
        .json({ message: `Workspace names cannot exceed ${MAX_WORKSPACE_NAME_LENGTH} characters.` });
    }

    try {
      const session = await createSubscriptionCheckoutSession({
        email,
        runtimeConfig,
        workspaceName
      });

      response.status(201).json({
        checkoutUrl: session.url
      });
    } catch (error) {
      next(error);
    }
  });

  app.param('shareId', async (request, response, next, shareId) => {
    if (!isValidUUID(shareId)) return response.status(400).json({ message: 'Invalid share ID format.' });
    const project = await loadReview(shareId);
    const deletingReview = request.method === 'DELETE' && request.route.path === '/api/projects/:shareId';
    if (project && isExpired(project) && !deletingReview &&
        request.method === 'GET' && request.route.path === '/api/projects/:shareId' &&
        getOwnerTokenFromRequest(request)) {
      const owner = await services.getProjectWithOwnerTokenByShareId(shareId);
      if (owner?.ownerToken === getOwnerTokenFromRequest(request)) {
        return response.json({ project: { shareId, isOwner: true, expired: true } });
      }
    }
    if (!project || (isExpired(project) && !deletingReview)) {
      return response.status(404).json({ message: 'Review unavailable.' });
    }
    request.review = project;
    next();
  });

  app.get('/api/projects/:shareId', async (request, response) => {
    const token = getOwnerTokenFromRequest(request);
    const project = token && !request.review.isLegacy
      ? await services.getProjectWithOwnerTokenByShareId(request.params.shareId)
      : request.review;
    if (!project) return response.sendStatus(404);
    response.json({ project: {
      ...buildProjectResponse(project, request, runtimeConfig),
      isOwner: Boolean(token && token === project.ownerToken)
    } });
  });

  app.patch(
    '/api/projects/:shareId/status',
    async (request, response, next) => {
      const { status } = request.body ?? {};

      if (!PROJECT_STATUSES.has(status) || status === 'draft') {
        return response.status(400).json({ message: 'Unsupported project status.' });
      }

      try {
        if (status === 'final_delivered' || request.review.status === 'final_delivered' || status === 'in_review') {
          const ownerToken = getOwnerTokenFromRequest(request);
          const ownerProject = await services.getProjectWithOwnerTokenByShareId(
            request.params.shareId
          );

          if (!ownerToken || !ownerProject || ownerProject.ownerToken !== ownerToken) {
            return response
              .status(403)
              .json({ message: 'Only the animator owner can reopen or finalize a review.' });
          }
        }

        const project = await services.updateProjectStatus({
          shareId: request.params.shareId,
          status
        });

        if (!project) {
          response.status(404).json({ message: 'Project not found.' });
          return;
        }

        response.json({
          project: buildProjectResponse(project, request, runtimeConfig)
        });
      } catch (error) {
        next(error);
      }
    }
  );

  async function requireOwnerProject(request, response, next) {
    const ownerToken = getOwnerTokenFromRequest(request);

    if (!ownerToken) {
      response.status(401).json({ message: 'Animator owner token is required.' });
      return;
    }

    try {
      const project = await services.getProjectWithOwnerTokenByShareId(
        request.params.shareId
      );

      if (!project) {
        response.status(404).json({ message: 'Project not found.' });
        return;
      }

      if (project.ownerToken !== ownerToken) {
        response.status(403).json({ message: 'Owner token does not match this project.' });
        return;
      }

      request.project = project;
      next();
    } catch (error) {
      next(error);
    }
  }

  app.delete('/api/projects/:shareId', requireOwnerProject, async (request, response) => {
    const { shareId } = request.params;
    // Keep the owner record until the file and feedback are gone so partial failures can be retried.
    await services.deleteStoredVideo(shareId);
    await services.deleteReviewRecords(shareId);
    response.sendStatus(204);
  });

  app.get('/api/videos/:shareId', (request, response) => {
    response.json(buildProjectResponse(request.review, request, runtimeConfig));
  });

  app.get(
    '/api/videos/:shareId/annotations',
    async (request, response, next) => {
      try {
        const annotations = await services.listVideoAnnotations(request.params.shareId);
        response.json({ annotations: annotations.filter(item =>
          validDrawing(item.annotationType, item.payload)
        ) });
      } catch (error) {
        next(error);
      }
    }
  );

  app.post(
    '/api/videos/:shareId/annotations',
    async (request, response, next) => {
      const {
        sessionId,
        timestampMs,
        annotationType,
        canvasWidth,
        canvasHeight,
        payload
      } = request.body ?? {};

      if (!isValidSessionId(sessionId)) {
        return response.status(400).json({ message: 'A valid session ID is required.' });
      }

      if (!Number.isFinite(timestampMs) || timestampMs < 0) {
        return response.status(400).json({ message: 'A valid video timestamp is required.' });
      }

      if (!SUPPORTED_ANNOTATION_TYPES.has(annotationType)) {
        return response.status(400).json({ message: 'Unsupported annotation type.' });
      }

      if (!isPositiveInteger(canvasWidth) || !isPositiveInteger(canvasHeight)) {
        return response
          .status(400)
          .json({ message: 'Canvas dimensions must be positive integers.' });
      }

      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return response.status(400).json({ message: 'A valid annotation payload is required.' });
      }

      if (!validDrawing(annotationType, payload)) {
        return response.status(400).json({ message: 'Unsupported drawing data.' });
      }
      if (JSON.stringify(payload).length > 32_000) {
        return response.status(400).json({ message: 'Annotation payload is too large.' });
      }

      try {
        const annotation = await services.createVideoAnnotation({
          shareId: request.params.shareId,
          sessionId: sessionId.trim(),
          timestampMs: Math.round(timestampMs),
          annotationType,
          canvasWidth,
          canvasHeight,
          payload
        });

        response.status(201).json(annotation);
      } catch (error) {
        next(error);
      }
    }
  );

  app.delete(
    '/api/videos/:shareId/annotations/:annotationId',
    requireOwnerProject,
    async (request, response, next) => {
      if (!isValidUUID(request.params.annotationId)) {
        return response.status(400).json({ message: 'Invalid annotation ID format.' });
      }

      try {
        const deleted = await services.deleteVideoAnnotation({
          annotationId: request.params.annotationId,
          shareId: request.params.shareId
        });

        if (!deleted) {
          response.status(404).json({ message: 'Annotation not found.' });
          return;
        }

        response.status(204).end();
      } catch (error) {
        next(error);
      }
    }
  );

  app.get('/api/videos/:shareId/notes', async (request, response, next) => {
    try {
      const notes = await services.listTimestampedNotes(request.params.shareId);
      response.json({ notes });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/videos/:shareId/notes', async (request, response, next) => {
    const { noteText, sessionId, timestampSeconds } = request.body ?? {};

    if (!isValidSessionId(sessionId)) {
      return response.status(400).json({ message: 'A valid session ID is required.' });
    }

    if (typeof noteText !== 'string' || noteText.trim().length === 0) {
      return response.status(400).json({ message: 'Note text is required.' });
    }

    if (noteText.trim().length > MAX_NOTE_LENGTH) {
      return response
        .status(400)
        .json({ message: `Notes cannot exceed ${MAX_NOTE_LENGTH} characters.` });
    }

    if (!Number.isFinite(timestampSeconds) || timestampSeconds < 0) {
      return response.status(400).json({ message: 'A valid video timestamp is required.' });
    }

    try {
      const note = await services.createTimestampedNote({
        noteText: noteText.trim(),
        sessionId: sessionId.trim(),
        shareId: request.params.shareId,
        timestampSeconds: Number(timestampSeconds)
      });

      response.status(201).json(note);
    } catch (error) {
      next(error);
    }
  });

  app.patch(
    '/api/videos/:shareId/notes/:noteId/translation',
    requireOwnerProject,
    async (request, response, next) => {
      if (!isValidUUID(request.params.noteId)) {
        return response.status(400).json({ message: 'Invalid note ID format.' });
      }

      const { aiTranslation } = request.body ?? {};

      if (!isValidAiTranslation(aiTranslation)) {
        return response
          .status(400)
          .json({ message: 'A valid AI translation payload is required.' });
      }

      try {
        const note = await services.updateTimestampedNoteTranslation({
          aiTranslation,
          noteId: request.params.noteId,
          shareId: request.params.shareId
        });

        if (!note) {
          response.status(404).json({ message: 'Note not found.' });
          return;
        }

        response.json(note);
      } catch (error) {
        next(error);
      }
    }
  );

  app.post(
    '/api/videos/:shareId/notes/:noteId/translation',
    translateLimiter,
    requireOwnerProject,
    async (request, response, next) => {
      if (!isValidUUID(request.params.noteId)) {
        return response.status(400).json({ message: 'Invalid note ID format.' });
      }

      if (runtimeConfig.openaiApiKey && request.get('X-Translation-Consent') !== 'confirmed') {
        return response.status(400).json({ message: 'Confirm permission to send this note to OpenAI.' });
      }
      const notes = await services.listTimestampedNotes(request.params.shareId);
      const saved = notes.find(note => note.id === request.params.noteId);
      if (!saved) return response.status(404).json({ message: 'Note not found.' });
      const { noteText } = saved;

      if (typeof noteText !== 'string' || noteText.trim().length === 0) {
        return response.status(400).json({ message: 'noteText is required.' });
      }

      if (noteText.trim().length > MAX_NOTE_LENGTH) {
        return response.status(400).json({ message: 'Note is too long to translate.' });
      }

      if (!runtimeConfig.openaiApiKey && !runtimeConfig.aiFallbackEnabled) {
        return response
          .status(503)
          .json({ message: 'AI translation is not configured.' });
      }

      try {
        const aiTranslation = runtimeConfig.openaiApiKey
          ? await translateNoteWithOpenAI({
              apiKey: runtimeConfig.openaiApiKey,
              noteText
            })
          : translateNoteOffline({ noteText });
        const note = await services.updateTimestampedNoteTranslation({
          aiTranslation,
          noteId: request.params.noteId,
          shareId: request.params.shareId
        });

        if (!note) {
          response.status(404).json({ message: 'Note not found.' });
          return;
        }

        response.json(note);
      } catch (error) {
        next(error);
      }
    }
  );

  function requireRights(request, response, next) {
    if (request.get('X-Upload-Terms') !== '2026-12-13') {
      return response.status(400).json({ message: 'Confirm your sharing rights and accept the current terms before uploading.' });
    }
    next();
  }

  app.post('/api/uploads', uploadLimiter, authorizeUpload, requireRights, upload.single('video'), async (request, response, next) => {
    if (!request.file) {
      return response.status(400).json({ message: 'Attach an MP4 file before uploading.' });
    }

    const shareId = crypto.randomUUID();
    const ownerToken = crypto.randomUUID();
    const title = normalizeProjectTitle(
      request.body?.title,
      deriveProjectTitle(request.file.originalname)
    );
    const brandAccent = normalizeBrandAccent(request.body?.brandAccent);
    const brandName = normalizeOptionalText(request.body?.brandName);
    const clientEmail = null;
    const clientName = normalizeOptionalText(request.body?.clientName);
    const dueAt =
      typeof request.body?.dueAt === 'string' && request.body.dueAt.trim()
        ? new Date(request.body.dueAt)
        : null;
    const normalizedDueAt =
      dueAt instanceof Date && Number.isFinite(dueAt.getTime())
        ? dueAt.toISOString()
        : null;
    const status = 'in_review';
    const versionLabel =
      normalizeOptionalText(request.body?.versionLabel, 40) ?? 'Version 1';

    try {
      const file = await open(request.file.path, 'r');
      try {
        const header = Buffer.alloc(16);
        const { bytesRead } = await file.read(header, 0, header.length, 0);
        if (bytesRead < 16 || header.toString('latin1', 4, 8) !== 'ftyp') {
          return response.status(400).json({ message: 'Expected an MP4 file header.' });
        }
      } finally {
        await file.close();
      }
      const playbackPath = await services.uploadVideoToStorage(shareId, request.file.path);
      const project = await services.createProject({
        brandAccent,
        brandName,
        clientEmail,
        clientName,
        dueAt: normalizedDueAt,
        ownerToken,
        originalFilename: request.file.originalname,
        playbackPath,
        shareId,
        status,
        title,
        versionLabel
      });

      response.status(201).json({
        ownerToken,
        ownerUrl: buildOwnerUrl(shareId, ownerToken, runtimeConfig),
        project: buildProjectResponse(project, request, runtimeConfig),
        shareId,
        shareUrl: buildShareUrl(shareId, runtimeConfig)
      });
    } catch (error) {
      try {
        await services.deleteStoredVideo(shareId);
      } catch {
        // Best effort cleanup only.
      }

      next(error);
    } finally {
      await unlink(request.file.path).catch(() => {});
    }
  });

  app.use('/api', (_request, response) => response.status(404).json({ message: 'Route not found.' }));

  app.use((error, _request, response, next) => {
    if (response.headersSent) return next(error);
    const statusCode =
      error instanceof multer.MulterError
        ? 400
        : Number.isInteger(error.statusCode)
          ? error.statusCode
        : response.statusCode >= 400
          ? response.statusCode
          : 500;

    if (statusCode >= 500) {
      console.error('Request failed', statusCode, error.name);
    }

    const message =
      statusCode < 500
        ? error.message || 'Bad request.'
        : 'An internal error occurred.';

    response.status(statusCode).json({ message });
  });

  return app;
}

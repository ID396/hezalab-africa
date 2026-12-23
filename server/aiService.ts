/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import type { IncomingMessage as HttpIncomingMessage } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, type Part } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

export const ALLOWED_MODELS = new Set([
  'gemma-4-31b-it',
  'gemma-4-26b-a4b-it',
  'gemini-3.5-flash-lite'
]);
export const DEFAULT_MODEL = 'gemma-4-31b-it';
export const FALLBACK_MODEL = 'gemma-4-26b-a4b-it';
export const FALLBACK_MODELS = ['gemma-4-26b-a4b-it', 'gemini-3.5-flash-lite'] as const;
export const PRIMARY_TIMEOUT_MS = 15_000;

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
  'image/png',
  'image/jpeg',
  'image/webp'
]);
const MAX_DOCS = 5;
const MAX_MESSAGES = 40;
const MAX_BASE64_LEN = 7_000_000; // ~5MB raw file
const MAX_TOTAL_BASE64_LEN = 10_000_000; // ~7.5MB total across attachments
const MAX_TEXT_LEN = 120_000;
const ONE_MINUTE_MS = 60_000;
const ONE_DAY_MS = 86_400_000;
const MAX_LIMITER_KEYS = 5_000;

export type AiEndpointKind = 'chat' | 'generate';

export interface IncomingDoc {
  name: string;
  mimeType: string;
  tags?: string[];
  textContent?: string;
  base64Data?: string;
}

export interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiHandlerResult {
  status: number;
  body: Record<string, unknown>;
  headers?: Record<string, string>;
}

export interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface AiRateLimitConfig {
  ipPreAuthPerMin: number;
  chatUserPerMin: number;
  chatUserPerDay: number;
  chatIpPerMin: number;
  generateUserPerMin: number;
  generateUserPerDay: number;
  generateIpPerMin: number;
}

export interface AiServiceDeps {
  fetchFn?: typeof fetch;
  createAiClient?: (apiKey: string) => {
    models: {
      generateContent: (params: {
        model: string;
        contents: unknown;
        config?: Record<string, unknown>;
      }) => Promise<{ text?: string }>;
    };
  };
  primaryTimeoutMs?: number;
  clientIp?: string;
  now?: () => number;
  rateLimiter?: AiRateLimiter;
}

function readPositiveIntEnv(name: string, fallback: number): number {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export function getRateLimitConfig(): AiRateLimitConfig {
  loadLocalEnv();
  return {
    ipPreAuthPerMin: readPositiveIntEnv('AI_IP_PREAUTH_PER_MIN', 60),
    chatUserPerMin: readPositiveIntEnv('AI_CHAT_RATE_LIMIT_PER_MIN', 15),
    chatUserPerDay: readPositiveIntEnv('AI_CHAT_DAILY_QUOTA', 100),
    chatIpPerMin: readPositiveIntEnv('AI_CHAT_IP_RATE_LIMIT_PER_MIN', 30),
    generateUserPerMin: readPositiveIntEnv('AI_SIM_RATE_LIMIT_PER_MIN', 5),
    generateUserPerDay: readPositiveIntEnv('AI_SIM_DAILY_QUOTA', 25),
    generateIpPerMin: readPositiveIntEnv('AI_SIM_IP_RATE_LIMIT_PER_MIN', 12)
  };
}

/** Fixed-window in-memory rate limiter and quota tracker with bounded key eviction. */
export class AiRateLimiter {
  private buckets = new Map<string, RateLimitEntry>();

  consume(
    key: string,
    limit: number,
    windowMs: number,
    nowMs: number
  ): { allowed: boolean; limit: number; remaining: number; resetAt: number; retryAfterSeconds: number } {
    if (this.buckets.size >= MAX_LIMITER_KEYS) {
      for (const [existingKey, entry] of this.buckets) {
        if (entry.resetAt <= nowMs) this.buckets.delete(existingKey);
      }
      if (this.buckets.size >= MAX_LIMITER_KEYS) {
        this.buckets.clear();
      }
    }

    const current = this.buckets.get(key);
    if (!current || current.resetAt <= nowMs) {
      const resetAt = nowMs + windowMs;
      this.buckets.set(key, { count: 1, resetAt });
      return {
        allowed: true,
        limit,
        remaining: Math.max(0, limit - 1),
        resetAt,
        retryAfterSeconds: Math.ceil(windowMs / 1000)
      };
    }

    if (current.count >= limit) {
      return {
        allowed: false,
        limit,
        remaining: 0,
        resetAt: current.resetAt,
        retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - nowMs) / 1000))
      };
    }

    current.count += 1;
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - current.count),
      resetAt: current.resetAt,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - nowMs) / 1000))
    };
  }

  clear(): void {
    this.buckets.clear();
  }
}

const defaultRateLimiter = new AiRateLimiter();

export function resetDefaultRateLimiter(): void {
  defaultRateLimiter.clear();
}

export function extractClientIp(
  headers: Record<string, string | string[] | undefined> | undefined,
  fallbackAddress?: string | null
): string {
  const forwarded = headers?.['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(',')[0].trim().slice(0, 64);
  }
  const realIp = headers?.['x-real-ip'];
  const realRaw = Array.isArray(realIp) ? realIp[0] : realIp;
  if (typeof realRaw === 'string' && realRaw.trim()) {
    return realRaw.trim().slice(0, 64);
  }
  return (fallbackAddress || 'unknown').slice(0, 64);
}

let envLoaded = false;

/** Loads `.env.local` and `.env` once without overriding already-set process environment variables. */
export function loadLocalEnv(rootDir: string = PROJECT_ROOT): void {
  if (envLoaded) return;
  envLoaded = true;

  for (const filename of ['.env.local', '.env']) {
    const filePath = path.join(rootDir, filename);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIndex = trimmed.indexOf('=');
      if (eqIndex <= 0) continue;
      const key = trimmed.slice(0, eqIndex).trim();
      if (!key || process.env[key] !== undefined) continue;
      let value = trimmed.slice(eqIndex + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      process.env[key] = value;
    }
  }
}

export function getSupabaseServerConfig(): { url: string; anonKey: string } | null {
  loadLocalEnv();
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

class HttpError extends Error {
  statusCode: number;
  headers?: Record<string, string>;
  constructor(statusCode: number, message: string, headers?: Record<string, string>) {
    super(message);
    this.statusCode = statusCode;
    this.headers = headers;
  }
}

/** Verifies the caller's Supabase JWT and ensures they hold an approved teacher or school role. */
export async function verifyStaffAccess(
  authHeader: string | string[] | undefined,
  fetchFn: typeof fetch = fetch
): Promise<{ userId: string; role: 'teacher' | 'school' }> {
  const config = getSupabaseServerConfig();
  if (!config) {
    throw new HttpError(503, 'Supabase authentication is not configured on the server.');
  }

  const rawHeader = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  const match = typeof rawHeader === 'string' ? rawHeader.match(/^Bearer\s+(.+)$/i) : null;
  const token = match?.[1]?.trim();
  if (!token) {
    throw new HttpError(
      401,
      'Sign in with an approved teacher or school administrator account to use Heza AI.'
    );
  }

  const userRes = await fetchFn(`${config.url}/auth/v1/user`, {
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${token}`
    }
  });
  if (!userRes.ok) {
    throw new HttpError(401, 'Your session is invalid or expired. Please sign in again.');
  }

  const userData = (await userRes.json()) as { id?: string };
  if (!userData?.id) {
    throw new HttpError(401, 'Could not verify your account session.');
  }

  const profileUrl = `${config.url}/rest/v1/profiles?id=eq.${encodeURIComponent(userData.id)}&select=role,role_approved`;
  const profileRes = await fetchFn(profileUrl, {
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${token}`
    }
  });
  if (!profileRes.ok) {
    throw new HttpError(403, 'Could not verify your workspace role.');
  }

  const rows = (await profileRes.json()) as Array<{ role?: string; role_approved?: boolean }>;
  const profile = rows[0];
  if (
    !profile ||
    profile.role_approved !== true ||
    (profile.role !== 'teacher' && profile.role !== 'school')
  ) {
    throw new HttpError(
      403,
      'Heza AI is restricted to approved teacher and school administrator accounts.'
    );
  }

  return { userId: userData.id, role: profile.role };
}

function enforcePreAuthIpLimit(clientIp: string, deps?: AiServiceDeps): void {
  const limiter = deps?.rateLimiter ?? defaultRateLimiter;
  const nowMs = deps?.now ? deps.now() : Date.now();
  const cfg = getRateLimitConfig();
  const check = limiter.consume(`preauth:${clientIp}`, cfg.ipPreAuthPerMin, ONE_MINUTE_MS, nowMs);
  if (!check.allowed) {
    throw new HttpError(429, 'Too many requests from this network. Please wait a minute and try again.', {
      'Retry-After': String(check.retryAfterSeconds),
      'X-RateLimit-Limit': String(check.limit),
      'X-RateLimit-Remaining': '0',
      'X-RateLimit-Reset': String(Math.ceil(check.resetAt / 1000))
    });
  }
}

function enforceUserAndIpLimits(
  kind: AiEndpointKind,
  userId: string,
  clientIp: string,
  deps?: AiServiceDeps
): Record<string, string> {
  const limiter = deps?.rateLimiter ?? defaultRateLimiter;
  const nowMs = deps?.now ? deps.now() : Date.now();
  const cfg = getRateLimitConfig();

  const perMinLimit = kind === 'chat' ? cfg.chatUserPerMin : cfg.generateUserPerMin;
  const perDayLimit = kind === 'chat' ? cfg.chatUserPerDay : cfg.generateUserPerDay;
  const ipPerMinLimit = kind === 'chat' ? cfg.chatIpPerMin : cfg.generateIpPerMin;

  const ipCheck = limiter.consume(`ip:${kind}:${clientIp}`, ipPerMinLimit, ONE_MINUTE_MS, nowMs);
  if (!ipCheck.allowed) {
    throw new HttpError(429, 'Too many AI requests from this network. Please wait before retrying.', {
      'Retry-After': String(ipCheck.retryAfterSeconds),
      'X-RateLimit-Limit': String(ipCheck.limit),
      'X-RateLimit-Remaining': '0',
      'X-RateLimit-Reset': String(Math.ceil(ipCheck.resetAt / 1000))
    });
  }

  const userMinCheck = limiter.consume(`user:${kind}:min:${userId}`, perMinLimit, ONE_MINUTE_MS, nowMs);
  if (!userMinCheck.allowed) {
    throw new HttpError(
      429,
      `Rate limit reached (${perMinLimit} ${kind === 'chat' ? 'chat' : 'simulation'} requests/minute). Please wait ${userMinCheck.retryAfterSeconds}s.`,
      {
        'Retry-After': String(userMinCheck.retryAfterSeconds),
        'X-RateLimit-Limit': String(userMinCheck.limit),
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': String(Math.ceil(userMinCheck.resetAt / 1000))
      }
    );
  }

  const userDayCheck = limiter.consume(`user:${kind}:day:${userId}`, perDayLimit, ONE_DAY_MS, nowMs);
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(userMinCheck.limit),
    'X-RateLimit-Remaining': String(userMinCheck.remaining),
    'X-RateLimit-Reset': String(Math.ceil(userMinCheck.resetAt / 1000)),
    'X-Quota-Limit': String(userDayCheck.limit),
    'X-Quota-Remaining': String(userDayCheck.remaining),
    'X-Quota-Reset': String(Math.ceil(userDayCheck.resetAt / 1000))
  };

  if (!userDayCheck.allowed) {
    throw new HttpError(
      429,
      `Daily Heza AI quota reached (${perDayLimit} ${kind === 'chat' ? 'chat messages' : 'simulation generations'} per day). Try again tomorrow.`,
      {
        ...headers,
        'Retry-After': String(userDayCheck.retryAfterSeconds)
      }
    );
  }

  return headers;
}

function getAiClient(deps?: AiServiceDeps) {
  loadLocalEnv();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new HttpError(
      500,
      'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets.'
    );
  }
  if (deps?.createAiClient) {
    return deps.createAiClient(apiKey);
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

export function sanitizeModel(requested: unknown): string {
  if (typeof requested === 'string' && ALLOWED_MODELS.has(requested)) {
    return requested;
  }
  return DEFAULT_MODEL;
}

function buildDocumentParts(rawDocs: unknown): { parts: Part[]; names: string[] } {
  if (!Array.isArray(rawDocs)) return { parts: [], names: [] };
  if (rawDocs.length > MAX_DOCS) {
    throw new HttpError(400, `A maximum of ${MAX_DOCS} documents can be attached per request.`);
  }

  const parts: Part[] = [];
  const names: string[] = [];
  let totalBase64Len = 0;

  for (const item of rawDocs.slice(0, MAX_DOCS)) {
    const doc = item as IncomingDoc;
    if (!doc || typeof doc.name !== 'string' || typeof doc.mimeType !== 'string') {
      continue;
    }
    const safeName = doc.name.slice(0, 140);
    const tagsLabel = Array.isArray(doc.tags) && doc.tags.length > 0
      ? ` [${doc.tags.filter(t => typeof t === 'string').slice(0, 3).join(', ')}]`
      : '';

    if (typeof doc.textContent === 'string' && doc.textContent.trim().length > 0) {
      const clipped = doc.textContent.slice(0, MAX_TEXT_LEN);
      parts.push({
        text: `\n--- Uploaded Document: ${safeName}${tagsLabel} ---\n${clipped}\n--- End Document ---\n`
      });
      names.push(safeName);
      continue;
    }

    if (typeof doc.base64Data === 'string' && doc.base64Data.length > 0) {
      if (doc.base64Data.length > MAX_BASE64_LEN) {
        throw new HttpError(413, `Attached file "${safeName}" exceeds the 5 MB limit.`);
      }
      totalBase64Len += doc.base64Data.length;
      if (totalBase64Len > MAX_TOTAL_BASE64_LEN) {
        throw new HttpError(413, 'Total attachment payload exceeds the 7.5 MB request limit.');
      }
      if (!ALLOWED_MIME_TYPES.has(doc.mimeType)) {
        continue;
      }
      parts.push({ text: `\n--- Attached Soft Document: ${safeName}${tagsLabel} ---` });
      parts.push({
        inlineData: {
          mimeType: doc.mimeType,
          data: doc.base64Data
        }
      });
      names.push(safeName);
    }
  }

  return { parts, names };
}

function isTransientModelError(error: unknown): boolean {
  const err = error as { status?: number; statusCode?: number; message?: string };
  const status = Number(err?.statusCode ?? err?.status ?? 0);
  const message = typeof err?.message === 'string' ? err.message : '';
  return (
    status === 429 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    message.includes('UNAVAILABLE') ||
    message.includes('RESOURCE_EXHAUSTED') ||
    message.includes('HIGH_DEMAND') ||
    message.includes('high demand') ||
    message.includes('timed out')
  );
}

function formatApiError(error: unknown): { status: number; message: string; headers?: Record<string, string> } {
  const err = error as {
    status?: number;
    statusCode?: number;
    message?: string;
    headers?: Record<string, string>;
  };
  const status = Number(err?.statusCode ?? err?.status ?? 500);
  const rawMessage = typeof err?.message === 'string' ? err.message : 'Unexpected AI service error.';

  if (status === 401) {
    return { status: 401, message: rawMessage, headers: err.headers };
  }
  if (status === 403 && rawMessage.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'API permission denied. Please check your GEMINI_API_KEY in Settings > Secrets.'
    };
  }
  if (status === 403) {
    return { status: 403, message: rawMessage, headers: err.headers };
  }
  if (status === 400 && rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 400,
      message: 'API key is invalid. Please update GEMINI_API_KEY in Settings > Secrets.'
    };
  }
  if (status === 429) {
    return {
      status: 429,
      message: err instanceof HttpError
        ? rawMessage
        : 'Rate limit reached for Gemma 4. Please wait a moment and try again.',
      headers: err.headers
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Rate limit reached for Gemma 4. Please wait a moment and try again.',
      headers: err.headers
    };
  }
  if (status === 503 || status === 504 || rawMessage.includes('UNAVAILABLE') || rawMessage.includes('timed out')) {
    return {
      status: 503,
      message: 'Gemma 4 is temporarily experiencing high demand. Please try again in a moment.'
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
    headers: err.headers
  };
}

function parseJsonResponse(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const fenced = trimmed.match(/```json\s*([\s\S]*?)\s*```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1]) as Record<string, unknown>;
    }
    const objMatch = trimmed.match(/(\{[\s\S]*\})/);
    if (objMatch?.[1]) {
      return JSON.parse(objMatch[1]) as Record<string, unknown>;
    }
    throw new Error('Gemma 4 did not return valid JSON for the simulation blueprint.');
  }
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => reject(new HttpError(504, 'Model request timed out.')), timeoutMs);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateWithFallback(
  ai: ReturnType<typeof getAiClient>,
  requestedModel: string,
  contents: { parts: Part[] },
  config: Record<string, unknown>,
  primaryTimeoutMs: number
): Promise<{ text: string; modelUsed: string }> {
  const modelsToTry = [
    requestedModel,
    ...FALLBACK_MODELS.filter(model => model !== requestedModel)
  ];

  let lastError: unknown;
  for (let i = 0; i < modelsToTry.length; i += 1) {
    const model = modelsToTry[i];
    const isFallbackAttempt = i > 0;
    try {
      const response = await withTimeout(
        ai.models.generateContent({ model, contents, config }),
        isFallbackAttempt ? primaryTimeoutMs + 5000 : primaryTimeoutMs
      );
      const text = (response.text ?? '').trim();
      if (!text) {
        throw new HttpError(502, 'AI model returned an empty response. Please try again.');
      }
      return { text, modelUsed: model };
    } catch (error) {
      lastError = error;
      if (i < modelsToTry.length - 1 && isTransientModelError(error)) {
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

export const SIMULATION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    subject: { type: Type.STRING, enum: ['physics', 'chemistry', 'biology'] },
    gradeLevel: { type: Type.STRING },
    difficulty: { type: Type.STRING, enum: ['foundational', 'intermediate', 'advanced'] },
    estimatedMinutes: { type: Type.INTEGER },
    curriculumRef: { type: Type.STRING },
    summary: { type: Type.STRING },
    learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
    equipmentList: { type: Type.ARRAY, items: { type: Type.STRING } },
    safetyNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
    commonMisconceptions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          misconception: { type: Type.STRING },
          correction: { type: Type.STRING }
        },
        required: ['misconception', 'correction']
      }
    },
    instructions: { type: Type.ARRAY, items: { type: Type.STRING } },
    xpReward: { type: Type.INTEGER },
    simulation: {
      type: Type.OBJECT,
      properties: {
        mode: { type: Type.STRING },
        equationFormula: { type: Type.STRING },
        controls: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              label: { type: Type.STRING },
              unit: { type: Type.STRING },
              min: { type: Type.NUMBER },
              max: { type: Type.NUMBER },
              step: { type: Type.NUMBER },
              defaultValue: { type: Type.NUMBER }
            },
            required: ['id', 'label', 'unit', 'min', 'max', 'step', 'defaultValue']
          }
        },
        outputs: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              label: { type: Type.STRING },
              unit: { type: Type.STRING },
              expression: { type: Type.STRING },
              decimals: { type: Type.INTEGER }
            },
            required: ['id', 'label', 'unit', 'expression']
          }
        },
        visual: {
          type: Type.OBJECT,
          properties: {
            vesselType: {
              type: Type.STRING,
              enum: ['beaker', 'flask', 'chamber', 'circuit', 'ramp', 'optics', 'plant']
            },
            primaryColor: { type: Type.STRING },
            secondaryColor: { type: Type.STRING },
            hasBubbles: { type: Type.BOOLEAN },
            hasPrecipitate: { type: Type.BOOLEAN },
            hasFlame: { type: Type.BOOLEAN },
            description: { type: Type.STRING }
          },
          required: [
            'vesselType',
            'primaryColor',
            'secondaryColor',
            'hasBubbles',
            'hasPrecipitate',
            'hasFlame',
            'description'
          ]
        },
        presetScenarios: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              expectedObservation: { type: Type.STRING },
              paramValuesJson: {
                type: Type.STRING,
                description: 'JSON object string mapping control ids to numeric values'
              }
            },
            required: ['label', 'expectedObservation', 'paramValuesJson']
          }
        }
      },
      required: ['mode', 'equationFormula', 'controls', 'outputs', 'visual', 'presetScenarios']
    },
    assignment: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        dueDate: { type: Type.STRING },
        instructions: { type: Type.STRING },
        rubricPoints: { type: Type.ARRAY, items: { type: Type.STRING } }
      },
      required: ['title', 'dueDate', 'instructions', 'rubricPoints']
    },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          question: { type: Type.STRING },
          options: { type: Type.ARRAY, items: { type: Type.STRING } },
          correctIndex: { type: Type.INTEGER },
          explanation: { type: Type.STRING }
        },
        required: ['id', 'question', 'options', 'correctIndex', 'explanation']
      }
    }
  },
  required: [
    'title',
    'subject',
    'gradeLevel',
    'difficulty',
    'estimatedMinutes',
    'curriculumRef',
    'summary',
    'learningObjectives',
    'equipmentList',
    'instructions',
    'simulation',
    'assignment',
    'questions'
  ]
};

export function parseRequestBody(rawBody: unknown): Record<string, unknown> {
  if (!rawBody) return {};
  if (typeof rawBody === 'string') {
    try {
      return JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof rawBody === 'object') {
    return rawBody as Record<string, unknown>;
  }
  return {};
}

/** Reads `req.body` if already parsed by Express/Vercel, or falls back to reading the HTTP JSON stream. */
export async function readJsonBody(
  req: HttpIncomingMessage & { body?: unknown }
): Promise<unknown> {
  if (req.body !== undefined) {
    return req.body;
  }
  const MAX_STREAM_BYTES = 12 * 1024 * 1024;
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    totalBytes += buf.length;
    if (totalBytes > MAX_STREAM_BYTES) {
      throw new HttpError(413, 'Request body exceeds the 12 MB limit.');
    }
    chunks.push(buf);
  }
  return chunks.length > 0 ? Buffer.concat(chunks).toString('utf8') : {};
}

export async function handleVercelAiPost(
  req: HttpIncomingMessage & { body?: unknown },
  res: {
    setHeader: (name: string, value: string) => void;
    status: (code: number) => { json: (payload: unknown) => void };
  },
  processor: (
    rawBody: unknown,
    authHeader: string | string[] | undefined,
    deps?: AiServiceDeps
  ) => Promise<AiHandlerResult>
): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  try {
    const rawBody = await readJsonBody(req);
    const clientIp = extractClientIp(req.headers, req.socket?.remoteAddress);
    const result = await processor(rawBody, req.headers.authorization, { clientIp });
    if (result.headers) {
      for (const [key, value] of Object.entries(result.headers)) {
        res.setHeader(key, value);
      }
    }
    res.status(result.status).json(result.body);
  } catch (error) {
    const { status, message, headers } = formatApiError(error);
    if (headers) {
      for (const [key, value] of Object.entries(headers)) {
        res.setHeader(key, value);
      }
    }
    res.status(status).json({ error: message });
  }
}

export function getHealthPayload(): Record<string, unknown> {
  loadLocalEnv();
  return {
    ok: true,
    service: 'hezalab-africa',
    version: readPackageVersion(),
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    model: DEFAULT_MODEL,
    fallbackModel: FALLBACK_MODEL,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    authConfigured: Boolean(getSupabaseServerConfig())
  };
}

const TELEMETRY_KINDS = new Set(['web_vital', 'client_error']);

let cachedPackageVersion: string | null = null;

function readPackageVersion(): string {
  if (cachedPackageVersion) return cachedPackageVersion;
  try {
    const raw = fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8');
    const version = (JSON.parse(raw) as { version?: unknown }).version;
    cachedPackageVersion = typeof version === 'string' && version.trim().length > 0 ? version.trim() : 'unknown';
  } catch {
    cachedPackageVersion = 'unknown';
  }
  return cachedPackageVersion;
}

/**
 * Accepts anonymized client telemetry (`web_vital` or `client_error` kinds only),
 * strips unexpected fields, and never persists payloads. Returns an HTTP handler
 * result so the Express server and Vercel function behave identically.
 */
export function processTelemetry(rawBody: unknown): AiHandlerResult {
  const payload = parseRequestBody(rawBody);
  const kind = payload.type;
  if (typeof kind !== 'string' || !TELEMETRY_KINDS.has(kind)) {
    return { status: 400, body: { ok: false } };
  }
  if (kind === 'client_error') {
    console.warn('[telemetry:error]', {
      kind: String(payload.kind ?? 'runtime-error').slice(0, 32),
      route: String(payload.route ?? '/').slice(0, 80)
    });
  }
  return { status: 204, body: {} };
}

export async function processAiChat(
  rawBody: unknown,
  authHeader: string | string[] | undefined,
  deps?: AiServiceDeps
): Promise<AiHandlerResult> {
  let limitHeaders: Record<string, string> | undefined;
  try {
    const clientIp = deps?.clientIp || 'unknown';
    enforcePreAuthIpLimit(clientIp, deps);
    const staff = await verifyStaffAccess(authHeader, deps?.fetchFn);
    limitHeaders = enforceUserAndIpLimits('chat', staff.userId, clientIp, deps);

    const body = parseRequestBody(rawBody);
    const model = sanitizeModel(body.model);
    const messages = Array.isArray(body.messages) ? (body.messages as IncomingMessage[]) : [];
    if (messages.length > MAX_MESSAGES) {
      return {
        status: 400,
        body: { error: `Conversation history exceeds the ${MAX_MESSAGES}-message limit.` },
        headers: limitHeaders
      };
    }

    const { parts: docParts, names: docNames } = buildDocumentParts(body.documents);

    if (messages.length === 0 && docParts.length === 0) {
      return {
        status: 400,
        body: { error: 'Please enter a message or attach a document.' },
        headers: limitHeaders
      };
    }

    const ai = getAiClient(deps);
    const historyLines = messages
      .slice(-16)
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map(m => `${m.role === 'user' ? 'Teacher' : 'Gemma Assistant'}: ${m.content.slice(0, 6000)}`)
      .join('\n\n');

    const promptParts: Part[] = [
      ...docParts,
      {
        text:
          (docNames.length > 0
            ? `The teacher has attached ${docNames.length} soft document(s): ${docNames.join(', ')}.\n\n`
            : '') +
          (historyLines ? `Conversation:\n${historyLines}\n\n` : '') +
          'Respond clearly and practically as a science lab design partner for teachers. Summarize any experiment objectives, apparatus, variables, assignment tasks, or quiz questions found in the documents, and suggest interactive simulation parameters the teacher can generate next.'
      }
    ];

    const { text: reply, modelUsed } = await generateWithFallback(
      ai,
      model,
      { parts: promptParts },
      {
        systemInstruction:
          'You are HezaLab AI Lab Architect, powered by Gemma 4. You help secondary school science teachers convert soft documents (experiments, assignments, and quizzes in Physics, Chemistry, or Biology) into interactive virtual lab simulations, student assignments, and graded quizzes aligned with modern secondary curricula (including Rwanda REB CBC). Be concise, structured, and scientifically accurate. When ready, remind the teacher they can click "Generate Simulation" to build the live interactive workbench.'
      },
      deps?.primaryTimeoutMs ?? PRIMARY_TIMEOUT_MS
    );

    return { status: 200, body: { reply, modelUsed }, headers: limitHeaders };
  } catch (error) {
    const { status, message, headers } = formatApiError(error);
    return { status, body: { error: message }, headers: headers ?? limitHeaders };
  }
}

export async function processGenerateSimulation(
  rawBody: unknown,
  authHeader: string | string[] | undefined,
  deps?: AiServiceDeps
): Promise<AiHandlerResult> {
  let limitHeaders: Record<string, string> | undefined;
  try {
    const clientIp = deps?.clientIp || 'unknown';
    enforcePreAuthIpLimit(clientIp, deps);
    const staff = await verifyStaffAccess(authHeader, deps?.fetchFn);
    limitHeaders = enforceUserAndIpLimits('generate', staff.userId, clientIp, deps);

    const body = parseRequestBody(rawBody);
    const model = sanitizeModel(body.model);
    const messages = Array.isArray(body.messages) ? (body.messages as IncomingMessage[]) : [];
    if (messages.length > MAX_MESSAGES) {
      return {
        status: 400,
        body: { error: `Conversation history exceeds the ${MAX_MESSAGES}-message limit.` },
        headers: limitHeaders
      };
    }
    const customGoal = typeof body.prompt === 'string' ? body.prompt.slice(0, 4000) : '';
    const { parts: docParts, names: docNames } = buildDocumentParts(body.documents);

    if (docParts.length === 0 && messages.length === 0 && !customGoal.trim()) {
      return {
        status: 400,
        body: {
          error: 'Upload a soft document or describe your experiment in chat before generating a simulation.'
        },
        headers: limitHeaders
      };
    }

    const ai = getAiClient(deps);
    const conversationText = messages
      .slice(-16)
      .filter(m => m && typeof m.content === 'string')
      .map(m => `${m.role === 'user' ? 'Teacher' : 'Assistant'}: ${m.content.slice(0, 5000)}`)
      .join('\n\n');

    const defaultDue = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const parts: Part[] = [
      ...docParts,
      {
        text:
          `Teacher Context:\n${conversationText || 'None'}\n\n` +
          (customGoal ? `Explicit Generation Request: ${customGoal}\n\n` : '') +
          `Build a complete interactive virtual science laboratory package JSON with:\n` +
          `1. Accurate experiment metadata (subject MUST be physics, chemistry, or biology; curriculumRef aligned to REB CBC where suitable).\n` +
          `2. 2 to 4 calibrated numeric controls with simple alphanumeric lowercase ids (e.g., voltage, resistance, temp, angle, conc, light).\n` +
          `3. 2 to 4 live computed outputs whose "expression" field is a pure mathematical formula referencing ONLY those exact control ids, numbers, and operators (+, -, *, /, ^, (), sqrt, sin, cos, tan, log, ln, exp, abs, pi). Example: "voltage / resistance". NEVER use JS code, units, or unknown variable names in expression.\n` +
          `4. Visual configuration choosing the best vesselType: "beaker", "flask", "chamber", "circuit", "ramp", "optics", or "plant", plus hex primaryColor & secondaryColor.\n` +
          `5. 3 presetScenarios where paramValuesJson is a valid JSON string mapping control ids to numbers.\n` +
          `6. An assignment draft (default dueDate: "${defaultDue}") with 3-4 clear rubricPoints.\n` +
          `7. 3 to 5 multiple-choice quiz questions with exactly 4 options each and valid 0-based correctIndex.\n` +
          `Return ONLY valid JSON matching the requested schema.`
      }
    ];

    const { text: rawText, modelUsed } = await generateWithFallback(
      ai,
      model,
      { parts },
      {
        systemInstruction:
          'You are a scientific simulation engineer and curriculum author powered by Gemma 4. Produce scientifically accurate virtual experiments, safe arithmetic formulas using only declared control IDs, realistic apparatus setups, practical assignments, and rigorous multiple-choice assessments.',
        responseMimeType: 'application/json',
        responseSchema: SIMULATION_SCHEMA
      },
      deps?.primaryTimeoutMs ?? PRIMARY_TIMEOUT_MS
    );

    const parsed = parseJsonResponse(rawText);
    const rawSim = (parsed.simulation ?? {}) as Record<string, unknown>;
    const rawPresets = Array.isArray(rawSim.presetScenarios) ? rawSim.presetScenarios : [];

    const normalizedPresets = rawPresets.map((p: Record<string, unknown>) => {
      let values: Record<string, number> = {};
      if (typeof p.paramValuesJson === 'string') {
        try {
          const obj = JSON.parse(p.paramValuesJson) as Record<string, unknown>;
          for (const [k, v] of Object.entries(obj)) {
            const num = Number(v);
            if (Number.isFinite(num)) values[k] = num;
          }
        } catch {
          values = {};
        }
      }
      return {
        label: String(p.label ?? 'Preset'),
        expectedObservation: String(p.expectedObservation ?? ''),
        values
      };
    });

    const slug = String(parsed.title ?? 'custom-lab')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 36);

    const generated = {
      ...parsed,
      id: `ai-${slug || 'lab'}-${Date.now().toString(36)}`,
      xpReward: Number(parsed.xpReward) > 0 ? Number(parsed.xpReward) : 150,
      simulation: {
        ...rawSim,
        presetScenarios: normalizedPresets
      },
      sourceDocumentNames: docNames,
      generatedByModel: modelUsed,
      reviewStatus: 'ai-unreviewed',
      createdAt: new Date().toISOString()
    };

    return { status: 200, body: { lab: generated }, headers: limitHeaders };
  } catch (error) {
    const { status, message, headers } = formatApiError(error);
    return { status, body: { error: message }, headers: headers ?? limitHeaders };
  }
}

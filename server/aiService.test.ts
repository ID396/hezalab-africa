/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AiRateLimiter,
  DEFAULT_MODEL,
  FALLBACK_MODEL,
  getHealthPayload,
  handleVercelAiPost,
  processAiChat,
  processGenerateSimulation,
  processTelemetry,
  resetDefaultRateLimiter,
  type AiServiceDeps
} from './aiService';
import healthHandler from '../api/health';
import chatHandler from '../api/ai/chat';
import generateHandler from '../api/ai/generate-simulation';
import telemetryHandler from '../api/telemetry';

const ENV_KEYS = [
  'GEMINI_API_KEY',
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'AI_CHAT_RATE_LIMIT_PER_MIN',
  'AI_CHAT_DAILY_QUOTA',
  'AI_SIM_RATE_LIMIT_PER_MIN',
  'AI_SIM_DAILY_QUOTA',
  'AI_IP_PREAUTH_PER_MIN'
] as const;
const savedEnv: Record<string, string | undefined> = {};

function makeMockFetch(role: 'student' | 'teacher' | 'school', approved: boolean, validUser = true): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/auth/v1/user')) {
      return new Response(
        JSON.stringify(validUser ? { id: 'user-123' } : { error: 'invalid' }),
        { status: validUser ? 200 : 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.includes('/rest/v1/profiles')) {
      return new Response(
        JSON.stringify([{ role, role_approved: approved }]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response('Not found', { status: 404 });
  }) as typeof fetch;
}

describe('aiService and deployment API handlers', () => {
  beforeEach(() => {
    resetDefaultRateLimiter();
    for (const k of ENV_KEYS) {
      savedEnv[k] = process.env[k];
    }
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'anon-key-test';
    process.env.GEMINI_API_KEY = 'test-gemini-key';
  });

  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
  });

  it('reports health payload with configuration booleans', () => {
    const payload = getHealthPayload();
    expect(payload.ok).toBe(true);
    expect(payload.service).toBe('hezalab-africa');
    expect(typeof payload.version).toBe('string');
    expect((payload.version as string).length).toBeGreaterThan(0);
    expect(typeof payload.timestamp).toBe('string');
    expect(Number(payload.uptimeSeconds)).toBeGreaterThanOrEqual(0);
    expect(payload.model).toBe(DEFAULT_MODEL);
    expect(payload.fallbackModel).toBe(FALLBACK_MODEL);
    expect(payload.aiConfigured).toBe(true);
    expect(payload.authConfigured).toBe(true);
  });

  it('accepts only anonymized web_vital/client_error telemetry payloads', () => {
    expect(processTelemetry(null).status).toBe(400);
    expect(processTelemetry('not-json').status).toBe(400);
    expect(processTelemetry({ type: 'tracking_pixel' }).status).toBe(400);
    expect(processTelemetry({ type: 'web_vital', metric: 'LCP' }).status).toBe(204);
    expect(processTelemetry({ type: 'client_error', kind: 'TypeError', route: '/lab' }).status).toBe(204);
  });

  it('rejects unauthenticated and student/unapproved callers on AI endpoints', async () => {
    const unauth = await processAiChat({ messages: [{ role: 'user', content: 'Hi' }] }, undefined, {
      fetchFn: makeMockFetch('teacher', true)
    });
    expect(unauth.status).toBe(401);

    const invalidToken = await processAiChat({ messages: [{ role: 'user', content: 'Hi' }] }, 'Bearer bad', {
      fetchFn: makeMockFetch('teacher', true, false)
    });
    expect(invalidToken.status).toBe(401);

    const student = await processAiChat({ messages: [{ role: 'user', content: 'Hi' }] }, 'Bearer tok', {
      fetchFn: makeMockFetch('student', true)
    });
    expect(student.status).toBe(403);

    const unapprovedTeacher = await processGenerateSimulation({ prompt: 'Ohms law' }, 'Bearer tok', {
      fetchFn: makeMockFetch('teacher', false)
    });
    expect(unapprovedTeacher.status).toBe(403);
  });

  it('falls back through gemma-4-31b-it, gemma-4-26b-a4b-it, and gemini-3.5-flash-lite on 503 unavailability', async () => {
    const triedModels: string[] = [];
    const deps: AiServiceDeps = {
      fetchFn: makeMockFetch('teacher', true),
      createAiClient: () => ({
        models: {
          generateContent: async ({ model }) => {
            triedModels.push(model);
            if (model !== 'gemini-3.5-flash-lite') {
              const err = new Error('UNAVAILABLE: high demand') as Error & { status?: number };
              err.status = 503;
              throw err;
            }
            return { text: 'Chat reply from fallback model.' };
          }
        }
      })
    };

    const res = await processAiChat(
      { model: 'gemma-4-31b-it', messages: [{ role: 'user', content: 'Explain Ohm law' }] },
      'Bearer valid-token',
      deps
    );
    expect(res.status).toBe(200);
    expect(res.body.reply).toBe('Chat reply from fallback model.');
    expect(res.body.modelUsed).toBe('gemini-3.5-flash-lite');
    expect(triedModels).toEqual(['gemma-4-31b-it', 'gemma-4-26b-a4b-it', 'gemini-3.5-flash-lite']);
  });

  it('generates and normalizes a simulation blueprint for approved school staff', async () => {
    const simPayload = {
      title: 'Acid Base Titration',
      subject: 'chemistry',
      gradeLevel: 'Senior 5',
      difficulty: 'intermediate',
      estimatedMinutes: 30,
      curriculumRef: 'REB CBC S5',
      summary: 'Determine molarity via titration.',
      learningObjectives: ['Measure endpoint'],
      equipmentList: ['Burette', 'Conical flask'],
      instructions: ['Add indicator'],
      xpReward: 150,
      simulation: {
        mode: 'titration',
        equationFormula: 'C1*V1 = C2*V2',
        controls: [{ id: 'vol', label: 'Volume', unit: 'mL', min: 0, max: 50, step: 0.5, defaultValue: 10 }],
        outputs: [{ id: 'ph', label: 'pH', unit: '', expression: '7 + vol * 0.1', decimals: 2 }],
        visual: {
          vesselType: 'flask',
          primaryColor: '#0d9488',
          secondaryColor: '#99f6e4',
          hasBubbles: false,
          hasPrecipitate: false,
          hasFlame: false,
          description: 'Flask with indicator'
        },
        presetScenarios: [
          {
            label: 'Equivalence',
            expectedObservation: 'Neutral pH',
            paramValuesJson: '{"vol": 25}'
          }
        ]
      },
      assignment: {
        title: 'Titration Lab Report',
        dueDate: '2026-12-30',
        instructions: 'Submit table',
        rubricPoints: ['Accuracy']
      },
      questions: [
        {
          id: 'q1',
          question: 'What is neutral pH?',
          options: ['1', '7', '10', '14'],
          correctIndex: 1,
          explanation: 'Water at 25C is pH 7.'
        }
      ]
    };

    const deps: AiServiceDeps = {
      fetchFn: makeMockFetch('school', true),
      createAiClient: () => ({
        models: {
          generateContent: async () => ({
            text: `\`\`\`json\n${JSON.stringify(simPayload)}\n\`\`\``
          })
        }
      })
    };

    const res = await processGenerateSimulation(
      { model: 'gemma-4-26b-a4b-it', prompt: 'Titration lab' },
      'Bearer valid-token',
      deps
    );
    expect(res.status).toBe(200);
    const lab = res.body.lab as Record<string, unknown>;
    expect(lab.title).toBe('Acid Base Titration');
    expect(lab.generatedByModel).toBe('gemma-4-26b-a4b-it');
    expect(lab.reviewStatus).toBe('ai-unreviewed');
    const sim = lab.simulation as { presetScenarios: Array<{ values: Record<string, number> }> };
    expect(sim.presetScenarios[0].values).toEqual({ vol: 25 });
  });

  it('enforces HTTP methods on Vercel API handlers', async () => {
    const makeRes = () => {
      const state = { statusCode: 0, payload: null as unknown };
      const res = {
        status(code: number) {
          state.statusCode = code;
          return res;
        },
        json(data: unknown) {
          state.payload = data;
        }
      };
      return { res, state };
    };

    const h1 = makeRes();
    healthHandler({ method: 'POST', headers: {} } as never, h1.res as never);
    expect(h1.state.statusCode).toBe(405);

    const h2 = makeRes();
    healthHandler({ method: 'GET', headers: {} } as never, h2.res as never);
    expect(h2.state.statusCode).toBe(200);
    expect((h2.state.payload as { ok: boolean }).ok).toBe(true);

    const c1 = makeRes();
    await chatHandler({ method: 'GET', headers: {} } as never, c1.res as never);
    expect(c1.state.statusCode).toBe(405);

    const g1 = makeRes();
    await generateHandler({ method: 'GET', headers: {} } as never, g1.res as never);
    expect(g1.state.statusCode).toBe(405);
  });

  it('enforces telemetry handler methods and payload validation', async () => {
    const makeTelemetryRes = () => {
      const state = { statusCode: 0, payload: null as unknown, ended: false };
      const res = {
        status(code: number) {
          state.statusCode = code;
          return res;
        },
        json(data: unknown) {
          state.payload = data;
        },
        end() {
          state.ended = true;
        }
      };
      return { res, state };
    };

    const t1 = makeTelemetryRes();
    await telemetryHandler({ method: 'GET', headers: {} } as never, t1.res as never);
    expect(t1.state.statusCode).toBe(405);

    const t2 = makeTelemetryRes();
    await telemetryHandler({ method: 'POST', headers: {}, body: { type: 'unknown' } } as never, t2.res as never);
    expect(t2.state.statusCode).toBe(400);
    expect((t2.state.payload as { ok: boolean }).ok).toBe(false);

    const t3 = makeTelemetryRes();
    await telemetryHandler(
      { method: 'POST', headers: {}, body: { type: 'web_vital', metric: 'INP' } } as never,
      t3.res as never
    );
    expect(t3.state.statusCode).toBe(204);
    expect(t3.state.ended).toBe(true);
  });

  it('enforces per-user rate limits, daily quotas, and pre-auth IP limits', async () => {
    process.env.AI_CHAT_RATE_LIMIT_PER_MIN = '2';
    process.env.AI_CHAT_DAILY_QUOTA = '3';
    process.env.AI_IP_PREAUTH_PER_MIN = '10';

    let nowMs = 1_700_000_000_000;
    const rateLimiter = new AiRateLimiter();
    const deps: AiServiceDeps = {
      fetchFn: makeMockFetch('teacher', true),
      rateLimiter,
      now: () => nowMs,
      clientIp: '203.0.113.10',
      createAiClient: () => ({
        models: {
          generateContent: async () => ({ text: 'OK' })
        }
      })
    };

    const reqBody = { model: 'gemma-4-26b-a4b-it', messages: [{ role: 'user', content: 'Hi' }] };

    const r1 = await processAiChat(reqBody, 'Bearer tok', deps);
    expect(r1.status).toBe(200);
    expect(r1.headers?.['X-RateLimit-Remaining']).toBe('1');
    expect(r1.headers?.['X-Quota-Remaining']).toBe('2');

    const r2 = await processAiChat(reqBody, 'Bearer tok', deps);
    expect(r2.status).toBe(200);
    expect(r2.headers?.['X-RateLimit-Remaining']).toBe('0');

    // 3rd request in same minute hits per-minute rate limit
    const r3 = await processAiChat(reqBody, 'Bearer tok', deps);
    expect(r3.status).toBe(429);
    expect(r3.headers?.['Retry-After']).toBeDefined();

    // Advance past 1 minute window -> 3rd daily request succeeds, 4th hits daily quota
    nowMs += 61_000;
    const r4 = await processAiChat(reqBody, 'Bearer tok', deps);
    expect(r4.status).toBe(200);
    expect(r4.headers?.['X-Quota-Remaining']).toBe('0');

    nowMs += 61_000;
    const r5 = await processAiChat(reqBody, 'Bearer tok', deps);
    expect(r5.status).toBe(429);
    expect(String(r5.body.error)).toContain('Daily Heza AI quota');
  });

  it('rejects oversized message history and excessive attachments', async () => {
    const deps: AiServiceDeps = {
      fetchFn: makeMockFetch('teacher', true),
      createAiClient: () => ({
        models: {
          generateContent: async () => ({ text: 'OK' })
        }
      })
    };

    const tooManyMessages = Array.from({ length: 45 }, () => ({ role: 'user', content: 'hi' }));
    const resMsgs = await processAiChat({ messages: tooManyMessages }, 'Bearer tok', deps);
    expect(resMsgs.status).toBe(400);

    const tooManyDocs = Array.from({ length: 6 }, (_, i) => ({
      name: `doc-${i}.txt`,
      mimeType: 'text/plain',
      textContent: 'hello'
    }));
    const resDocs = await processAiChat({ documents: tooManyDocs }, 'Bearer tok', deps);
    expect(resDocs.status).toBe(400);
  });

  it('parses raw HTTP streams in handleVercelAiPost when req.body is undefined', async () => {
    const streamReq = {
      method: 'POST',
      headers: { authorization: '' },
      socket: { remoteAddress: '127.0.0.1' },
      async *[Symbol.asyncIterator]() {
        yield Buffer.from('{"messages":[]}');
      }
    };
    const headers: Record<string, string> = {};
    let statusCode = 0;
    let payload: unknown = null;
    const res = {
      setHeader(k: string, v: string) {
        headers[k] = v;
      },
      status(code: number) {
        statusCode = code;
        return {
          json(data: unknown) {
            payload = data;
          }
        };
      }
    };

    await handleVercelAiPost(streamReq as never, res, processAiChat);
    expect(statusCode).toBe(401);
    expect((payload as { error: string }).error).toContain('Sign in');
  });
});

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IncomingMessage, ServerResponse } from 'http';
import { processTelemetry, readJsonBody } from '../server/aiService.js';

interface ApiRequest extends IncomingMessage {
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => void;
  end: () => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  try {
    const rawBody = await readJsonBody(req);
    const result = processTelemetry(rawBody);
    if (result.status === 204) {
      res.status(204).end();
      return;
    }
    res.status(result.status).json(result.body);
  } catch {
    res.status(400).json({ ok: false });
  }
}

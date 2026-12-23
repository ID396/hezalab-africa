/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  extractClientIp,
  getHealthPayload,
  loadLocalEnv,
  processAiChat,
  processGenerateSimulation,
  processTelemetry,
  type AiHandlerResult
} from './server/aiService.ts';

loadLocalEnv();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

function sendAiResult(res: express.Response, result: AiHandlerResult): void {
  if (result.headers) {
    for (const [key, value] of Object.entries(result.headers)) {
      res.setHeader(key, value);
    }
  }
  res.status(result.status).json(result.body);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json(getHealthPayload());
  });

  app.post('/api/telemetry', (req, res) => {
    const result = processTelemetry(req.body);
    if (result.status === 204) {
      res.status(204).end();
      return;
    }
    res.status(result.status).json(result.body);
  });

  app.post('/api/ai/chat', async (req, res) => {
    const clientIp = extractClientIp(req.headers, req.ip || req.socket.remoteAddress);
    const result = await processAiChat(req.body, req.headers.authorization, { clientIp });
    sendAiResult(res, result);
  });

  app.post('/api/ai/generate-simulation', async (req, res) => {
    const clientIp = extractClientIp(req.headers, req.ip || req.socket.remoteAddress);
    const result = await processGenerateSimulation(req.body, req.headers.authorization, { clientIp });
    sendAiResult(res, result);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HezaLab server listening on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start HezaLab server:', err);
  process.exit(1);
});

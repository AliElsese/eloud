import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';
import { createApp } from './bootstrap.js';

let cachedServerPromise: Promise<Express> | null = null;

function getServer(): Promise<Express> {
  if (!cachedServerPromise) {
    cachedServerPromise = createApp()
      .then(async (app) => {
        await app.init();
        return app.getHttpAdapter().getInstance() as Express;
      })
      .catch((error: unknown) => {
        cachedServerPromise = null;
        throw error;
      });
  }

  return cachedServerPromise;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const server = await getServer();
  server(req, res);
}

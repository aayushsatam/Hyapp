import type { IncomingMessage, ServerResponse } from 'node:http';
import app, { purgeIfDue, ready } from '../server/index.js';

/** Vercel entry point: every /api/* request is rewritten here (see vercel.json). */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await ready;
  await purgeIfDue();
  return (app as unknown as (a: IncomingMessage, b: ServerResponse) => void)(req, res);
}

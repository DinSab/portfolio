import { isCompletion, isConversation } from '@/archive/chat-contract';
import { buildRequest } from './guide';

const windowMs = 15 * 60 * 1000;
const maxBytes = 20_000;
// Bounded sliding windows per warm server instance. No IP or chat text is logged.
const requests: { ip: string; time: number }[] = [];
function retryInSeconds(req: Request) {
  const ip = (req.headers.get('x-vercel-forwarded-for') ?? req.headers.get('x-forwarded-for') ?? 'local')
    .split(',')[0]
    .trim()
    .slice(0, 64);
  const now = Date.now();
  while (requests.length && requests[0].time <= now - windowMs) requests.shift();
  const client = requests.filter((entry) => entry.ip === ip);
  const first = requests.length >= 120 ? requests[0] : client.length >= 10 ? client[0] : undefined;
  if (first) return Math.max(1, Math.ceil((first.time + windowMs - now) / 1000));
  requests.push({ ip, time: now });
  return 0;
}

const noCache = { 'Cache-Control': 'no-store' };
function error(status: number, retryAfter?: number) {
  return Response.json(
    { error: status === 429 ? 'rate_limit' : status >= 500 ? 'unavailable' : 'bad_request' },
    {
      status,
      headers: { ...noCache, ...(retryAfter ? { 'Retry-After': String(retryAfter) } : {}) },
    },
  );
}

// Also enforce the byte budget for streamed requests without a Content-Length header.
async function readBody(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let bytes = 0,
    body = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode()) as unknown;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  // Next can give req.url an internal hostname behind a proxy.
  const url = new URL(req.url);
  const host = req.headers.get('host') ?? url.host;
  const protocol = req.headers.get('x-forwarded-proto') ?? url.protocol.slice(0, -1);
  if (req.headers.get('sec-fetch-site') === 'cross-site' || (origin && origin !== protocol + '://' + host))
    return error(403);
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return error(415);
  if (Number(req.headers.get('content-length')) > maxBytes) return error(413);
  const body = await readBody(req);
  if (!isConversation(body)) return error(400);
  const key = process.env.OPENAI_API_KEY;
  if (!key) return error(503);
  const retry = retryInSeconds(req);
  if (retry) return error(429, retry);

  try {
    const upstream = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(14000)]),
      body: JSON.stringify(buildRequest(body)),
    });
    if (!upstream.ok) return error(503);
    const result = await upstream.json();
    if (result.status !== 'completed' || !Array.isArray(result.output)) return error(502);
    for (const item of result.output) {
      if (item?.type !== 'message' || item.role !== 'assistant' || !Array.isArray(item.content)) continue;
      for (const part of item.content) {
        if (part?.type !== 'output_text' || typeof part.text !== 'string') continue;
        const reply: unknown = JSON.parse(part.text);
        if (isCompletion(reply)) return Response.json(reply, { headers: noCache });
      }
    }
    return error(502);
  } catch {
    // Avoid echoing prompts, provider diagnostics or secret values to the client.
    return error(503);
  }
}

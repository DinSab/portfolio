// One immutable receipt per spray, rather than a shared read/modify/write counter.
// A refill starts a new generation. All tabs listen for both storage and channel events.
const prefix = 'din-archive.flacon.v1.',
  capacity = 50;
let saved = true,
  gen = '0',
  receipts = new Set<string>(),
  channel: BroadcastChannel | undefined;
export const readLevel = () => Math.max(0, capacity - receipts.size) / capacity;
export const durable = () => saved;
const key = () => prefix + gen + '.';
const id = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
function read() {
  if (!saved) return;
  try {
    const era = localStorage.getItem(prefix + 'generation') || '0',
      keys = new Set<string>();
    const stem = prefix + era + '.';
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(stem)) keys.add(k);
    }
    gen = era;
    receipts = keys;
  } catch {
    saved = false;
  }
}
export function initLevel(update: () => void) {
  read();
  function sync() {
    if (!saved) return;
    read();
    update();
  }
  addEventListener('storage', (e) => {
    if (e.key === null || e.key.startsWith(prefix)) sync();
  });
  addEventListener('pageshow', sync);
  try {
    channel = new BroadcastChannel('din-archive-v1');
    channel.onmessage = sync;
  } catch {}
}
export function consumeSpray() {
  read();
  if (readLevel() <= 0) return;
  const k = key() + id();
  receipts.add(k);
  if (saved)
    try {
      localStorage.setItem(k, '1');
      channel?.postMessage(1);
    } catch {
      saved = false;
    }
}
export function refill() {
  read();
  if (readLevel() > 0) return false;
  const prev = receipts;
  gen = id();
  receipts = new Set();
  if (saved)
    try {
      localStorage.setItem(prefix + 'generation', gen);
      for (const key of prev) localStorage.removeItem(key);
      channel?.postMessage(1);
    } catch {
      saved = false;
    }
  return true;
}

import { createHash, timingSafeEqual } from "node:crypto";
import { BlobPreconditionFailedError, get, head, put } from "@vercel/blob";

export const runtime = "nodejs";
export const preferredRegion = "fra1";

const versionHeader = "X-Drawer-Version";
const binary = "application/octet-stream";
const digest = /^[a-f0-9]{64}$/;
// Never pass a wildcard or multiple ETags to a conditional write.
const tag = /^(?:(?:W\/)?"[a-zA-Z0-9._+=:/-]{1,128}"|[a-zA-Z0-9._+=:/-]{1,128})$/;
const readTag = (etag: string) => etag.replace(/^W\//, "");
const opaqueTag = (etag: string) => readTag(etag).replace(/^"|"$/g, "");

function reply(status: number, body: ReadableStream<Uint8Array> | null = null, version?: string) {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
    "Vary": "Authorization, X-Drawer-Version",
  });
  if (body) headers.set("Content-Type", binary);
  if (version) headers.set(versionHeader, version);
  return new Response(body, { status, headers });
}

function target(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  if ((origin !== null && origin !== url.origin) || request.headers.get("sec-fetch-site") === "cross-site") {
    return reply(403);
  }
  const owner = process.env.DRAWER_OWNER_SHA256;
  if (!owner || !digest.test(owner)) return reply(503);
  const token = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token || !timingSafeEqual(createHash("sha256").update(token).digest(), Buffer.from(owner, "hex"))) {
    return reply(401);
  }
  const photo = url.searchParams.get("photo");
  if (url.searchParams.size && (!photo || !digest.test(photo) || url.searchParams.size !== 1)) {
    return reply(400);
  }
  const version = photo ? null : request.headers.get(versionHeader);
  if (version !== null && !tag.test(version)) return reply(400);
  const path = photo ? `drawer/v1/photos/${photo}` : "drawer/v1/manifest";
  return { path, photo, version };
}

export async function GET(request: Request) {
  const item = target(request);
  if (item instanceof Response) return item;
  try {
    const result = await get(item.path, {
      access: "private", useCache: false, ifNoneMatch: item.version ? readTag(item.version) : undefined,
    });
    if (!result) return reply(404, null, item.photo ? undefined : "new");
    if (result.statusCode === 304) return reply(304, null, item.version ?? undefined);
    if (!item.photo && !result.blob.etag) return reply(503);
    return reply(200, result.stream, item.photo ? undefined : result.blob.etag);
  } catch {
    // A storage outage must never be mistaken for an empty wardrobe.
    return reply(503);
  }
}

async function readBody(request: Request, limit: number) {
  if (request.headers.get("content-type") !== binary) return reply(415);
  const length = request.headers.get("content-length");
  if (length && Number(length) > limit) return reply(413);
  const reader = request.body?.getReader();
  if (!reader) return reply(400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return reply(413);
    }
    chunks.push(value);
  }
  // Even an empty encrypted payload needs a 12-byte nonce and a 16-byte tag.
  if (size < 28 || (length && Number(length) !== size)) return reply(400);
  return Buffer.concat(chunks, size);
}

export async function PUT(request: Request) {
  const item = target(request);
  if (item instanceof Response) return item;
  if (!item.photo && !item.version) return reply(428);
  const body = await readBody(request, (item.photo ? 4 : 2) * 1024 * 1024).catch(() => reply(400));
  if (body instanceof Response) return body;
  const create = !!item.photo || item.version === "new";
  try {
    let match = create ? undefined : item.version!;
    // A private download can return a weak HTTP ETag even though the storage
    // API uses a strong object version. Confirm it and let Blob enforce CAS.
    if (match?.startsWith("W/")) {
      const current = await head(item.path);
      if (!current.etag || opaqueTag(current.etag) !== opaqueTag(match)) return reply(409);
      match = current.etag;
    }
    const result = await put(item.path, body, {
      access: "private", contentType: binary, addRandomSuffix: false,
      allowOverwrite: !create, ifMatch: match,
    });
    if (!item.photo && !result.etag) return reply(503);
    return reply(200, null, item.photo ? undefined : result.etag);
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError) return reply(item.photo ? 200 : 409);
    // Create collisions can also surface as generic SDK errors. Confirm the
    // exact key exists before treating a retried immutable photo as saved.
    if (create && await head(item.path).catch(() => null)) return reply(item.photo ? 200 : 409);
    return reply(503);
  }
}

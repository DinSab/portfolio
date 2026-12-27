/** @jest-environment node */
import { createHash } from "node:crypto";
import { BlobPreconditionFailedError, get, head, put } from "@vercel/blob";
import { GET, PUT } from "./route";

jest.mock("@vercel/blob", () => ({
  get: jest.fn(), head: jest.fn(), put: jest.fn(),
  BlobPreconditionFailedError: class extends Error {},
}));

const origin = "https://example.test";
const token = "ab".repeat(32);
const owner = createHash("sha256").update(token).digest("hex");
const photo = "3a".repeat(32);
const version = "X-Drawer-Version";
const binary = "application/octet-stream";
const bytes = Buffer.alloc(36, 1);
const manifest = "drawer/v1/manifest";
const originalEnv = process.env;

function request(method: "GET" | "PUT", headers = {}, search = "", body = bytes) {
  return new Request(origin + "/api/schrank" + search, {
    method,
    headers: { origin, authorization: "Bearer " + token, "content-type": binary, ...headers },
    body: method === "GET" ? undefined : body,
  });
}

beforeEach(() => {
  process.env = { ...originalEnv, DRAWER_OWNER_SHA256: owner };
  jest.resetAllMocks();
});
afterEach(() => { process.env = originalEnv; });

it("fails closed for missing or invalid owner configuration", async () => {
  delete process.env.DRAWER_OWNER_SHA256;
  expect((await GET(request("GET"))).status).toBe(503);
  process.env.DRAWER_OWNER_SHA256 = "invalid";
  expect((await PUT(request("PUT", { [version]: "new" }))).status).toBe(503);
  expect(get).not.toHaveBeenCalled();
  expect(put).not.toHaveBeenCalled();
});

it.each([
  [{ authorization: "" }, 401],
  [{ authorization: "Bearer " + "12".repeat(32) }, 401],
  [{ authorization: "Bearer " + owner }, 401],
  [{ origin: "https://other.test" }, 403],
  [{ "sec-fetch-site": "cross-site" }, 403],
] as const)("rejects bad authentication and cross-site requests before accessing storage (%#)", async (headers, status) => {
  for (const response of [
    await GET(request("GET", headers)), await PUT(request("PUT", headers, "?photo=" + photo)),
  ]) {
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.has("access-control-allow-origin")).toBe(false);
  }
  expect(get).not.toHaveBeenCalled();
  expect(head).not.toHaveBeenCalled();
  expect(put).not.toHaveBeenCalled();
});

it("only accepts exact paths, keys and conditional writes", async () => {
  for (const search of ["?path=foo", "?photo=../foo", "?photo=", "?photo=" + photo + "&photo=" + photo]) {
    expect((await GET(request("GET", {}, search))).status).toBe(400);
  }
  expect((await PUT(request("PUT"))).status).toBe(428);
  for (const invalid of ["*", '"a", "b"', ""]) {
    expect((await PUT(request("PUT", { [version]: invalid }))).status).toBe(400);
  }
  expect(get).not.toHaveBeenCalled();
  expect(put).not.toHaveBeenCalled();
});

it("checks the media type, envelope size and actual stream length", async () => {
  const create = { [version]: "new" };
  expect((await PUT(request("PUT", { ...create, "content-type": "text/html" }))).status).toBe(415);
  expect((await PUT(request("PUT", create, "", Buffer.alloc(27)))).status).toBe(400);
  expect((await PUT(request("PUT", create, "", Buffer.alloc(2 ** 21 + 1)))).status).toBe(413);
  expect((await PUT(request("PUT", {}, "?photo=" + photo, Buffer.alloc(2 ** 22 + 1)))).status).toBe(413);
  expect(put).not.toHaveBeenCalled();
});

it("streams only the private bytes and the exact version, bypassing outdated cached versions", async () => {
  (get as jest.Mock).mockResolvedValue({
    statusCode: 200, blob: { etag: '"v1"', url: "private-url" }, stream: new Response(bytes).body,
  });
  const res = await GET(request("GET"));
  expect(get).toHaveBeenCalledWith(manifest, { access: "private", useCache: false });
  expect(res.status).toBe(200);
  expect(res.headers.get(version)).toBe('"v1"');
  expect(res.headers.get("content-type")).toBe(binary);
  expect(res.headers.get("cache-control")).toContain("no-store");
  expect(Buffer.from(await res.arrayBuffer())).toEqual(bytes);
  (get as jest.Mock).mockResolvedValue({ statusCode: 304, stream: null });
  const fresh = await GET(request("GET", { [version]: '"v1"' }));
  expect(fresh.status).toBe(304);
  expect(get).toHaveBeenLastCalledWith(manifest, { access: "private", useCache: false, ifNoneMatch: '"v1"' });
});

it("revalidates weak HTTP versions and still conditionally writes against the actual storage tag", async () => {
  const headers = { [version]: 'W/"abc123"' };
  (get as jest.Mock).mockResolvedValue({ statusCode: 304, stream: null });
  expect((await GET(request("GET", headers))).status).toBe(304);
  expect(get).toHaveBeenCalledWith(manifest, expect.objectContaining({ ifNoneMatch: '"abc123"' }));
  (head as jest.Mock).mockResolvedValueOnce({ etag: "abc124" }).mockResolvedValueOnce({ etag: "abc123" });
  expect((await PUT(request("PUT", headers))).status).toBe(409);
  expect(put).not.toHaveBeenCalled();
  (put as jest.Mock).mockResolvedValueOnce({ etag: "abc125" });
  expect((await PUT(request("PUT", headers))).status).toBe(200);
  expect(put).toHaveBeenCalledWith(manifest, bytes, expect.objectContaining({ ifMatch: "abc123" }));
});

it("distinguishes missing records from provider errors and hides provider messages", async () => {
  (get as jest.Mock).mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("sensitive"));
  expect((await GET(request("GET"))).status).toBe(404);
  const res = await GET(request("GET"));
  expect(res.status).toBe(503);
  expect(await res.text()).toBe("");
});

it("only creates once, requires the last exact version for updates and returns 409 on conflicts", async () => {
  (put as jest.Mock).mockResolvedValueOnce({ etag: '"v1"' })
    .mockRejectedValueOnce(new Error("exists"))
    .mockRejectedValueOnce(new BlobPreconditionFailedError());
  (head as jest.Mock).mockResolvedValue({ pathname: manifest });
  const create = { [version]: "new" };
  const res = await PUT(request("PUT", create));
  expect(res.status).toBe(200);
  expect(res.headers.get(version)).toBe('"v1"');
  expect(put).toHaveBeenCalledWith(manifest, bytes, {
    access: "private", addRandomSuffix: false, allowOverwrite: false, contentType: binary,
  });
  expect((await PUT(request("PUT", create))).status).toBe(409);
  expect((await PUT(request("PUT", { [version]: '"v1"' }))).status).toBe(409);
  expect(put).toHaveBeenLastCalledWith(manifest, bytes, expect.objectContaining({
    access: "private", allowOverwrite: true, ifMatch: '"v1"',
  }));
});

it("supports immutable photo retries but never claims an unsuccessful upload", async () => {
  const search = "?photo=" + photo;
  const path = "drawer/v1/photos/" + photo;
  (put as jest.Mock).mockRejectedValue(new Error("unknown"));
  (head as jest.Mock).mockRejectedValueOnce(new Error("unavailable")).mockResolvedValueOnce({ pathname: path });
  expect((await PUT(request("PUT", {}, search))).status).toBe(503);
  expect((await PUT(request("PUT", {}, search))).status).toBe(200);
  expect(put).toHaveBeenCalledWith(path, bytes, expect.objectContaining({ access: "private", allowOverwrite: false }));
  (get as jest.Mock).mockResolvedValueOnce({ statusCode: 200, stream: new Response(bytes).body });
  const res = await GET(request("GET", {}, search));
  expect(Buffer.from(await res.arrayBuffer())).toEqual(bytes);
  expect(get).toHaveBeenCalledWith(path, expect.objectContaining({ access: "private" }));
});

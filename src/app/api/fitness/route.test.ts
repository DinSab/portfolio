/** @jest-environment node */
import { createHash } from "node:crypto";
import { get, put, head, BlobPreconditionFailedError } from "@vercel/blob";
import { GET, PUT } from "./route";
jest.mock("@vercel/blob",()=>({get:jest.fn(),put:jest.fn(),head:jest.fn(),BlobPreconditionFailedError:class extends Error{}}));
const token="ab".repeat(32), owner=createHash("sha256").update(token).digest("hex"), original=process.env;
const version="X-Fitness-Version", body=Buffer.alloc(48,17);
const req=(method:"GET"|"PUT",headers={},query="")=>new Request("https://example.test/api/fitness"+query,{method,headers:{Authorization:"Bearer "+token,"Content-Type":"application/octet-stream",...headers},body:method==="PUT"?body:undefined});
beforeEach(()=>{jest.resetAllMocks();process.env={...original,FITNESS_OWNER_SHA256:owner};});
afterEach(()=>{process.env=original;});
it("fails closed before storage if unavailable or unauthorized", async()=>{
 delete process.env.FITNESS_OWNER_SHA256;expect((await GET(req("GET"))).status).toBe(503);
 process.env.FITNESS_OWNER_SHA256=owner;
 for (const headers of [{Authorization:""},{Authorization:"Bearer "+"12".repeat(32)},{Authorization:"Bearer "+owner},{Origin:"https://evil.test"}]){
  expect([401,403]).toContain((await GET(req("GET",headers))).status);
  expect([401,403]).toContain((await PUT(req("PUT",{...headers,[version]:"new"}))).status);
 }
 expect(get).not.toHaveBeenCalled();expect(put).not.toHaveBeenCalled();
});
it("isolates the path, distinguishes outage from empty, requires CAS",async()=>{
 expect((await GET(req("GET",{},"?path=drawer"))).status).toBe(400);
 expect((await PUT(req("PUT"))).status).toBe(428);
 expect((await PUT(req("PUT",{[version]:"*"}))).status).toBe(400);
 (get as jest.Mock).mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("internal"));
 expect((await GET(req("GET"))).headers.get(version)).toBe("new");
 expect((await GET(req("GET"))).status).toBe(503);
 expect(get).toHaveBeenCalledWith("fitness/v1/manifest",expect.objectContaining({access:"private",useCache:false}));
});
it("saves private bytes and reads them with no caching, rejects conflicting update",async()=>{
 (put as jest.Mock).mockResolvedValueOnce({etag:'"v1"'}).mockRejectedValueOnce(new BlobPreconditionFailedError());
 let res=await PUT(req("PUT",{[version]:"new"}));expect(res.status).toBe(200);expect(res.headers.get(version)).toBe('"v1"');
 expect(put).toHaveBeenCalledWith("fitness/v1/manifest",body,expect.objectContaining({access:"private",allowOverwrite:false}));
 expect((await PUT(req("PUT",{[version]:'"v1"'}))).status).toBe(409);
 (get as jest.Mock).mockResolvedValueOnce({statusCode:200,blob:{etag:'"v1"'},stream:new Response(body).body});
 res=await GET(req("GET"));expect(res.headers.get("cache-control")).toContain("no-store");expect(Buffer.from(await res.arrayBuffer())).toEqual(body);expect(head).not.toHaveBeenCalled();
});

/** @jest-environment node */
import {createHash,hkdfSync} from "node:crypto";
import {deviceKey,fitnessKeys} from "./vault";
it("uses the declared verifier derivation, authenticates ciphertext and isolates from other keys",async()=>{
 const input="A".repeat(32), keys=await fitnessKeys(await deviceKey(input));
 const expected=Buffer.from(hkdfSync("sha256",Buffer.from(input),Buffer.from("fitness:v1"),Buffer.from("auth"),32)).toString("hex");
 expect(keys.token).toBe(expected);expect(createHash("sha256").update(keys.token).digest("hex")).toMatch(/^[a-f0-9]{64}$/);
 const body=await keys.encode("journal",{fictional:"Test record"});
 expect(Buffer.from(body).includes(Buffer.from("Test record"))).toBe(false);
 expect(await keys.decode("journal",body)).toEqual({fictional:"Test record"});
 const wrong=await fitnessKeys(await deviceKey("B".repeat(32)));
 await expect(wrong.decode("journal",body)).rejects.toThrow();
 await expect(keys.decode("different",body)).rejects.toThrow();
});

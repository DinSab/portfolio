# Drawer

Open `/schrank` in the portfolio. The page has its own device login, personal gallery and browser-side mixer. The logo navigates back to DIN / ARCHIVE with a full document load. There is no home page link or route prefetch.

## Private sync

The production project connects a private Vercel Blob store using `BLOB_STORE_ID` and Vercel OIDC. The API checks `DRAWER_OWNER_SHA256` before any storage request. Environments without an owner verifier fail closed. Keep the device key and personal backups out of the repo and all public assets.

The owner key is 32 random base32 characters. Each browser imports it once via a local QR reader, key file or manual entry. Web Crypto HKDF produces separate keys for authentication, AES-GCM encryption and opaque image IDs. The configured verifier is the SHA-256 hex digest of the UTF-8 bearer string produced by `unlockKeys` in `vault.ts`. Only this verifier goes into server configuration. There is no public registration or password reset. A copy of the key grants full access. For recovery keep it in a password manager. Losing all copies and connected devices makes the cloud data unrecoverable.

An authorized browser stores a non-exportable CryptoKey in IndexedDB until sign-out. Use a personal browser profile. A signed-in profile can open the wardrobe without an extra prompt. The local cache and pending changes stay encrypted across sign-out. Sign-out removes the device key. Old local records are migrated in a single transaction after successful authentication. Encrypted changes are retried on focus, reconnect and while the tab is active. Conditional writes and a three-way merge protect concurrent edits. Conflicting fields require a choice in the app. Removed photos leave the active manifest. Immutable encrypted image objects may remain in the private store.

## Personal wardrobe

- New wardrobes start empty. Existing browsers and v1 backups retain personal items and photos. Imported sample IDs are filtered out, including in mixed looks. Only looks with personal pieces remain.
- The user can add individual pieces without photos or paste one piece per line under **Liste einfügen**. The list preview accepts plain names or `Name | Kategorie | Farbe | Style, Style`. Import appends new pieces without replacing the current wardrobe. The original text stays in this browser. Attach a photo later by editing a piece. A mixed outfit with missing photos shows names, colours and categories.
- Each photo is decoded and re-encoded on the device with a maximum long edge of 1100 pixels. The photo editor lets the user keep the scaled original or a transparent cutout. It stores only the chosen version. Use one garment per photo. Images with people or busy backgrounds may require manual corrections.
- Browser storage is scoped to the current origin, including the port. The IndexedDB database `din-drawer-v1` keeps metadata and encrypted images separate. The normal portfolio analytics components remain in the root layout. Drawer does not send photos, filenames, outfit choices or tags to them.
- Settings export a versioned, unencrypted JSON file containing the photos. Version 2 explicitly lists pieces without photos. Treat the backup as private. Restoring replaces the synchronized wardrobe on all devices.
- The wardrobe filters only narrow the gallery. The style dropdown in the mixer restricts all proposed pieces. Unavailable pieces cannot be pinned or included in suggestions. Saved outfits retain unavailable items as history and show a warning. Opening one offers a replacement.
- The recommender samples bounded combinations by garment slot and ranks colour, style overlap, favourites, novelty and similarity to the three closest saved looks. It uses up to 50 recent saved looks as local examples. No cloud service or language model is involved. Incomplete wardrobes produce partial outfits without invented items.

## Photo analysis

The browser dynamically imports `photo.ts` after a file is selected. The first opaque photo starts a module worker in `public/schrank/ai/extract.mjs`. Its same-origin WebAssembly runtime and model are separate static files, about 16.5 MB together before HTTP compression. The worker uses one thread and terminates after 60 seconds of inactivity. Transparent inputs skip inference. If the model fails to load, the original remains usable.

- [U²-Net](https://github.com/xuebinqin/U-2-Net) by Xuebin Qin, Zichen Zhang, Chenyang Huang, Masood Dehghan, Osmar Zaiane and Martin Jagersand. The small U²-NetP model performs foreground segmentation. See [Apache 2.0](../../../public/schrank/ai/U2NET-LICENSE.txt).
- [rembg ONNX export](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx) distributed unmodified. SHA-256 `309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`. See [rembg MIT licence](../../../public/schrank/ai/REMBG-LICENSE.txt).
- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime/tree/v1.23.2/js/web) uses the three unchanged files `ort.wasm.min.mjs`, `ort-wasm-simd-threaded.mjs` and `ort-wasm-simd-threaded.wasm` from the npm package `onnxruntime-web@1.23.2/dist`. See [MIT licence](../../../public/schrank/ai/ORT-LICENSE.txt) and [third-party notices](../../../public/schrank/ai/ORT-ThirdPartyNotices.txt). Keep these files at the same version when updating.
- The remaining suggestions are estimates. A small classifier compares the alpha silhouette against the example pieces in `shapes.json` at 12 × 12 resolution, with an aspect ratio penalty. Filename hints may override it. Colour uses a centre-weighted histogram. None of these guesses is required for saving.
- Only local classifier templates and legacy IDs are retained. No product images or personal wardrobe data are distributed with the site.

## Checks

Run `npm ci`, `npm run test:ci`, `npm run lint` and `npm run build`. Start the production server with `npm run start`. In a clean browser profile, compare network logs on `/` and `/classic` against the previous revision. Neither route should request `/schrank`, `.onnx` or `.wasm`. On `/schrank`, verify the same model isolation before selecting a photo. Try a multi-photo import, an immediate reload after a backup restore, a pinned piece moved to laundry and blocked model downloads.

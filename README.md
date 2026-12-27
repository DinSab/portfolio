# DIN / ARCHIVE

[Explore the portfolio](https://www.din-sabic.ch/) through five fragrance notes. Press the bottle to explore by hand or choose Director Mode for a narrated tour. English is the default. [Start with German narration](https://www.din-sabic.ch/?lang=de) or switch languages during the tour.

## Interactive portfolio

- The Next.js home page renders the stage from `src/archive/stage.html`. The browser loads the Three.js scene through `src/app/ArchiveBoot.tsx`.
- The scene, particles and interactions live in `src/archive/`. Director Mode uses timing data from `src/archive/voice/` and requests the selected audio from `public/archive/audio/` on demand.
- Keep raw recordings and voice model files outside the public site. Only the final MP3 tracks belong in the release.
- The [classic portfolio](https://www.din-sabic.ch/classic) remains available with its original sections. Old section links redirect to it.

## Drawer

Open `/schrank` directly. The German wardrobe is a separate static Next.js route. The archive and classic portfolio do not import or prefetch it. See [Drawer](src/app/schrank/README.md) for photo processing, backup, model provenance and performance checks.

## SG-Live and local daylight

Open `/sg-live?lang=de` or `/sg-live?lang=en` for the interactive city miniature. Choose a bus or train on the map or in the searchable board. The board offers a preview for upcoming departures. Drag to pan, use the zoom controls or the keyboard, and press Home to restore the overview. The static model uses an orthographic projection, cached in a canvas so it works without WebGL.

The server endpoint `/api/st-gallen/traffic` reads public station boards for the city centre and nearby approaches, using [transport.opendata.ch](https://transport.opendata.ch/docs.html). Timetable data from [opentransportdata.swiss](https://opentransportdata.swiss/). It fetches a fixed set of boards, shares requests per minute and needs no access token. The map estimates vehicle progress between scheduled stops using real-time predictions where available. The vehicles do not transmit GPS positions to the portfolio. Partial results are marked. If all sources fail, the site switches to a labelled simulation.

The miniature and the archive calculate light from the sun's approximate elevation in St. Gallen. Display times use `Europe/Zurich`. Manual summer and winter modes are remembered in `din-archive.season`. To preview a mode for one visit, add `season=summer`, `season=winter` or `season=auto` to the query string.

- [Map data](public/sg-live/altstadt.json) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), provided under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Footprints, green spaces, trees, roads and railways are cropped and simplified. Building heights, roofs and façades are illustrative.
- [Bus corridors](public/sg-live/strecken.json) from [RIZ Stadt St.Gallen, Liniennetz VBSG](https://daten.stadt.sg.ch/explore/dataset/ov-vbsg/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Sections are cropped, simplified and joined. [Rail segments](public/sg-live/gleise.json) are derived from OpenStreetMap under the same ODbL 1.0 terms as the map above. All coordinates are rounded local metres east and south of 9.37445° E, 47.4248° N.
- The server route `/api/st-gallen` retrieves the STG station's 10-minute temperature and precipitation readings from [MeteoSwiss SwissMetNet](https://opendatadocs.meteoswiss.ch/a-data-groundbased/a1-automatic-weather-stations). It needs no API key. Source: MeteoSwiss. When precipitation is measured, the scene uses snow up to 1 °C and rain above that. A missing or stale reading leaves the observation blank and the manual weather controls available.

## Sillage AI

Choose “Ask Sillage AI” on the opening screen or press the small bottle after the intro. Sillage answers general questions in German and English as well as questions about Din’s projects, work history, studies and availability. General answers use model knowledge without live web access. For answers about Din, the server supplies selected public facts from `src/data/profile.json` and the archive. The visitor chooses whether to follow a suggested link or start the tour.

The client posts the current question and up to three recent exchanges to `/api/sillage`. The server uses the existing server-only `OPENAI_API_KEY` to generate a short answer with GPT-5.4 mini. The Responses API request sets `store: false`. Only selected published profile fields and archive copy are supplied as reference material. The model may suggest one destination from a fixed list. Navigation parameters are resolved locally and require a click. No model-provided HTML or links are rendered.

The page keeps up to 14 exchanges in memory. Clear chat cancels the active request and removes local history. Only fragrance and existing archive preferences use local storage. Each warm server instance allows 10 requests per IP and 120 requests in total per 15 minutes. These limits reset on cold starts and do not enforce a deployment-wide spending cap. The route limits request size, history, duration and generated tokens.

Set `OPENAI_API_KEY` in the server environment (locally in `.env.local`) for general answers. If the server is unavailable or rate limited, a labelled local fallback only matches questions about Din and the portfolio to reviewed answers on the device. It uses the bundled neural classifier and, where already available, the browser’s Prompt API. It never downloads a browser model.

To update the classifier, edit the bilingual examples in `scripts/train-sillage.mjs`, run `node scripts/train-sillage.mjs`, then run `npm run test:ci`. Commit the regenerated `src/archive/intent.json` with the examples. No visitor text is used for training.

## Classic portfolio

- Responsive layout with `Navbar`, `Section`, `ProjectCard`, and `Footer` components
- Centralized content config in `src/content/portfolio.ts`
- SCSS modules with shared `variables.scss` and `mixins.scss`
- App Router structure under `src/app` (Next.js 16)
- Separate chat at `/api/chat` with a local fallback and optional server-side OpenAI integration
- ESLint + TypeScript for quality and DX

## Tech Stack

- Next.js 16, React 19
- TypeScript 5
- SCSS (Sass)
- Tailwind CSS 4 (postcss plugin included; optional)
- ESLint 9

## Project Structure

```
src/
	app/
		layout.tsx        # App shell (metadata, layout)
		page.tsx          # DIN / ARCHIVE
		classic/page.tsx  # Classic portfolio
		api/
			chat/route.ts   # POST /api/chat (stub)
	components/         # UI components (Navbar, Footer, etc.)
	content/
		portfolio.ts      # Profile, skills, projects, contact
	styles/
		variables.scss    # Theme colors, spacing, typography
		mixins.scss       # Common mixins
		components/*.scss # Component-specific styles
public/               # Static assets
```

## Getting Started

Prerequisites: Node.js 18+ and npm.

Install dependencies and start the dev server:

```bash
npm install
npm run dev
```

Open http://localhost:3000 to view the app.

## Scripts

- `npm run dev` – start development server
- `npm run build` – build for production
- `npm run start` – run production build locally
- `npm run lint` – run ESLint

## Content & Customization

Update your profile, skills, projects, and contact info in:

- `src/content/portfolio.ts` – edit `firstName`, `role`, `location`, `intro`, `about`, `skills`, `projects`, `contact`

Adjust global theme and component styles:

- `src/styles/variables.scss` – colors (`$bg`, `$text`), spacing, etc.
- `src/styles/components/*.scss` – per-component styles
- `src/app/globals.scss` – base resets and global styles

Tailwind v4 is available via PostCSS if you prefer utility classes. SCSS modules are the default in this project.

## API: Chat Stub

`POST /api/chat`

- Request body: `{ "message": string }`
- Response: `{ "reply": string }` (placeholder)

Example:

```bash
curl -X POST http://localhost:3000/api/chat \
	-H "Content-Type: application/json" \
	-d '{"message":"Hallo!"}'
```

This is a stub meant to be replaced with an LLM integration (OpenAI, local, RAG, etc.).

## Deployment

Any Node-compatible host works. Typical options:

- Vercel: zero-config Next.js deployments
- Docker/VM: `npm run build` then `npm run start`

Environment variables: none required yet. Add as you integrate services (e.g., for the chat route).

## Roadmap Ideas

- Replace chat stub with a real model
- Add project screenshots and live links
- Light/Dark theme toggle via CSS variables
- Unit tests for components

## License

Personal portfolio project. Use and adapt for your own profile.

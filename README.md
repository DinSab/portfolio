# DIN / ARCHIVE

[Explore the portfolio](https://www.din-sabic.ch/) through five fragrance notes. Press the bottle to explore by hand or choose Director Mode for a narrated tour. English is the default. [Start with German narration](https://www.din-sabic.ch/?lang=de) or switch languages during the tour.

## Interactive portfolio

- The Next.js home page renders the stage from `src/archive/stage.html`. The browser loads the Three.js scene through `src/app/ArchiveBoot.tsx`.
- The scene, particles and interactions live in `src/archive/`. Director Mode uses timing data from `src/archive/voice/` and requests the selected audio from `public/archive/audio/` on demand.
- Keep recordings and model files outside the public site. Only the final MP3 tracks belong in the release.
- The [classic portfolio](https://www.din-sabic.ch/classic) remains available with its original sections. Old section links redirect to it.

## Classic portfolio

- Responsive layout with `Navbar`, `Section`, `ProjectCard`, and `Footer` components
- Centralized content config in `src/content/portfolio.ts`
- SCSS modules with shared `variables.scss` and `mixins.scss`
- App Router structure under `src/app` (Next.js 16)
- Chat API stub at `/api/chat` ready for LLM integration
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

# INF-3 · Page views with jacket

**Priority:** P2 · **Area:** Infra · **Type:** Feature

## User story

As the owner, I want swap to report page views to my self-hosted tracker (jacket), so I see who
plays without a third-party analytics service.

## Description

jacket ticket INT-5: one `<script defer src="$JACKET_URL/s.js">` tag in the built page. No
server middleware: the only non-static endpoint is the `/ws` WebSocket. The tag only goes in when
`JACKET_URL` is set at build time, so dev and a fresh checkout send nothing.

## Current situation (as-is)

- [index.html](../apps/web/index.html) has no tracking.
- The client is built on the server (`npm run build`, [DEPLOY.md](../DEPLOY.md)) or in the
  Docker build stage ([Dockerfile](../Dockerfile), `COPY . .`).

## Desired result (to-be)

- A small `jacket` plugin in [vite.config.ts](../apps/web/vite.config.ts) (`apply: 'build'`)
  adds the tag to `<head>` when `JACKET_URL` is set, read with Vite's `loadEnv` from the shell or
  a git-ignored `apps/web/.env.production.local`.
- `JACKET_URL` documented in [DEPLOY.md](../DEPLOY.md) § Page views; a `swap` entry (origin
  only) in jacket's `sites.json`.

## Acceptance criteria

- [x] With `JACKET_URL` set, the built `index.html` has `<script defer src="…/s.js">` in
      `<head>`. (`JACKET_URL=http://127.0.0.1:18331 npm run build` and, separately, the same
      value in `apps/web/.env.production.local`: the tag is there both times)
- [x] Unset (dev, fresh checkout): no tag and no placeholder left in the built HTML; `vite dev`
      never adds it (`apply: 'build'`). (`npm run build` without it: no `s.js`, `JACKET` or `%`
      in `dist/index.html`)
- [x] A page view lands in jacket. (local jacket on :18331 with a `swap` origin
      `http://localhost:4173`, `vite preview`, headless Chrome loads `/`: one `page` row for
      `swap`, path `/`)
- [ ] A page view from production lands in jacket. — not ticked: needs `JACKET_URL` on the
      server and the `swap` entry in jacket's `sites.json`
- [x] `npm run check` passes. (tsc clean, 94 tests)

## Notes

- Needs jacket deployed (jacket INF-2). jacket's `s.js` also sends on `pushState` /
  `popstate`; swap does not change paths in-game, so it is one view per visit.

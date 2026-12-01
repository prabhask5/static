# static.prabhas.io

Markdown pages built by Eleventy and served by Caddy from one container. `README.md` covers adding pages, the theme and deploying; [`ARCHITECTURE.md`](ARCHITECTURE.md) explains every part in depth; `docs/development.md` covers the commands. This file holds the rules.

## Layout

| Path | What |
|---|---|
| `*.md` (anywhere but `docs/`, `tests/`, `dev/`) | A page each, at the same path without `.md` |
| `index.md`, `404.md` | Home page (with the generated table of contents) and the not-found page |
| `eleventy.config.js` | Permalinks, titles, the `cleanUrl` and `pageTree` filters (exported for the tests), what is ignored |
| `_includes/base.njk`, `assets/` | Layout and theme |
| `Caddyfile`, `Dockerfile` | Serving: clean URLs, `.html` → clean redirect, `/health`, 404 page, asset caching |
| `tests/site.test.mjs` | The filters and a real build of a copy of the site |
| `tests/image.test.sh` | The built image, started with Docker and checked over HTTP |

## Rules

- **URLs are permanent.** Pages are linked from extension stores and app listings (the privacy policy). Never move or rename a published page; if you must, add a redirect to the `Caddyfile` and a check to `tests/image.test.sh`.
- **Only pages are published.** A Markdown file that is about the repository (`README.md`, `CLAUDE.md`, `ARCHITECTURE.md`, `docs/**`) goes in `eleventy.config.js`'s ignore list. `tests/site.test.mjs` fails if one is published.
- `markdownTemplateEngine: false`: pages are plain Markdown. A `{{` in a policy must never be evaluated.
- `/health` is what Docker's `HEALTHCHECK` and the uptime monitor call: keep it `200 ok`, uncached.
- The table of contents order (folders first, then files, natural order) is tested; change the test with it.

## Deploying

A Dokploy Application builds the `Dockerfile` on every push to `main` (Auto Deploy). Traefik terminates TLS in front of Caddy's plain HTTP on port 80. dokploy-bridge reports each deploy to GitHub's Deployments and creates the uptime monitor from the `health:` line in the app's description.

## Outside programs

Eleventy 3.1.8 (`package-lock.json`), Caddy 2 (`caddy:2-alpine`), Node 22 for the build.

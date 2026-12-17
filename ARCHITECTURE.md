# static.prabhas.io: architecture

A site of plain Markdown pages, such as privacy policies that app stores link to. Publishing one is adding a `.md` file. Two constraints shaped it: **published URLs never break** (a store listing links to them), and **nothing should need maintenance**: no CMS, database or runtime beyond a static file server.

## Contents

- [The system at a glance](#the-system-at-a-glance)
- [Build: Eleventy](#build-eleventy)
- [Serve: Caddy](#serve-caddy)
- [Theme](#theme)
- [Security](#security)
- [Infrastructure and deployment](#infrastructure-and-deployment)
- [Testing and CI](#testing-and-ci)
- [Limits and future work](#limits-and-future-work)

## The system at a glance

```
            build time (docker build)                            run time
  *.md ──▶ Eleventy 3 (node:22) ──▶ _site/*.html ──COPY──▶ caddy:2-alpine :80 ──▶ reverse proxy (TLS) ──▶ visitor
           eleventy.config.js                               Caddyfile
```

**Tech stack:** Eleventy 3.1.8 (static site generator, Node 22) for the build; Caddy 2 for serving; Docker multi-stage image; deployed with `docker-compose.yml` behind a reverse proxy.

The running container holds only HTML, CSS, icons and Caddy. There's no Node at run time.

## Build: Eleventy

`eleventy.config.js` turns every Markdown file into a page.

- **Input is the repository root**, so a page's path is its file path: `policy/stellar-focus.md` → `/policy/stellar-focus`. The repository's own documents are ignored explicitly (`README.md`, `CLAUDE.md`, `ARCHITECTURE.md`, `docs/**`, `tests/**`, `dev/**`, `node_modules/**`), and a test makes sure they never become pages.
- **Plain Markdown:** `markdownTemplateEngine: false`. A `{{` or `{%` in a policy is text, never template code. Legal text must render exactly as written.
- **Permalinks:** a global computed `permalink` writes each page to `<filePathStem>.html` (`policy/stellar-focus.html`). Caddy serves that file at the clean path. Non-HTML outputs get no permalink, so stray files are not published.
- **Titles:** a computed `title` takes the front matter `title`, else the text of the first `# Heading` in the raw Markdown (`/^#\s+(.+)$/m`), else the site name. An optional `description` becomes the meta description.
- **Layout:** every page uses `_includes/base.njk` (global data `layout`), unless its front matter names another.
- **The home page's table of contents** is the `pageTree` filter, applied to all pages at build time:
  1. Leave out `/index`, `/404` and pages with `toc: false`.
  2. Build a tree from each page's `filePathStem`: directories are nested maps, files are leaves with their title and clean URL.
  3. Render recursively as nested `<ul class="toc">`, **folders first, then files**, each sorted with `localeCompare(…, { numeric: true })`, so `page9` comes before `page10`.
  4. Every title and URL is HTML-escaped (`escapeHtml`), since titles come from file contents.

  Because it's computed on each build, a new page appears on `/` when it's published, with nothing to update by hand.
- **`cleanUrl`** drops `.html` and `index.html` (`/docs/index.html` → `/docs/`) for links and the table of contents.
- `assets/` is copied through unchanged.

## Serve: Caddy

The `Caddyfile` is the whole server:

| Rule | What it does | Why |
|---|---|---|
| `admin off` | no admin API | nothing to configure at run time |
| `:80` | plain HTTP | TLS ends at Traefik in front |
| `encode zstd gzip` | compressed responses | small pages over slow mobile links |
| `handle /health` → `200 ok`, `Cache-Control: no-store` | liveness | used by Docker's `HEALTHCHECK` and the uptime monitor; never cached, so a monitor sees the live state |
| `@html path_regexp ^(.+)\.html$` → `redir {re.html.1} 301` | `/x.html` → `/x` | one canonical URL per page, for links and search engines |
| `try_files {path} {path}.html {path}index.html` | `/x` serves `x.html`, `/dir/` serves `dir/index.html` | clean URLs without rewriting the build output |
| `header /assets/* Cache-Control "public, max-age=3600"` | an hour of caching for the theme | assets change rarely; pages themselves are revalidated |
| `handle_errors` → `rewrite * /404.html` | the site's own 404 page | missing pages look like the site, not like Caddy |

## Theme

`_includes/base.njk` is the HTML shell (title, description, icons, stylesheet). `assets/style.css` holds all the styling, driven by CSS variables at the top for both light and dark (`prefers-color-scheme`). `assets/icon.svg` is the favicon, with PNG copies for Apple touch icons and the deployment's app icon.

## Security

- **Static only:** no forms, no cookies, no scripts in pages, nothing executed per request. The attack surface is Caddy serving files.
- **Plain Markdown, escaped table of contents:** content can't inject template code, and titles are escaped wherever they are generated.
- **Minimal image:** the runtime image has Caddy and the built files, no build tools or Node.
- TLS, HSTS and the public certificate are handled by the reverse proxy in front.

## Infrastructure and deployment

- **Image** (`Dockerfile`), in two stages:
  1. `node:22-alpine` runs `npm ci` and `eleventy`.
  2. `caddy:2-alpine` gets the `Caddyfile` and `_site/`.

  A `HEALTHCHECK` runs `wget /health` every 30 s, and Docker marks the container unhealthy after 3 failures. `.dockerignore` leaves out `node_modules`, the build output, tests and docs.
- **Deploy:** `docker-compose.yml` builds the `Dockerfile` and publishes port 80 as 8080 (`PORT` changes it), and a reverse proxy routes `static.prabhas.io` to it with TLS. A deploy is `docker compose up -d --build` after a merge to `main`, which only changes through pull requests that pass `ci / required`. An uptime monitor watches `/health` for `ok`.

## Testing and CI

| Test | Proves |
|---|---|
| `tests/site.test.mjs` (`node:test`, 9 tests) | `cleanUrl`; the table of contents' order, nesting, natural sort, exclusions and escaping; and a **real build of a copy of the site** with extra pages added: pages at their paths, titles from headings and front matter, the description, new pages listed on `/`, the theme copied, and **repository documents never published** |
| `tests/image.test.sh` | the real image, started with Docker and checked over HTTP: health `ok` and uncached, the home page, a clean URL, the `.html` → clean 301 and its `Location`, the 404 page, asset caching, `CLAUDE.md` not served, and the image's `HEALTHCHECK` |

CI is the shared pipeline from [prabhask5/standards](https://github.com/prabhask5/standards) (`tests/ci.toml`), with stages `site` (build and tests) and `image`. The pre-push hook runs a syntax check and a build.

## Limits and future work

- Pages are Markdown only; anything interactive would be a different project.
- URLs are permanent: moving a page needs a redirect in the `Caddyfile` and a check in `tests/image.test.sh`.

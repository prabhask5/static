# Developing static.prabhas.io

`CLAUDE.md` covers the rules; this page covers the commands.

## Prerequisites

| Tool | Version | Why |
|---|---|---|
| Node | 22 (`.node-version`) | Eleventy |
| Docker | 24+ | the image test (optional locally; CI runs it) |

No local infrastructure is needed.

## Setup

```bash
git clone https://github.com/prabhask5/static && cd static
git config core.hooksPath .githooks   # the pre-push checks (skip if your global git config sets it)
npm ci
```

## Running it

```bash
npm run dev            # Eleventy with live reload: http://localhost:8080/policy/stellar-focus.html
```

Eleventy's dev server serves `.html` paths. For the real clean URLs and redirects, run the image:

```bash
docker build -t static . && docker run --rm -p 8080:80 static   # http://localhost:8080/policy/stellar-focus
```

## Tests

```bash
npm test               # tests/*.test.mjs: the filters, and a real build of a copy of the site
npm run test:image     # tests/image.test.sh: builds and starts the image, checks Caddy over HTTP (needs Docker)
```

Every test lives in `tests/`, and `tests/ci.toml` says which CI stage runs it. A new test file must match a stage's `covers`, or CI fails.

Before every push, `.githooks/pre-push` runs the quick checks from `tests/ci.toml` (`[quick]`): a syntax check and a build. To skip it once, use `git push --no-verify`.

## CI and deploys

Pull requests run the shared pipeline from [prabhask5/standards](https://github.com/prabhask5/standards): `site` (build and tests) and `image` (the container over HTTP). `ci / required` must pass before merging. A merge to `main` is deployed by rebuilding the compose file (`docker compose up -d --build`).

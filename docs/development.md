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
standards run image    # builds and starts the image, asks it what tests/image.toml says (needs Docker)
```

Every test lives in `tests/` and is found and run by itself; nothing lists it. With [`standards`](https://github.com/prabhask5/standards#on-your-computer) installed, `standards suites` shows what is run, and `standards check` runs the format, the lint and the tests your change can affect, as the pre-push hook does before every push (skip it once with `git push --no-verify`).

## CI and deploys

Pull requests are tested by [prabhask5/standards](https://github.com/prabhask5/standards), which finds this repository's tests: the build and its tests, and the image over HTTP. `ci / required` must pass before merging. A merge to `main` is deployed by the host rebuilding the image.

// The site build: URLs, the table of contents, titles, and which files become pages.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { before, describe, it } from "node:test";
import { cleanUrl, pageTree } from "../eleventy.config.js";

const page = (stem, title, data = {}) => ({ url: `${stem}.html`, filePathStem: stem, data: { title, ...data } });

describe("cleanUrl", () => {
  it("drops .html and index.html", () => {
    assert.equal(cleanUrl("/policy/stellar-focus.html"), "/policy/stellar-focus");
    assert.equal(cleanUrl("/index.html"), "/");
    assert.equal(cleanUrl("/docs/index.html"), "/docs/");
  });
});

describe("pageTree", () => {
  it("lists folders first, then files, each in natural order", () => {
    const html = pageTree([page("/b", "B"), page("/a/x", "X"), page("/page10", "Ten"), page("/page9", "Nine")]);
    assert.equal(
      html,
      '<ul class="toc"><li class="toc-dir"><span class="toc-folder">a/</span><ul class="toc">' +
        '<li class="toc-file"><a href="/a/x">X</a> <code>/a/x</code></li></ul></li>' +
        '<li class="toc-file"><a href="/b">B</a> <code>/b</code></li>' +
        '<li class="toc-file"><a href="/page9">Nine</a> <code>/page9</code></li>' +
        '<li class="toc-file"><a href="/page10">Ten</a> <code>/page10</code></li></ul>',
    );
  });

  it("leaves out the home page, the 404 page and toc: false", () => {
    const html = pageTree([page("/index", "Home"), page("/404", "Missing"), page("/hidden", "H", { toc: false })]);
    assert.equal(html, "<p>No pages yet.</p>");
  });

  it("escapes titles", () => {
    assert.match(pageTree([page("/x", "<b>&")]), /&lt;b&gt;&amp;/);
  });
});

describe("a build", () => {
  let out;
  before(() => {
    // Build a copy with an extra page, so the test sees what a push would publish.
    const dir = mkdtempSync(join(tmpdir(), "static-"));
    for (const f of ["eleventy.config.js", "_data", "_includes", "assets", "index.md", "404.md", "policy",
      "README.md", "CLAUDE.md", "ARCHITECTURE.md", "docs", "tests", "package.json", "node_modules"]) {
      if (existsSync(f)) cpSync(f, join(dir, f), { recursive: true });
    }
    mkdirSync(join(dir, "notes"));
    writeFileSync(join(dir, "notes/first.md"), "# First note\n\nHello.\n");
    writeFileSync(join(dir, "notes/titled.md"), "---\ntitle: Own title\ndescription: Shown in previews\n---\n\n# Heading\n");
    execFileSync("npx", ["eleventy", "--quiet"], { cwd: dir, stdio: "pipe" });
    out = join(dir, "_site");
  });

  const read = (path) => readFileSync(join(out, path), "utf8");

  it("writes every page at its own path", () => {
    assert.ok(existsSync(join(out, "notes/first.html")));
    assert.ok(existsSync(join(out, "policy/stellar-focus.html")));
  });

  it("takes the title from the first heading, or the front matter", () => {
    assert.match(read("notes/first.html"), /<title>First note/);
    assert.match(read("notes/titled.html"), /<title>Own title/);
    assert.match(read("notes/titled.html"), /Shown in previews/);
  });

  it("lists new pages on the home page", () => {
    assert.match(read("index.html"), /<a href="\/notes\/first">First note<\/a>/);
  });

  it("never publishes the repository's own documents", () => {
    for (const path of ["README.html", "CLAUDE.html", "ARCHITECTURE.html", "docs/development.html", "tests"]) {
      assert.equal(existsSync(join(out, path)), false, `${path} should not be published`);
    }
  });

  it("copies the theme", () => {
    assert.ok(existsSync(join(out, "assets/style.css")));
  });
});

it("a real failure, to see the notification it makes; this pull request is closed again", () => {
  assert.equal("the notification", "on the phone");
});

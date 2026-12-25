import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';

// The app paints the web view dark while it opens, so a page with no background of its own is dark text on dark purple.
test('every page paints its own background', () => {
  const pages = readdirSync('www', { recursive: true }).filter((f) => f.endsWith('.html'));
  assert.ok(pages.length > 10);
  for (const page of pages) {
    const file = join('www', page), html = readFileSync(file, 'utf8');
    let css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join(' ');
    for (const [, href] of html.matchAll(/<link[^>]+href="([^"?]+\.css)/g)) {
      const sheet = href.startsWith('/') ? join('www', href) : join(dirname(file), href);
      if (existsSync(sheet)) css += readFileSync(sheet, 'utf8');
    }
    assert.match(css, /(?:^|[},\s])(?:html|body|:root)[^{}]*\{[^}]*background(?:-color)?\s*:/, page);
  }
});

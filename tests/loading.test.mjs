import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { finishLoading } from '../assets/js/loading.js';

const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
const helper = fileURLToPath(new URL('../includes/loading.php', import.meta.url));
const render = (kind, label = 'Loading your details…') => execFileSync(php, ['-r', 'require $argv[1]; echo app_loading_skeleton($argv[2], $argv[3]);', helper, kind, label], { encoding: 'utf8' });

test('first-paint placeholders expose loading text without interactive or sample-account content', () => {
  for (const kind of ['header', 'cards', 'form', 'shopping', 'maker', 'workspace']) {
    const html = render(kind);
    assert.match(html, /role="status"[^>]*>Loading your details…/);
    assert.match(html, /aria-hidden="true"/);
    assert.doesNotMatch(html, /<(?:input|button|a|script|iframe|object|img)\b/i);
    assert.doesNotMatch(html, /\bid=|tabindex=|@example\.com|Maria Santos/);
  }
});

test('order placeholders remain valid noninteractive table-row fragments', () => {
  const html = render('rows');
  assert.equal((html.match(/<tr\b/g) || []).length, 4);
  assert.equal((html.match(/<td>/g) || []).length, 20);
  assert.equal((html.match(/aria-hidden="true"/g) || []).length, 4);
  assert.doesNotMatch(html, /<(?:div|p|button|input)\b/);
});

test('loading labels are escaped before insertion into first-paint HTML', () => {
  const html = render('form', '<img src=x onerror="alert(1)"> & "private"');
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt; &amp; &quot;private&quot;/);
  assert.doesNotMatch(html, /<img\b/);
});

test('releasing loading preserves populated form objects and only removes placeholder content', () => {
  const actualInput = { value: 'Keep the user’s typed address' };
  const content = { inert: true, input: actualInput };
  const placeholder = { removed: false, remove() { this.removed = true; } };
  const attributes = new Map([['aria-busy', 'true'], ['data-loading-region', '']]);
  const region = {
    querySelectorAll: (selector) => selector.includes('placeholder') ? [placeholder] : [content],
    setAttribute: (name, value) => attributes.set(name, value),
    removeAttribute: (name) => attributes.delete(name),
  };
  finishLoading(region);
  assert.equal(content.input, actualInput);
  assert.equal(actualInput.value, 'Keep the user’s typed address');
  assert.equal(content.inert, false);
  assert.equal(placeholder.removed, true);
  assert.equal(attributes.get('aria-busy'), 'false');
  assert.equal(attributes.has('data-loading-region'), false);
  assert.doesNotThrow(() => finishLoading(null));
});

test('catalog first-paint setup follows the650px breakpoint and stops observing before manual toggles', () => {
  const source = readFileSync(new URL('../assets/js/catalog-layout.js', import.meta.url), 'utf8');
  for (const mobile of [true, false]) {
    let main;
    let panel;
    let observer;
    class Observer {
      constructor(callback) { this.callback = callback; observer = this; }
      observe() { this.active = true; }
      disconnect() { this.active = false; }
      appendNode() { if (this.active) this.callback(); }
    }
    const document = {
      documentElement: {},
      getElementById: (id) => id === 'main' ? main : panel,
      addEventListener() {},
    };
    runInNewContext(source, { document, MutationObserver: Observer, window: { matchMedia: (query) => { assert.equal(query, '(max-width: 650px)'); return { matches: mobile }; } } });
    main = { inert: false };
    observer.appendNode();
    assert.equal(main.inert, true, 'catalog controls are inert as soon as the parser inserts main');
    panel = { open: true };
    observer.appendNode();
    assert.equal(panel.open, !mobile);
    assert.equal(observer.active, false);
    panel.open = mobile;
    observer.appendNode();
    assert.equal(panel.open, mobile, 'later mutations must preserve the user’s native details toggle');
  }
});

// Static regression checks for nationwide region/service image routing.
// Run: node scripts/check-region-image-routing.mjs
import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const regions = JSON.parse(read('data/regions.json')).regions;
const page = read('go/region-service/index.html');
const cards = read('assets/region-card-preview.js');
const unique = new Set();
for (const region of regions) {
  assert(region.name && region.parent_name && Array.isArray(region.services));
  const key = region.parent_name + '/' + region.name;
  assert(!unique.has(key), 'Duplicate region: ' + key);
  unique.add(key);
  for (const kind of ['daeri', 'taksong']) assert(region.services.includes(kind), key + ' missing ' + kind);
}
for (const file of ['assets/service-daeri-visual.svg', 'assets/service-taksong-visual.svg']) {
  assert(existsSync(new URL(file, root)), 'Missing verified service image ' + file);
}
const scripts = [...page.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
assert(scripts.some(([,script])=>script.trim()), 'Missing inline region service program');
for (const [, script] of scripts) new vm.Script(script);
new vm.Script(cards);
// The current noindex connection page uses verified common service images.
// Exact keyword imagery belongs to the separate card preview module.
assert(page.includes('/api/public-region-lookup?') && page.includes('/api/legal-region-index'), 'Missing legal region lookup');
assert(page.includes('matches.length!==1'), 'Missing exact unique region requirement');
assert(page.includes("image.addEventListener('load'") && page.includes("image.addEventListener('error'"), 'Missing connection image load validation');
assert(page.includes('/assets/service-daeri-visual.svg') && page.includes('/assets/service-taksong-visual.svg'), 'Missing verified service visuals');
assert(cards.includes('/api/region-card-preview?') && cards.includes("data.status==='matched'"), 'Missing exact card match API');
assert(cards.includes('localKeywordSvg') && cards.includes("img.addEventListener('load'") && cards.includes("img.addEventListener('error'"), 'Missing card image load validation and fallback');
assert(page.includes('tel:18114294'), 'Missing phone link');
console.log('PASS: ' + regions.length + ' regions, ' + unique.size + ' unique region keys, two verified service visuals, syntax and fallback checks');

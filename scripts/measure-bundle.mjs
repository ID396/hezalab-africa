import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_ASSETS_DIR = path.resolve('dist', 'assets');

// Budgets oriented for Rwandan / low-bandwidth school networks:
// Core entry chunk loads fast for LCP/FCP; Three.js stays deferred in vendor-three.
const BUDGETS = {
  maxEntryGzipKb: 65,
  maxCssGzipKb: 25,
  maxVendorThreeGzipKb: 165,
  maxTotalInitialJsGzipKb: 160
};

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(2)} KB`;
}

if (!fs.existsSync(DIST_ASSETS_DIR)) {
  console.error('Missing dist/assets. Run `npm run build` before measuring bundles.');
  process.exit(1);
}

const files = fs.readdirSync(DIST_ASSETS_DIR).sort();
const rows = [];

for (const file of files) {
  if (!/\.(?:js|css)$/i.test(file)) continue;
  const fullPath = path.join(DIST_ASSETS_DIR, file);
  const content = fs.readFileSync(fullPath);
  const gz = zlib.gzipSync(content, { level: 9 });
  rows.push({
    file,
    rawBytes: content.length,
    gzipBytes: gz.length,
    type: file.endsWith('.css') ? 'css' : 'js'
  });
}

const entryChunk = rows.find(r => r.file.startsWith('index-') && r.type === 'js');
const cssChunks = rows.filter(r => r.type === 'css');
const threeChunk = rows.find(r => r.file.startsWith('vendor-three-') && r.type === 'js');
const reactChunk = rows.find(r => r.file.startsWith('vendor-react-') && r.type === 'js');

const entryGzipKb = (entryChunk?.gzipBytes ?? 0) / 1024;
const totalCssGzipKb = cssChunks.reduce((sum, r) => sum + r.gzipBytes, 0) / 1024;
const threeGzipKb = (threeChunk?.gzipBytes ?? 0) / 1024;
const threeRawKb = (threeChunk?.rawBytes ?? 0) / 1024;
const initialCoreJsGzipKb =
  ((entryChunk?.gzipBytes ?? 0) + (reactChunk?.gzipBytes ?? 0)) / 1024;

console.log('=== HezaLab Production Bundle & Core Web Vitals Impact Report ===');
for (const row of rows) {
  console.log(
    `- ${row.file.padEnd(40)} raw: ${formatKb(row.rawBytes).padStart(10)} | gzip: ${formatKb(row.gzipBytes).padStart(10)}`
  );
}

console.log('\n=== Low-Bandwidth & Three.js Bundle Summary ===');
console.log(`Initial Core JS (index + vendor-react) gzip: ${initialCoreJsGzipKb.toFixed(2)} KB (budget <= ${BUDGETS.maxTotalInitialJsGzipKb} KB)`);
console.log(`Entry App Chunk (index) gzip:                ${entryGzipKb.toFixed(2)} KB (budget <= ${BUDGETS.maxEntryGzipKb} KB)`);
console.log(`CSS Total gzip:                              ${totalCssGzipKb.toFixed(2)} KB (budget <= ${BUDGETS.maxCssGzipKb} KB)`);
console.log(`Three.js Isolated Chunk (vendor-three):      raw ${threeRawKb.toFixed(2)} KB / gzip ${threeGzipKb.toFixed(2)} KB (budget <= ${BUDGETS.maxVendorThreeGzipKb} KB)`);

const failures = [];
if (!entryChunk) failures.push('Missing index-*.js entry chunk.');
if (entryGzipKb > BUDGETS.maxEntryGzipKb) {
  failures.push(`Entry JS gzip (${entryGzipKb.toFixed(2)} KB) exceeds ${BUDGETS.maxEntryGzipKb} KB.`);
}
if (initialCoreJsGzipKb > BUDGETS.maxTotalInitialJsGzipKb) {
  failures.push(`Initial Core JS gzip (${initialCoreJsGzipKb.toFixed(2)} KB) exceeds ${BUDGETS.maxTotalInitialJsGzipKb} KB.`);
}
if (totalCssGzipKb > BUDGETS.maxCssGzipKb) {
  failures.push(`CSS gzip (${totalCssGzipKb.toFixed(2)} KB) exceeds ${BUDGETS.maxCssGzipKb} KB.`);
}
if (threeGzipKb > BUDGETS.maxVendorThreeGzipKb) {
  failures.push(`vendor-three gzip (${threeGzipKb.toFixed(2)} KB) exceeds ${BUDGETS.maxVendorThreeGzipKb} KB.`);
}

if (failures.length > 0) {
  console.error('\nBundle budget check FAILED:');
  for (const failure of failures) console.error(`  * ${failure}`);
  process.exit(1);
}

console.log('\nAll bundle & Three.js isolation budgets PASSED.');

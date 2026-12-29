// Membuat gambar produk demo (ilustrasi, 800×800 PNG) ke supabase/demo-images/ memakai Chrome headless.
// Ikon: Material Design Icons (Pictogrammers, Apache-2.0) dari @expo/vector-icons. Hasil gambar: CC0.
// Pakai: node scripts/demo/generate-images.mjs "<path chrome.exe>"
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { DEMO_PRODUCTS } from './products.mjs';

const chrome = process.argv[2];
if (!chrome) throw new Error('Berikan path Chrome/Edge, mis. "C:/Program Files/Google/Chrome/Application/chrome.exe"');
const base = 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons';
const glyphs = JSON.parse(readFileSync(`${base}/glyphmaps/MaterialCommunityIcons.json`, 'utf8'));
const font = pathToFileURL(resolve(`${base}/Fonts/MaterialCommunityIcons.ttf`)).href;
const dir = mkdtempSync(join(tmpdir(), 'letcycle-demo-'));

for (const p of DEMO_PRODUCTS) {
  const code = glyphs[p.icon];
  if (!code) throw new Error(`Ikon tidak ada: ${p.icon}`);
  const html = `<!doctype html><html><head><style>
    @font-face { font-family: mdi; src: url('${font}'); }
    html, body { margin: 0; width: 800px; height: 800px; overflow: hidden; }
    body { background: linear-gradient(145deg, ${p.bg[0]} 0%, ${p.bg[1]} 100%); display: flex; align-items: center; justify-content: center; position: relative; }
    .dots { position: absolute; inset: 0; background-image: radial-gradient(rgba(255,255,255,.35) 2px, transparent 2px); background-size: 36px 36px; }
    .disc { position: relative; width: 470px; height: 470px; border-radius: 50%; background: rgba(255,255,255,.72); display: flex; align-items: center; justify-content: center; box-shadow: 0 30px 60px rgba(23,51,41,.18); }
    .icon { font-family: mdi; font-size: 300px; line-height: 1; color: ${p.fg}; }
    .badge { position: absolute; right: 56px; bottom: 56px; width: 120px; height: 120px; border-radius: 50%; background: #3A7D44; display: flex; align-items: center; justify-content: center; box-shadow: 0 10px 24px rgba(0,0,0,.18); }
    .badge span { font-family: mdi; font-size: 72px; color: #fff; }
  </style></head><body><div class="dots"></div><div class="disc"><span class="icon">&#${code};</span></div>
  <div class="badge"><span>&#${glyphs.recycle};</span></div></body></html>`;
  const file = join(dir, `${p.slug}.html`);
  writeFileSync(file, html);
  const out = resolve(`supabase/demo-images/${p.slug}.png`);
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=800,800', '--virtual-time-budget=3000',
    `--screenshot=${out}`, pathToFileURL(file).href], { stdio: 'ignore' });
  console.log('✓', p.slug);
}

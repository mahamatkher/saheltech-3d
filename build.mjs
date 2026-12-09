// Builds site/index.html from src/: inlines the stylesheet (saves a round trip on slow
// connections) and stamps the script URL with a content hash so browsers pick up changes.
// Run: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

let html = readFileSync('src/index.html', 'utf8');
const css = readFileSync('src/style.css', 'utf8')
  .replace(/\/\*(?!!)[\s\S]*?\*\//g, '')   // comments, except the /*! copyright notice
  .replace(/\s*\n\s*/g, '\n')              // indentation
  .replace(/\n+/g, '\n')
  .replace(/url\("\.\.\/fonts\//g, 'url("assets/fonts/')
  .trim();
const js = readFileSync('site/assets/js/main.js', 'utf8') + readFileSync('site/assets/js/scene.js', 'utf8');
const v = createHash('sha1').update(js).digest('hex').slice(0, 8);

const link = /<link rel="stylesheet" href="assets\/css\/style\.css[^"]*">/;
if (!link.test(html)) throw new Error('stylesheet link not found in src/index.html');
html = html.replace(link, () => `<style>\n${css}\n</style>`)
  .replace(/assets\/js\/main\.js(\?v=[^"]*)?"/, `assets/js/main.js?v=${v}"`);
writeFileSync('site/index.html', html);
console.log(`site/index.html written (${(html.length / 1024).toFixed(1)} KB, scripts v=${v})`);

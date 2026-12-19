// The site's pages, for the tests: read from site/sitemap.xml, which build.mjs writes with every page.
// SLUGS: each French page's address from the site's root ('' is the home page, 'services/voyages-visas/'
// a service's page); the Arabic page of each is 'ar/' + its address.
// MAIN: the pages of the navbar and the home page; SUB: the service and division pages under them.
import { readFileSync } from 'node:fs';

const xml = readFileSync(new URL('../site/sitemap.xml', import.meta.url), 'utf8');
const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const root = locs.reduce((a, b) => (b.length < a.length ? b : a));   // the home page: the shortest address
export const SLUGS = locs.map((u) => u.slice(root.length)).filter((s) => !s.startsWith('ar/'));
export const MAIN = SLUGS.filter((s) => s.split('/').length <= 2);
export const SUB = SLUGS.filter((s) => s.split('/').length > 2);
// a short name for reports and file names: 'home', 'services', 'services-voyages-visas'
export const nameOf = (slug) => slug.replace(/\/$/, '').replace(/\//g, '-') || 'home';
if (SLUGS.length < 5) throw new Error(`site/sitemap.xml lists ${SLUGS.length} French pages: run node build.mjs first`);

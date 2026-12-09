// /api/sitemap.js - Dynamic XML Sitemap Generator for DamaJitong (damajitong.com)
// CommonJS format for Vercel Serverless Functions

const SUPABASE_URL = 'https://uhgukdqggvyaepkvlugg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_mJ6eEsaqtRcuikGbQiUEPQ_-tLIRrHU';
const SITE_URL = 'https://damajitong.com';

const STATIC_ROUTES = [
  { path: '/', priority: '1.0', changefreq: 'hourly' },
  { path: '/ai.html', priority: '0.9', changefreq: 'daily' },
  { path: '/property.html', priority: '0.9', changefreq: 'hourly' },
  { path: '/cars.html', priority: '0.9', changefreq: 'hourly' },
  { path: '/biz.html', priority: '0.9', changefreq: 'daily' },
  { path: '/promos.html', priority: '0.8', changefreq: 'daily' },
  { path: '/map.html', priority: '0.8', changefreq: 'daily' },
  { path: '/merchant.html', priority: '0.7', changefreq: 'weekly' }
];

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');

  try {
    const todayIso = new Date().toISOString().slice(0, 10);
    const urls = [];

    for (const route of STATIC_ROUTES) {
      urls.push(
        `  <url>
` +
        `    <loc>${escapeXml(SITE_URL + route.path)}</loc>
` +
        `    <lastmod>${todayIso}</lastmod>
` +
        `    <changefreq>${route.changefreq}</changefreq>
` +
        `    <priority>${route.priority}</priority>
` +
        `  </url>`
      );
    }

    const endpoint = `${SUPABASE_URL}/rest/v1/posts?select=id,created_at&order=id.desc&limit=2000`;
    const resp = await fetch(endpoint, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`
      }
    });

    if (resp.ok) {
      const rows = await resp.json();
      if (Array.isArray(rows)) {
        for (const row of rows) {
          if (!row || !row.id) continue;
          const lastmod = row.created_at
            ? String(row.created_at).slice(0, 10)
            : todayIso;
          urls.push(
            `  <url>
` +
            `    <loc>${escapeXml(`${SITE_URL}/detail.html?id=${encodeURIComponent(row.id)}`)}</loc>
` +
            `    <lastmod>${escapeXml(lastmod)}</lastmod>
` +
            `    <changefreq>daily</changefreq>
` +
            `    <priority>0.7</priority>
` +
            `  </url>`
          );
        }
      }
    }

    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>
` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
` +
      urls.join('
') +
      `
</urlset>`;

    return res.status(200).send(xml);
  } catch (err) {
    const fallbackToday = new Date().toISOString().slice(0, 10);
    const fallbackXml =
      `<?xml version="1.0" encoding="UTF-8"?>
` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
` +
      STATIC_ROUTES.map(r =>
        `  <url>
` +
        `    <loc>${escapeXml(SITE_URL + r.path)}</loc>
` +
        `    <lastmod>${fallbackToday}</lastmod>
` +
        `    <changefreq>${r.changefreq}</changefreq>
` +
        `    <priority>${r.priority}</priority>
` +
        `  </url>`
      ).join('
') +
      `
</urlset>`;
    return res.status(200).send(fallbackXml);
  }
};

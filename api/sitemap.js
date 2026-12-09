// /api/sitemap.js - Dynamic XML Sitemap Generator for DamaJitong (damajitong.com)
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
  { path: '/travel.html', priority: '0.8', changefreq: 'daily' },
  { path: '/map.html', priority: '0.8', changefreq: 'daily' },
  { path: '/forum.html', priority: '0.8', changefreq: 'hourly' },
  { path: '/news.html', priority: '0.8', changefreq: 'hourly' },
  { path: '/merchant.html', priority: '0.7', changefreq: 'weekly' }
];

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, ''');
}

function buildUrlNode(loc, lastmod, changefreq, priority) {
  return [
    '  <url>',
    '    <loc>' + escapeXml(loc) + '</loc>',
    '    <lastmod>' + escapeXml(lastmod) + '</lastmod>',
    '    <changefreq>' + escapeXml(changefreq) + '</changefreq>',
    '    <priority>' + escapeXml(priority) + '</priority>',
    '  </url>'
  ].join('\n');
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');

  const todayIso = new Date().toISOString().slice(0, 10);
  const urls = STATIC_ROUTES.map(r =>
    buildUrlNode(SITE_URL + r.path, todayIso, r.changefreq, r.priority)
  );

  try {
    const endpoint = SUPABASE_URL + '/rest/v1/posts?select=id,created_at&order=id.desc&limit=2000';
    const resp = await fetch(endpoint, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: 'Bearer ' + SUPABASE_ANON_KEY
      }
    });

    if (resp.ok) {
      const rows = await resp.json();
      if (Array.isArray(rows)) {
        for (const row of rows) {
          if (!row || !row.id) continue;
          const lastmod = row.created_at ? String(row.created_at).slice(0, 10) : todayIso;
          urls.push(
            buildUrlNode(
              SITE_URL + '/detail.html?id=' + encodeURIComponent(row.id),
              lastmod,
              'daily',
              '0.7'
            )
          );
        }
      }
    }
  } catch (e) {}

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls.join('\n'),
    '</urlset>'
  ].join('\n');

  return res.status(200).send(xml);
};

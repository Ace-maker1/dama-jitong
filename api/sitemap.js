// /api/sitemap.js - CommonJS format matching api/voice.js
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
  var nl = String.fromCharCode(10);
  return '  <url>' + nl +
    '    <loc>' + escapeXml(loc) + '</loc>' + nl +
    '    <lastmod>' + escapeXml(lastmod) + '</lastmod>' + nl +
    '    <changefreq>' + escapeXml(changefreq) + '</changefreq>' + nl +
    '    <priority>' + escapeXml(priority) + '</priority>' + nl +
    '  </url>';
}

module.exports = async function handler(req, res) {
  var nl = String.fromCharCode(10);
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');

  var todayIso = new Date().toISOString().slice(0, 10);
  var nodes = [];

  for (var i = 0; i < STATIC_ROUTES.length; i++) {
    var r = STATIC_ROUTES[i];
    nodes.push(buildUrlNode(SITE_URL + r.path, todayIso, r.changefreq, r.priority));
  }

  try {
    var endpoint = SUPABASE_URL + '/rest/v1/posts?select=id,created_at&order=id.desc&limit=2000';
    var resp = await fetch(endpoint, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: 'Bearer ' + SUPABASE_ANON_KEY
      }
    });

    if (resp && resp.ok) {
      var rows = await resp.json();
      if (Array.isArray(rows)) {
        for (var j = 0; j < rows.length; j++) {
          var row = rows[j];
          if (!row || !row.id) continue;
          var lastmod = row.created_at ? String(row.created_at).slice(0, 10) : todayIso;
          nodes.push(
            buildUrlNode(
              SITE_URL + '/detail.html?id=' + encodeURIComponent(String(row.id)),
              lastmod,
              'daily',
              '0.7'
            )
          );
        }
      }
    }
  } catch (err) {}

  var xml = '<?xml version="1.0" encoding="UTF-8"?>' + nl +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + nl +
    nodes.join(nl) + nl +
    '</urlset>';

  return res.status(200).send(xml);
};

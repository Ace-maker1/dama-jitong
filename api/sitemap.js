module.exports = async function handler(req, res) {
  var nl = String.fromCharCode(10);
  var siteUrl = 'https://damajitong.com';
  var supabaseUrl = 'https://uhgukdqggvyaepkvlugg.supabase.co';
  var supabaseKey = 'sb_publishable_mJ6eEsaqtRcuikGbQiUEPQ_-tLIRrHU';
  var today = new Date().toISOString().slice(0, 10);

  var pages = [
    '/',
    '/ai.html',
    '/property.html',
    '/cars.html',
    '/biz.html',
    '/promos.html',
    '/travel.html',
    '/map.html',
    '/forum.html',
    '/news.html',
    '/merchant.html',
    '/legal.html'
  ];

  var urls = [];
  for (var i = 0; i < pages.length; i++) {
    urls.push(
      '  <url>' + nl +
      '    <loc>' + siteUrl + pages[i] + '</loc>' + nl +
      '    <lastmod>' + today + '</lastmod>' + nl +
      '  </url>'
    );
  }

  try {
    var apiUrl = supabaseUrl + '/rest/v1/posts?select=id,created_at&order=id.desc&limit=2000';
    var resp = await fetch(apiUrl, {
      headers: {
        apikey: supabaseKey,
        Authorization: 'Bearer ' + supabaseKey
      }
    });
    if (resp && resp.ok) {
      var rows = await resp.json();
      if (Array.isArray(rows)) {
        for (var j = 0; j < rows.length; j++) {
          var row = rows[j];
          if (!row || !row.id) continue;
          var lastmod = row.created_at ? String(row.created_at).slice(0, 10) : today;
          urls.push(
            '  <url>' + nl +
            '    <loc>' + siteUrl + '/detail.html?id=' + encodeURIComponent(String(row.id)) + '</loc>' + nl +
            '    <lastmod>' + lastmod + '</lastmod>' + nl +
            '  </url>'
          );
        }
      }
    }
  } catch (err) {}

  var xml = '<?xml version="1.0" encoding="UTF-8"?>' + nl +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + nl +
    urls.join(nl) + nl +
    '</urlset>';

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.end(xml);
};

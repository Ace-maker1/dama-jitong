const fs = require('fs');
const path = require('path');

const SUPABASE_URL = 'https://uhgukdqggvyaepkvlugg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_mJ6eEsaqtRcuikGbQiUEPQ_-tLIRrHU';
const SITE_URL = 'https://damajitong.com';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, ''');
}

function cleanText(raw) {
  return String(raw || '')
    .replace(/\[\[MAP:[^\]]+\]\]/g, ' ')
    .replace(/\[\[IMGS:\[[\s\S]*?\]\]\]/g, ' ')
    .replace(/\[\[HALAL:[^\]]+\]\]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractImage(post) {
  if (post && typeof post.image_url === 'string' && post.image_url.trim()) {
    return post.image_url.trim();
  }
  if (post && Array.isArray(post.images) && post.images.length > 0) {
    return String(post.images[0] || '').trim();
  }
  const blob = (post && (post.description || post.desc_zh || '')) || '';
  const m = blob.match(/\[\[IMGS:(\[[\s\S]*?\])\]\]/);
  if (m) {
    try {
      const arr = JSON.parse(m[1]);
      if (Array.isArray(arr) && arr[0]) return String(arr[0]).trim();
    } catch (e) {}
  }
  return SITE_URL + '/icon-512.png';
}

module.exports = async function handler(req, res) {
  var id = (req.query && req.query.id) ? String(req.query.id).trim() : '';
  if (!id && req.url) {
    try {
      var u = new URL(req.url, SITE_URL);
      id = u.searchParams.get('id') || '';
      if (!id) {
        var mPath = u.pathname.match(/\/p\/([^/?#]+)/);
        if (mPath) id = decodeURIComponent(mPath[1]);
      }
    } catch (e) {}
  }

  var html = '';
  var candidates = [
    path.join(process.cwd(), 'detail.html'),
    path.join(__dirname, '..', 'detail.html')
  ];
  for (var k = 0; k < candidates.length; k++) {
    try {
      if (fs.existsSync(candidates[k])) {
        html = fs.readFileSync(candidates[k], 'utf8');
        break;
      }
    } catch (e) {}
  }

  if (!html) {
    res.statusCode = 302;
    res.setHeader('Location', '/detail.html' + (id ? '?id=' + encodeURIComponent(id) : ''));
    return res.end();
  }

  if (id) {
    try {
      var queryUrl =
        SUPABASE_URL +
        '/rest/v1/posts?id=eq.' +
        encodeURIComponent(id) +
        '&select=id,title,price,city,category,description,desc_zh,image_url,images,created_at&limit=1';

      var resp = await fetch(queryUrl, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: 'Bearer ' + SUPABASE_ANON_KEY
        }
      });

      if (resp && resp.ok) {
        var rows = await resp.json();
        if (Array.isArray(rows) && rows.length > 0) {
          var post = rows[0];
          var rawTitle = cleanText(post.title) || '信息详情';
          var cityText = cleanText(post.city);
          var priceText = cleanText(post.price);
          var descText = cleanText(post.desc_zh || post.description).slice(0, 160);
          var imgUrl = extractImage(post);
          var canonicalUrl = SITE_URL + '/p/' + encodeURIComponent(String(post.id));

          var seoTitleParts = [rawTitle];
          if (cityText) seoTitleParts.push(cityText);
          if (priceText) seoTitleParts.push(priceText);
          seoTitleParts.push('大马吉通');
          var seoTitle = seoTitleParts.join(' · ');

          var metaDesc =
            descText ||
            [rawTitle, cityText, priceText, '大马吉通马来西亚本地信息平台']
              .filter(Boolean)
              .join(' - ');

          var jsonLd = JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: seoTitle,
            description: metaDesc,
            url: canonicalUrl,
            image: imgUrl,
            datePublished: post.created_at || undefined
          });

          var seoBlock = [
            '<title>' + escapeHtml(seoTitle) + '</title>',
            '<meta name="description" content="' + escapeHtml(metaDesc) + '" />',
            '<link rel="canonical" href="' + escapeHtml(canonicalUrl) + '" />',
            '<meta property="og:type" content="article" />',
            '<meta property="og:title" content="' + escapeHtml(seoTitle) + '" />',
            '<meta property="og:description" content="' + escapeHtml(metaDesc) + '" />',
            '<meta property="og:url" content="' + escapeHtml(canonicalUrl) + '" />',
            '<meta property="og:image" content="' + escapeHtml(imgUrl) + '" />',
            '<script type="application/ld+json">' + jsonLd + '</script>'
          ].join('\n  ');

          html = html.replace(/<title>[\s\S]*?<\/title>/i, seoBlock);
        }
      }
    } catch (e) {}
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=86400');
  return res.end(html);
};

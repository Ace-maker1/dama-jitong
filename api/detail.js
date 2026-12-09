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
  const htmlPath = path.join(process.cwd(), 'detail.html');
  let html = '';
  try {
    html = fs.readFileSync(htmlPath, 'utf8');
  } catch (e) {
    res.statusCode = 500;
    return res.end('Failed to load detail.html');
  }

  const reqUrl = new URL(req.url || '/detail.html', SITE_URL);
  const id = reqUrl.searchParams.get('id');

  if (!id) {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.end(html);
  }

  try {
    const queryUrl =
      SUPABASE_URL +
      '/rest/v1/posts?id=eq.' +
      encodeURIComponent(id) +
      '&select=id,title,price,city,category,description,desc_zh,image_url,images,created_at&limit=1';

    const resp = await fetch(queryUrl, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: 'Bearer ' + SUPABASE_ANON_KEY
      }
    });

    if (resp && resp.ok) {
      const rows = await resp.json();
      if (Array.isArray(rows) && rows.length > 0) {
        const post = rows[0];
        const rawTitle = cleanText(post.title) || '信息详情';
        const cityText = cleanText(post.city);
        const priceText = cleanText(post.price);
        const descText = cleanText(post.desc_zh || post.description).slice(0, 160);
        const imgUrl = extractImage(post);
        const canonicalUrl = SITE_URL + '/detail.html?id=' + encodeURIComponent(String(post.id));

        const seoTitleParts = [rawTitle];
        if (cityText) seoTitleParts.push(cityText);
        if (priceText) seoTitleParts.push(priceText);
        seoTitleParts.push('大马吉通');
        const seoTitle = seoTitleParts.join(' · ');

        const metaDesc =
          descText ||
          [rawTitle, cityText, priceText, '大马吉通马来西亚本地信息平台']
            .filter(Boolean)
            .join(' - ');

        const jsonLd = JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: seoTitle,
          description: metaDesc,
          url: canonicalUrl,
          image: imgUrl,
          datePublished: post.created_at || undefined
        });

        const seoBlock = [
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

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=86400');
  return res.end(html);
};

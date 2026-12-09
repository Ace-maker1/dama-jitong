const SUPABASE_URL = 'https://uhgukdqggvyaepkvlugg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_mJ6eEsaqtRcuikGbQiUEPQ_-tLIRrHU';
const SITE_URL = 'https://damajitong.com';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanText(raw) {
  return String(raw || '')
    .replace(/\[\[MAP:[^\]]+\]\]/g, ' ')
    .replace(/\[\[IMGS:\[[\s\S]*?\]\]\]/g, ' ')
    .replace(/\[\[HALAL:[^\]]+\]\]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanMultilineText(raw) {
  return String(raw || '')
    .replace(/\n?\[\[MAP:[^\]]+\]\]/g, '')
    .replace(/\n?\[\[IMGS:\[[\s\S]*?\]\]\]/g, '')
    .replace(/\n?\[\[HALAL:[^\]]+\]\]/gi, '')
    .trim();
}

function extractAllPhotos(post) {
  var list = [];
  function add(u) {
    if (typeof u === 'string' && u.trim() && list.indexOf(u.trim()) === -1) {
      list.push(u.trim());
    }
  }
  add(post && post.image_url);
  if (post && Array.isArray(post.images)) {
    for (var i = 0; i < post.images.length; i++) add(post.images[i]);
  }
  var blob = (post && (post.description || post.desc_zh || '')) || '';
  var m = blob.match(/\[\[IMGS:(\[[\s\S]*?\])\]\]/);
  if (m) {
    try {
      var arr = JSON.parse(m[1]);
      if (Array.isArray(arr)) {
        for (var j = 0; j < arr.length; j++) add(arr[j]);
      }
    } catch (e) {}
  }
  return list;
}

function extractMapInfo(post) {
  var raw = (post && post.description) || '';
  var match = raw.match(/\[\[MAP:([^|\]]*)\|([^\]]*)\]\]/);
  var lat = null;
  var lng = null;
  var addr = '';
  if (match) {
    var parts = (match[1] || '').split(',');
    var pLat = parseFloat(parts[0]);
    var pLng = parseFloat(parts[1]);
    if (!isNaN(pLat) && !isNaN(pLng)) {
      lat = pLat;
      lng = pLng;
    }
    addr = (match[2] || '').trim();
  }
  return { lat: lat, lng: lng, addr: addr };
}

function renderWebsitePage(data) {
  var post = data.post;
  var related = data.related || [];
  var id = data.id || '';

  var rawTitle = post ? (cleanText(post.title) || '信息详情') : '信息详情 · 大马吉通';
  var cityText = post ? (cleanText(post.city) || 'Malaysia') : 'Malaysia';
  var priceText = post ? (cleanText(post.price) || '面议 / 到店咨询') : '--';
  var catText = post ? (cleanText(post.category) || '本地信息') : '本地信息';
  var descText = post ? (cleanMultilineText(post.desc_zh || post.description) || '发布者未填写更多补充说明。') : '该信息可能已下架或不存在。';
  var dateText = (post && post.created_at) ? String(post.created_at).slice(0, 10) : '';

  var photos = extractAllPhotos(post);
  var mainImg = photos.length > 0 ? photos[0] : (SITE_URL + '/icon-512.png');
  var canonicalUrl = SITE_URL + (id ? '/p/' + encodeURIComponent(id) : '/');

  var seoTitle = post
    ? [rawTitle, cityText, priceText, '大马吉通'].filter(Boolean).join(' · ')
    : '信息详情 · 大马吉通 DamaJitong.com';

  var metaDesc = post
    ? (cleanText(descText).slice(0, 155) || [rawTitle, cityText, priceText, '大马吉通马来西亚本地生活信息平台'].join(' - '))
    : '大马吉通马来西亚本地信息平台';

  var mapInfo = extractMapInfo(post);
  var pureTitle = rawTitle.replace(/^【[^】]*】\s*/, '').trim();
  var destQuery = mapInfo.addr || (pureTitle + ' ' + cityText).trim();
  var inAppMapUrl = '/map.html?dest=' + encodeURIComponent(destQuery) + (mapInfo.lat != null ? '&lat=' + mapInfo.lat + '&lng=' + mapInfo.lng : '');
  var gmapUrl = mapInfo.lat != null
    ? 'https://www.google.com/maps/dir/?api=1&destination=' + mapInfo.lat + ',' + mapInfo.lng
    : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(destQuery);
  var wazeUrl = mapInfo.lat != null
    ? 'https://waze.com/ul?ll=' + mapInfo.lat + ',' + mapInfo.lng + '&navigate=yes'
    : 'https://waze.com/ul?q=' + encodeURIComponent(destQuery) + '&navigate=yes';

  var rawWa = post ? String(post.whatsapp || '').trim() : '';
  var digits = rawWa === 'NO_PHONE' ? '' : rawWa.replace(/[^0-9]/g, '');
  if (digits.indexOf('01') === 0) digits = '60' + digits.slice(1);
  var waUrl = digits
    ? 'https://wa.me/' + digits + '?text=' + encodeURIComponent('你好，我在【大马吉通】看到贵店信息：' + rawTitle + '，想咨询一下！')
    : '/merchant.html';
  var waLabel = digits ? '💬 联系商家 WhatsApp' : '🏪 店主免费认领绑定电话';
  var waTarget = digits ? ' target="_blank" rel="noopener noreferrer"' : '';

  var adminWa = '601125534643';
  var claimUrl = 'https://wa.me/' + adminWa + '?text=' + encodeURIComponent('你好，我是【大马吉通】收录店铺「' + rawTitle + '」(ID:' + id + ') 的店主，我想申请免费认领并更新店铺资料。链接：' + canonicalUrl);
  var removeUrl = 'https://wa.me/' + adminWa + '?text=' + encodeURIComponent('你好，我是「' + rawTitle + '」(ID:' + id + ') 相关负责人，我想申请修改或下架该条收录信息。链接：' + canonicalUrl);

  var jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: seoTitle,
    description: metaDesc,
    url: canonicalUrl,
    image: mainImg,
    datePublished: (post && post.created_at) || undefined
  });

  var thumbsHtml = '';
  if (photos.length > 1) {
    var thumbItems = [];
    for (var i = 0; i < photos.length; i++) {
      var u = escapeHtml(photos[i]);
      thumbItems.push('<button type="button" onclick="setMainPhoto(\'' + u + '\')" class="w-16 h-16 rounded-xl overflow-hidden border-2 border-slate-200 hover:border-red-500 shrink-0 transition"><img src="' + u + '" alt="" class="w-full h-full object-cover" /></button>');
    }
    thumbsHtml = '<div class="flex items-center gap-2.5 overflow-x-auto mt-3 pb-1">' + thumbItems.join('') + '</div>';
  }

  var relatedHtml = '';
  if (related.length > 0) {
    var relCards = [];
    for (var r = 0; r < related.length; r++) {
      var item = related[r];
      var rTitle = escapeHtml(cleanText(item.title) || '本地信息');
      var rPrice = escapeHtml(cleanText(item.price) || '面议');
      var rCity = escapeHtml(cleanText(item.city) || 'Malaysia');
      relCards.push(
        '<a href="/p/' + encodeURIComponent(String(item.id)) + '" class="block p-3.5 rounded-xl border border-slate-100 hover:border-red-200 hover:bg-red-50/30 transition">' +
          '<div class="font-bold text-sm text-slate-800 line-clamp-1">' + rTitle + '</div>' +
          '<div class="flex items-center justify-between mt-1.5 text-xs">' +
            '<span class="text-slate-400">📍 ' + rCity + '</span>' +
            '<span class="font-extrabold text-red-600">' + rPrice + '</span>' +
          '</div>' +
        '</a>'
      );
    }
    relatedHtml =
      '<div class="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">' +
        '<h3 class="font-extrabold text-base text-slate-900 mb-3 flex items-center gap-2"><span class="w-1 h-4 bg-red-600 rounded-full"></span>同类热门推荐</h3>' +
        '<div class="space-y-2.5">' + relCards.join('') + '</div>' +
      '</div>';
  }

  var mediaSection = photos.length > 0
    ? '<div class="bg-slate-900 rounded-2xl overflow-hidden p-3 mb-5">' +
        '<div class="aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center">' +
          '<img id="mainGalleryImg" src="' + escapeHtml(mainImg) + '" alt="' + escapeHtml(rawTitle) + '" class="max-h-full max-w-full object-contain" />' +
        '</div>' +
        thumbsHtml +
      '</div>'
    : '';

  return [
    '<!DOCTYPE html>',
    '<html lang="zh-CN">',
    '<head>',
    '  <meta charset="UTF-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    '  <title>' + escapeHtml(seoTitle) + '</title>',
    '  <meta name="description" content="' + escapeHtml(metaDesc) + '" />',
    '  <link rel="canonical" href="' + escapeHtml(canonicalUrl) + '" />',
    '  <meta property="og:type" content="article" />',
    '  <meta property="og:title" content="' + escapeHtml(seoTitle) + '" />',
    '  <meta property="og:description" content="' + escapeHtml(metaDesc) + '" />',
    '  <meta property="og:url" content="' + escapeHtml(canonicalUrl) + '" />',
    '  <meta property="og:image" content="' + escapeHtml(mainImg) + '" />',
    '  <script type="application/ld+json">' + jsonLd + '</script>',
    '  <script src="https://cdn.tailwindcss.com"></script>',
    '  <link rel="stylesheet" href="/style.css" />',
    '</head>',
    '<body class="bg-slate-50 text-slate-800 min-h-screen flex flex-col">',
    '  <header class="bg-gradient-to-r from-red-600 to-orange-600 text-white sticky top-0 z-40 shadow-md">',
    '    <div class="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">',
    '      <div class="flex items-center gap-6">',
    '        <a href="/" class="flex items-center gap-2 font-black text-lg tracking-tight">',
    '          <span>🇲🇾 大马吉通</span>',
    '          <span class="text-xs font-semibold bg-white/20 px-2 py-0.5 rounded-md hidden sm:inline">DamaJitong.com</span>',
    '        </a>',
    '        <nav class="hidden md:flex items-center gap-4 text-xs font-bold text-white/90">',
    '          <a href="/" class="hover:text-white">首页</a>',
    '          <a href="/property.html" class="hover:text-white">找房子</a>',
    '          <a href="/cars.html" class="hover:text-white">二手车</a>',
    '          <a href="/biz.html" class="hover:text-white">本地商家</a>',
    '          <a href="/promos.html" class="hover:text-white">优惠活动</a>',
    '          <a href="/travel.html" class="hover:text-white">旅游攻略</a>',
    '          <a href="/map.html" class="hover:text-white">实景地图</a>',
    '        </nav>',
    '      </div>',
    '      <div class="flex items-center gap-2">',
    '        <button type="button" onclick="copyPageUrl()" class="bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-xl text-xs font-bold transition">🔗 分享链接</button>',
    '        <a href="/" class="bg-white text-red-600 px-3.5 py-1.5 rounded-xl text-xs font-extrabold shadow-xs hover:bg-red-50 transition">返回首页</a>',
    '      </div>',
    '    </div>',
    '  </header>',
    '  <div class="max-w-6xl w-full mx-auto px-4 pt-4">',
    '    <nav class="text-xs text-slate-400 flex items-center gap-2 flex-wrap">',
    '      <a href="/" class="hover:text-red-600">大马吉通首页</a>',
    '      <span>/</span>',
    '      <span>' + escapeHtml(catText) + '</span>',
    '      <span>/</span>',
    '      <span>' + escapeHtml(cityText) + '</span>',
    '      <span>/</span>',
    '      <span class="text-slate-600 font-semibold truncate max-w-xs">' + escapeHtml(rawTitle) + '</span>',
    '    </nav>',
    '  </div>',
    '  <main class="max-w-6xl w-full mx-auto px-4 py-5 flex-1">',
    '    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">',
    '      <div class="lg:col-span-2 space-y-5">',
    '        <article class="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs">',
    '          <div class="flex items-center gap-2 flex-wrap mb-3">',
    '            <span class="bg-red-50 text-red-600 text-xs font-extrabold px-2.5 py-1 rounded-lg">' + escapeHtml(catText) + '</span>',
    '            <span class="bg-slate-100 text-slate-600 text-xs font-semibold px-2.5 py-1 rounded-lg">📍 ' + escapeHtml(cityText) + '</span>',
    (dateText ? '            <span class="text-xs text-slate-400 ml-auto">发布于 ' + escapeHtml(dateText) + '</span>' : ''),
    '          </div>',
    '          <h1 class="text-xl sm:text-2xl font-black text-slate-900 leading-snug mb-3">' + escapeHtml(rawTitle) + '</h1>',
    '          <div class="text-2xl sm:text-3xl font-black text-red-600 mb-5">' + escapeHtml(priceText) + '</div>',
    mediaSection,
    '          <div class="border-t border-slate-100 pt-5">',
    '            <h2 class="text-sm font-extrabold text-slate-900 mb-3">详细信息说明</h2>',
    '            <div class="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">' + escapeHtml(descText) + '</div>',
    '          </div>',
    '        </article>',
    '        <section class="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-2.5">',
    '          <div class="flex items-center justify-between">',
    '            <h3 class="font-extrabold text-sm text-slate-800">🏪 信息说明与店主权益</h3>',
    '            <span class="text-[11px] bg-emerald-100 text-emerald-700 font-bold px-2.5 py-0.5 rounded-full">免费认证</span>',
    '          </div>',
    '          <p class="text-xs text-slate-500 leading-relaxed">本页基础信息由公开商业资料或用户发布整理收录，旨在方便马来西亚本地用户检索与导航。若您是本店负责人，欢迎免费认领店铺、更新营业时间与招牌优惠；如需修改联系方式或申请下架，请联系平台客服处理。</p>',
    '          <div class="flex items-center gap-3 pt-1 flex-wrap">',
    '            <a href="' + escapeHtml(claimUrl) + '" target="_blank" rel="noopener noreferrer" class="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-xl transition">✅ 我是店主 · 免费认领</a>',
    '            <a href="' + escapeHtml(removeUrl) + '" target="_blank" rel="noopener noreferrer" class="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-4 py-2 rounded-xl transition">✏️ 纠错 / 申请下架</a>',
    '          </div>',
    '        </section>',
    '      </div>',
    '      <aside class="space-y-5 lg:sticky lg:top-20">',
    '        <div class="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">',
    '          <div class="text-xs text-slate-400 font-bold">参考价格 / 优惠</div>',
    '          <div class="text-2xl font-black text-red-600">' + escapeHtml(priceText) + '</div>',
    '          <a href="' + escapeHtml(waUrl) + '"' + waTarget + ' class="block w-full text-center bg-gradient-to-r from-green-600 to-emerald-600 hover:opacity-95 text-white font-extrabold text-sm py-3.5 rounded-xl shadow-sm transition">' + escapeHtml(waLabel) + '</a>',
    '          <button type="button" onclick="copyPageUrl()" class="block w-full text-center bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-2.5 rounded-xl transition">🔗 复制本页链接分享给好友</button>',
    '        </div>',
    '        <div class="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-2xl p-5 text-white shadow-sm space-y-3">',
    '          <div class="text-xs text-emerald-100 font-semibold">大马吉通实景地图 · 一键导航</div>',
    '          <div class="font-extrabold text-sm">📍 ' + escapeHtml(mapInfo.addr || (cityText + ' · ' + pureTitle)) + '</div>',
    '          <a href="' + escapeHtml(inAppMapUrl) + '" class="block w-full text-center bg-white text-emerald-700 hover:bg-emerald-50 font-black text-xs py-2.5 rounded-xl transition">🧭 打开站内地图导航</a>',
    '          <div class="grid grid-cols-2 gap-2 pt-1 text-xs font-bold text-center">',
    '            <a href="' + escapeHtml(gmapUrl) + '" target="_blank" rel="noopener noreferrer" class="bg-white/15 hover:bg-white/25 py-2 rounded-xl transition">🗺️ Google Maps</a>',
    '            <a href="' + escapeHtml(wazeUrl) + '" target="_blank" rel="noopener noreferrer" class="bg-white/15 hover:bg-white/25 py-2 rounded-xl transition">🚗 Waze 导航</a>',
    '          </div>',
    '        </div>',
    '        <div class="bg-amber-50 border border-amber-200/80 rounded-2xl p-4 text-xs text-amber-800 space-y-1">',
    '          <div class="font-bold">🛡️ 安全交易提醒</div>',
    '          <p class="text-[11px] leading-relaxed text-amber-700">线下看房、面试或二手面交请选择公共场所，核实对方身份与物品状况后再付款，切勿提前转账定金。</p>',
    '        </div>',
    relatedHtml,
    '      </aside>',
    '    </div>',
    '  </main>',
    '  <footer class="bg-white border-t border-slate-200/80 mt-10 py-6 text-center text-xs text-slate-400 space-y-2">',
    '    <div class="flex items-center justify-center gap-4 flex-wrap">',
    '      <a href="/" class="hover:text-slate-600">网站首页</a>',
    '      <a href="/legal.html#privacy" class="hover:text-slate-600">隐私政策 (PDPA)</a>',
    '      <a href="/legal.html#terms" class="hover:text-slate-600">免责声明与协议</a>',
    '      <a href="' + escapeHtml(removeUrl) + '" target="_blank" rel="noopener noreferrer" class="hover:text-slate-600">联系与删改通道</a>',
    '    </div>',
    '    <div>© 2026 大马吉通 DamaJitong.com · 马来西亚本地生活分类信息平台</div>',
    '  </footer>',
    '  <script>',
    '    function setMainPhoto(src) {',
    '      var img = document.getElementById("mainGalleryImg");',
    '      if (img && src) img.src = src;',
    '    }',
    '    function copyPageUrl() {',
    '      if (navigator.clipboard) {',
    '        navigator.clipboard.writeText(window.location.href).then(function() { alert("已复制本页链接！"); });',
    '      }',
    '    }',
    '  </script>',
    '</body>',
    '</html>'
  ].join('\n');
}

async function handler(req, res) {
  var id = '';
  var post = null;
  var related = [];

  try {
    if (req && req.query && req.query.id) {
      id = String(req.query.id).trim();
    }
    if (!id && req && req.url) {
      var u = new URL(req.url, SITE_URL);
      id = (u.searchParams.get('id') || '').trim();
      if (!id) {
        var m = u.pathname.match(/\/p\/([^/?#]+)/);
        if (m) id = decodeURIComponent(m[1]).trim();
      }
    }

    if (id) {
      var queryUrl =
        SUPABASE_URL +
        '/rest/v1/posts?id=eq.' +
        encodeURIComponent(id) +
        '&select=id,title,price,city,category,description,desc_zh,image_url,images,whatsapp,created_at&limit=1';

      var resp = await fetch(queryUrl, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: 'Bearer ' + SUPABASE_ANON_KEY
        }
      });

      if (resp && resp.ok) {
        var rows = await resp.json();
        if (Array.isArray(rows) && rows.length > 0) {
          post = rows[0];
          if (post.category) {
            var relUrl =
              SUPABASE_URL +
              '/rest/v1/posts?category=eq.' +
              encodeURIComponent(post.category) +
              '&id=neq.' +
              encodeURIComponent(String(post.id)) +
              '&select=id,title,price,city&order=id.desc&limit=5';
            var relResp = await fetch(relUrl, {
              headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: 'Bearer ' + SUPABASE_ANON_KEY
              }
            });
            if (relResp && relResp.ok) {
              var relRows = await relResp.json();
              if (Array.isArray(relRows)) {
                related = relRows;
              }
            }
          }
        }
      }
    }
  } catch (e) {}

  var html = renderWebsitePage({
    id: id,
    post: post,
    related: related
  });

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=86400');
  return res.end(html);
}

module.exports = handler;
module.exports.default = handler;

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

const DETAIL_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  __SEO_HEAD__
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
  <link rel="stylesheet" href="/style.css" />
  <script src="/api.js"></script>
  <script>
    (function() {
      var l = localStorage.getItem('dama_lang') || 'zh';
      document.documentElement.setAttribute('lang', l === 'ms' ? 'ms' : (l === 'en' ? 'en' : 'zh-CN'));
    })();
  </script>
</head>
<body>
  <div class="app-shell">
    <header class="bg-gradient-to-r from-red-600 to-orange-600 text-white sticky top-0 z-30 shadow-md px-3.5 py-3 flex items-center justify-between">
      <div class="flex items-center gap-2">
        <a href="/" class="bg-white/20 hover:bg-white/30 px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1">
          <span>←</span><span id="txtBack">返回首页</span>
        </a>
        <span id="txtHeader" class="font-extrabold text-sm">信息详情</span>
      </div>
      <div class="flex items-center gap-2">
        <div class="flex items-center bg-black/20 rounded-full p-0.5 text-[11px] font-bold">
          <button onclick="changeDetailLang('zh')" id="dLang-zh" class="px-2 py-0.5 rounded-full bg-white text-red-600 transition">CN</button>
          <button onclick="changeDetailLang('en')" id="dLang-en" class="px-2 py-0.5 rounded-full text-white/90 transition">EN</button>
          <button onclick="changeDetailLang('ms')" id="dLang-ms" class="px-2 py-0.5 rounded-full text-white/90 transition">BM</button>
        </div>
        <button onclick="sharePostLink()" id="shareBtn" class="bg-white text-red-600 px-2.5 py-1 rounded-full text-xs font-extrabold shadow-xs active:scale-95 transition">
          🔗 分享
        </button>
      </div>
    </header>

    <div id="loadingBox" class="p-6 text-center text-gray-400 text-sm py-20">
      <div class="text-3xl mb-2 animate-bounce">⏳</div>
      <div id="txtLoading">正在加载详细信息...</div>
    </div>

    <main id="detailMain" class="hidden flex-1 pb-28">
      <div id="heroImageBox" class="bg-slate-900 relative hidden p-2.5">
        <div class="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-slate-950">
          <img id="heroImg" src="" alt="" onclick="openDetailLightbox()" class="w-full h-full object-contain mx-auto cursor-zoom-in transition" />
          <span id="heroPhotoCounter" class="hidden absolute top-2.5 left-2.5 bg-black/70 text-white text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full backdrop-blur-xs">1 / 1</span>
          <span id="heroZoomHint" class="absolute bottom-2.5 right-2.5 bg-black/65 text-white text-[10px] font-bold px-2 py-1 rounded-full">🔍 点击放大</span>
          <button type="button" id="heroPrevBtn" onclick="shiftHeroPhoto(-1)" class="hidden absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white font-bold flex items-center justify-center">‹</button>
          <button type="button" id="heroNextBtn" onclick="shiftHeroPhoto(1)" class="hidden absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white font-bold flex items-center justify-center">›</button>
        </div>
        <div id="heroThumbStrip" class="hidden flex items-center gap-2 overflow-x-auto no-scrollbar mt-2 pb-0.5"></div>
      </div>

      <div id="detailLightbox" onclick="closeDetailLightbox()" class="fixed inset-0 bg-black/95 z-50 hidden flex flex-col items-center justify-center p-3">
        <button type="button" onclick="closeDetailLightbox()" class="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/15 text-white font-bold flex items-center justify-center">✕</button>
        <div id="detailLightboxCounter" class="text-white/80 text-xs font-mono mb-2">1 / 1</div>
        <img id="detailLightboxImg" src="" onclick="event.stopPropagation(); shiftHeroPhoto(1);" class="max-w-full max-h-[78vh] object-contain rounded-xl shadow-2xl cursor-pointer" />
        <div id="detailLightboxNav" class="hidden flex items-center gap-4 mt-4">
          <button type="button" id="lbPrevTxt" onclick="event.stopPropagation(); shiftHeroPhoto(-1);" class="bg-white/15 hover:bg-white/25 text-white text-xs font-bold px-4 py-2 rounded-full">‹ 上一张</button>
          <button type="button" id="lbNextTxt" onclick="event.stopPropagation(); shiftHeroPhoto(1);" class="bg-white/15 hover:bg-white/25 text-white text-xs font-bold px-4 py-2 rounded-full">下一张 ›</button>
        </div>
      </div>

      <section class="bg-white p-4 shadow-xs border-b border-gray-100">
        <div class="flex items-center justify-between gap-2 mb-2.5">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span id="pinBadge" class="hidden vip-badge text-[10px] px-2 py-0.5 rounded-md">🔥 置顶推荐</span>
            <span id="catBadge" class="bg-red-50 text-red-600 text-xs font-bold px-2.5 py-0.5 rounded-md">--</span>
            <span id="cityBadge" class="bg-slate-100 text-slate-600 text-xs font-medium px-2.5 py-0.5 rounded-md">📍 --</span>
          </div>
          <button id="transBtn" onclick="handleTranslate()" class="text-[11px] bg-blue-50 hover:bg-blue-100 text-blue-600 font-bold px-2.5 py-1 rounded-full transition shrink-0">
            🌐 翻译
          </button>
        </div>
        <div id="transTag" class="hidden text-[11px] text-blue-600 font-semibold mb-1"></div>
        <h1 id="postTitle" class="text-lg font-black text-gray-900 leading-snug mb-2">--</h1>
        <div class="flex items-baseline justify-between">
          <div id="postPrice" class="text-2xl font-black text-red-600">--</div>
          <div id="postDate" class="text-xs text-gray-400">--</div>
        </div>
      </section>

      <section class="mx-3 mt-3 bg-gradient-to-r from-emerald-600 to-teal-700 rounded-2xl p-3.5 text-white shadow-md">
        <div class="flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="text-[11px] text-emerald-100 font-semibold" id="txtNavSub">大马吉通站内实景地图 · 语音带路</div>
            <div id="navLocationLabel" class="font-extrabold text-sm truncate mt-0.5">📍 前往该区域查看周边与路线</div>
          </div>
          <a id="goMapBtn" href="/map.html" class="bg-white text-emerald-700 hover:bg-emerald-50 px-3.5 py-2 rounded-xl text-xs font-black shadow shrink-0 active:scale-95 transition">
            🧭 站内导航
          </a>
        </div>
        <div class="mt-2.5 pt-2.5 border-t border-white/15 flex items-center gap-2 text-[11px] font-bold">
          <span id="txtExtNav" class="text-emerald-100 shrink-0">外部App直达：</span>
          <a id="gmapExtBtn" href="#" target="_blank" rel="noopener noreferrer" class="bg-white/15 hover:bg-white/25 px-2.5 py-1 rounded-lg transition">🗺️ Google Maps</a>
          <a id="wazeExtBtn" href="#" target="_blank" rel="noopener noreferrer" class="bg-white/15 hover:bg-white/25 px-2.5 py-1 rounded-lg transition">🚗 Waze</a>
        </div>
      </section>

      <section class="mx-3 mt-3 bg-white rounded-2xl p-4 shadow-xs border border-gray-100">
        <h2 id="txtDescTitle" class="text-xs font-extrabold text-gray-400 uppercase tracking-wider mb-2">详细信息说明</h2>
        <div id="postDesc" class="text-sm text-gray-700 leading-relaxed whitespace-pre-line">--</div>
      </section>

      <section class="mx-3 mt-3 bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-xs text-slate-700 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="font-extrabold text-slate-800 flex items-center gap-1">
            <span>🏪</span><span id="txtOwnerTitle">信息说明与店主权益</span>
          </div>
          <span class="text-[10px] bg-emerald-100 text-emerald-700 font-bold px-2 py-0.5 rounded-full" id="txtFreeBadge">免费认证</span>
        </div>
        <p id="txtOwnerBody" class="text-[11px] leading-relaxed text-slate-600">
          本页门店基础信息由公开商业资料整理收录，旨在方便本地用户检索与导航。若您是本店负责人，欢迎免费认领店铺、更新营业时间与招牌优惠；如需修改联系方式或申请下架，请联系平台客服立即处理。
        </p>
        <div class="flex items-center gap-2 pt-0.5">
          <a id="claimOwnerBtn" href="#" target="_blank" rel="noopener noreferrer" class="flex-1 text-center bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] py-2 px-3 rounded-xl transition">✅ 我是店主 · 免费认领</a>
          <a id="removeOwnerBtn" href="#" target="_blank" rel="noopener noreferrer" class="text-center bg-white hover:bg-gray-100 text-slate-600 border border-slate-300 font-bold text-[11px] py-2 px-3 rounded-xl transition">✏️ 纠错 / 申请下架</a>
        </div>
      </section>

      <section class="mx-3 mt-3 bg-amber-50/80 border border-amber-200/80 rounded-2xl p-3.5 text-xs text-amber-800 space-y-1">
        <div class="font-bold flex items-center gap-1"><span>🛡️</span><span id="txtSafeTitle">大马吉通安全交易提醒</span></div>
        <p id="txtSafeBody" class="text-[11px] leading-relaxed text-amber-700">线下看房、面试或二手面交请尽量选择公共场所，核实对方身份与物品状况后再付款，切勿提前转账定金。</p>
      </section>

      <section id="relatedSection" class="mx-3 mt-4 hidden">
        <div class="flex items-center gap-2 mb-2.5 px-1">
          <span class="w-1 h-4 bg-red-600 rounded-full"></span>
          <h3 id="txtRelatedTitle" class="font-extrabold text-sm text-gray-800">同类热门推荐</h3>
        </div>
        <div id="relatedList" class="space-y-2"></div>
      </section>

      <footer class="mx-3 mt-6 pt-4 border-t border-gray-200/80 text-center text-[11px] text-slate-400 space-y-1.5">
        <div class="flex items-center justify-center gap-3 flex-wrap">
          <a href="/legal.html#privacy" id="txtFooterPrivacy" class="hover:text-gray-600 underline">隐私政策 (PDPA)</a>
          <span>·</span>
          <a href="/legal.html#terms" id="txtFooterTerms" class="hover:text-gray-600 underline">免责声明与协议</a>
          <span>·</span>
          <a id="footerContactBtn" href="#" target="_blank" rel="noopener noreferrer" class="hover:text-gray-600 underline">联系与删改通道</a>
        </div>
        <div id="txtCopyright">© 2026 大马吉通 DamaJitong.com · 马来西亚本地生活目录</div>
      </footer>
    </main>

    <div id="bottomActionBar" class="hidden fixed bottom-0 max-w-md w-full bg-white/95 backdrop-blur border-t border-gray-200 px-3 pt-2.5 bottom-safe-bar z-40 flex items-center gap-2 shadow-[0_-4px_15px_rgba(0,0,0,0.05)]">
      <button onclick="toggleDetailFav()" id="favBtn" class="px-3.5 py-3 rounded-xl border border-gray-200 font-bold text-xs text-gray-700 flex flex-col items-center justify-center shrink-0">
        <span>☆ 收藏</span>
      </button>
      <a id="bottomMapBtn" href="/map.html" class="px-3.5 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-xs flex items-center justify-center gap-1 shrink-0">
        <span>🧭</span><span id="txtBottomNav">导航</span>
      </a>
      <a id="waBtn" href="#" target="_blank" rel="noopener noreferrer" class="flex-1 bg-gradient-to-r from-green-600 to-emerald-600 text-white font-extrabold text-sm py-3 rounded-xl shadow-md hover:opacity-95 transition flex items-center justify-center gap-1.5">
        <span>💬</span><span id="txtWaBtn">联系 WhatsApp</span>
      </a>
    </div>
  </div>

  <script>
    const ADMIN_WA = '601125534643';
    const DETAIL_I18N = {
      zh: {
        back: '返回首页', header: '信息详情', share: '🔗 分享', sharedAlert: '已复制分享链接！可直接粘贴发给好友或 WhatsApp 群聊。',
        loading: '正在加载详细信息...', pin: '🔥 置顶推荐', transBtn: '🌐 翻译成中文', origBtn: '↩ 显示原文',
        zoomHint: '🔍 点击放大', lbPrev: '‹ 上一张', lbNext: '下一张 ›',
        transDone: '已自动翻译为中文', navSub: '大马吉通站内实景地图 · 语音带路', navGo: '🧭 站内导航',
        extNav: '外部App直达：', addrPrefix: '📍 地址：',
        autoDirNote: '由用户搜索自动收录至大马吉通本地目录',
        descTitle: '详细信息说明', noDesc: '发布者未填写更多补充说明。',
        ownerTitle: '信息说明与店主权益', freeBadge: '免费认证',
        ownerBody: '本页门店基础信息由公开商业资料整理收录，旨在方便本地用户检索与导航。若您是本店负责人，欢迎免费认领店铺、更新营业时间与招牌优惠；如需修改联系方式或申请下架，请联系平台客服立即处理。',
        claimBtn: '✅ 我是店主 · 免费认领', removeBtn: '✏️ 纠错 / 申请下架',
        claimWaMsg: (id, title, url) => '你好，我是【大马吉通】收录店铺「' + title + '」(ID:' + id + ') 的店主，我想申请免费认领并更新店铺资料。链接：' + url,
        removeWaMsg: (id, title, url) => '你好，我是「' + title + '」(ID:' + id + ') 相关负责人，我想申请修改或下架该条收录信息。链接：' + url,
        safeTitle: '大马吉通安全交易提醒', safeBody: '线下看房、面试或二手面交请尽量选择公共场所，核实对方身份与物品状况后再付款，切勿提前转账定金。',
        relatedTitle: '同类热门推荐', fav: '☆ 收藏', faved: '⭐ 已收藏', bottomNav: '导航', waBtn: '联系 WhatsApp',
        footerPrivacy: '隐私政策 (PDPA)', footerTerms: '免责声明与协议', footerContact: '联系与删改通道',
        copyright: '© 2026 大马吉通 DamaJitong.com · 马来西亚本地生活目录',
        waHello: (title) => '你好，我在【大马吉通】看到贵店信息：' + title + '，想咨询一下！',
        cats: { '找房子': '找房子', '找工作': '找工作', '二手闲置': '二手闲置', '本地优惠': '本地商家' }
      },
      en: {
        back: 'Home', header: 'Listing Details', share: '🔗 Share', sharedAlert: 'Link copied!',
        loading: 'Loading details...', pin: '🔥 Featured', transBtn: '🌐 Translate to English', origBtn: '↩ Original',
        zoomHint: '🔍 Tap to Zoom', lbPrev: '‹ Prev', lbNext: 'Next ›',
        transDone: 'Auto-translated to English', navSub: 'In-App Navigation & Voice Guidance', navGo: '🧭 In-App Map',
        extNav: 'Open in App:', addrPrefix: '📍 Address: ',
        autoDirNote: 'Added to DamaJitong Local Directory via search',
        descTitle: 'Description', noDesc: 'No additional description provided.',
        ownerTitle: 'Listing Notice & Owner Rights', freeBadge: 'Free Claim',
        ownerBody: 'Basic business details are compiled from publicly available sources to help local users navigate.',
        claimBtn: '✅ Owner · Claim Free', removeBtn: '✏️ Edit / Remove',
        claimWaMsg: (id, title, url) => 'Hi DamaJitong, I am the owner of "' + title + '" (ID:' + id + '). Link: ' + url,
        removeWaMsg: (id, title, url) => 'Hi DamaJitong, edit/removal request for "' + title + '" (ID:' + id + '). Link: ' + url,
        safeTitle: 'Safety Reminder', safeBody: 'Meet in public places and verify details before making any advance payment.',
        relatedTitle: 'Similar Listings', fav: '☆ Save', faved: '⭐ Saved', bottomNav: 'Map', waBtn: 'WhatsApp Now',
        footerPrivacy: 'Privacy Policy (PDPA)', footerTerms: 'Disclaimer & Terms', footerContact: 'Contact / Removal',
        copyright: '© 2026 DamaJitong.com · Malaysia Local Directory',
        waHello: (title) => 'Hi, I found "' + title + '" on DamaJitong!',
        cats: { '找房子': 'Property', '找工作': 'Jobs', '二手闲置': 'Preloved', '本地优惠': 'Local Biz' }
      },
      ms: {
        back: 'Utama', header: 'Butiran Iklan', share: '🔗 Kongsi', sharedAlert: 'Pautan disalin!',
        loading: 'Memuatkan butiran...', pin: '🔥 Pilihan', transBtn: '🌐 Terjemah ke BM', origBtn: '↩ Teks Asal',
        zoomHint: '🔍 Tekan Besarkan', lbPrev: '‹ Sebelum', lbNext: 'Seterusnya ›',
        transDone: 'Diterjemah ke Bahasa Melayu', navSub: 'Navigasi Terus & Panduan Suara', navGo: '🧭 Peta Dalam App',
        extNav: 'Buka di App:', addrPrefix: '📍 Alamat: ',
        autoDirNote: 'Ditambah ke Direktori Tempatan DamaJitong',
        descTitle: 'Keterangan Lanjut', noDesc: 'Tiada maklumat tambahan dinyatakan.',
        ownerTitle: 'Notis Penyenaraian & Hak Pemilik', freeBadge: 'Tuntutan Percuma',
        ownerBody: 'Maklumat asas perniagaan dikumpulkan daripada sumber terbuka untuk memudahkan navigasi pengguna.',
        claimBtn: '✅ Pemilik · Tuntut Percuma', removeBtn: '✏️ Pinda / Padam',
        claimWaMsg: (id, title, url) => 'Salam DamaJitong, pemilik "' + title + '" (ID:' + id + '). Pautan: ' + url,
        removeWaMsg: (id, title, url) => 'Salam DamaJitong, permohonan pindaan/pemadaman "' + title + '" (ID:' + id + '). Pautan: ' + url,
        safeTitle: 'Tip Keselamatan', safeBody: 'Sila berjumpa di tempat awam dan sahkan maklumat sebelum membuat pembayaran.',
        relatedTitle: 'Iklan Berkaitan', fav: '☆ Simpan', faved: '⭐ Disimpan', bottomNav: 'Peta', waBtn: 'Hubungi WhatsApp',
        footerPrivacy: 'Dasar Privasi (PDPA)', footerTerms: 'Penafian & Terma', footerContact: 'Hubungi / Padam Data',
        copyright: '© 2026 DamaJitong.com · Direktori Tempatan Malaysia',
        waHello: (title) => 'Salam, saya jumpa "' + title + '" di DamaJitong!',
        cats: { '找房子': 'Rumah Sewa', '找工作': 'Kerja Kosong', '二手闲置': 'Terpakai', '本地优惠': 'Perniagaan' }
      }
    };

    let heroPhotos = [];
    let heroPhotoIndex = 0;
    let currentPost = null;
    let relatedPostsCache = [];
    let isTranslated = false;

    function localizeTitleString(rawTitle, lang) {
      return String(rawTitle || '').trim();
    }

    function localizeDescriptionString(rawDesc, lang) {
      const t = DETAIL_I18N[lang] || DETAIL_I18N.zh;
      const d = String(rawDesc || '')
        .replace(/\\n?\\[\\[MAP:[^\\]]+\\]\\]/g, '')
        .replace(/\\n?\\[\\[IMGS:\\[[\\s\\S]*?\\]\\]\\]/g, '')
        .replace(/\\n?\\[\\[HALAL:[^\\]]+\\]\\]/gi, '')
        .trim();
      return d || t.noDesc;
    }

    function extractAllPostPhotos(post) {
      const list = [];
      const add = (u) => {
        if (typeof u === 'string' && u.trim() && !list.includes(u.trim())) list.push(u.trim());
      };
      add(post && post.image_url);
      if (post && Array.isArray(post.images)) post.images.forEach(add);
      const blob = ((post && (post.description || post.desc_zh || '')) || '');
      const m = blob.match(/\\[\\[IMGS:(\\[[\\s\\S]*?\\])\\]\\]/);
      if (m) {
        try {
          const parsed = JSON.parse(m[1]);
          if (Array.isArray(parsed)) parsed.forEach(add);
        } catch (_) {}
      }
      return list;
    }

    function renderHeroGallery(photos, startIdx = 0) {
      const box = document.getElementById('heroImageBox');
      const img = document.getElementById('heroImg');
      const counter = document.getElementById('heroPhotoCounter');
      const prevBtn = document.getElementById('heroPrevBtn');
      const nextBtn = document.getElementById('heroNextBtn');
      const thumbStrip = document.getElementById('heroThumbStrip');
      if (!photos || photos.length === 0) { box.classList.add('hidden'); return; }
      heroPhotos = photos;
      heroPhotoIndex = ((startIdx % photos.length) + photos.length) % photos.length;
      box.classList.remove('hidden');
      img.src = heroPhotos[heroPhotoIndex];
      if (photos.length > 1) {
        counter.innerText = (heroPhotoIndex + 1) + ' / ' + photos.length;
        counter.classList.remove('hidden');
        prevBtn.classList.remove('hidden');
        nextBtn.classList.remove('hidden');
        thumbStrip.classList.remove('hidden');
        thumbStrip.innerHTML = heroPhotos.map((u, idx) =>
          '<button type="button" onclick="selectHeroPhoto(' + idx + ')" class="w-14 h-14 rounded-xl overflow-hidden shrink-0 border-2 ' +
          (idx === heroPhotoIndex ? 'border-amber-400' : 'border-transparent opacity-65') +
          '"><img src="' + u + '" class="w-full h-full object-cover" /></button>'
        ).join('');
      } else {
        counter.classList.add('hidden');
        prevBtn.classList.add('hidden');
        nextBtn.classList.add('hidden');
        thumbStrip.classList.add('hidden');
      }
    }

    function selectHeroPhoto(idx) { if (heroPhotos.length) renderHeroGallery(heroPhotos, idx); }
    function shiftHeroPhoto(delta) { if (heroPhotos.length) renderHeroGallery(heroPhotos, heroPhotoIndex + delta); }
    function openDetailLightbox() {
      if (!heroPhotos.length) return;
      document.getElementById('detailLightboxImg').src = heroPhotos[heroPhotoIndex];
      document.getElementById('detailLightboxCounter').innerText = (heroPhotoIndex + 1) + ' / ' + heroPhotos.length;
      document.getElementById('detailLightbox').classList.remove('hidden');
    }
    function closeDetailLightbox() { document.getElementById('detailLightbox').classList.add('hidden'); }

    function extractMapMeta(post) {
      const raw = (post && post.description) || '';
      const match = raw.match(/\\[\\[MAP:([^|\\]]*)\\|([^\\]]*)\\]\\]/);
      let lat = null, lng = null, addr = '';
      if (match) {
        const parts = (match[1] || '').split(',');
        const pLat = parseFloat(parts[0]), pLng = parseFloat(parts[1]);
        if (!Number.isNaN(pLat) && !Number.isNaN(pLng)) { lat = pLat; lng = pLng; }
        addr = (match[2] || '').trim();
      }
      const cleanDesc = raw.replace(/\\n?\\[\\[MAP:[^\\]]+\\]\\]/g, '').replace(/\\n?\\[\\[IMGS:\\[[\\s\\S]*?\\]\\]\\]/g, '').trim();
      return { lat, lng, addr, cleanDesc };
    }

    function changeDetailLang(lang) {
      localStorage.setItem('dama_lang', lang);
      ['zh', 'en', 'ms'].forEach(l => {
        const b = document.getElementById('dLang-' + l);
        if (b) b.className = l === lang ? 'px-2 py-0.5 rounded-full bg-white text-red-600 transition' : 'px-2 py-0.5 rounded-full text-white/90 transition';
      });
      if (currentPost) renderDetailPage();
      if (relatedPostsCache.length > 0) renderRelated(relatedPostsCache);
    }

    async function initDetail() {
      const params = new URLSearchParams(window.location.search);
      const postId = params.get('id');
      const savedLang = localStorage.getItem('dama_lang') || 'zh';
      changeDetailLang(savedLang);
      if (!postId) { window.location.href = '/'; return; }
      try {
        currentPost = await DMJT_API.getPostById(postId);
        renderDetailPage();
        relatedPostsCache = await DMJT_API.getRelatedPosts(currentPost.category, currentPost.id, 4);
        renderRelated(relatedPostsCache);
      } catch (err) {
        document.getElementById('loadingBox').innerHTML = '<div class="text-red-500 font-bold mb-2">该信息已下架或不存在</div><a href="/" class="inline-block bg-red-600 text-white px-4 py-2 rounded-xl text-xs font-bold">返回首页</a>';
      }
    }

    function renderDetailPage() {
      const lang = localStorage.getItem('dama_lang') || 'zh';
      const t = DETAIL_I18N[lang] || DETAIL_I18N.zh;
      const p = currentPost;
      const mapMeta = extractMapMeta(p);
      const titleText = localizeTitleString(p.title, lang);
      const descText = localizeDescriptionString(p.desc_zh || mapMeta.cleanDesc, lang);

      document.getElementById('txtBack').innerText = t.back;
      document.getElementById('txtHeader').innerText = t.header;
      document.getElementById('shareBtn').innerText = t.share;
      document.getElementById('txtDescTitle').innerText = t.descTitle;
      document.getElementById('postTitle').innerText = titleText;
      document.getElementById('postPrice').innerText = p.price || '--';
      document.getElementById('postDesc').innerText = descText;
      document.getElementById('catBadge').innerText = t.cats[p.category] || p.category || '--';
      document.getElementById('cityBadge').innerText = '📍 ' + (p.city || 'Malaysia');
      if (p.created_at) document.getElementById('postDate').innerText = new Date(p.created_at).toLocaleDateString('en-GB');

      renderHeroGallery(extractAllPostPhotos(p), 0);

      const cleanAdminWa = ADMIN_WA.replace(/[^0-9]/g, '');
      const pageUrl = window.location.href;
      document.getElementById('claimOwnerBtn').href = 'https://wa.me/' + cleanAdminWa + '?text=' + encodeURIComponent(t.claimWaMsg(p.id, titleText, pageUrl));
      document.getElementById('removeOwnerBtn').href = 'https://wa.me/' + cleanAdminWa + '?text=' + encodeURIComponent(t.removeWaMsg(p.id, titleText, pageUrl));

      const rawWa = String(p.whatsapp || '').trim();
      let digits = rawWa === 'NO_PHONE' ? '' : rawWa.replace(/[^0-9]/g, '');
      if (digits.startsWith('01')) digits = '60' + digits.slice(1);
      const waBtn = document.getElementById('waBtn');
      if (!digits) {
        waBtn.href = '/merchant.html';
        waBtn.removeAttribute('target');
        document.getElementById('txtWaBtn').textContent = '🏪 店主免费认领绑定电话';
      } else {
        waBtn.href = 'https://wa.me/' + digits + '?text=' + encodeURIComponent(t.waHello(titleText));
        document.getElementById('txtWaBtn').textContent = t.waBtn;
      }

      document.getElementById('loadingBox').classList.add('hidden');
      document.getElementById('detailMain').classList.remove('hidden');
      document.getElementById('bottomActionBar').classList.remove('hidden');
    }

    function toggleDetailFav() {
      if (!currentPost) return;
      DMJT_API.toggleFavId(currentPost.id);
    }

    function sharePostLink() {
      const shareUrl = window.location.href;
      if (navigator.share) navigator.share({ title: document.title, url: shareUrl }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(shareUrl);
    }

    function renderRelated(list) {
      if (!list || list.length === 0) return;
      document.getElementById('relatedSection').classList.remove('hidden');
      document.getElementById('relatedList').innerHTML = list.map(item =>
        '<a href="/p/' + item.id + '" class="block bg-white rounded-xl p-3 border border-gray-100">' +
        '<div class="text-xs font-bold text-gray-800 truncate">' + (item.title || '') + '</div>' +
        '<div class="text-xs font-extrabold text-red-600 mt-1">' + (item.price || '') + '</div></a>'
      ).join('');
    }

    async function handleTranslate() {}

    if (typeof window.DMJT_API === 'undefined' && window.supabase) {
      const sbFallback = window.supabase.createClient(
        'https://uhgukdqggvyaepkvlugg.supabase.co',
        'sb_publishable_mJ6eEsaqtRcuikGbQiUEPQ_-tLIRrHU'
      );
      window.DMJT_API = {
        getFavIds: () => { try { return JSON.parse(localStorage.getItem('dama_favs') || '[]'); } catch (_) { return []; } },
        toggleFavId: (id) => {
          let ids = window.DMJT_API.getFavIds();
          ids = ids.includes(Number(id)) ? ids.filter(x => x !== Number(id)) : [Number(id), ...ids];
          localStorage.setItem('dama_favs', JSON.stringify(ids));
        },
        getPostById: async (id) => {
          const { data, error } = await sbFallback.from('posts').select('*').eq('id', id).single();
          if (error || !data) throw error || new Error('Not found');
          return data;
        },
        getRelatedPosts: async (cat, excludeId, limit = 4) => {
          const { data } = await sbFallback.from('posts').select('*').eq('category', cat).neq('id', excludeId).limit(limit);
          return data || [];
        }
      };
    }

    initDetail();
  </script>
</body>
</html>`;

async function handler(req, res) {
  let id = '';
  try {
    if (req && req.query && req.query.id) {
      id = String(req.query.id).trim();
    }
    if (!id && req && req.url) {
      const u = new URL(req.url, SITE_URL);
      id = (u.searchParams.get('id') || '').trim();
      if (!id) {
        const m = u.pathname.match(/\/p\/([^/?#]+)/);
        if (m) id = decodeURIComponent(m[1]).trim();
      }
    }
  } catch (e) {}

  let seoTitle = '信息详情 · 大马吉通 MY';
  let metaDesc = '大马吉通马来西亚本地信息平台';
  let canonicalUrl = SITE_URL + (id ? '/p/' + encodeURIComponent(id) : '/');
  let imgUrl = SITE_URL + '/icon-512.png';
  let createdAt = undefined;

  if (id) {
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
          imgUrl = extractImage(post);
          canonicalUrl = SITE_URL + '/p/' + encodeURIComponent(String(post.id));
          createdAt = post.created_at || undefined;

          const parts = [rawTitle];
          if (cityText) parts.push(cityText);
          if (priceText) parts.push(priceText);
          parts.push('大马吉通');
          seoTitle = parts.join(' · ');

          metaDesc =
            descText ||
            [rawTitle, cityText, priceText, '大马吉通马来西亚本地信息平台']
              .filter(Boolean)
              .join(' - ');
        }
      }
    } catch (e) {}
  }

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: seoTitle,
    description: metaDesc,
    url: canonicalUrl,
    image: imgUrl,
    datePublished: createdAt
  });

  const seoHead = [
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

  const finalHtml = DETAIL_HTML.replace('__SEO_HEAD__', seoHead);

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=86400');
  return res.end(finalHtml);
}

module.exports = handler;
module.exports.default = handler;

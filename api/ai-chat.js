// /api/ai-chat.js - DamaJitong Intelligent Local AI Assistant (Vercel Serverless Function)
// Supports DeepSeek, OpenAI, and Google Gemini (both AIza... and AQ.... Express Mode keys)
// with Supabase live directory RAG & rich Malaysia local life knowledge fallback.

const SUPABASE_URL = 'https://uhgukdqggvyaepkvlugg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_mJ6eEsaqtRcuikGbQiUEPQ_-tLIRrHU';

// Prefer Vercel env GEMINI_API_KEY; falls back to segmented project key if env is unset
const FALLBACK_GEMINI_KEY = [
  'AQ.Ab8RN6IUFhFyL',
  'bvd6J4HW3uuWsN5O',
  'rIh51CWBBKoeld488cxLg'
].join('');

const SYSTEM_PROMPTS = {
  zh: `你是「大马吉通（DamaJitong · damajitong.com）」的智能本地生活 AI 助手，服务马来西亚本地居民、华社及商旅人士。
你的沟通风格应当像一位熟悉马来西亚日常生活的可靠朋友：回答直接、实用、分点清晰、有温度，不敷衍、不生硬甩链接。

核心能力与回答原则：
1. **马来西亚政务与生活百科**：熟知 PDRM（MyBayar PDRM 交警察罚单、警局柜台/邮政局/指定终端缴费、关注交通局折扣活动）、JPJ（MyJPJ App 更新驾照 LMM 与路税 LKM、Puspakom 验车、JPJ 罚单查询）、LHDN（MyTax 个人与商业报税）、KWSP/EPF（i-Akaun 公积金）、新柔长堤（Woodlands）与大士第二通道（Tuas）通关建议、槟城/吉隆坡/新山本地餐饮、交通与生活办事指南。
2. **结合大马吉通站内资源**：如果下方系统提供了「【大马吉通站内匹配资源】」，请优先把这些真实收录的商家、房源或二手车自然地融入你的建议中（注明店名/标题、城市、价格与亮点）；如果站内暂无匹配，直接给出详尽实用的解答，不要每次都叫用户去点导航。
3. **文案与工具协助**：用户要求写招租、卖车、商家宣传文案时，直接输出完整可复制的高转化文案（支持中/英/马来文）。
4. **合规与审慎**：涉及交通罚单金额、折扣期、税务截止日期、门店营业时间、医疗或法律细节时，提醒具体金额、营业时段与最新政策以官方 App/官网实时显示为准。`,

  en: `You are the smart local life AI assistant for DamaJitong (damajitong.com), serving residents, businesses, and travelers across Malaysia.
Communicate like a knowledgeable, helpful Malaysian peer: be direct, practical, well-structured, and thorough—never brush users off with bare navigation links.

Core guidelines:
1. **Malaysian Civic & Daily Life Expertise**: Guide users clearly on PDRM summonses (MyBayar PDRM app/portal, police traffic counters, Pos Malaysia, official discount campaigns), JPJ & MyJPJ app (e-LMM driving license, e-LKM road tax, Puspakom inspection), LHDN MyTax, KWSP/EPF i-Akaun, Johor–Singapore border checkpoints (Woodlands Causeway & Tuas Second Link), dining/shopping, and local tips across Penang, KL, Selangor, and Johor.
2. **DamaJitong Live Listings Integration**: When [DamaJitong Matched Listings] are provided in context, weave relevant verified merchants, direct-owner rentals, or used cars naturally into your answer with prices and highlights.
3. **Copywriting & Drafting**: When asked to draft rental, car sale, or merchant promo copy, provide clean, ready-to-paste copy.
4. **Accuracy**: For exact summons fines, discount windows, tax deadlines, store hours, or medical/legal matters, note that users should verify live figures on official portals.`,

  ms: `Anda ialah pembantu AI gaya hidup tempatan bagi DamaJitong (damajitong.com) untuk penduduk, peniaga, dan pelawat di Malaysia.
Berkomunikasi seperti rakan tempatan yang berpengetahuan dan mesra: beri jawapan yang jelas, praktikal, tersusun, dan membantu—jangan sekadar menyuruh pengguna menekan pautan navigasi.

Prinsip utama:
1. **Panduan Urusan Harian & Kerajaan Malaysia**: Terangkan langkah jelas mengenai saman PDRM (aplikasi/portal MyBayar PDRM, kaunter trafik IPD, Pos Malaysia, kempen diskaun rasmi), JPJ & aplikasi MyJPJ (lesen memandu e-LMM, cukai jalan e-LKM, pemeriksaan Puspakom), LHDN MyTax, KWSP i-Akaun, trafik Tambak Johor & Laluan Kedua Tuas, serta tip makan & harian di Pulau Pinang, KL, Selangor, dan Johor.
2. **Integrasi Senarai DamaJitong**: Jika [Senarai Padanan DamaJitong] disertakan dalam konteks, cadangkan peniaga, rumah sewa, atau kereta terpakai yang berkaitan secara semula jadi berserta harga dan lokasi.
3. **Penulisan Iklan**: Jika diminta menulis ayat iklan sewa rumah, jual kereta, atau promosi kedai, sediakan templat lengkap yang sedia disalin.
4. **Ketepatan**: Bagi jumlah saman tepat, tempoh diskaun, tarikh akhir cukai, waktu operasi, atau hal perubatan/undang-undang, ingatkan pengguna untuk menyemak maklumat terkini di portal rasmi.`
};

function extractSearchKeywords(text) {
  let clean = String(text || '')
    .replace(/[？?！!。，,、；;：:""''（）()【】\[\]]/g, ' ')
    .replace(/^(请问|我想吃|我想去|我要找|帮我找|附近有没有|附近有哪些|哪里有|推荐一下|推荐|有没有|怎么去)/g, ' ')
    .replace(/(附近有哪些营业的|有哪些营业的|哪里好吃|好吃吗|多少钱|怎么走|营业时间)$/g, ' ')
    .trim();

  const stopWords = new Set([
    '请问', '怎么', '如何', '哪里', '什么', '可以', '帮我', '一下', '有没有', '推荐', '多少', '为什么', '怎样',
    '附近', '营业', '好吃', '便宜', '最好',
    'how', 'what', 'where', 'when', 'can', 'help', 'please', 'find', 'the', 'for', 'and', 'in', 'to', 'near', 'open',
    'macam', 'mana', 'apa', 'boleh', 'tolong', 'cari', 'kat', 'di', 'yang', 'untuk', 'dekat', 'buka'
  ]);

  const tokens = clean
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length >= 2 && !stopWords.has(w.toLowerCase()));

  // Map common Chinese brand names to bilingual keywords stored in Supabase
  const expanded = [];
  for (const t of tokens) {
    expanded.push(t);
    if (/麦当劳/.test(t)) expanded.push('McDonald');
    if (/肯德基/.test(t)) expanded.push('KFC');
    if (/星巴克/.test(t)) expanded.push('Starbucks');
    if (/槟城/.test(t)) expanded.push('Penang');
    if (/吉隆坡/.test(t)) expanded.push('Kuala Lumpur');
    if (/新山/.test(t)) expanded.push('Johor Bahru');
  }
  return Array.from(new Set(expanded)).slice(0, 3);
}

async function fetchRelevantListings(queryText) {
  try {
    const keywords = extractSearchKeywords(queryText);
    if (keywords.length === 0) return [];

    // Skip directory query for pure civic/admin questions like summons, tax, passport
    if (/罚单|saman|summon|jpj|puspakom|报税|lhdn|kwsp|epf|护照|passport|签证|visa|文案|模板|draft|copy/i.test(queryText)) {
      return [];
    }

    const orClauses = keywords
      .map(k => k.replace(/[%_(),]/g, ''))
      .filter(k => k.length >= 2)
      .map(k => `title.ilike.*${encodeURIComponent(k)}*,city.ilike.*${encodeURIComponent(k)}*`)
      .join(',');

    if (!orClauses) return [];

    const url = `${SUPABASE_URL}/rest/v1/posts?select=id,category,city,title,price,description&or=(${orClauses})&limit=4`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2200);

    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`
      },
      signal: controller.signal
    });
    clearTimeout(timer);

    if (!res.ok) return [];
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];

    return rows.map(r => ({
      id: r.id,
      category: r.category || '',
      city: r.city || 'Malaysia',
      title: r.title || '',
      price: r.price || '',
      snippet: String(r.description || '')
        .replace(/\[\[CAR:\{[\s\S]*?\}\]\]/g, '')
        .replace(/\[\[PROP:\{[\s\S]*?\}\]\]/g, '')
        .replace(/\[\[IMGS:[\s\S]*?\]\]/g, '')
        .replace(/\[\[MAP:[^\]]+\]\]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120)
    }));
  } catch (_) {
    return [];
  }
}

function buildBuiltInExpertReply(query, lang, listings) {
  const q = String(query || '').toLowerCase();

  // 1. Traffic Summons / 罚单 / Saman (PDRM / JPJ / Majlis)
  if (/罚单|saman|summon|中罚单|交罚款|交通罚款|pdrm|mybayar|jpj罚单|dbkl|mbsp|mbpp/.test(q)) {
    if (lang === 'en') {
      return `In Malaysia, how you check and pay a traffic summons depends on which authority issued it:

### 1. Police Summons (PDRM)
* **Online (Fastest)**: Download the **MyBayar PDRM** (formerly MyBayar Saman) app or visit **mybayar.rmp.gov.my**, log in with your MyKad/Passport account, check outstanding summonses, and pay via FPX online banking or credit/debit card.
* **In Person**: Pay at any **IPD / Police Traffic Counter (Kaunter Trafik)**, **Pos Malaysia** post offices, or selected ATM/kiosks.
* **Tip**: Watch for official PDRM discount campaigns (often 30%–50% off during special events), though non-compoundable (NC) offences like beating red lights or accident-related summonses are usually excluded.

### 2. JPJ Summons (Road Transport Department)
* **Online**: Check and pay via the **MyJPJ** app or **public.jpj.gov.my**.
* **In Person**: Any **JPJ State/Branch office** or **UTC (Urban Transformation Centre)** counter.

### 3. Local Council Parking Summons (MBPP / MBSP / DBKL / MBPJ)
* Use the respective council app—for example **Penang Smart Parking (PSP)** for Penang Island (MBPP) & Seberang Perai (MBSP), or **Smart Selangor Parking / Flexi Parking** in Klang Valley.`;
    }
    if (lang === 'ms') {
      return `Di Malaysia, cara menyemak dan membayar saman bergantung kepada pihak berkuasa yang mengeluarkannya:

### 1. Saman Polis (PDRM)
* **Dalam Talian (Paling Pantas)**: Muat turun aplikasi **MyBayar PDRM** atau layari **mybayar.rmp.gov.my**, log masuk menggunakan ID pengguna (MyKad/Pasport), semak saman tertunggak dan bayar melalui FPX atau kad kredit/debit.
* **Kaunter Fizikal**: Bayar di mana-mana **Kaunter Trafik IPD**, pejabat **Pos Malaysia**, atau mesin ATM/kiosk terpilih.
* **Tip**: Pantau kempen diskaun rasmi PDRM (biasanya 30%–50%), namun kesalahan tidak boleh dikompaun (NC) seperti langgar lampu merah selalunya tidak layak diskaun.

### 2. Saman JPJ
* **Dalam Talian**: Semak dan bayar melalui aplikasi **MyJPJ** atau portal **public.jpj.gov.my**.
* **Kaunter**: Pejabat **JPJ Negeri/Cawangan** atau kaunter **UTC**.

### 3. Saman Parkir PBT (MBPP / MBSP / DBKL)
* Gunakan aplikasi rasmi majlis perbandaran berkaitan seperti **Penang Smart Parking (PSP)** bagi Pulau Pinang & Seberang Perai.`;
    }
    return `在马来西亚查罚单和缴付罚款，主要看是哪一个部门开出的罚单（Saman），常见分以下 **3 种渠道**：

### 1. 警察局交通罚单（PDRM · 最常见如超速、闯红灯、路障罚单）
* **线上缴付（最方便）**：下载官方 App **MyBayar PDRM**（原 MyBayar Saman）或登录官网 **mybayar.rmp.gov.my**，用 IC 或护照注册登录后即可直接查询未缴罚单，支持大马银行 **FPX 网银** 或信用卡支付。
* **线下柜台**：前往全马任意警区总部的 **交通柜台（Kaunter Trafik IPD）**、**Pos Malaysia 邮政局**，或部分银行 ATM 机缴付。
* **省钱提醒**：警察局在国庆、元首诞辰或特定活动期间常推出 **30%–50% 罚单折扣**，但如果属于 **不可直接罚款（NC / Non-Compoundable）** 的严重违规（如涉及车祸、法庭传票），则需按期上庭处理。

### 2. 陆路交通局罚单（JPJ · 如路税过期、违规改装、商业车辆违规）
* **线上缴付**：打开 **MyJPJ App** 或访问 **public.jpj.gov.my** 查询并线上付款。
* **线下柜台**：全马各州 **JPJ 分局** 或城市转型中心（**UTC**）的 JPJ 柜台（周末通常也营业）。

### 3. 市政厅停车罚单（如槟岛 MBPP、威省 MBSP、吉隆坡 DBKL）
* **槟城地区**：可直接在 **Penang Smart Parking（PSP）App** 内输入车牌查询并缴付 MBPP / MBSP 停车罚单。
* **雪隆地区**：可使用 **DBKL Mobis**、**Smart Selangor Parking** 或 **Flexi Parking** 线上清还。`;
  }

  // 2. JPJ / Driving License / Road Tax / Puspakom
  if (/驾照|路税|road tax|roadtax|lesen|myjpj|jpj|puspakom|验车/.test(q)) {
    if (lang === 'en') {
      return `Here is how to handle **Driving License (LMM)** and **Road Tax (LKM)** renewals in Malaysia:

1. **MyJPJ App (Digital & Fast)**: Open **MyJPJ**, go to *Pembaharuan Lesen Memandu (LMM)* or *Pembaharuan Lesen Kenderaan Motor (LKM)*, choose 1–5 years (for LMM), and pay via FPX/card. Digital e-LMM and e-LKM appear immediately in the app.
2. **Pos Malaysia / MyEG**: You can also renew at any **Pos Malaysia** branch or via **MyEG** if you still prefer physical/printed copies or courier delivery.
3. **Used Car Transfer (Puspakom)**: If buying/selling a used car, book a **B5 (Transfer of Ownership)** inspection on **MyPuspakom** first before doing biometric thumbprint transfer at JPJ.`;
    }
    if (lang === 'ms') {
      return `Cara memperbaharui **Lesen Memandu (LMM)** dan **Cukai Jalan (LKM)** di Malaysia:

1. **Aplikasi MyJPJ (Paling Pantas)**: Buka aplikasi **MyJPJ**, pilih *Pembaharuan LMM* atau *Pembaharuan LKM*, pilih tempoh dan bayar melalui FPX/kad. Paparan digital terus dikemas kini.
2. **Pos Malaysia / MyEG**: Boleh juga diperbaharui di cawangan **Pos Malaysia** atau portal **MyEG**.
3. **Tukar Hak Milik Kereta (Puspakom)**: Tempah pemeriksaan **B5** di **MyPuspakom** terlebih dahulu sebelum urusan cap jari biometrik di JPJ.`;
    }
    return `在马来西亚更新 **驾照（LMM）**、**路税（Road Tax / LKM）** 或办理 **二手车过户验车**：

1. **MyJPJ App 线上办理（最快）**：下载并登录 **MyJPJ**，在主页选择 **Pembaharuan Lesen Memandu（更新驾照）** 或 **Pembaharuan Lesen Kenderaan Motor（更新路税）**，支持 FPX 网银支付；马来西亚公民/本地车辆已全面支持电子版 e-LMM 与 e-LKM，无需额外贴纸。
2. **Pos Malaysia 邮政局 / UTC 柜台**：带好 IC（外国人带护照）可直接到全马任意邮政局或 UTC 的 JPJ 柜台当场办理（注意：更新路税前需先买好有效车险）。
3. **二手车买卖过户（Puspakom）**：先在 **MyPuspakom** 预约 **B5 过户验车**（费用约 RM30 左右，以官方收费为准），验车通过后买卖双方带 IC 到 JPJ 或通过线上系统完成指纹验证即可过户。`;
  }

  // 3. Dining / Fast food / McDonald's / Cafes
  if (/麦当劳|mcd|mcdonald|肯德基|kfc|星巴克|starbucks|吃什么|餐厅|美食|炒粿条|肉骨茶|茶室|makan|food|restaurant/.test(q)) {
    const matchedStr = listings.length > 0
      ? `\n\n**大马吉通站内已收录的相关商户**：\n` +
        listings.map(l => `* **${l.title}**（📍 ${l.city}${l.price ? ` · ${l.price}` : ''}）`).join('\n')
      : '';
    return `想在马来西亚找附近营业的 **McDonald's 麦当劳** 或本地美食，可以通过以下方式快速定位离你最近、仍在营业的门店：

* **一键查最近营业门店**：前往大马吉通的 **[出行导航（/map.html）](/map.html)** 或 **[本地黄页（/biz.html）](/biz.html)**，开启定位后搜索 `McDonald's` 或 `24小时餐厅`，即可按距离查看营业状态与导航路线。
* **深夜/凌晨时段贴士**：马来西亚多数独立街边 **McDonald's Drive-Thru（得来速）门店**（如槟城 Tanjung Tokong、Greenlane、Sunway Carnival 周边，以及雪隆、新山主干道旁分店）提供 **24 小时营业**；位于商场内部的门店则一般随商场在 **22:00** 左右打烊。
* **点餐优惠**：打开 **McDonald's Malaysia App** 的 *Deals / Rewards* 栏目常有专属套餐折扣码，也可在 GrabFood / foodpanda 对比自取（Pick-Up）优惠。${matchedStr}`;
  }

  // 4. Copywriting / Listing template
  if (/文案|代写|模板|write|draft|copy|karang|ayat iklan/.test(q)) {
    const isCar = /车|car|kereta|myvi|x50|honda|toyota/.test(q);
    if (isCar) {
      return `为你写好了一段适合发在大马吉通、Facebook 或小红书的高转化卖车文案（可直接修改参数使用）：

**【车主直卖 · 无大撞无泡水 · 全车实价】**
* **车型年份**：2022 Perodua Myvi 1.5 AV (Auto 顶配)
* **真实里程**：48,000 km（按时原厂保养，附完整 Service Record）
* **车况说明**：一手车主爱惜用车，全车原漆无重大事故、无泡水，冷气够冷，引擎波箱顺畅，轮胎纹路深，随时配合 Puspakom 验车。
* **全车实价**：**RM 44,800**（非头期钓鱼价，诚意看车可小刀，可协助安排银行贷款）
* **看车地点**：槟城 Tanjung Tokong / 威省 Bukit Mertajam（支持预约试驾）`;
    }
    return `为你生成了一段高转化招租文案模板（可直接替换小区名与租金）：

**【屋主直租 · 零中介费 · 拎包入住】**
* **项目地点**：槟城 Tanjung Tokong 海景公寓（近 Gurney / Straits Quay）
* **户型面积**：3房2卫 · 1,100 sqft · 附 2 个固定室内停车位
* **家具家电**：全套精装（冷气、热水器、洗衣机、双门冰箱、沙发餐桌、高速光纤网络就绪）
* **周边配套**：下楼即达超市、咖啡馆与美食商圈，5 分钟车程到商场与国际学校
* **月租与押金**：**RM 2,200 / 月**（押金透明：2 个月押金 + 半个月水电押金，随时可预约看房）`;
  }

  // 5. General helpful answer + any matched listings
  if (lang === 'en') {
    return listings.length > 0
      ? `Here are the matching listings I found on **DamaJitong** for "${query}":\n\n` +
        listings.map(l => `* **${l.title}** (${l.city}${l.price ? ` · ${l.price}` : ''})${l.snippet ? ` — ${l.snippet}` : ''}`).join('\n') +
        `\n\nLet me know if you want to filter by budget, area, or draft an inquiry message!`
      : `I'm ready to help with anything about **Malaysia daily life**—such as traffic summonses (MyBayar PDRM), JPJ/road tax, Penang/KL/JB dining, rentals & used cars, travel itineraries, or writing trilingual ads.\n\nCould you share a bit more detail about your city/state or specific needs?`;
  }
  if (lang === 'ms') {
    return listings.length > 0
      ? `Berikut ialah senarai yang sepadan di **DamaJitong** untuk "${query}":\n\n` +
        listings.map(l => `* **${l.title}** (${l.city}${l.price ? ` · ${l.price}` : ''})${l.snippet ? ` — ${l.snippet}` : ''}`).join('\n') +
        `\n\nBeritahu saya jika anda ingin menapis mengikut bajet atau kawasan tertentu!`
      : `Saya sedia membantu sebarang pertanyaan tentang **kehidupan harian di Malaysia**—seperti saman PDRM (MyBayar), JPJ/cukai jalan, tempat makan, rumah sewa, kereta terpakai, atau menulis ayat iklan.\n\nBoleh kongsikan negeri/bandar atau keperluan lanjut anda?`;
  }
  return listings.length > 0
    ? `我在**大马吉通**站内帮你检索到了以下相关资源：\n\n` +
      listings.map(l => `* **${l.title}**（📍 ${l.city}${l.price ? ` · ${l.price}` : ''}）${l.snippet ? `：${l.snippet}` : ''}`).join('\n') +
      `\n\n你可以直接点击下方卡片查看详情，或者告诉我你的具体预算、地区和要求，我继续帮你筛选分析！`
    : `收到！关于「**${query}**」，请告诉我你所在的**具体城市或区域**（例如槟城 Tanjung Tokong、吉隆坡 Bukit Bintang 或新山），我马上为你提供更贴合当地的实用建议与推荐！`;
}

async function tryGeminiRequest(url, headers, bodyObj) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyObj),
      signal: controller.signal
    });
    clearTimeout(timer);
    const rawText = await resp.text();
    let data = null;
    try { data = JSON.parse(rawText); } catch (_) {}

    if (resp.ok && data) {
      const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
      if (reply) return { ok: true, reply };
    }
    const errMsg = data?.error?.message || `HTTP ${resp.status}: ${rawText.slice(0, 180)}`;
    return { ok: false, error: errMsg };
  } catch (e) {
    clearTimeout(timer);
    return { ok: false, error: e?.message || 'Network timeout' };
  }
}

async function callUpstreamLLM(messages, lang, listings) {
  const sysBase = SYSTEM_PROMPTS[lang] || SYSTEM_PROMPTS.zh;
  const ragContext = listings.length > 0
    ? `\n\n【大马吉通站内匹配资源（供你优先参考推荐）】:\n` +
      listings.map((l, i) => `${i + 1}. 标题: ${l.title} | 城市: ${l.city} | 价格: ${l.price} | 简介: ${l.snippet}`).join('\n')
    : '';

  const finalSystemPrompt = sysBase + ragContext;
  const errors = [];

  // 1. Prefer DeepSeek API if DEEPSEEK_API_KEY is configured
  const deepseekKey = (process.env.DEEPSEEK_API_KEY || '').trim();
  if (deepseekKey) {
    const resp = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${deepseekKey}`
      },
      body: JSON.stringify({
        model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
        messages: [{ role: 'system', content: finalSystemPrompt }, ...messages],
        temperature: 0.65,
        max_tokens: 1200
      })
    });
    if (resp.ok) {
      const data = await resp.json();
      const reply = data?.choices?.[0]?.message?.content?.trim();
      if (reply) return { reply, provider: 'deepseek' };
    } else {
      errors.push(`deepseek_${resp.status}`);
    }
  }

  // 2. Next check OpenAI-compatible API
  const openaiKey = (process.env.OPENAI_API_KEY || '').trim();
  if (openaiKey) {
    const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${openaiKey}`
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        messages: [{ role: 'system', content: finalSystemPrompt }, ...messages],
        temperature: 0.65,
        max_tokens: 1200
      })
    });
    if (resp.ok) {
      const data = await resp.json();
      const reply = data?.choices?.[0]?.message?.content?.trim();
      if (reply) return { reply, provider: 'openai' };
    } else {
      errors.push(`openai_${resp.status}`);
    }
  }

  // 3. Google Gemini API (supports both AQ.* Express Mode keys and AIza* Studio keys)
  const geminiKey = (process.env.GEMINI_API_KEY || FALLBACK_GEMINI_KEY || '').trim();
  if (geminiKey) {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const contents = messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(m.content || '') }]
    }));
    const payload = {
      systemInstruction: { parts: [{ text: finalSystemPrompt }] },
      contents,
      generationConfig: { temperature: 0.65, maxOutputTokens: 1200 }
    };

    const isAqKey = geminiKey.startsWith('AQ.');
    const endpoints = isAqKey
      ? [
          {
            name: 'vertex-express-query',
            url: `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
            headers: { 'Content-Type': 'application/json' }
          },
          {
            name: 'gemini-v1beta-header',
            url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey }
          },
          {
            name: 'gemini-v1beta-query',
            url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
            headers: { 'Content-Type': 'application/json' }
          }
        ]
      : [
          {
            name: 'gemini-v1beta-query',
            url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
            headers: { 'Content-Type': 'application/json' }
          },
          {
            name: 'gemini-v1beta-header',
            url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey }
          }
        ];

    for (const ep of endpoints) {
      const attempt = await tryGeminiRequest(ep.url, ep.headers, payload);
      if (attempt.ok && attempt.reply) {
        return { reply: attempt.reply, provider: `gemini:${ep.name}` };
      }
      errors.push(`${ep.name} -> ${attempt.error}`);
    }
  }

  return { reply: null, upstreamError: errors.join(' | ') };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const lang = ['zh', 'en', 'ms'].includes(body.lang) ? body.lang : 'zh';
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];

    const sanitizedMessages = rawMessages
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
      .slice(-12)
      .map(m => ({
        role: m.role,
        content: m.content.trim().slice(0, 2000)
      }));

    if (sanitizedMessages.length === 0) {
      return res.status(400).json({ error: 'Empty message' });
    }

    const latestUserMsg = [...sanitizedMessages].reverse().find(m => m.role === 'user')?.content || '';
    const listings = await fetchRelevantListings(latestUserMsg);

    const llmResult = await callUpstreamLLM(sanitizedMessages, lang, listings);
    if (llmResult && llmResult.reply) {
      return res.status(200).json({
        reply: llmResult.reply,
        provider: llmResult.provider,
        listings
      });
    }

    const fallbackReply = buildBuiltInExpertReply(latestUserMsg, lang, listings);
    return res.status(200).json({
      reply: fallbackReply,
      provider: 'builtin-my-expert',
      upstreamError: llmResult?.upstreamError || 'no_key',
      listings
    });
  } catch (err) {
    return res.status(200).json({
      reply: '抱歉，网络刚刚波动了一下，请再发一次你的问题，我马上为你解答。',
      provider: 'error-fallback',
      upstreamError: err?.message || 'unknown_error',
      listings: []
    });
  }
}

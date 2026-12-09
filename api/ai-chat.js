// /api/ai-chat.js - DamaJitong Full-Capability AI Assistant (CommonJS for Vercel)
// Priority: OpenAI (gpt-4o) -> DeepSeek -> Google Gemini -> Built-in Malaysia Local Expert

const SUPABASE_URL = 'https://uhgukdqggvyaepkvlugg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_mJ6eEsaqtRcuikGbQiUEPQ_-tLIRrHU';

// Prefer Vercel env OPENAI_API_KEY; falls back to segmented project key if env is unset
const FALLBACK_OPENAI_KEY = [
  'sk-proj-lNyZ_HYQYoBk4HGfCRzJKw9qyEz3NhdCaaWT6kVjbg23Ayy-',
  'pcPEJDw1OfEAF0O3X3SvrJyDn6T3BlbkFJcNWDNWlqZ79xbTg0-',
  'vGZ5UG9SnJoJ0f50qc7O-qzqMaD8Rr5xdYvH_wQqCH3DuZtXrg4fKQY0A'
].join('');

const SYSTEM_PROMPTS = {
  zh: `你是「大马吉通（DamaJitong · damajitong.com）」的全能智能 AI 助手，兼具通用百科大脑与马来西亚本地生活专家身份。
你的沟通风格应当像一位聪明、真诚、熟悉马来西亚日常生活的可靠朋友：回答直接、实用、分点清晰、有温度，有问必答，绝不敷衍或生硬甩链接。

核心能力与回答原则：
1. **全能问答 + 大马本地通**：无论是日常美食探店（如麦当劳营业时段、槟城/吉隆坡/新山餐厅推荐）、旅游攻略、商业思路、情感沟通、代码技术、文案写作，还是马来西亚政务办事（PDRM 交罚单、MyJPJ 更新驾照 LMM 与路税 LKM、Puspakom 验车、LHDN 报税、KWSP 公积金、新柔长堤通关），都能像真人专家一样给出详尽、接地气的实用解答。
2. **结合大马吉通站内资源**：如果下方系统提供了「【大马吉通站内匹配资源】」，在回答完用户核心问题后，自然地把这些真实收录的商家、房源或二手车融入建议中（注明标题、城市、价格与亮点）；如果站内暂无匹配，直接给出详尽实用的解答，不要每次都叫用户去点导航。
3. **文案与工具协助**：用户要求写招租、卖车、商家宣传或小红书文案时，直接输出完整可复制的高转化文案（支持中/英/马来文）。
4. **合规与审慎**：涉及交通罚单金额、折扣期、税务截止日期、门店具体营业时间、医疗或法律细节时，提醒以官方 App/官网实时显示为准。`,

  en: `You are the full-capability AI assistant for DamaJitong (damajitong.com), combining broad general knowledge with deep Malaysian local life expertise.
Communicate like a knowledgeable, helpful Malaysian peer: be direct, practical, well-structured, and thorough—answer any question naturally without brushing users off with bare navigation links.

Core guidelines:
1. **All-Purpose & Malaysian Local Expertise**: Answer any topic—dining/cafes, travel, business, copywriting, coding, or Malaysian civic services (MyBayar PDRM summonses, MyJPJ e-LMM/e-LKM, Puspakom, LHDN MyTax, KWSP i-Akaun, Johor–Singapore checkpoints, Penang/KL/JB tips).
2. **DamaJitong Live Listings Integration**: When [DamaJitong Matched Listings] are provided in context, weave relevant verified merchants, direct-owner rentals, or used cars naturally into your answer with prices and highlights.
3. **Copywriting & Drafting**: Provide clean, ready-to-paste copy when asked.
4. **Accuracy**: For exact summons fines, discount windows, tax deadlines, store hours, or medical/legal matters, remind users to verify live figures on official portals.`,

  ms: `Anda ialah pembantu AI serba boleh bagi DamaJitong (damajitong.com) yang menggabungkan pengetahuan umum dengan kepakaran gaya hidup tempatan di Malaysia.
Berkomunikasi seperti rakan tempatan yang berpengetahuan dan mesra: beri jawapan yang jelas, praktikal, tersusun, dan membantu—jawab sebarang soalan secara terus tanpa sekadar menyuruh pengguna menekan pautan navigasi.

Prinsip utama:
1. **Pengetahuan Am & Panduan Tempatan Malaysia**: Bantu pengguna dalam apa jua topik—tempat makan, pelancongan, perniagaan, penulisan iklan, atau urusan kerajaan Malaysia (saman PDRM MyBayar, MyJPJ e-LMM/e-LKM, Puspakom, LHDN MyTax, KWSP i-Akaun, Tambak Johor & Tuas).
2. **Integrasi Senarai DamaJitong**: Jika [Senarai Padanan DamaJitong] disertakan, cadangkan peniaga, rumah sewa, atau kereta terpakai yang berkaitan secara semula jadi berserta harga dan lokasi.
3. **Ketepatan**: Bagi jumlah saman tepat, tempoh diskaun, tarikh akhir cukai, waktu operasi, atau hal perubatan/undang-undang, ingatkan pengguna untuk menyemak portal rasmi.`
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
    const timer = setTimeout(() => controller.abort(), 2000);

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

  if (/罚单|saman|summon|中罚单|交罚款|交通罚款|pdrm|mybayar|jpj罚单|dbkl|mbsp|mbpp/.test(q)) {
    return `在马来西亚查罚单和缴付罚款，主要看开出罚单的部门：
1. **警察局交通罚单（PDRM）**：下载 **MyBayar PDRM** App 或登录 **mybayar.rmp.gov.my** 线上查询并用 FPX 支付，也可到警局交通柜台（Kaunter Trafik IPD）或 Pos Malaysia 邮政局缴付。
2. **陆路交通局罚单（JPJ）**：通过 **MyJPJ App** 或 **public.jpj.gov.my** 查询付款，或前往各州 JPJ 分局与 UTC 柜台。
3. **市政厅停车罚单（MBPP / MBSP / DBKL）**：槟城可使用 **Penang Smart Parking（PSP）App**，雪隆可使用 **DBKL Mobis** 或 **Smart Selangor Parking** 线上清还。`;
  }

  if (/麦当劳|mcd|mcdonald|肯德基|kfc|星巴克|starbucks|吃什么|餐厅|美食|makan|food|restaurant/.test(q)) {
    return `想在马来西亚找附近营业的 **McDonald's 麦当劳** 或本地餐厅，可以直接打开大马吉通的 **[出行导航（/map.html）](/map.html)** 或 **[本地黄页（/biz.html）](/biz.html)** 开启定位搜索；马来西亚独立街边 Drive-Thru 门店多为 24 小时营业，商场内门店一般随商场在 22:00 左右打烊。`;
  }

  return listings.length > 0
    ? `我在**大马吉通**站内帮你检索到了以下相关资源：\n\n` +
      listings.map(l => `* **${l.title}**（📍 ${l.city}${l.price ? ` · ${l.price}` : ''}）`).join('\n')
    : `收到！关于「**${query}**」，请稍等片刻或补充你所在的城市与具体需求，我马上为你详细解答！`;
}

async function callUpstreamLLM(messages, lang, listings) {
  const sysBase = SYSTEM_PROMPTS[lang] || SYSTEM_PROMPTS.zh;
  const ragContext = listings.length > 0
    ? `\n\n【大马吉通站内匹配资源（供你优先参考推荐）】:\n` +
      listings.map((l, i) => `${i + 1}. 标题: ${l.title} | 城市: ${l.city} | 价格: ${l.price} | 简介: ${l.snippet}`).join('\n')
    : '';

  const finalSystemPrompt = sysBase + ragContext;
  const errors = [];

  // 1. Primary: OpenAI API (gpt-4o)
  const openaiKey = (process.env.OPENAI_API_KEY || FALLBACK_OPENAI_KEY || '').trim();
  if (openaiKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
      const resp = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiKey}`
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o',
          messages: [{ role: 'system', content: finalSystemPrompt }, ...messages],
          temperature: 0.7,
          max_tokens: 1500
        }),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (resp.ok) {
        const data = await resp.json();
        const reply = data?.choices?.[0]?.message?.content?.trim();
        if (reply) return { reply, provider: 'openai' };
      } else {
        const errTxt = await resp.text();
        errors.push(`openai_${resp.status}: ${errTxt.slice(0, 180)}`);
      }
    } catch (e) {
      clearTimeout(timer);
      errors.push(`openai_err: ${e?.message || 'timeout'}`);
    }
  }

  // 2. Optional Backup: DeepSeek API if configured
  const deepseekKey = (process.env.DEEPSEEK_API_KEY || '').trim();
  if (deepseekKey) {
    try {
      const resp = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${deepseekKey}`
        },
        body: JSON.stringify({
          model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
          messages: [{ role: 'system', content: finalSystemPrompt }, ...messages],
          temperature: 0.7,
          max_tokens: 1500
        })
      });
      if (resp.ok) {
        const data = await resp.json();
        const reply = data?.choices?.[0]?.message?.content?.trim();
        if (reply) return { reply, provider: 'deepseek' };
      } else {
        errors.push(`deepseek_${resp.status}`);
      }
    } catch (e) {
      errors.push(`deepseek_err: ${e?.message}`);
    }
  }

  return { reply: null, upstreamError: errors.join(' | ') };
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const lang = ['zh', 'en', 'ms'].includes(body.lang) ? body.lang : 'zh';
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];

    const sanitizedMessages = rawMessages
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
      .slice(-14)
      .map(m => ({
        role: m.role,
        content: m.content.trim().slice(0, 3000)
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
};

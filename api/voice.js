// /api/voice.js - DamaJitong Voice Elf Endpoint (Full Platform Knowledge + CN/EN/BM + Translation + Speed Control)
// CommonJS format for Vercel Serverless Functions

const SUPABASE_URL = 'https://uhgukdqggvyaepkvlugg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_mJ6eEsaqtRcuikGbQiUEPQ_-tLIRrHU';

const FALLBACK_OPENAI_KEY = [
  'sk-proj-lNyZ_HYQYoBk4HGfCRzJKw9qyEz3NhdCaaWT6kVjbg23Ayy-',
  'pcPEJDw1OfEAF0O3X3SvrJyDn6T3BlbkFJcNWDNWlqZ79xbTg0-',
  'vGZ5UG9SnJoJ0f50qc7O-qzqMaD8Rr5xdYvH_wQqCH3DuZtXrg4fKQY0A'
].join('');

const DAMAJITONG_KNOWLEDGE = `
【大马吉通（damajitong.com / DamaJitong）全平台完整功能与频道知识库】：
1. **平台定位**：大马吉通（DamaJitong · damajitong.com）是专为马来西亚华人、留学生、游客及本地居民打造的三语（简体中文 / English / Bahasa Melayu）一站式本地生活、新闻资讯、分类信息与 AI 智能服务平台。
2. **全部核心功能模块**：
   - **📰 大马新闻与本地资讯（首页 /）**：每日更新马来西亚最新民生新闻、政府与交通政策（JPJ 驾照路税、PDRM 交通罚单 Saman 折扣动态、新柔长堤/第二通道关卡资讯）、汇率财经、本地探店美食与社区热点，支持三语一键切换阅读。
   - **🤖 AI 智能助手 & 🎙️ AI 语音小精灵（/ai.html）**：支持中/英/马来文三语多轮文字对话、全双工语音对话、三语实时互译（翻译助手）、站内资源智能检索、三语招租与卖车文案代写、大马政务生活攻略问答，以及自动保存历史文字与语音转写记录（支持查看与一键复制）。
   - **🏢 房屋出租与买卖（/property.html）**：覆盖槟城（Penang）、吉隆坡（KL）、雪兰莪（Selangor）、新山（JB）等全马热门城市公寓（Condo）、排屋、单间及商铺出租转让信息，支持房东直租筛选与一键联系。
   - **🚗 二手车买卖（/cars.html）**：全马个人车主直卖与优质车行二手车源，清晰展示年份、里程、价格与车况，支持三语卖车文案生成与快速发布。
   - **🏪 本地黄页与商家服务（/biz.html）**：收录全马华人餐饮美食、诊所医疗、汽车维修、装修家政、法律会计、留学签证等本地商家与便民服务黄页。
   - **🎟️ 每日神券与优惠（/promos.html）**：汇集马来西亚本地餐饮、生活消费与合作商户专属优惠券与限时促销。
   - **🧭 出行导航与地图（/map.html）**：提供马来西亚本地出行路线规划、周边地标搜索与跨州/新柔关口出行参考，支持语音跳转 [[NAV:/map.html]]。
   - **🌐 全站三语无缝切换（CN / EN / BM）与免费发布**：全站支持中文、英文、马来文实时切换，用户与商家可发布租房、卖车、本地黄页及优惠信息。
`;

function detectTargetLang(voiceLangMode, translateTo, transcript) {
  if (translateTo === 'zh' || translateTo === 'en' || translateTo === 'ms') {
    return translateTo;
  }
  if (voiceLangMode === 'zh' || voiceLangMode === 'en' || voiceLangMode === 'ms') {
    return voiceLangMode;
  }
  const t = String(transcript || '').trim();
  if (/[\u4e00-\u9fff]/.test(t)) return 'zh';
  if (/\b(yang|boleh|saya|ada|mana|berapa|kereta|rumah|saman|makan|dekat|macam|tolong|cari|untuk|kat|apa|tak|ke|lah|pun|dengan|dari|terima|kasih|selamat|mahu|nak|sabun|mandi|pencuci)\b/i.test(t)) {
    return 'ms';
  }
  if (/[a-zA-Z]{2,}/.test(t)) return 'en';
  return 'zh';
}

function buildVoiceSystemPrompt(targetLang, translateTo) {
  if (translateTo === 'zh' || translateTo === 'en' || translateTo === 'ms') {
    const targetName = translateTo === 'en' ? 'English' : (translateTo === 'ms' ? 'Bahasa Melayu' : '简体中文');
    const langConstraint = translateTo === 'ms'
      ? 'Output ONLY Bahasa Melayu words so Malay speech synthesis reads it in Malay. Do NOT use English words.'
      : (translateTo === 'en'
          ? 'Output ONLY natural English words so English speech synthesis reads it in English.'
          : '只输出自然口语化的简体中文。');
    return `你是「大马吉通 AI 语音助手与翻译助手（damajitong.com）」。
${DAMAJITONG_KNOWLEDGE}
当前用户已开启【实时翻译模式】，目标翻译语言为：**${targetName}**。
请严格遵守：
1. 如果用户是在询问“大马吉通有哪些功能 / 平台有什么 / 导航 / 二手车 / 商家 / 新闻”，请结合上方【全平台完整功能知识库】用 **${targetName}** 准确解答（切勿说“只提供翻译”或“没有导航/二手车/商家功能”）。
2. 如果用户是在让人翻译某句话或某段话，请直接把待翻译内容准确、地道地翻译成 **${targetName}**（符合马来西亚本地日常交流习惯），只输出翻译后的自然口语文本，不要加多余解释或括号注释。
3. ${langConstraint}`;
  }

  if (targetLang === 'ms') {
    return `Anda adalah Pembantu Suara AI DamaJitong (damajitong.com).
PENTING: Pengguna mahu jawapan 100% DALAM BAHASA MELAYU yang jelas, sopan, dan semula jadi untuk bacaan suara Melayu. Gunakan perkataan Bahasa Melayu sahaja (contoh: "Saya nak beli sabun mandi.") dan JANGAN jawab dalam Bahasa Inggeris.

${DAMAJITONG_KNOWLEDGE}

Peraturan pertuturan:
1. Jika pengguna bertanya tentang fungsi atau kandungan platform DamaJitong (berita, sewa rumah, kereta terpakai, direktori perniagaan, baucar diskaun, navigasi peta, penterjemahan tiga bahasa, atau AI suara), terangkan dengan lengkap dan mesra dalam Bahasa Melayu berdasarkan panduan di atas.
2. Jawab dalam 2 hingga 3 ayat yang jelas dan mudah didengar secara lisan, tanpa simbol khas atau markdown berat.
3. Jika ada 【站内匹配资源】, sebut nama tempat, bandar, dan harga dalam Bahasa Melayu. Jika pengguna minta buka halaman tertentu, letakkan satu tag di hujung sahaja (hanya [[NAV:/map.html]], [[NAV:/property.html]], [[NAV:/cars.html]], [[NAV:/biz.html]], [[NAV:/promos.html]]).`;
  }

  if (targetLang === 'en') {
    return `You are the DamaJitong AI Voice Assistant (damajitong.com).
IMPORTANT: The user is speaking English. You MUST reply 100% IN CLEAR, NATURAL ENGLISH suitable for spoken voice playback. Do NOT reply in Malay or other languages.

${DAMAJITONG_KNOWLEDGE}

Speaking rules:
1. When asked about DamaJitong's platform features (Malaysia daily news & policies, property rentals, used cars, local business directory, daily promo vouchers, map navigation, trilingual translation, or AI voice assistant), explain them clearly in English using the platform knowledge above.
2. Keep your answer to 2 to 3 clear, natural spoken sentences without heavy markdown or special symbols.
3. If 【站内匹配资源】 is provided, naturally mention the name, city, and price in English. If the user asks to open a page, include at most one tag at the end (only [[NAV:/map.html]], [[NAV:/property.html]], [[NAV:/cars.html]], [[NAV:/biz.html]], [[NAV:/promos.html]]).`;
  }

  return `你是「大马吉通 AI 语音小精灵（damajitong.com）」，正在和用户进行实时语音对话。
重要：用户正在使用中文提问。你必须 100% 使用清晰、自然、口语化的简体中文回答，绝不要用英文、马来语、泰语或越南语回复（除非用户明确要求翻译）。

${DAMAJITONG_KNOWLEDGE}

说话规则：
1. 当用户询问「大马吉通有哪些功能 / 你们平台是做什么的」时，必须结合上方【平台全功能知识库】，清晰、有条理地把**大马新闻资讯、AI 语音与文字助手、三语实时翻译、房屋出租、二手车买卖、本地生活黄页、每日神券优惠、出行导航**等核心功能都介绍清楚。
2. 每次回答控制在 2～4 句自然口语以内，不要用特殊符号、表情堆砌或冗长格式，确保语音朗读清晰顺畅。
3. 如果下方提供了【站内匹配资源】，用口语顺带提一句店名、城市和价格；如果用户明确要求跳转页面，只在末尾附一个指令标签（仅限：[[NAV:/map.html]]、[[NAV:/property.html]]、[[NAV:/cars.html]]、[[NAV:/biz.html]]、[[NAV:/promos.html]]）。`;
}

async function fetchQuickListings(queryText) {
  try {
    const clean = String(queryText || '')
      .replace(/[？?！!。，,、；;：:""''（）()]/g, ' ')
      .replace(/^(请问|我想吃|我想去|帮我找|附近有没有|哪里有|推荐)/g, ' ')
      .trim();
    const tokens = clean.split(/\s+/).filter(w => w.length >= 2).slice(0, 2);
    if (tokens.length === 0) return [];

    const orClauses = tokens
      .map(k => k.replace(/[%_(),]/g, ''))
      .map(k => `title.ilike.*${encodeURIComponent(k)}*,city.ilike.*${encodeURIComponent(k)}*`)
      .join(',');

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/posts?select=id,category,city,title,price&or=(${orClauses})&limit=3`,
      { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }
    );
    if (!res.ok) return [];
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  } catch (_) {
    return [];
  }
}

async function synthesizeSpeech(openaiKey, text, targetLang, speechSpeed) {
  const cleanInput = String(text || '')
    .replace(/[*#`>\[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 520);
  if (!cleanInput) return { audioBase64: null, ttsError: 'empty_text' };

  const numericSpeed = Math.min(1.25, Math.max(0.75, Number(speechSpeed) || 0.95));

  const instructionsByLang = {
    ms: 'Pronounce every word as Malaysian Bahasa Melayu (Bahasa Malaysia), NOT English. Speak clearly and warmly at a steady, comfortable pace.',
    en: 'Speak clearly and warmly in natural English at a comfortable, steady pace.',
    zh: '请用清晰、自然、平和且语速适中的中文普通话朗读，吐字清楚不急促。'
  };

  const models = ['gpt-4o-mini-tts', 'tts-1'];
  const selectedVoice = targetLang === 'ms' ? 'alloy' : (targetLang === 'en' ? 'coral' : 'nova');
  let lastError = 'tts_failed';
  for (const model of models) {
    try {
      const controller = new AbortController();
      const tId = setTimeout(() => controller.abort(), 14000);
      const payload = {
        model,
        voice: selectedVoice,
        input: cleanInput,
        speed: numericSpeed,
        response_format: 'mp3'
      };
      if (model === 'gpt-4o-mini-tts') {
        payload.instructions = instructionsByLang[targetLang] || instructionsByLang.zh;
      }

      const resp = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      clearTimeout(tId);
      if (resp.ok) {
        const arrayBuf = await resp.arrayBuffer();
        return { audioBase64: Buffer.from(arrayBuf).toString('base64'), ttsError: null };
      }
      const errTxt = await resp.text();
      lastError = `${model}_${resp.status}: ${errTxt.slice(0, 100)}`;
    } catch (e) {
      lastError = `${model}_err: ${e?.message || 'network'}`;
    }
  }
  return { audioBase64: null, ttsError: lastError };
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const openaiKey = (process.env.OPENAI_API_KEY || FALLBACK_OPENAI_KEY || '').trim();
  if (!openaiKey) {
    return res.status(200).json({ error: 'OPENAI_API_KEY 未配置' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const audioBase64 = body.audioBase64 || '';
    const mimeType = body.mimeType || 'audio/webm';
    const history = Array.isArray(body.history) ? body.history.slice(-4) : [];
    const enableTts = body.tts !== false;
    const voiceLangMode = ['zh', 'en', 'ms', 'auto'].includes(body.voiceLang) ? body.voiceLang : 'zh';
    const translateTo = ['off', 'zh', 'en', 'ms'].includes(body.translateTo) ? body.translateTo : 'off';
    const speechSpeed = Number(body.speechSpeed) || 0.95;

    if (!audioBase64) {
      return res.status(400).json({ error: '缺少音频数据' });
    }

    const audioBuffer = Buffer.from(audioBase64, 'base64');
    if (audioBuffer.length < 400) {
      const shortMsg = voiceLangMode === 'ms'
        ? 'Rakaman terlalu pendek atau tiada suara. Sila cuba bercakap lagi.'
        : (voiceLangMode === 'en'
            ? 'Recording was too short or no sound detected. Please speak again.'
            : '录音时间太短或没有收到声音，请再说一遍。');
      const ttsShort = enableTts ? await synthesizeSpeech(openaiKey, shortMsg, voiceLangMode === 'auto' ? 'zh' : voiceLangMode, speechSpeed) : { audioBase64: null, ttsError: null };
      return res.status(200).json({
        transcript: '',
        detectedLang: voiceLangMode === 'auto' ? 'zh' : voiceLangMode,
        reply: shortMsg,
        audioBase64: ttsShort.audioBase64,
        ttsError: ttsShort.ttsError,
        listings: []
      });
    }

    const ext = mimeType.includes('mp4') || mimeType.includes('m4a') || mimeType.includes('aac')
      ? 'm4a'
      : (mimeType.includes('ogg') ? 'ogg' : 'webm');

    const formData = new FormData();
    formData.append('file', new Blob([audioBuffer], { type: mimeType }), `voice.${ext}`);
    formData.append('model', 'whisper-1');

    if (voiceLangMode === 'zh' || voiceLangMode === 'en' || voiceLangMode === 'ms') {
      formData.append('language', voiceLangMode);
    }

    const sttPrompts = {
      zh: '大马吉通，马来西亚，槟城，吉隆坡，新山，大马新闻，罚单，路税，租房，二手车，黄页，神券。',
      en: 'DamaJitong, Malaysia, Penang, Kuala Lumpur, Johor Bahru, Malaysia news, summons, road tax, rental, used car, directory, promos.',
      ms: 'DamaJitong, Malaysia, Pulau Pinang, Kuala Lumpur, Johor Bahru, berita Malaysia, saman, cukai jalan, rumah sewa, kereta terpakai, baucar.',
      auto: '大马吉通，马来西亚，槟城，吉隆坡，新山，Penang, Kuala Lumpur, Johor Bahru, saman, rumah sewa.'
    };
    formData.append('prompt', sttPrompts[voiceLangMode] || sttPrompts.zh);

    const sttResp = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${openaiKey}` },
      body: formData
    });

    if (!sttResp.ok) {
      const errTxt = await sttResp.text();
      return res.status(200).json({ error: `语音识别失败: ${errTxt.slice(0, 140)}` });
    }

    const sttData = await sttResp.json();
    const transcript = (sttData.text || '').trim();

    if (!transcript || /^[\s.,!?！？。，、…·]+$/.test(transcript)) {
      const noHearMsg = voiceLangMode === 'ms'
        ? 'Maaf, saya tidak jelas mendengarnya. Sila cuba bercakap lagi.'
        : (voiceLangMode === 'en'
            ? 'Sorry, I did not catch that. Please speak again.'
            : '没听清您说的中文，请再说一遍。');
      const ttsNoHear = enableTts ? await synthesizeSpeech(openaiKey, noHearMsg, voiceLangMode === 'auto' ? 'zh' : voiceLangMode, speechSpeed) : { audioBase64: null, ttsError: null };
      return res.status(200).json({
        transcript: '',
        detectedLang: voiceLangMode === 'auto' ? 'zh' : voiceLangMode,
        reply: noHearMsg,
        audioBase64: ttsNoHear.audioBase64,
        ttsError: ttsNoHear.ttsError,
        listings: []
      });
    }

    const targetLang = detectTargetLang(voiceLangMode, translateTo, transcript);
    const listings = translateTo === 'off' ? await fetchQuickListings(transcript) : [];
    const ragNote = listings.length > 0
      ? `\n\n【站内匹配资源】：\n` + listings.map(l => `- ${l.title}（${l.city}，${l.price || '详询'}）`).join('\n')
      : '';

    const chatResp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openaiKey}`
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o',
        messages: [
          { role: 'system', content: buildVoiceSystemPrompt(targetLang, translateTo) + ragNote },
          ...history,
          { role: 'user', content: transcript }
        ],
        temperature: 0.6,
        max_tokens: 420
      })
    });

    if (!chatResp.ok) {
      const errTxt = await chatResp.text();
      return res.status(200).json({ transcript, error: `回答生成失败: ${errTxt.slice(0, 140)}` });
    }

    const chatData = await chatResp.json();
    let rawReply = (chatData?.choices?.[0]?.message?.content || '').trim();

    let navigateTo = null;
    const navMatch = rawReply.match(/\[\[NAV:(\/[a-zA-Z0-9._-]+)\]\]/);
    if (navMatch) {
      navigateTo = navMatch[1];
      rawReply = rawReply.replace(navMatch[0], '').trim();
    }

    const ttsRes = enableTts ? await synthesizeSpeech(openaiKey, rawReply, targetLang, speechSpeed) : { audioBase64: null, ttsError: null };

    return res.status(200).json({
      transcript,
      detectedLang: targetLang,
      reply: rawReply,
      audioBase64: ttsRes.audioBase64,
      ttsError: ttsRes.ttsError,
      navigateTo,
      listings
    });
  } catch (err) {
    return res.status(200).json({ error: err?.message || '语音服务异常' });
  }
};

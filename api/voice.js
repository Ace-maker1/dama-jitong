// /api/voice.js - DamaJitong Voice Elf Endpoint (Chinese-first + EN/BM/Auto + GPT-4o + Clear TTS)
// CommonJS format for Vercel Serverless Functions

const SUPABASE_URL = 'https://uhgukdqggvyaepkvlugg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_mJ6eEsaqtRcuikGbQiUEPQ_-tLIRrHU';

const FALLBACK_OPENAI_KEY = [
  'sk-proj-lNyZ_HYQYoBk4HGfCRzJKw9qyEz3NhdCaaWT6kVjbg23Ayy-',
  'pcPEJDw1OfEAF0O3X3SvrJyDn6T3BlbkFJcNWDNWlqZ79xbTg0-',
  'vGZ5UG9SnJoJ0f50qc7O-qzqMaD8Rr5xdYvH_wQqCH3DuZtXrg4fKQY0A'
].join('');

function detectTargetLang(voiceLangMode, transcript) {
  if (voiceLangMode === 'zh' || voiceLangMode === 'en' || voiceLangMode === 'ms') {
    return voiceLangMode;
  }
  const t = String(transcript || '').trim();
  if (/[\u4e00-\u9fff]/.test(t)) return 'zh';
  if (/\b(yang|boleh|saya|ada|mana|berapa|kereta|rumah|saman|makan|dekat|macam|mana|tolong|cari|untuk|kat)\b/i.test(t)) {
    return 'ms';
  }
  if (/[a-zA-Z]{2,}/.test(t)) return 'en';
  return 'zh';
}

function buildVoiceSystemPrompt(targetLang) {
  const langRule = targetLang === 'en'
    ? 'The user is speaking English. You MUST reply ONLY in natural, clear English suitable for voice playback.'
    : (targetLang === 'ms'
        ? 'Pengguna bercakap dalam Bahasa Melayu. Anda MESTI menjawab DALAM Bahasa Melayu yang jelas, semula jadi, dan mesra untuk bacaan suara.'
        : '用户正在使用中文提问。你必须使用清晰、自然、口语化的简体中文回答，绝不要使用泰语、越南语或其他无关语言。');

  return `你是「大马吉通 AI 语音小精灵（damajitong.com）」，正在和用户进行实时语音对话。
${langRule}

请严格遵守以下语音习惯：
1. **同语种回复与播报**：你的文字回复必须完全使用上述指定语言，以便语音合成用对应的语言清晰读出。
2. **简短口语、听得清**：每次回答控制在 2～4 句话（约 50～110 字或 25～60 英文单词）以内，像真人朋友面对面说话一样自然干脆，不要用特殊符号、表情堆砌或长篇大论。
3. **站内资源与跳转指令**：如果下方提供了【站内匹配资源】，用口语顺带提一句店名、城市和价格；如果用户明确要求跳转页面，只在末尾附一个指令标签（仅限：[[NAV:/map.html]]、[[NAV:/property.html]]、[[NAV:/cars.html]]、[[NAV:/biz.html]]、[[NAV:/promos.html]]）。`;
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

async function synthesizeSpeech(openaiKey, text) {
  const cleanInput = String(text || '')
    .replace(/[*#`>\[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);
  if (!cleanInput) return { audioBase64: null, ttsError: 'empty_text' };

  const models = ['tts-1', 'gpt-4o-mini-tts'];
  let lastError = 'tts_failed';
  for (const model of models) {
    try {
      const resp = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`
        },
        body: JSON.stringify({
          model,
          voice: 'nova',
          input: cleanInput,
          response_format: 'mp3'
        })
      });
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
    const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
    const enableTts = body.tts !== false;
    const voiceLangMode = ['zh', 'en', 'ms', 'auto'].includes(body.voiceLang) ? body.voiceLang : 'zh';

    if (!audioBase64) {
      return res.status(400).json({ error: '缺少音频数据' });
    }

    const audioBuffer = Buffer.from(audioBase64, 'base64');
    if (audioBuffer.length < 400) {
      const shortMsg = '录音时间太短或没有收到声音，请再说一遍。';
      const ttsShort = enableTts ? await synthesizeSpeech(openaiKey, shortMsg) : { audioBase64: null, ttsError: null };
      return res.status(200).json({
        transcript: '',
        detectedLang: 'zh',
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
      zh: '大马吉通，马来西亚，槟城，吉隆坡，新山，星巴克，麦当劳，罚单，路税，租房，二手车。',
      en: 'DamaJitong, Malaysia, Penang, Kuala Lumpur, Johor Bahru, Starbucks, McDonald, summons, road tax, rental, used car.',
      ms: 'DamaJitong, Malaysia, Pulau Pinang, Kuala Lumpur, Johor Bahru, saman, cukai jalan, rumah sewa, kereta terpakai.',
      auto: '大马吉通，马来西亚，槟城，吉隆坡，新山，Penang, Kuala Lumpur, Johor Bahru.'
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
      const noHearMsg = voiceLangMode === 'en'
        ? 'Sorry, I did not catch that. Please speak again.'
        : (voiceLangMode === 'ms'
            ? 'Maaf, saya tidak jelas mendengarnya. Sila cuba lagi.'
            : '没听清您说的中文，请再说一遍。');
      const ttsNoHear = enableTts ? await synthesizeSpeech(openaiKey, noHearMsg) : { audioBase64: null, ttsError: null };
      return res.status(200).json({
        transcript: '',
        detectedLang: voiceLangMode === 'auto' ? 'zh' : voiceLangMode,
        reply: noHearMsg,
        audioBase64: ttsNoHear.audioBase64,
        ttsError: ttsNoHear.ttsError,
        listings: []
      });
    }

    const targetLang = detectTargetLang(voiceLangMode, transcript);
    const listings = await fetchQuickListings(transcript);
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
          { role: 'system', content: buildVoiceSystemPrompt(targetLang) + ragNote },
          ...history,
          { role: 'user', content: transcript }
        ],
        temperature: 0.65,
        max_tokens: 380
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

    const ttsRes = enableTts ? await synthesizeSpeech(openaiKey, rawReply) : { audioBase64: null, ttsError: null };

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

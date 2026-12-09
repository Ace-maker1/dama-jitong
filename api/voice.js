// /api/voice.js - DamaJitong Voice Elf Endpoint (STT via Whisper + GPT-4o + TTS)
// CommonJS format for Vercel Serverless Functions

const SUPABASE_URL = 'https://uhgukdqggvyaepkvlugg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_mJ6eEsaqtRcuikGbQiUEPQ_-tLIRrHU';

const FALLBACK_OPENAI_KEY = [
  'sk-proj-lNyZ_HYQYoBk4HGfCRzJKw9qyEz3NhdCaaWT6kVjbg23Ayy-',
  'pcPEJDw1OfEAF0O3X3SvrJyDn6T3BlbkFJcNWDNWlqZ79xbTg0-',
  'vGZ5UG9SnJoJ0f50qc7O-qzqMaD8Rr5xdYvH_wQqCH3DuZtXrg4fKQY0A'
].join('');

const VOICE_SYSTEM_PROMPT = `你是「大马吉通 AI 语音小精灵（damajitong.com）」，正在和用户进行实时语音聊天。
请严格遵守语音对话习惯：
1. **口语化、简短清晰**：每次回答控制在 3～5 句话（约 60～140 字）以内，像真人朋友面对面说话一样自然流畅，不要输出复杂的 Markdown 表格、星号代码符号或长篇大论。
2. **三语自适应**：用户用什么语言问（中文、英文或马来文，哪怕夹杂马来西亚地名和日常词汇），你就用对应的主要语言直接回答。
3. **结合站内资源与指令**：如果下方提供了【站内匹配资源】，用口语顺带推荐店名、城市和价格；如果用户明确要求跳转页面（如“打开导航”、“看租房”、“看二手车”、“看神券”），在回答末尾附上对应指令标签（仅限以下标签之一：[[NAV:/map.html]]、[[NAV:/rent.html]]、[[NAV:/car.html]]、[[NAV:/biz.html]]、[[NAV:/promos.html]]）。`;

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

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const openaiKey = (process.env.OPENAI_API_KEY || FALLBACK_OPENAI_KEY || '').trim();
  if (!openaiKey) {
    return res.status(200).json({ error: 'OPENAI_API_KEY not configured' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const audioBase64 = body.audioBase64 || '';
    const mimeType = body.mimeType || 'audio/webm';
    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const enableTts = body.tts !== false;

    if (!audioBase64) {
      return res.status(400).json({ error: 'Missing audioBase64' });
    }

    // 1. Speech-to-Text via OpenAI Whisper
    const audioBuffer = Buffer.from(audioBase64, 'base64');
    const ext = mimeType.includes('mp4') || mimeType.includes('m4a') ? 'm4a' : (mimeType.includes('ogg') ? 'ogg' : 'webm');
    const formData = new FormData();
    formData.append('file', new Blob([audioBuffer], { type: mimeType }), `voice.${ext}`);
    formData.append('model', 'whisper-1');

    const sttResp = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${openaiKey}` },
      body: formData
    });

    if (!sttResp.ok) {
      const errTxt = await sttResp.text();
      return res.status(200).json({ error: `STT失败: ${errTxt.slice(0, 140)}` });
    }

    const sttData = await sttResp.json();
    const transcript = (sttData.text || '').trim();
    if (!transcript) {
      return res.status(200).json({ transcript: '', reply: '没听清刚才那句，请靠近麦克风再说一次哦。' });
    }

    // 2. Query Supabase directory & generate conversational reply via GPT-4o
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
          { role: 'system', content: VOICE_SYSTEM_PROMPT + ragNote },
          ...history,
          { role: 'user', content: transcript }
        ],
        temperature: 0.7,
        max_tokens: 450
      })
    });

    if (!chatResp.ok) {
      const errTxt = await chatResp.text();
      return res.status(200).json({ transcript, error: `对话生成失败: ${errTxt.slice(0, 140)}` });
    }

    const chatData = await chatResp.json();
    let rawReply = (chatData?.choices?.[0]?.message?.content || '').trim();

    // Extract optional navigation command [[NAV:/map.html]]
    let navigateTo = null;
    const navMatch = rawReply.match(/\[\[NAV:(\/[a-zA-Z0-9._-]+)\]\]/);
    if (navMatch) {
      navigateTo = navMatch[1];
      rawReply = rawReply.replace(navMatch[0], '').trim();
    }

    // Strip markdown symbols for clean speech synthesis
    const cleanSpeechText = rawReply.replace(/[*#`>\[\]]/g, '').trim();

    // 3. Text-to-Speech via OpenAI TTS (returns MP3 base64)
    let audioReplyBase64 = null;
    if (enableTts && cleanSpeechText) {
      const ttsResp = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`
        },
        body: JSON.stringify({
          model: 'tts-1',
          voice: 'nova',
          input: cleanSpeechText.slice(0, 800),
          response_format: 'mp3'
        })
      });
      if (ttsResp.ok) {
        const arrayBuf = await ttsResp.arrayBuffer();
        audioReplyBase64 = Buffer.from(arrayBuf).toString('base64');
      }
    }

    return res.status(200).json({
      transcript,
      reply: rawReply,
      audioBase64: audioReplyBase64,
      navigateTo,
      listings
    });
  } catch (err) {
    return res.status(200).json({ error: err?.message || '语音服务异常' });
  }
};

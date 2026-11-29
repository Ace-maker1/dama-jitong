export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const cam = String(req.query?.cam || '').trim();
  const action = String(req.query?.action || 'image').trim();

  // 1. 新加坡 LTA 官方实时摄像头列表接口（防前端跨域/限流）
  if (action === 'lta_list') {
    try {
      const ltaRes = await fetch('https://api.data.gov.sg/v1/transport/traffic-images', {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
          'Accept': 'application/json'
        }
      });
      if (!ltaRes.ok) {
        return res.status(ltaRes.status).json({ error: 'LTA upstream error' });
      }
      const data = await ltaRes.json();
      res.setHeader('Cache-Control', 'public, s-maxage=20, stale-while-revalidate=30');
      return res.status(200).json(data);
    } catch (err) {
      return res.status(502).json({ error: err?.message || 'Failed to fetch LTA feed' });
    }
  }

  // 2. 全马大道局 (LLM) & 关卡多源镜像白名单映射（破除 Referer 防盗链与 SSL 限制）
  const CAM_SOURCES = {
    // 兀兰长堤 & 新柔关卡
    '2701': [
      'https://www.jalanow.com/images/cams/woodlands-causeway.jpg',
      'https://cctv.llm.gov.my/cctv/PLUS_NSE_01.jpg'
    ],
    '2702': [
      'https://www.jalanow.com/images/cams/woodlands-checkpoint.jpg',
      'https://cctv.llm.gov.my/cctv/PLUS_NSE_02.jpg'
    ],
    // 大士第二通道 (Tuas / Linkedua)
    '4703': [
      'https://www.jalanow.com/images/cams/tuas-second-link.jpg',
      'https://cctv.llm.gov.my/cctv/LINKEDUA_01.jpg'
    ],
    '4713': [
      'https://www.jalanow.com/images/cams/tuas-checkpoint.jpg',
      'https://cctv.llm.gov.my/cctv/LINKEDUA_02.jpg'
    ],
    'LINKEDUA_02': [
      'https://cctv.llm.gov.my/cctv/LINKEDUA_02.jpg',
      'https://cctv.llm.gov.my/cctv/LINKEDUA_01.jpg'
    ],
    // 槟城第一大桥 & 第二大桥 (Penang Bridges)
    'JPP_01': [
      'https://cctv.llm.gov.my/cctv/JPP_01.jpg',
      'https://cctv.llm.gov.my/cctv/JPP_02.jpg',
      'https://www.jalanow.com/images/cams/penang-bridge.jpg'
    ],
    'JPP_02': [
      'https://cctv.llm.gov.my/cctv/JPP_02.jpg',
      'https://cctv.llm.gov.my/cctv/JPP_01.jpg'
    ],
    'JSAHMS_01': [
      'https://cctv.llm.gov.my/cctv/JSAHMS_01.jpg',
      'https://cctv.llm.gov.my/cctv/JSAHMS_02.jpg',
      'https://cctv.llm.gov.my/cctv/JPP_01.jpg'
    ],
    // 北马双溪赖收费站 (Sungai Dua Toll)
    'PLUS_N1_01': [
      'https://cctv.llm.gov.my/cctv/PLUS_N1_01.jpg',
      'https://cctv.llm.gov.my/cctv/PLUS_N1_02.jpg'
    ],
    // 霹雳怡保九洞隧道 (Menora Tunnel Ipoh)
    'PLUS_N2_01': [
      'https://cctv.llm.gov.my/cctv/PLUS_N2_01.jpg',
      'https://cctv.llm.gov.my/cctv/PLUS_N2_02.jpg'
    ],
    // 吉隆坡新街场收费站 & 大使路收费站 (KL Sungai Besi & Jalan Duta)
    'PLUS_S1_01': [
      'https://cctv.llm.gov.my/cctv/PLUS_S1_01.jpg',
      'https://cctv.llm.gov.my/cctv/PLUS_S1_02.jpg',
      'https://www.jalanow.com/images/cams/sungai-besi.jpg'
    ],
    'PLUS_N4_01': [
      'https://cctv.llm.gov.my/cctv/PLUS_N4_01.jpg',
      'https://cctv.llm.gov.my/cctv/PLUS_N4_02.jpg'
    ],
    // 新山士姑来收费站 (Skudai Toll JB)
    'PLUS_S4_01': [
      'https://cctv.llm.gov.my/cctv/PLUS_S4_01.jpg',
      'https://cctv.llm.gov.my/cctv/PLUS_S4_02.jpg'
    ]
  };

  const candidates = CAM_SOURCES[cam];
  if (!candidates || candidates.length === 0) {
    return res.status(400).json({ error: 'Unknown camera id' });
  }

  for (const targetUrl of candidates) {
    try {
      const isJalanow = targetUrl.includes('jalanow.com');
      const imgRes = await fetch(`${targetUrl}?t=${Date.now()}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
          'Referer': isJalanow ? 'https://www.jalanow.com/' : 'https://www.llm.gov.my/',
          'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8'
        }
      });

      if (imgRes.ok) {
        const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
        if (contentType.startsWith('image/')) {
          const arrayBuffer = await imgRes.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);
          if (buffer.length > 1500) {
            res.setHeader('Content-Type', contentType);
            res.setHeader('Cache-Control', 'public, s-maxage=25, stale-while-revalidate=45');
            return res.status(200).send(buffer);
          }
        }
      }
    } catch (_) {
      // Try next mirror
    }
  }

  return res.status(502).json({ error: 'All camera mirrors temporarily unavailable' });
}

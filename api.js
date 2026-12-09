/* =========================================================
   大马吉通 (DaMaJitong MY) Supabase 核心接口 & 公共工具 api.js
   ========================================================= */
const DMJT_CONFIG = {
  SUPABASE_URL: 'https://uhgukdqggvyaepkvlugg.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_mJ6eEsaqtRcuikGbQiUEPQ_-tLIRrHU'
};

const dmjtSupabase = window.supabase.createClient(
  DMJT_CONFIG.SUPABASE_URL,
  DMJT_CONFIG.SUPABASE_ANON_KEY
);

// 马来西亚 13 州 + 3 联邦直辖区（含默认中心坐标，方便无精确地址时一键跳转站内地图导航）
const DMJT_REGIONS = [
  { value: '全马', group: 'all', zh: '全马地区', en: 'All Malaysia', ms: 'Seluruh Malaysia', lat: 3.1390, lng: 101.6869 },
  { value: '吉隆坡', group: 'ft', zh: '吉隆坡 (直辖区)', en: 'Kuala Lumpur (FT)', ms: 'WP Kuala Lumpur', lat: 3.1390, lng: 101.6869 },
  { value: '布城', group: 'ft', zh: '布城 (直辖区)', en: 'Putrajaya (FT)', ms: 'WP Putrajaya', lat: 2.9264, lng: 101.6964 },
  { value: '纳闽', group: 'ft', zh: '纳闽 (直辖区)', en: 'Labuan (FT)', ms: 'WP Labuan', lat: 5.2831, lng: 115.2308 },
  { value: '柔佛', group: 'west', zh: '柔佛 Johor', en: 'Johor', ms: 'Johor', lat: 1.4927, lng: 103.7414 },
  { value: '吉打', group: 'west', zh: '吉打 Kedah', en: 'Kedah', ms: 'Kedah', lat: 6.1184, lng: 100.3685 },
  { value: '吉兰丹', group: 'west', zh: '吉兰丹 Kelantan', en: 'Kelantan', ms: 'Kelantan', lat: 6.1254, lng: 102.2381 },
  { value: '马六甲', group: 'west', zh: '马六甲 Melaka', en: 'Melaka', ms: 'Melaka', lat: 2.1896, lng: 102.2501 },
  { value: '森美兰', group: 'west', zh: '森美兰 Negeri Sembilan', en: 'Negeri Sembilan', ms: 'Negeri Sembilan', lat: 2.7258, lng: 101.9424 },
  { value: '彭亨', group: 'west', zh: '彭亨 Pahang', en: 'Pahang', ms: 'Pahang', lat: 3.8126, lng: 103.3256 },
  { value: '槟城', group: 'west', zh: '槟城 Penang', en: 'Penang', ms: 'Pulau Pinang', lat: 5.4141, lng: 100.3288 },
  { value: '霹雳', group: 'west', zh: '霹雳 Perak', en: 'Perak', ms: 'Perak', lat: 4.5975, lng: 101.0901 },
  { value: '玻璃市', group: 'west', zh: '玻璃市 Perlis', en: 'Perlis', ms: 'Perlis', lat: 6.4449, lng: 100.2048 },
  { value: '雪兰莪', group: 'west', zh: '雪兰莪 Selangor', en: 'Selangor', ms: 'Selangor', lat: 3.0738, lng: 101.5183 },
  { value: '登嘉楼', group: 'west', zh: '登嘉楼 Terengganu', en: 'Terengganu', ms: 'Terengganu', lat: 5.3117, lng: 103.1324 },
  { value: '沙巴', group: 'east', zh: '沙巴 Sabah', en: 'Sabah', ms: 'Sabah', lat: 5.9804, lng: 116.0735 },
  { value: '砂拉越', group: 'east', zh: '砂拉越 Sarawak', en: 'Sarawak', ms: 'Sarawak', lat: 1.5533, lng: 110.3592 }
];

const DMJT_API = {
  getLang() {
    return localStorage.getItem('dama_lang') || 'zh';
  },
  setLang(lang) {
    localStorage.setItem('dama_lang', lang);
  },
  getRegionInfo(val) {
    if (val === '吉隆坡/雪兰莪') return DMJT_REGIONS.find(r => r.value === '吉隆坡');
    if (val === '新山') return DMJT_REGIONS.find(r => r.value === '柔佛');
    return DMJT_REGIONS.find(r => r.value === val) || DMJT_REGIONS[0];
  },
  getRegionLabel(val, lang) {
    const l = lang || this.getLang();
    const s = String(val || '').trim();
    if (!s) return l === 'zh' ? '全马' : 'Malaysia';
    if (s === '吉隆坡/雪兰莪') return l === 'zh' ? '吉隆坡 / 雪兰莪' : 'KL / Selangor';
    if (s === '新山') return l === 'zh' ? '新山 Johor' : 'Johor Bahru';
    if (s.includes('/')) {
      const parts = s.split('/').map(p => p.trim()).filter(Boolean);
      return parts.map(p => {
        const reg = DMJT_REGIONS.find(r => r.value === p);
        if (reg) return reg[l] || reg.zh;
        if (typeof DMJT_TAG_DICT !== 'undefined' && DMJT_TAG_DICT[p]) {
          return DMJT_TAG_DICT[p][l] || DMJT_TAG_DICT[p].en;
        }
        return p;
      }).join(' / ');
    }
    const r = this.getRegionInfo(s);
    return r ? r[l] : s;
  },
  // 获取全部帖子（若后续开启审核列 status，可在此统一过滤）
  async getAllPosts() {
    const { data, error } = await dmjtSupabase
      .from('posts')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },
  // 根据 ID 获取单条帖子详情
  async getPostById(id) {
    const { data, error } = await dmjtSupabase
      .from('posts')
      .select('*')
      .eq('id', id)
      .single();
    if (error) throw error;
    return data;
  },
  // 获取同城/同类推荐帖子
  async getRelatedPosts(category, excludeId, limit = 4) {
    const { data, error } = await dmjtSupabase
      .from('posts')
      .select('*')
      .eq('category', category)
      .neq('id', excludeId)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) return [];
    return data || [];
  },
  // 压缩并上传图片到 Supabase images 桶
  async uploadImage(file) {
    const blob = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (e) => {
        const img = new Image();
        img.src = e.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let w = img.width, h = img.height;
          if (w > 1000) {
            h = Math.round((h * 1000) / w);
            w = 1000;
          }
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.82);
        };
      };
    });
    const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}.jpg`;
    const { error } = await dmjtSupabase.storage
      .from('images')
      .upload(fileName, blob, { contentType: 'image/jpeg' });
    if (error) throw error;
    const { data } = dmjtSupabase.storage.from('images').getPublicUrl(fileName);
    return data.publicUrl;
  },
  // 一键三语自动翻译
  async translateText(text, targetLang) {
    if (!text) return '';
    const tlMap = { zh: 'zh-CN', en: 'en', ms: 'ms' };
    const tl = tlMap[targetLang] || 'en';
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${tl}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url);
    const data = await res.json();
    return data[0].map(item => item[0]).join('');
  },
  // 收藏夹本地管理（与 index.html 的 dama_favs 完全互通）
  getFavIds() {
    try {
      return JSON.parse(localStorage.getItem('dama_favs') || '[]');
    } catch (e) {
      return [];
    }
  },
  toggleFavId(id) {
    const numId = Number(id);
    let favs = this.getFavIds();
    if (favs.includes(numId)) {
      favs = favs.filter(i => i !== numId);
    } else {
      favs.push(numId);
    }
    localStorage.setItem('dama_favs', JSON.stringify(favs));
    return favs.includes(numId);
  }
};

// 全站通用行业标签 & 细分片区三语词典（供 detail.html / biz.html / 其他频道页共用）
const DMJT_TAG_DICT = {
  '美食餐饮': { zh: '美食餐饮', en: 'Food & Dining', ms: 'Makanan' },
  '本地美食': { zh: '本地美食', en: 'Food & Dining', ms: 'Makanan' },
  '茶室咖啡店': { zh: '茶室咖啡店', en: 'Kopitiam', ms: 'Kopitiam' },
  '小贩中心大排档': { zh: '小贩中心大排档', en: 'Hawker', ms: 'Medan Selera' },
  '中餐酒楼海鲜': { zh: '中餐酒楼海鲜', en: 'Chinese & Seafood', ms: 'Restoran Cina' },
  '扁担饭嘛嘛档': { zh: '扁担饭嘛嘛档', en: 'Nasi Kandar', ms: 'Nasi Kandar' },
  '西餐精品咖啡馆': { zh: '西餐精品咖啡馆', en: 'Cafe & Western', ms: 'Kafe & Barat' },
  '日韩泰异国料理': { zh: '日韩泰异国料理', en: 'Japanese/Korean/Thai', ms: 'Jepun/Korea/Thai' },
  '火锅烧烤店': { zh: '火锅烧烤店', en: 'Steamboat & BBQ', ms: 'Steamboat & BBQ' },
  '奶茶甜品面包饼家': { zh: '奶茶甜品面包饼家', en: 'Tea & Bakery', ms: 'Minuman & Kek' },
  '清吧酒馆Livehouse': { zh: '清吧酒馆Livehouse', en: 'Bar & Bistro', ms: 'Bar & Bistro' },
  '素食馆': { zh: '素食馆', en: 'Vegetarian', ms: 'Vegetarian' },
  '汽车维修': { zh: '汽车维修', en: 'Auto Care', ms: 'Bengkel Kereta' },
  '汽车服务': { zh: '汽车服务', en: 'Auto Care', ms: 'Bengkel Kereta' },
  '汽车冷气': { zh: '汽车冷气', en: 'Car Aircond', ms: 'Aircond Kereta' },
  '综合修车厂': { zh: '综合修车厂', en: 'Car Workshop', ms: 'Bengkel Kereta' },
  '汽车冷气维修': { zh: '汽车冷气维修', en: 'Car Aircond', ms: 'Aircond Kereta' },
  '轮胎定位电箱': { zh: '轮胎定位电箱', en: 'Tyre & Alignment', ms: 'Kedai Tayar' },
  '汽车喷漆钣金': { zh: '汽车喷漆钣金', en: 'Spray & Body', ms: 'Cat & Ketuk' },
  '洗车镀膜隔热膜': { zh: '洗车镀膜隔热膜', en: 'Car Wash & Tint', ms: 'Cuci & Tinted' },
  '摩托车维修买卖': { zh: '摩托车维修买卖', en: 'Motorcycle', ms: 'Motosikal' },
  '生活服务': { zh: '生活服务', en: 'Services', ms: 'Servis' },
  '居家维修': { zh: '居家维修', en: 'Home Repair', ms: 'Baik Pulih' },
  '冷气水电': { zh: '冷气水电', en: 'Aircond & Fix', ms: 'Baik Pulih' },
  '家用空调清洗安装': { zh: '家用空调清洗安装', en: 'Home Aircond', ms: 'Aircond Rumah' },
  '水电维修与开锁': { zh: '水电维修与开锁', en: 'Plumber & Elec', ms: 'Paip & Elektrik' },
  '装修建材': { zh: '装修建材', en: 'Renovation', ms: 'Ubah Suai' },
  '室内设计与装修工程': { zh: '室内设计与装修工程', en: 'Renovation', ms: 'Ubah Suai' },
  '清洁服务': { zh: '清洁服务', en: 'Cleaning', ms: 'Cuci' },
  '便民医疗': { zh: '便民医疗', en: 'Clinic & Health', ms: 'Klinik & Kesihatan' },
  '医疗健康': { zh: '医疗健康', en: 'Clinic & Health', ms: 'Klinik & Kesihatan' },
  '全科社区诊所': { zh: '全科社区诊所', en: 'Medical Clinic', ms: 'Klinik' },
  '牙科诊所': { zh: '牙科诊所', en: 'Dental Clinic', ms: 'Klinik Pergigian' },
  '西药房药剂行': { zh: '西药房药剂行', en: 'Pharmacy', ms: 'Farmasi' },
  '美容美发': { zh: '美容美发', en: 'Beauty & Spa', ms: 'Kecantikan' },
  '丽人美业': { zh: '丽人美业', en: 'Beauty & Spa', ms: 'Kecantikan' },
  '理发店与造型发廊': { zh: '理发店与造型发廊', en: 'Hair & Barber', ms: 'Salun Rambut' },
  '签证办理': { zh: '签证办理', en: 'Visa Services', ms: 'Perkhidmatan Visa' },
  '学校教育': { zh: '学校教育', en: 'Education & School', ms: 'Sekolah & Pendidikan' },
  '教育培训': { zh: '教育培训', en: 'Education', ms: 'Pendidikan' },
  '超市便利': { zh: '超市便利', en: 'Grocery & Mart', ms: 'Pasar & Kedai' },
  '购物商超': { zh: '购物商超', en: 'Retail & Mart', ms: 'Pasar & Kedai' },
  '专业商务': { zh: '专业商务', en: 'Business & Legal', ms: 'Profesional' },
  '本地商户': { zh: '本地商户', en: 'Local Biz', ms: 'Perniagaan' },
  '收录商户': { zh: '收录商户', en: 'Directory', ms: 'Direktori' },
  '威南': { zh: '威南', en: 'South Seberang Perai', ms: 'Seberang Perai Selatan' },
  '威中': { zh: '威中', en: 'Central Seberang Perai', ms: 'Seberang Perai Tengah' },
  '威北': { zh: '威北', en: 'North Seberang Perai', ms: 'Seberang Perai Utara' },
  '威省': { zh: '威省', en: 'Seberang Perai', ms: 'Seberang Perai' },
  '槟岛': { zh: '槟岛', en: 'Penang Island', ms: 'Pulau Pinang' },
  '大山脚': { zh: '大山脚', en: 'Bukit Mertajam', ms: 'Bukit Mertajam' },
  '北海': { zh: '北海', en: 'Butterworth', ms: 'Butterworth' },
  '高渊': { zh: '高渊', en: 'Nibong Tebal', ms: 'Nibong Tebal' },
  '双溪峇甲': { zh: '双溪峇甲', en: 'Sungai Bakap', ms: 'Sungai Bakap' },
  '峇都交湾': { zh: '峇都交湾', en: 'Batu Kawan', ms: 'Batu Kawan' },
  '乔治市': { zh: '乔治市', en: 'George Town', ms: 'George Town' },
  '峇六拜': { zh: '峇六拜', en: 'Bayan Lepas', ms: 'Bayan Lepas' }
};

DMJT_API.translateTag = function(rawTag, lang) {
  const l = lang || this.getLang();
  const s = String(rawTag || '').trim();
  if (!s || l === 'zh') return s;
  if (DMJT_TAG_DICT[s]) return DMJT_TAG_DICT[s][l] || DMJT_TAG_DICT[s].en;
  if (s.includes('·')) {
    return s.split('·').map(p => this.translateTag(p.trim(), l)).filter(Boolean).join(' · ');
  }
  if (s.includes('/')) {
    return s.split('/').map(p => this.translateTag(p.trim(), l)).filter(Boolean).join(' / ');
  }
  if (/[一-龥]/.test(s)) {
    return l === 'ms' ? 'Direktori' : 'Directory';
  }
  return s;
};

DMJT_API.localizeTitle = function(rawTitle, lang) {
  const l = lang || this.getLang();
  let s = String(rawTitle || '').trim();
  if (!s || l === 'zh') return s;
  s = s.replace(/【([^】]+)】/g, (_, inner) => `[${this.translateTag(inner, l)}] `);
  s = s.replace(/\[([^\]]+)\]/g, (_, inner) => `[${this.translateTag(inner, l)}]`);
  return s.replace(/\s{2,}/g, ' ').trim();
};

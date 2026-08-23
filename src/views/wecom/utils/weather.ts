/**
 * 企业微信工作台 - 日期 / 定位 / 天气
 *
 * 数据源（均为免费、无需 key、支持 CORS 的公开接口）：
 *   1. 定位  https://ipwho.is/?lang=zh-CN     → 中文省市 + 经纬度
 *   2. 天气  https://api.open-meteo.com/v1/… → 实时温度 + WMO 天气码
 *
 * 原则：拿不到就返回 null，由调用方隐藏对应 UI，**绝不显示假数据**。
 */

export interface WeatherMeta {
  /** 城市，如「海口」 */
  city: string;
  /** 省 / 直辖市，如「海南省」 */
  region: string;
  /** 展示用地点，如「海南省 · 海口」 */
  place: string;
  /** 天气描述，如「晴」 */
  weather: string;
  /** 天气图标名（对应 icons.ts） */
  icon: string;
  /** 实时温度（已四舍五入） */
  temp: number;
  /** 抓取时间戳 */
  updatedAt: number;
}

const CACHE_KEY = 'wecom:weather:v1';
/** 缓存 30 分钟，避免每次进工作台都打外部接口 */
const CACHE_TTL = 30 * 60 * 1000;
const TIMEOUT = 5000;

/** WMO Weather interpretation codes → 中文描述 + 图标 */
const WMO_MAP: Record<number, [string, string]> = {
  0: ['晴', 'sun'],
  1: ['晴间多云', 'sun'],
  2: ['多云', 'cloud'],
  3: ['阴', 'cloud'],
  45: ['雾', 'cloud'],
  48: ['冻雾', 'cloud'],
  51: ['小毛雨', 'umbrella'],
  53: ['毛毛雨', 'umbrella'],
  55: ['大毛雨', 'umbrella'],
  56: ['冻毛雨', 'umbrella'],
  57: ['强冻毛雨', 'umbrella'],
  61: ['小雨', 'umbrella'],
  63: ['中雨', 'umbrella'],
  65: ['大雨', 'umbrella'],
  66: ['冻雨', 'umbrella'],
  67: ['强冻雨', 'umbrella'],
  71: ['小雪', 'cloud'],
  73: ['中雪', 'cloud'],
  75: ['大雪', 'cloud'],
  77: ['米雪', 'cloud'],
  80: ['阵雨', 'umbrella'],
  81: ['强阵雨', 'umbrella'],
  82: ['暴雨', 'umbrella'],
  85: ['阵雪', 'cloud'],
  86: ['强阵雪', 'cloud'],
  95: ['雷阵雨', 'zap'],
  96: ['雷阵雨伴冰雹', 'zap'],
  99: ['强雷暴伴冰雹', 'zap']
};

/** 带超时的 JSON 请求，任何异常都吞掉并返回 null */
async function fetchJson<T = any>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function readCache(): WeatherMeta | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as WeatherMeta;
    if (!data?.updatedAt || Date.now() - data.updatedAt > CACHE_TTL) return null;
    return data;
  } catch {
    return null;
  }
}

function writeCache(data: WeatherMeta) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    /* localStorage 不可用时静默忽略 */
  }
}

/** 去掉行政区后缀，让「海南省 · 海口市」显示为「海南省 · 海口」 */
function trimCity(name: string) {
  return String(name || '').replace(/(市|区|县)$/, '');
}

/**
 * 获取真实定位 + 实时天气。
 * 命中缓存直接返回；任一环节失败返回 null（调用方隐藏该行）。
 */
export async function fetchWeatherMeta(): Promise<WeatherMeta | null> {
  const cached = readCache();
  if (cached) return cached;

  // ① IP 定位（中文）
  const geo = await fetchJson<any>('https://ipwho.is/?lang=zh-CN');
  if (!geo?.success || typeof geo.latitude !== 'number' || typeof geo.longitude !== 'number') {
    return null;
  }

  // ② 实时天气
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${geo.latitude}&longitude=${geo.longitude}` +
    `&current=temperature_2m,weather_code&timezone=Asia%2FShanghai`;
  const wx = await fetchJson<any>(url);
  if (!wx?.current || typeof wx.current.temperature_2m !== 'number') return null;

  const code = Number(wx.current.weather_code);
  const [weather, icon] = WMO_MAP[code] ?? ['未知', 'cloud'];

  const city = trimCity(geo.city);
  const region = String(geo.region || '');
  const place = region && !region.startsWith(city) ? `${region} · ${city}` : city;

  const meta: WeatherMeta = {
    city,
    region,
    place,
    weather,
    icon,
    temp: Math.round(wx.current.temperature_2m),
    updatedAt: Date.now()
  };
  writeCache(meta);
  return meta;
}

/** 本地日期，如「8月8日 · 周六」——纯本地计算，永远准确 */
export function formatToday(date = new Date()): string {
  const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getDay()];
  return `${date.getMonth() + 1}月${date.getDate()}日 · ${week}`;
}

/**
 * 项目封面占位图。
 *
 * 项目入库时 cover_url 为空（真实缩略图是二期的事：要在保存时把首页渲染成图存上去），
 * 列表页因此只剩一个灰色图标，一排卡片看过去全是空的。这里按项目 id 生成一张稳定的
 * 占位封面，把列表填满又不喧宾夺主。
 *
 * 依赖：无
 * 被依赖：index.vue
 * 约束：
 *   1. **稳定而非每次随机**：同一项目每次刷新、每次翻页都必须是同一张。
 *      若真随机，同一张卡片在重新渲染时会闪成另一张图，看着像加载出了问题。
 *   2. 全部是手写 SVG，不引入图片资源 —— 首屏不该为几张装饰图多几个请求。
 *   3. 配色克制：浅底 + 墨色线条 + 单一低饱和强调色，避免花哨渐变（与模块整体审美一致）。
 *   4. coverUrl 有值时一律以它为准，这里只兜底。
 */

/** 封面画布尺寸。列表卡片按 120px 高、object-fit: cover 裁切，取 16:10 不易裁到主体 */
const COVER_WIDTH = 320;
const COVER_HEIGHT = 200;

/**
 * 每张封面 = 一个强调色 + 一个构图函数。
 * 构图只允许出现：底板、细网格、若干矩形/圆/斜线，保证一眼能看出是「图纸」而不是插画。
 */
interface CoverDesign {
  /** 强调色（低饱和，克制） */
  accent: string;
  /** 底板色，比强调色更浅，避免整张卡重色块 */
  base: string;
  /** 构图绘制指令，返回 SVG 片段 */
  draw: () => string;
}

const INK = '#0f172a';

const DESIGNS: CoverDesign[] = [
  {
    // 蓝图：细网格打底，右侧压一块实心方块
    accent: '#0ea5e9',
    base: '#f2f7fc',
    draw: () => `
      <rect x="196" y="48" width="88" height="88" rx="4" fill="${INK}" opacity="0.08"/>
      <rect x="196" y="48" width="88" height="88" rx="4" fill="none" stroke="${INK}" stroke-opacity="0.22"/>
      <path d="M204 116 L228 92 L248 108 L276 76" fill="none" stroke="#0ea5e9" stroke-width="3" stroke-linecap="round"/>`
  },
  {
    // 分栏：三道横向面板，暗示页面结构
    accent: '#14b8a6',
    base: '#f1faf8',
    draw: () => `
      <rect x="36" y="44" width="120" height="24" rx="3" fill="${INK}" opacity="0.10"/>
      <rect x="36" y="80" width="180" height="24" rx="3" fill="${INK}" opacity="0.06"/>
      <rect x="36" y="116" width="86" height="24" rx="3" fill="#14b8a6" opacity="0.55"/>`
  },
  {
    // 同心：两个圆框 + 一条基准线，工具感
    accent: '#f59e0b',
    base: '#fdf8ef',
    draw: () => `
      <circle cx="128" cy="100" r="52" fill="none" stroke="${INK}" stroke-opacity="0.20"/>
      <circle cx="128" cy="100" r="26" fill="#f59e0b" opacity="0.42"/>
      <line x1="36" y1="150" x2="284" y2="150" stroke="${INK}" stroke-opacity="0.18" stroke-dasharray="6 6"/>`
  },
  {
    // 网格点阵：右下角一块实心，像取景
    accent: '#f43f5e',
    base: '#fdf2f4',
    draw: () => `
      <rect x="36" y="44" width="112" height="112" rx="4" fill="none" stroke="${INK}" stroke-opacity="0.22"/>
      <rect x="168" y="44" width="112" height="112" rx="4" fill="#f43f5e" opacity="0.28"/>
      <line x1="148" y1="44" x2="148" y2="156" stroke="${INK}" stroke-opacity="0.14"/>`
  },
  {
    // 折线：一条上升折线 + 端点，像数据稿
    accent: '#10b981',
    base: '#f1faf5',
    draw: () => `
      <polyline points="44,140 96,96 148,120 204,68 272,92" fill="none" stroke="${INK}" stroke-opacity="0.30" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="204" cy="68" r="7" fill="#10b981"/>
      <line x1="44" y1="160" x2="272" y2="160" stroke="${INK}" stroke-opacity="0.16"/>`
  },
  {
    // 对角：切一角 + 叠层方块，留白多
    accent: '#6366f1',
    base: '#f4f5fd',
    draw: () => `
      <path d="M36 152 L36 60 L128 60 Z" fill="#6366f1" opacity="0.30"/>
      <rect x="160" y="96" width="120" height="56" rx="4" fill="none" stroke="${INK}" stroke-opacity="0.22"/>
      <rect x="160" y="96" width="56" height="56" rx="4" fill="${INK}" opacity="0.08"/>`
  }
];

/**
 * 细网格底纹。科技稿纸感，靠极低透明度，不能压过主体构图。
 */
function gridPattern(): string {
  return `<pattern id="g" width="16" height="16" patternUnits="userSpaceOnUse">
      <path d="M16 0 H0 V16" fill="none" stroke="${INK}" stroke-opacity="0.06"/>
    </pattern>`;
}

/**
 * 把项目 id 稳定映射成 0..n-1。
 *
 * 用一个朴素的字符串散列就够了：目的是「看起来是随机分配的」，不是密码学安全，
 * 换了实现只会让所有项目的封面集体换图，没有别的影响。
 */
function designIndexOf(projectId: string): number {
  let hash = 0;
  for (let i = 0; i < projectId.length; i += 1) {
    hash = (hash * 31 + projectId.charCodeAt(i)) % 100000;
  }
  return hash % DESIGNS.length;
}

/**
 * 取项目封面图（data URI）。
 *
 * @param projectId 项目 id。空串时返回第一张，避免调用方还要先判空
 */
export function coverArtFor(projectId: string): string {
  const design = DESIGNS[designIndexOf(projectId)] ?? DESIGNS[0]!;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${COVER_WIDTH}" height="${COVER_HEIGHT}" viewBox="0 0 ${COVER_WIDTH} ${COVER_HEIGHT}">
    <defs>${gridPattern()}</defs>
    <rect width="${COVER_WIDTH}" height="${COVER_HEIGHT}" fill="${design.base}"/>
    <rect width="${COVER_WIDTH}" height="${COVER_HEIGHT}" fill="url(#g)"/>
    ${design.draw()}
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

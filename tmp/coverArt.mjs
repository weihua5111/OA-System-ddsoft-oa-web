const COVER_WIDTH = 320;
const COVER_HEIGHT = 200;
const INK = "#0f172a";
const DESIGNS = [
  {
    // 蓝图：细网格打底，右侧压一块实心方块
    accent: "#0ea5e9",
    base: "#f2f7fc",
    draw: () => `
      <rect x="196" y="48" width="88" height="88" rx="4" fill="${INK}" opacity="0.08"/>
      <rect x="196" y="48" width="88" height="88" rx="4" fill="none" stroke="${INK}" stroke-opacity="0.22"/>
      <path d="M204 116 L228 92 L248 108 L276 76" fill="none" stroke="#0ea5e9" stroke-width="3" stroke-linecap="round"/>`
  },
  {
    // 分栏：三道横向面板，暗示页面结构
    accent: "#14b8a6",
    base: "#f1faf8",
    draw: () => `
      <rect x="36" y="44" width="120" height="24" rx="3" fill="${INK}" opacity="0.10"/>
      <rect x="36" y="80" width="180" height="24" rx="3" fill="${INK}" opacity="0.06"/>
      <rect x="36" y="116" width="86" height="24" rx="3" fill="#14b8a6" opacity="0.55"/>`
  },
  {
    // 同心：两个圆框 + 一条基准线，工具感
    accent: "#f59e0b",
    base: "#fdf8ef",
    draw: () => `
      <circle cx="128" cy="100" r="52" fill="none" stroke="${INK}" stroke-opacity="0.20"/>
      <circle cx="128" cy="100" r="26" fill="#f59e0b" opacity="0.42"/>
      <line x1="36" y1="150" x2="284" y2="150" stroke="${INK}" stroke-opacity="0.18" stroke-dasharray="6 6"/>`
  },
  {
    // 网格点阵：右下角一块实心，像取景
    accent: "#f43f5e",
    base: "#fdf2f4",
    draw: () => `
      <rect x="36" y="44" width="112" height="112" rx="4" fill="none" stroke="${INK}" stroke-opacity="0.22"/>
      <rect x="168" y="44" width="112" height="112" rx="4" fill="#f43f5e" opacity="0.28"/>
      <line x1="148" y1="44" x2="148" y2="156" stroke="${INK}" stroke-opacity="0.14"/>`
  },
  {
    // 折线：一条上升折线 + 端点，像数据稿
    accent: "#10b981",
    base: "#f1faf5",
    draw: () => `
      <polyline points="44,140 96,96 148,120 204,68 272,92" fill="none" stroke="${INK}" stroke-opacity="0.30" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="204" cy="68" r="7" fill="#10b981"/>
      <line x1="44" y1="160" x2="272" y2="160" stroke="${INK}" stroke-opacity="0.16"/>`
  },
  {
    // 对角：切一角 + 叠层方块，留白多
    accent: "#6366f1",
    base: "#f4f5fd",
    draw: () => `
      <path d="M36 152 L36 60 L128 60 Z" fill="#6366f1" opacity="0.30"/>
      <rect x="160" y="96" width="120" height="56" rx="4" fill="none" stroke="${INK}" stroke-opacity="0.22"/>
      <rect x="160" y="96" width="56" height="56" rx="4" fill="${INK}" opacity="0.08"/>`
  }
];
function gridPattern() {
  return `<pattern id="g" width="16" height="16" patternUnits="userSpaceOnUse">
      <path d="M16 0 H0 V16" fill="none" stroke="${INK}" stroke-opacity="0.06"/>
    </pattern>`;
}
function designIndexOf(projectId) {
  let hash = 0;
  for (let i = 0; i < projectId.length; i += 1) {
    hash = (hash * 31 + projectId.charCodeAt(i)) % 1e5;
  }
  return hash % DESIGNS.length;
}
function coverArtFor(projectId) {
  const design = DESIGNS[designIndexOf(projectId)] ?? DESIGNS[0];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${COVER_WIDTH}" height="${COVER_HEIGHT}" viewBox="0 0 ${COVER_WIDTH} ${COVER_HEIGHT}">
    <defs>${gridPattern()}</defs>
    <rect width="${COVER_WIDTH}" height="${COVER_HEIGHT}" fill="${design.base}"/>
    <rect width="${COVER_WIDTH}" height="${COVER_HEIGHT}" fill="url(#g)"/>
    ${design.draw()}
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
export {
  coverArtFor
};

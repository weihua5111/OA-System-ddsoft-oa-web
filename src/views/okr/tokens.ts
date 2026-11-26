/**
 * OKR · 设计 token（唯一色值来源）
 *
 * 20261010-chenweihua:页面/组件里禁止硬编码 hex（PRD §0/§6 的 grep 门禁），
 * 所有颜色一律从这里取，CSS 侧则统一用 --okr-* 变量，避免暗色主题时散改。
 */

/** 中性色 */
export const OKR_COLOR = {
  /** 页面背景 */
  bg: '#F7F8FA',
  /** 卡片背景 */
  surface: '#FFFFFF',
  /** 次级容器/表头/进度条轨道 */
  surfaceMuted: '#F2F4F7',
  /** 1px 分割线（页面主要分隔手段） */
  border: '#E4E7EC',
  /** hover 强调边框 */
  borderStrong: '#D0D5DD',
  /** 主文字 */
  text: '#101828',
  /** 次文字 */
  textSecondary: '#475467',
  /** 辅助文字（时间戳、单位） */
  textTertiary: '#98A2B3',
  /** 反白文字 */
  textInverse: '#FFFFFF'
} as const;

/** 强调色 */
export const OKR_ACCENT = {
  primary: '#3B82F6',
  primaryHover: '#2563EB',
  primarySubtle: '#EFF6FF',
  /** 图表系列 2 */
  chart2: '#8B5CF6',
  /** 图表系列 3 */
  chart3: '#06B6D4'
} as const;

/** 语义色（badge 一律配 -subtle 浅底，不用高饱和实心块） */
export const OKR_SEMANTIC = {
  success: '#10B981',
  successSubtle: '#ECFDF5',
  warning: '#F59E0B',
  warningSubtle: '#FFFBEB',
  danger: '#EF4444',
  dangerSubtle: '#FEF2F2',
  info: '#94A3B8',
  infoSubtle: '#F2F4F7'
} as const;

/** 图表系列调色顺序（雷达图 series 默认循环取用） */
export const OKR_PALETTE: string[] = [
  OKR_ACCENT.primary,
  OKR_ACCENT.chart2,
  OKR_ACCENT.chart3,
  OKR_SEMANTIC.warning,
  OKR_SEMANTIC.success,
  OKR_SEMANTIC.danger
];

/**
 * 未知枚举值的兜底色
 * 20261010-chenweihua:新枚举上线而字典未补时回退中性灰，
 * 而不是让颜色字段返回 undefined —— undefined 会让 style 绑定整条失效，标签变成无色文本。
 */
export const OKR_FALLBACK_COLOR = OKR_SEMANTIC.info;

/** 圆角 */
export const OKR_RADIUS = {
  /** 卡片 */
  card: '12px',
  /** 按钮/输入 */
  control: '8px',
  /** badge */
  badge: '6px',
  /** 胶囊（进度条轨道） */
  pill: '999px'
} as const;

/** 阴影（卡片只用最轻一档，层级靠边框+背景差表达，不靠投影） */
export const OKR_SHADOW = {
  /** 卡片 */
  card: '0 1px 2px rgba(16, 24, 40, 0.04)',
  /** 浮层 */
  overlay: '0 4px 12px rgba(16, 24, 40, 0.10)',
  /** 抽屉 */
  drawer: '0 12px 32px rgba(16, 24, 40, 0.14)'
} as const;

/** 字号/行高/字重 */
export const OKR_FONT = {
  /** 页面主标题 */
  pageTitle: { size: '24px', lineHeight: '32px', weight: 600 },
  /** 区块标题 */
  sectionTitle: { size: '16px', lineHeight: '24px', weight: 600 },
  /** StatCard 主数值 */
  statValue: { size: '30px', lineHeight: '36px', weight: 600 },
  /** ProgressRing 中心值 */
  ringValue: { size: '20px', lineHeight: '28px', weight: 600 },
  /** 表格头 */
  tableHead: { size: '13px', lineHeight: '20px', weight: 500 },
  /** 微文字（badge/tooltip） */
  micro: { size: '11px', lineHeight: '16px', weight: 500 }
} as const;

/** 间距（4px 栅格，只允许这些值） */
export const OKR_SPACE = {
  page: '24px',
  card: '20px',
  gap: '16px',
  section: '24px',
  field: '8px',
  inline: '6px'
} as const;

/** 字体栈（20261126：收敛为开源可商用族，不再点名商业系统字体） */
export const OKR_FONT_FAMILY = "system-ui, -apple-system, 'Noto Sans SC', 'Noto Sans', sans-serif, 'Noto Color Emoji'";

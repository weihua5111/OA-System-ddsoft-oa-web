/**
 * 指标在线动态监测 — 模块常量
 *
 * 依赖：@/types/api/indicator
 * 被依赖：模块全部视图与组件
 * 约束：灯色/质量色/分类色是**数据语义色**，不随主题明暗变化（预警红在暗色下仍须是红）；
 *       UI 主色、表面色、文字色、圆角一律走宿主主题令牌，不在本文件定义。
 */
import type { LampKey, QualityLamp } from '@/types/api/indicator';

/** 四级亮灯 + 未出数（FR-EXEC-02） */
export const LAMP_META: Record<LampKey, { label: string; color: string }> = {
  good: { label: '完成较好', color: '#1D7A4F' },
  normal: { label: '正常', color: '#2FA36B' },
  watch: { label: '关注', color: '#F5A623' },
  warn: { label: '预警', color: '#E5484D' },
  none: { label: '未出数', color: '#9AA4B2' }
};

/** 质量四性单元格灯色 */
export const QUALITY_LAMP_COLOR: Record<QualityLamp, string> = {
  green: '#2FA36B',
  yellow: '#F5A623',
  red: '#E5484D',
  gray: '#9AA4B2'
};

export const QUALITY_LAMP_LABEL: Record<QualityLamp, string> = {
  green: '正常',
  yellow: '关注',
  red: '异常',
  gray: '未出数'
};

/** 六域分类色：图表多 hue 区分用 */
export const DOMAIN_COLOR: Record<string, string> = {
  业务指标: '#2F6BFF',
  生产指标: '#1F7A6D',
  经营指标: '#E0A030',
  战略指标: '#B8418F',
  费用指标: '#D64545',
  客户满意度: '#2FA36B'
};

/** 趋势图数据色（FR-IND-08）：去年同期灰柱 / 本年累计蓝 / 计划绿阶梯 / 同比橙平滑 */
export const TREND_COLOR = {
  lastYear: '#C9CDD4',
  cum: '#007AFF',
  plan: '#2FA36B',
  yoy: '#FF9500',
  /** 预测值（虚线，弱化以免与实际值抢视觉） */
  forecast: '#5C6B87'
};

/** 预测置信带填充色 */
export const TREND_BAND = 'rgba(0, 122, 255, 0.10)';

/** 图表分类色板 */
export const CATEGORY_COLORS = ['#2F6BFF', '#1F7A6D', '#E0A030', '#B8418F', '#2FA36B', '#C8912A', '#D64545'];

/** 血缘三类色：来源 / 衍生 / 消费（血缘图靠颜色区分关系类型，属数据语义色） */
export const LINEAGE_COLOR: Record<string, string> = {
  来源: '#2F6BFF',
  衍生: '#E0A030',
  消费: '#2FA36B'
};

/** 血缘影响面风险三级色 */
export const RISK_COLOR: Record<string, string> = {
  高: '#E5484D',
  中: '#F5A623',
  低: '#2FA36B'
};

export const QUALITY_NATURES = ['及时性', '完整性', '合理性', '一致性'];

/**
 * 业务板块样例权重（FR-IND-07 单位分析按板块拆分）。
 * 20261115-chenweihua：后端未提供真实板块拆分口径，此处是规格书给定的样例权重，
 * 界面上必须标注「板块为样例权重拆分」，不得让用户误读为真实数据。
 */
export const SEG_WEIGHT: Record<string, number> = { 管制: 0.52, 新兴: 0.18, 国际: 0.1, 金融: 0.08, 共享: 0.12 };

/** 指标六域（字典筛选与首页统计共用） */
export const DOMAINS = ['业务指标', '生产指标', '经营指标', '战略指标', '费用指标', '客户满意度'];

export const TICKET_TYPES = ['指标预警通知单', '数据质量预警通知单', '数据质量工单'];

export const SUP_STATUS = ['办理中', '已办结', '申请延期', '逾期办理中', '已取消', '申请办结'];

export const TICKET_STATUS = ['待处理', '处理中', '待确认', '处理完成'];

/** 工单/督办状态 → Naive UI tag type，走组件库语义色而非自定义 hex；红＝待办/逾期，黄＝在办，绿＝办结 */
export const STATUS_TAG_TYPE: Record<string, 'default' | 'info' | 'warning' | 'success' | 'error'> = {
  待处理: 'error',
  处理中: 'warning',
  待确认: 'warning',
  处理完成: 'success',
  办理中: 'warning',
  逾期办理中: 'error',
  申请延期: 'warning',
  申请办结: 'info',
  已办结: 'success',
  已取消: 'default'
};

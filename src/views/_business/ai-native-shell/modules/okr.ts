import type { ModuleAiNativeConfig } from '../moduleEntry';

/**
 * OKR 看板（/okr/dashboards）AI 原生语义入口配置（20261226-chenweihua）。
 * 全部读取动作复用既有 D5 扩展动作（okr.cycle.list / okr.objective.list / d50301.okr.query /
 * d50302.okr.review.query），不新增第二套取数口径。
 */
export const okrAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'okr-dashboard',
  uiSchemaId: 'd5-okr-dashboard',
  featureId: 'OKR-DASHBOARDS',
  title: 'OKR 看板',
  classicRoute: '/okr/dashboards/dashboard',
  classicComponent: 'src/views/okr/dashboard/index.vue',
  routePrefixes: ['/okr/dashboards', '/okr/dashboard'],
  intents: [
    {
      id: 'okr-summary',
      label: '查看 OKR 看板概览',
      utterance: '查看 OKR 目标进度概览',
      keywords: ['OKR 看板', 'OKR 概览', '目标进度', 'OKR 查询'],
      action: 'd50301.okr.query',
      description: '按周期/状态/关键词查询 OKR 目标与关键结果（含对齐关系），用于看板只读摘要。',
      riskLevel: 0,
      inputs: [
        { name: 'cycleId', label: '周期 ID', numeric: true, placeholder: '可空，数字周期 ID' },
        { name: 'status', label: '目标状态', placeholder: '可空，如：active' },
        { name: 'keyword', label: '关键词', placeholder: '可空，如：增长' }
      ],
      resultHint: 'list'
    },
    {
      id: 'okr-objectives',
      label: '查看 OKR 目标列表',
      utterance: '查看 OKR 目标列表',
      keywords: ['目标列表', 'OKR 目标', '我的目标'],
      action: 'okr.objective.list',
      description: '查询当前可见的 OKR 目标列表。',
      riskLevel: 0,
      inputs: [{ name: 'limit', label: '最多返回条数', numeric: true, placeholder: '可空' }],
      resultHint: 'list'
    },
    {
      id: 'okr-cycles',
      label: '查看 OKR 周期',
      utterance: '查看 OKR 周期列表',
      keywords: ['OKR 周期', '周期列表'],
      action: 'okr.cycle.list',
      description: '查询租户 OKR 周期及当前周期。',
      riskLevel: 0,
      resultHint: 'list'
    },
    {
      id: 'okr-reviews',
      label: '查看 OKR 复盘',
      utterance: '查看 OKR 复盘记录',
      keywords: ['OKR 复盘', '复盘记录', '复盘查询'],
      action: 'd50302.okr.review.query',
      description: '按目标与复盘类型查询 OKR 复盘记录。',
      riskLevel: 0,
      inputs: [
        { name: 'objectiveId', label: '目标 ID', numeric: true, placeholder: '可空，数字目标 ID' },
        { name: 'reviewType', label: '复盘类型', placeholder: '可空，如：mid' }
      ],
      resultHint: 'list'
    }
  ]
};

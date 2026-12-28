/**
 * 20261227（STUDIO-AI-05-WP1）
 * Block 级模板库（≥30 blocks）：静态版本化定义，供模板面板插入与 AI 上下文引用。
 *
 * 结构：
 *   - 7 个页面级组合 Block 复用 blocks.ts（STUDIO-AI-02-B2-WP3 产出），只重新包装元数据；
 *   - 32 个新增 Block 由 blockLibraryBuilders.ts 构建，覆盖 KPI / 筛选 / 表格 / 表单 / 详情 /
 *     审批 / 日历 / 看板 / 图表 / 登录注册 / 个人中心 / 设置 / 空态结果 / 公告页头；
 *   - thumbnail 为受管、版本化的确定性缩略图描述：内置 lucide 图标名 + 归一化布局区域 + 内联 SVG
 *     （无外部 URL，同一输入恒定输出）；
 *   - dependencies 从 build(0,0) 实际节点类型推导（去重、非空、全部为已注册 ComponentType）；
 *   - defaultProps 为纯可序列化块级默认值/示例数据；ai.whenToUse / ai.promptHint 供 AI 引用。
 *
 * 对齐结论（fe_studio_template 0 行核对）：本轮不写表、不新建平行表、不改表结构；
 * Block 模板以本文件静态定义，AI 通过 blockLibraryPromptLines() 引用。后续若需平台化模板存储，
 * 可基于既有 fe_studio_template 表做初始化迁移（见 evidence/STUDIO-AI-05/fe-studio-template-check.json）。
 */

import type { ComponentSchema, ComponentType } from '../types/schema';
import { BLOCK_TEMPLATES } from './blocks';
import {
  buildApprovalActions,
  buildApprovalTimeline,
  buildAuthQrcode,
  buildBreadcrumbHeader,
  buildCalendarMonth,
  buildCalendarSchedule,
  buildChartBarCard,
  buildChartPieCard,
  buildDetailProfileHeader,
  buildDetailTabs,
  buildEmptyState,
  buildErrorResult,
  buildFilterAdvanced,
  buildFilterTabs,
  buildFormGroup,
  buildFormStepper,
  buildFormValidation,
  buildKanbanBoard,
  buildKpiCardGroup,
  buildKpiProgressCard,
  buildKpiRanking,
  buildLoadingSkeleton,
  buildLoginCard,
  buildNoticeBanner,
  buildProfileHeader,
  buildProfileInfo,
  buildRegisterCard,
  buildSettingsSection,
  buildSettingsSecurity,
  buildTableBatch,
  buildTableTree,
  buildTaskList
} from './blockLibraryBuilders';

/* ==========================================================================
 * 分类
 * ========================================================================== */

export const BLOCK_LIBRARY_CATEGORY_ORDER = [
  'kpi',
  'chart',
  'data',
  'filter',
  'table',
  'form',
  'detail',
  'approval',
  'calendar',
  'kanban',
  'auth',
  'profile',
  'settings',
  'empty',
  'toolbar',
  'steps',
  'other'
] as const;

export type BlockLibraryCategory = (typeof BLOCK_LIBRARY_CATEGORY_ORDER)[number];

export const BLOCK_LIBRARY_CATEGORY_LABELS: Readonly<Record<BlockLibraryCategory, string>> = {
  kpi: '指标卡',
  chart: '图表卡',
  data: '数据卡片',
  filter: '筛选',
  table: '表格',
  form: '表单',
  detail: '详情',
  approval: '审批',
  calendar: '日历',
  kanban: '看板/任务',
  auth: '登录注册',
  profile: '个人中心',
  settings: '设置',
  empty: '空态/结果',
  toolbar: '工具栏',
  steps: '步骤',
  other: '其他'
};

/* ==========================================================================
 * 缩略图（受管 / 版本化的确定性资源描述）
 * ========================================================================== */

export const BLOCK_THUMBNAIL_PROTOCOL = 'studio-block-thumbnail' as const;
export const BLOCK_THUMBNAIL_VERSION = 'v1' as const;

/** 归一化预览区域（百分比，相对于块包围盒左上角 0..100） */
export interface BlockThumbnailRegion {
  type: ComponentType;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * 确定性缩略图描述：
 *   - icon：内置 lucide 图标名（字面量，供 UnoCSS 静态扫描）；
 *   - layout：块内节点的归一化布局区域，面板用它绘制资源无关的结构预览；
 *   - svg：由 layout 派生的内联 SVG 字符串（无外部 URL，同一输入恒定输出）。
 */
export interface BlockThumbnail {
  protocol: typeof BLOCK_THUMBNAIL_PROTOCOL;
  version: typeof BLOCK_THUMBNAIL_VERSION;
  icon: string;
  regions: BlockThumbnailRegion[];
  svg: string;
}

const THUMB_VIEW_W = 96;
const THUMB_VIEW_H = 64;
const THUMB_PAD = 2;

const THUMB_FILL_BY_TYPE: Partial<Record<ComponentType, string>> = {
  frame: '#f1f5f9',
  card: '#f8fafc',
  chart: '#dbeafe',
  statistic: '#ede9fe',
  table: '#e0f2fe',
  list: '#e0f2fe',
  descriptions: '#e0f2fe',
  timeline: '#e0f2fe',
  tree: '#e0f2fe',
  'biz-calendar': '#e0f2fe',
  button: '#bfdbfe',
  input: '#e5e7eb',
  textarea: '#e5e7eb',
  inputNumber: '#e5e7eb',
  popselect: '#e5e7eb',
  select: '#e5e7eb',
  date: '#e5e7eb',
  dateRange: '#e5e7eb',
  inputOtp: '#e5e7eb',
  text: '#cbd5e1',
  tag: '#fde68a',
  checkbox: '#e2e8f0',
  switch: '#bbf7d0',
  progress: '#bbf7d0',
  steps: '#ddd6fe',
  tabs: '#e0f2fe',
  pagination: '#e2e8f0',
  pageHeader: '#e0e7ff',
  breadcrumb: '#e2e8f0',
  alert: '#fef3c7',
  avatar: '#c7d2fe',
  empty: '#f1f5f9',
  result: '#fee2e2',
  skeleton: '#e5e7eb',
  qrcode: '#e2e8f0'
};

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function thumbFill(type: ComponentType): string {
  return THUMB_FILL_BY_TYPE[type] ?? '#e2e8f0';
}

/** 由节点数组构造确定性缩略图描述（同一节点几何/类型恒定输出同一字符串）。 */
export function createBlockThumbnail(icon: string, nodes: ComponentSchema[]): BlockThumbnail {
  const solids = nodes.filter(node => Number.isFinite(node.left) && node.width > 0 && node.height > 0);
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const node of solids) {
    minX = Math.min(minX, node.left);
    minY = Math.min(minY, node.top);
    maxX = Math.max(maxX, node.left + node.width);
    maxY = Math.max(maxY, node.top + node.height);
  }
  const spanW = solids.length > 0 ? Math.max(1, maxX - minX) : 1;
  const spanH = solids.length > 0 ? Math.max(1, maxY - minY) : 1;
  const regions: BlockThumbnailRegion[] = solids.map(node => {
    const x = round2(((node.left - minX) / spanW) * 100);
    const y = round2(((node.top - minY) / spanH) * 100);
    const w = round2(Math.min(100 - x, Math.max(1, (node.width / spanW) * 100)));
    const h = round2(Math.min(100 - y, Math.max(1, (node.height / spanH) * 100)));
    return { type: node.type, x, y, w, h };
  });
  const innerW = THUMB_VIEW_W - THUMB_PAD * 2;
  const innerH = THUMB_VIEW_H - THUMB_PAD * 2;
  const rects = regions
    .map(region => {
      const x = round1(THUMB_PAD + (region.x / 100) * innerW);
      const y = round1(THUMB_PAD + (region.y / 100) * innerH);
      const w = round1(Math.max(1, (region.w / 100) * innerW));
      const h = round1(Math.max(1, (region.h / 100) * innerH));
      return `<rect data-kind="${region.type}" x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="${thumbFill(region.type)}"/>`;
    })
    .join('');
  const svg =
    `<svg viewBox="0 0 ${THUMB_VIEW_W} ${THUMB_VIEW_H}" role="img" aria-hidden="true">` +
    `<rect x="0" y="0" width="${THUMB_VIEW_W}" height="${THUMB_VIEW_H}" fill="#ffffff"/>` +
    `${rects}</svg>`;
  return {
    protocol: BLOCK_THUMBNAIL_PROTOCOL,
    version: BLOCK_THUMBNAIL_VERSION,
    icon,
    regions,
    svg
  };
}

/* ==========================================================================
 * 类型
 * ========================================================================== */

export interface BlockLibraryAiMeta {
  /** 什么时候用这个 Block（供 AI prompt 与模板面板提示） */
  whenToUse: string;
  /** 生成提示（块级补充信息：依赖组件 + 默认尺寸/关键 props） */
  promptHint: string;
  /** 可选示例指令（供 AI 上下文 / 检索示例） */
  examples?: string[];
}

export interface BlockLibraryItem {
  /** 唯一 id（block-*） */
  id: string;
  name: string;
  description: string;
  category: BlockLibraryCategory;
  /** 受管 / 版本化的确定性缩略图资源描述 */
  thumbnail: BlockThumbnail;
  /** 依赖的组件类型（非空、去重、全部为已注册 ComponentType，与 build 实际节点类型一致） */
  dependencies: ComponentType[];
  /** 块级默认 props（纯可序列化数据） */
  defaultProps: Record<string, unknown>;
  ai: BlockLibraryAiMeta;
  /** 以左上角原点生成整块节点；id 每次新建 */
  build: (left: number, top: number) => ComponentSchema[];
}

interface BlockLibrarySeed {
  id: string;
  name: string;
  description: string;
  category: BlockLibraryCategory;
  /** 内置 lucide 图标名（字面量） */
  icon: string;
  defaultProps: Record<string, unknown>;
  ai: BlockLibraryAiMeta;
  build: (left: number, top: number) => ComponentSchema[];
}

function uniqueDependencies(nodes: ComponentSchema[]): ComponentType[] {
  const seen = new Set<ComponentType>();
  const out: ComponentType[] = [];
  for (const node of nodes) {
    if (!seen.has(node.type)) {
      seen.add(node.type);
      out.push(node.type);
    }
  }
  return out;
}

function defineBlock(seed: BlockLibrarySeed): BlockLibraryItem {
  // 探测一次实际节点：dependencies 与缩略图均从真实 build 输出推导，避免声明与实现漂移
  const probe = seed.build(0, 0);
  return {
    id: seed.id,
    name: seed.name,
    description: seed.description,
    category: seed.category,
    thumbnail: createBlockThumbnail(seed.icon, probe),
    dependencies: uniqueDependencies(probe),
    defaultProps: seed.defaultProps,
    ai: seed.ai,
    build: seed.build
  };
}

/* ==========================================================================
 * WP3 既有 7 个页面级组合 Block（只重新包装元数据，不修改 blocks.ts）
 * ========================================================================== */

const WP3_BLOCK_ICONS: Readonly<Record<string, string>> = {
  'block-chart-card': 'i-lucide-chart-line',
  'block-stat-card': 'i-lucide-trending-up',
  'block-filter-bar': 'i-lucide-filter',
  'block-action-toolbar': 'i-lucide-menu',
  'block-table-page': 'i-lucide-table',
  'block-detail-description': 'i-lucide-file-text',
  'block-steps-header': 'i-lucide-list'
};

const WP3_BLOCK_EXAMPLES: Readonly<Record<string, string[]>> = {
  'block-chart-card': ['仪表盘顶部放一个访问趋势图表卡'],
  'block-stat-card': ['概览页放一个活跃用户指标卡'],
  'block-filter-bar': ['列表页顶部加关键字/状态/日期筛选栏'],
  'block-action-toolbar': ['列表上方加新建/导出/更多操作工具栏'],
  'block-table-page': ['生成完整的数据列表页主体'],
  'block-detail-description': ['详情页展示一条记录的基础信息'],
  'block-steps-header': ['多步申请流程顶部放步骤页头']
};

const WP3_SEEDS: BlockLibrarySeed[] = BLOCK_TEMPLATES.map(template => ({
  id: template.id,
  name: template.name,
  description: template.description,
  category: template.category,
  icon: WP3_BLOCK_ICONS[template.id] ?? 'i-lucide-layout-grid',
  defaultProps: template.defaultProps,
  ai: {
    whenToUse: template.ai.whenToUse,
    promptHint: template.ai.promptHint,
    examples: WP3_BLOCK_EXAMPLES[template.id]
  },
  build: template.build
}));

/* ==========================================================================
 * 新增 32 个 Block（覆盖 12 类页面原型的可复用块）
 * ========================================================================== */

const NEW_SEEDS: BlockLibrarySeed[] = [
  // —— KPI ——
  {
    id: 'block-kpi-card-group',
    name: 'KPI 卡组',
    description: '标题 + 4 个统计数值卡（销售额/订单数/活跃客户/完成率）横向排开',
    category: 'kpi',
    icon: 'i-lucide-layout-grid',
    defaultProps: {
      title: '核心指标',
      items: [
        { label: '销售额', value: '¥128.6万' },
        { label: '订单数', value: '3,420' },
        { label: '活跃客户', value: '1,286' },
        { label: '完成率', value: '92%' }
      ]
    },
    ai: {
      whenToUse: '工作台/仪表盘/报表页顶部需要并排展示 3~4 个关键指标（KPI）时使用。',
      promptHint: '880x156 容器：frame + text 标题 + 4×statistic（各 200x76）；按业务替换 label/value。',
      examples: ['在工作台顶部生成一组核心指标卡']
    },
    build: buildKpiCardGroup
  },
  {
    id: 'block-kpi-progress-card',
    name: '进度指标卡',
    description: '标题 + 统计数值 + 进度条 + 差值说明',
    category: 'kpi',
    icon: 'i-lucide-trending-up',
    defaultProps: { title: '季度目标完成率', label: '已完成', value: '72%', percent: 72, hint: '较目标还差 28%' },
    ai: {
      whenToUse: '需要展示目标完成度（百分比 + 进度条）的单个指标卡时使用。',
      promptHint: '320x164 卡片：frame + text + statistic + progress(value=72) + text 说明。',
      examples: ['放一个季度目标完成率进度卡']
    },
    build: buildKpiProgressCard
  },
  {
    id: 'block-kpi-ranking',
    name: '指标排行榜',
    description: '标题 + 榜单列表（TOP5）+ 更新时间',
    category: 'kpi',
    icon: 'i-lucide-trophy',
    defaultProps: {
      title: '成交排行 TOP5',
      items: ['华东区 ¥328,000', '华南区 ¥286,000', '华北区 ¥241,000', '西南区 ¥198,000', '东北区 ¥152,000'],
      updatedAt: '更新于 2026-12-27'
    },
    ai: {
      whenToUse: '需要按名次展示排行榜（区域/商品/人员）时使用。',
      promptHint: '360x320 卡片：frame + text 标题 + list(items 5 条) + text 更新时间。',
      examples: ['生成一个区域成交排行 TOP5 榜单']
    },
    build: buildKpiRanking
  },

  // —— 筛选 ——
  {
    id: 'block-filter-advanced',
    name: '高级筛选面板',
    description: '名称/状态/日期范围/金额上限 + 查询/重置/展开按钮',
    category: 'filter',
    icon: 'i-lucide-filter',
    defaultProps: {
      keywordPlaceholder: '请输入名称',
      statusOptions: ['全部状态', '启用', '停用'],
      start: '2026-12-01',
      end: '2026-12-31',
      amount: 10000
    },
    ai: {
      whenToUse: '列表页需要多条件组合查询（文本 + 下拉 + 日期区间 + 数值区间）时使用。',
      promptHint: '960x176 面板：frame + text + input + popselect + dateRange + inputNumber + 查询/重置/展开 button。',
      examples: ['在订单列表顶部加一个高级筛选面板']
    },
    build: buildFilterAdvanced
  },
  {
    id: 'block-filter-tabs',
    name: '页签筛选条',
    description: '状态页签（全部/待处理/进行中/已完成）+ 搜索框 + 筛选/导出按钮',
    category: 'filter',
    icon: 'i-lucide-list',
    defaultProps: { tabs: ['全部', '待处理', '进行中', '已完成'], active: 0, searchPlaceholder: '搜索任务名称' },
    ai: {
      whenToUse: '任务/工单/审批列表需要按状态页签快速切换并配合搜索时使用。',
      promptHint: '960x112 横条：frame + tabs(4 项) + input + 筛选/导出 button。',
      examples: ['给我的任务列表加一个状态页签筛选条']
    },
    build: buildFilterTabs
  },

  // —— 表格 ——
  {
    id: 'block-table-batch',
    name: '批量操作表格',
    description: '全选 + 已选计数 + 批量删除/导出/新建按钮 + 数据表格 + 分页',
    category: 'table',
    icon: 'i-lucide-table',
    defaultProps: { selectAllText: '全选', selectedText: '已选 0 项', page: 1, pageCount: 8 },
    ai: {
      whenToUse: '需要批量勾选处理数据的列表页主体（全选、批量操作、表格、分页）时使用。',
      promptHint:
        '1080x560 容器：frame + checkbox(全选) + text 已选计数 + 3 button + table + pagination；替换表头单元格。',
      examples: ['生成一个带批量删除的订单管理表格']
    },
    build: buildTableBatch
  },
  {
    id: 'block-table-tree',
    name: '树形数据表格',
    description: '页头 + 搜索/新增 + 左侧部门树 + 右侧数据表格 + 分页',
    category: 'table',
    icon: 'i-lucide-folder-tree',
    defaultProps: { title: '部门管理', subtitle: '共 24 个部门', searchPlaceholder: '搜索部门', page: 1, pageCount: 4 },
    ai: {
      whenToUse: '层级管理页（部门/分类/组织架构）需要左树右表联动时使用。',
      promptHint: '1080x580 容器：frame + pageHeader + input + button + tree(左侧 240) + table(右侧) + pagination。',
      examples: ['做一个左侧部门树、右侧成员表格的管理页块']
    },
    build: buildTableTree
  },

  // —— 表单 ——
  {
    id: 'block-form-group',
    name: '表单分组卡片',
    description: '分组标题 + 两列输入字段 + 分割线 + 提交/取消',
    category: 'form',
    icon: 'i-lucide-file-text',
    defaultProps: {
      title: '基本信息',
      fields: [
        { label: '姓名', placeholder: '请输入姓名' },
        { label: '手机号', placeholder: '请输入手机号' },
        { label: '所属部门', placeholder: '请输入所属部门' },
        { label: '岗位', placeholder: '请输入岗位' }
      ],
      submitText: '提交',
      cancelText: '取消'
    },
    ai: {
      whenToUse: '表单页需要按分组展示基础信息字段并提供提交/取消操作时使用。',
      promptHint: '720x272 分组卡：frame + text 标题 + 4×input(两列) + divider + 提交/取消 button。',
      examples: ['生成一个基本信息表单分组卡片']
    },
    build: buildFormGroup
  },
  {
    id: 'block-form-validation',
    name: '表单校验提示块',
    description: '错误提示条 + 两个待校验字段 + 重新提交/返回',
    category: 'form',
    icon: 'i-lucide-triangle-alert',
    defaultProps: {
      alertTitle: '校验未通过',
      alertContent: '请检查标红字段后重新提交',
      fields: [{ label: '邮箱' }, { label: '手机号' }]
    },
    ai: {
      whenToUse: '表单提交失败或校验未通过，需要同时展示错误提示与待修正字段时使用。',
      promptHint: '560x260 容器：frame + alert(type=error) + 2×input + 重新提交/返回 button。',
      examples: ['给注册表单加一个校验错误提示块']
    },
    build: buildFormValidation
  },
  {
    id: 'block-form-stepper',
    name: '分步表单块',
    description: '步骤条 + 当前步骤字段 + 分割线 + 上一步/下一步',
    category: 'form',
    icon: 'i-lucide-text-cursor-input',
    defaultProps: {
      steps: ['填写基本信息', '确认提交信息', '完成'],
      current: 0,
      fields: [{ label: '项目名称' }, { label: '负责人' }, { label: '联系电话' }]
    },
    ai: {
      whenToUse: '多步骤填写流程（如申请/新建项目）中的单步表单区域时使用。',
      promptHint: '760x340 容器：frame + steps(current=0) + text 步骤说明 + 3×input + divider + 上一步/下一步 button。',
      examples: ['生成一个分步申请表单块']
    },
    build: buildFormStepper
  },

  // —— 详情 ——
  {
    id: 'block-detail-profile-header',
    name: '详情头部摘要卡',
    description: '头像 + 姓名/角色 + 状态标签 + 返回/编辑按钮',
    category: 'detail',
    icon: 'i-lucide-id-card',
    defaultProps: { name: '张三', role: '研发部 · 高级前端工程师', status: '在职', avatarText: '张' },
    ai: {
      whenToUse: '详情页顶部展示主体对象摘要（头像、姓名、角色、状态）与操作入口时使用。',
      promptHint: '760x144 卡片：frame + avatar + 2×text + tag(状态) + 返回/编辑 button。',
      examples: ['给员工详情页加一个头部摘要卡']
    },
    build: buildDetailProfileHeader
  },
  {
    id: 'block-detail-tabs',
    name: '详情多页签块',
    description: '页签（基本信息/扩展信息/操作日志）+ 描述列表 + 导出按钮',
    category: 'detail',
    icon: 'i-lucide-file-text',
    defaultProps: {
      tabs: ['基本信息', '扩展信息', '操作日志'],
      active: 0,
      items: [
        { label: '姓名', value: '张三' },
        { label: '部门', value: '研发部' }
      ]
    },
    ai: {
      whenToUse: '详情页需要按页签分组展示属性字段并支持导出时使用。',
      promptHint: '760x392 容器：frame + tabs(3 项) + button(导出) + descriptions(columns=2)；items 按业务字段替换。',
      examples: ['生成一个带页签和描述列表的详情信息块']
    },
    build: buildDetailTabs
  },

  // —— 审批 ——
  {
    id: 'block-approval-timeline',
    name: '审批时间线',
    description: '审批页头 + 流转时间线 + 审批信息描述',
    category: 'approval',
    icon: 'i-lucide-clock',
    defaultProps: {
      title: '审批详情',
      subtitle: '合同审批 · 单号 HT-20261227',
      steps: ['提交申请 · 张三', '部门审批通过 · 李四', '财务审批中 · 王五'],
      currentNode: '财务审批'
    },
    ai: {
      whenToUse: '审批/流程详情页需要展示流转历史与当前节点信息时使用。',
      promptHint: '720x440 容器：frame + pageHeader + timeline(3 条) + descriptions(columns=1)。',
      examples: ['生成一个合同审批的流转时间线']
    },
    build: buildApprovalTimeline
  },
  {
    id: 'block-approval-actions',
    name: '审批操作栏',
    description: '待审批提示条 + 审批意见输入 + 转交/同意/驳回按钮',
    category: 'approval',
    icon: 'i-lucide-check-square',
    defaultProps: { alertTitle: '待你审批', alertContent: '请填写审批意见后提交', placeholder: '请输入审批意见' },
    ai: {
      whenToUse: '审批详情页底部需要填写审批意见并执行同意/驳回/转交时使用。',
      promptHint: '720x268 容器：frame + alert(info) + textarea + 转交/同意/驳回 button。',
      examples: ['在审批详情底部加一个审批操作栏']
    },
    build: buildApprovalActions
  },

  // —— 日历 ——
  {
    id: 'block-calendar-month',
    name: '日历月视图块',
    description: '标题 + 新建日程按钮 + 月历业务日历组件',
    category: 'calendar',
    icon: 'i-lucide-calendar',
    defaultProps: { title: '日程日历', calendarType: 'calendar', actionText: '新建日程' },
    ai: {
      whenToUse: '日程/排班/会议室预约页需要月历视图时使用。',
      promptHint: '960x560 容器：frame + text + button(新建日程) + biz-calendar(props.type=calendar)。',
      examples: ['生成一个会议室预约的日历月视图块']
    },
    build: buildCalendarMonth
  },
  {
    id: 'block-calendar-schedule',
    name: '今日日程列表块',
    description: '标题 + 日期选择 + 日程时间线 + 新建日程按钮',
    category: 'calendar',
    icon: 'i-lucide-clock',
    defaultProps: {
      title: '今日日程',
      datePlaceholder: '选择日期',
      items: ['10:00 项目周会 · 3 号会议室', '14:00 客户回访 · 线上会议', '16:30 需求评审 · 5 号会议室']
    },
    ai: {
      whenToUse: '侧栏或日历页旁需要展示某天日程安排时使用。',
      promptHint: '380x360 卡片：frame + text + date + timeline(3 条) + button(新建日程)。',
      examples: ['加一个今日日程列表卡片']
    },
    build: buildCalendarSchedule
  },

  // —— 看板 / 任务 ——
  {
    id: 'block-kanban-board',
    name: '任务看板块',
    description: '标题 + 新建任务 + 三列看板（待处理/进行中/已完成）+ 任务卡与优先级标签',
    category: 'kanban',
    icon: 'i-lucide-columns-3',
    defaultProps: {
      title: '项目看板',
      columns: ['待处理', '进行中', '已完成'],
      actionText: '新建任务'
    },
    ai: {
      whenToUse: '项目/任务页面需要按状态列展示任务卡片（看板视图）时使用。',
      promptHint: '1120x540 容器：frame + text + button + 3 列 frame（各 344x464）+ card ×2 + tag 优先级。',
      examples: ['生成一个三列任务看板块']
    },
    build: buildKanbanBoard
  },
  {
    id: 'block-task-list',
    name: '任务清单块',
    description: '标题 + 任务列表（负责人/截止日期）+ 分页',
    category: 'kanban',
    icon: 'i-lucide-list',
    defaultProps: {
      title: '我的任务',
      items: [
        { title: '完成需求评审', description: '负责人：王五 · 截止 2026-12-28' },
        { title: '接口联调', description: '负责人：李四 · 截止 2026-12-29' }
      ],
      page: 1,
      pageCount: 4
    },
    ai: {
      whenToUse: '需要以列表形式展示任务清单并分页浏览时使用。',
      promptHint: '760x440 容器：frame + text 标题 + list(items 4 条) + pagination。',
      examples: ['生成一个我的任务清单块']
    },
    build: buildTaskList
  },

  // —— 图表卡 ——
  {
    id: 'block-chart-bar-card',
    name: '柱状图分析卡',
    description: '标题 + 柱状图（bar）+ 数据来源说明',
    category: 'chart',
    icon: 'i-lucide-chart-column',
    defaultProps: { title: '月度销售', chartType: 'bar', footnote: '数据来源：销售系统 · 每日同步' },
    ai: {
      whenToUse: '报表/分析页需要展示分类对比柱状图时使用。',
      promptHint: '480x340 卡片：frame + text 标题 + chart(chartType=bar) + text 说明。',
      examples: ['生成一个月度销售柱状图分析卡']
    },
    build: buildChartBarCard
  },
  {
    id: 'block-chart-pie-card',
    name: '饼图占比卡',
    description: '标题 + 饼图（pie）',
    category: 'chart',
    icon: 'i-lucide-chart-pie',
    defaultProps: { title: '访问来源占比', chartType: 'pie' },
    ai: {
      whenToUse: '仪表盘/报表页需要展示占比结构（饼图）时使用。',
      promptHint: '420x348 卡片：frame + text 标题 + chart(chartType=pie)。',
      examples: ['生成一个访问来源占比饼图卡']
    },
    build: buildChartPieCard
  },

  // —— 登录 / 注册 ——
  {
    id: 'block-login-card',
    name: '登录卡片块',
    description: '欢迎语 + 账号/密码 + 记住我 + 登录按钮 + 忘记密码 + 注册入口',
    category: 'auth',
    icon: 'i-lucide-log-in',
    defaultProps: {
      title: '欢迎回来',
      subtitle: '请登录以继续使用系统',
      accountPlaceholder: '请输入账号',
      passwordPlaceholder: '请输入密码',
      rememberText: '记住我',
      submitText: '登录'
    },
    ai: {
      whenToUse: '登录页主体卡片，需要账号密码登录与记住我/忘记密码/注册入口时使用。',
      promptHint:
        '400x460 卡片：frame + 2×text + 2×input + checkbox(记住我) + button(登录) + button(忘记密码) + divider + text。',
      examples: ['生成一个登录卡片块']
    },
    build: buildLoginCard
  },
  {
    id: 'block-register-card',
    name: '注册卡片块',
    description: '用户名/手机号/验证码/密码/确认密码 + 协议勾选 + 注册按钮',
    category: 'auth',
    icon: 'i-lucide-user-plus',
    defaultProps: {
      title: '创建账号',
      subtitle: '填写以下信息完成注册',
      agreementText: '我已阅读并同意《用户协议》',
      submitText: '注册'
    },
    ai: {
      whenToUse: '注册页主体卡片，需要手机号验证码与密码确认流程时使用。',
      promptHint:
        '420x572 卡片：frame + 2×text + 4×input + inputOtp + button(获取验证码) + checkbox(协议) + button(注册/去登录)。',
      examples: ['生成一个注册卡片块']
    },
    build: buildRegisterCard
  },
  {
    id: 'block-auth-qrcode',
    name: '扫码登录块',
    description: '标题 + 二维码 + 扫码提示 + 刷新二维码按钮',
    category: 'auth',
    icon: 'i-lucide-qr-code',
    defaultProps: { title: '扫码登录', tip: '请使用企业微信扫码登录', qrValue: 'https://oa.example.com/studio/login' },
    ai: {
      whenToUse: '登录页需要企业微信/移动端扫码登录入口时使用。',
      promptHint: '360x400 容器：frame + text 标题 + qrcode(200x200) + text 提示 + button(刷新二维码)。',
      examples: ['加一个扫码登录块']
    },
    build: buildAuthQrcode
  },

  // —— 个人中心 ——
  {
    id: 'block-profile-header',
    name: '个人中心头部卡',
    description: '头像 + 姓名/部门职位 + 简介 + 编辑资料按钮',
    category: 'profile',
    icon: 'i-lucide-user',
    defaultProps: {
      name: '张三',
      dept: '产品研发部 · 产品经理',
      bio: '专注企业数字化与协同办公产品设计。',
      actionText: '编辑资料'
    },
    ai: {
      whenToUse: '个人中心页顶部展示头像、姓名、部门职位与个人简介时使用。',
      promptHint: '760x156 卡片：frame + avatar + 3×text + button(编辑资料)。',
      examples: ['生成一个个人中心头部卡']
    },
    build: buildProfileHeader
  },
  {
    id: 'block-profile-info',
    name: '个人资料信息块',
    description: '标题 + 两列描述列表（手机号/邮箱/部门/职位/工号/入职日期）+ 编辑资料',
    category: 'profile',
    icon: 'i-lucide-id-card',
    defaultProps: {
      title: '个人资料',
      items: [
        { label: '手机号', value: '138****8000' },
        { label: '邮箱', value: 'zhangsan@example.com' },
        { label: '部门', value: '产品研发部' },
        { label: '职位', value: '产品经理' }
      ]
    },
    ai: {
      whenToUse: '个人中心/档案页需要按字段展示个人资料并按列排布时使用。',
      promptHint: '760x360 容器：frame + text 标题 + descriptions(columns=2, 6 项) + button(编辑资料)。',
      examples: ['生成一个个人资料信息块']
    },
    build: buildProfileInfo
  },

  // —— 设置 ——
  {
    id: 'block-settings-section',
    name: '设置分组块',
    description: '分组标题 + 三行开关（邮件/短信/系统消息）+ 分割线 + 保存',
    category: 'settings',
    icon: 'i-lucide-settings',
    defaultProps: {
      title: '通知设置',
      rows: [
        { label: '邮件通知', checked: true },
        { label: '短信通知', checked: false },
        { label: '系统消息', checked: true }
      ],
      submitText: '保存'
    },
    ai: {
      whenToUse: '设置页需要按分组展示可开关项并统一保存时使用。',
      promptHint: '720x340 容器：frame + text 标题 + 3 行(text + switch) + divider + button(保存)。',
      examples: ['生成一个通知设置分组块']
    },
    build: buildSettingsSection
  },
  {
    id: 'block-settings-security',
    name: '安全设置块',
    description: '标题 + 安全项列表（密码/手机/设备）+ 两步验证开关 + 保存设置',
    category: 'settings',
    icon: 'i-lucide-shield',
    defaultProps: {
      title: '安全设置',
      items: ['登录密码', '绑定手机', '登录设备管理'],
      twoFactorLabel: '两步验证',
      twoFactorChecked: true,
      submitText: '保存设置'
    },
    ai: {
      whenToUse: '设置页需要集中展示账号安全项并提供两步验证开关时使用。',
      promptHint: '720x332 容器：frame + text 标题 + list(3 条) + text(两步验证) + switch + button(保存设置)。',
      examples: ['生成一个安全设置块']
    },
    build: buildSettingsSecurity
  },

  // —— 空态 / 结果 ——
  {
    id: 'block-empty-state',
    name: '空状态块',
    description: '空状态插图 + 新建记录按钮',
    category: 'empty',
    icon: 'i-lucide-inbox',
    defaultProps: { description: '暂无数据', actionText: '新建记录' },
    ai: {
      whenToUse: '列表/页面无数据时展示空状态并引导新建时使用。',
      promptHint: '480x296 容器：frame + empty(description=暂无数据) + button(新建记录)。',
      examples: ['给列表页生成一个空状态块']
    },
    build: buildEmptyState
  },
  {
    id: 'block-error-result',
    name: '错误结果块',
    description: '错误结果页 + 重试/返回首页按钮',
    category: 'empty',
    icon: 'i-lucide-triangle-alert',
    defaultProps: { status: 'error', title: '页面出错', description: '请稍后重试，或联系系统管理员' },
    ai: {
      whenToUse: '加载失败/无权限/服务异常时展示错误结果与恢复操作时使用。',
      promptHint: '560x348 容器：frame + result(status=error) + 重试/返回首页 button。',
      examples: ['生成一个页面出错的错误结果块']
    },
    build: buildErrorResult
  },
  {
    id: 'block-loading-skeleton',
    name: '加载骨架块',
    description: '骨架屏 + 加载中文案',
    category: 'empty',
    icon: 'i-lucide-loader',
    defaultProps: { count: 4, text: '加载中…' },
    ai: {
      whenToUse: '内容加载中需要占位骨架屏避免布局跳动时使用。',
      promptHint: '520x248 容器：frame + skeleton(count=4) + text(加载中…)。',
      examples: ['给详情页加一个加载骨架块']
    },
    build: buildLoadingSkeleton
  },

  // —— 其他（公告 / 页头） ——
  {
    id: 'block-notice-banner',
    name: '公告通知条',
    description: '信息提示条（标题 + 内容）+ 查看详情按钮',
    category: 'other',
    icon: 'i-lucide-megaphone',
    defaultProps: {
      type: 'info',
      title: '系统通知',
      content: '今晚 22:00 进行例行维护，预计耗时 30 分钟',
      actionText: '查看详情'
    },
    ai: {
      whenToUse: '页面顶部需要展示系统公告/维护通知并引导查看详情时使用。',
      promptHint: '760x76 横条：frame + alert(type=info) + button(查看详情)。',
      examples: ['在工作台顶部加一条系统维护公告']
    },
    build: buildNoticeBanner
  },
  {
    id: 'block-breadcrumb-header',
    name: '面包屑页头块',
    description: '面包屑导航 + 页面页头（标题/副标题）+ 新建按钮',
    category: 'other',
    icon: 'i-lucide-chevron-right',
    defaultProps: {
      breadcrumb: ['首页', '系统管理', '用户管理'],
      title: '用户管理',
      subtitle: '管理组织成员与角色权限',
      actionText: '新建用户'
    },
    ai: {
      whenToUse: '管理页顶部需要同时展示面包屑导航、页面标题与主操作按钮时使用。',
      promptHint: '760x120 容器：frame + breadcrumb(3 项) + pageHeader + button(新建用户)。',
      examples: ['生成一个带面包屑的页面页头块']
    },
    build: buildBreadcrumbHeader
  }
];

/* ==========================================================================
 * 库导出
 * ========================================================================== */

export const BLOCK_LIBRARY: readonly BlockLibraryItem[] = [...WP3_SEEDS, ...NEW_SEEDS].map(defineBlock);

export const BLOCK_LIBRARY_IDS: readonly string[] = BLOCK_LIBRARY.map(item => item.id);

const BLOCK_LIBRARY_BY_ID: ReadonlyMap<string, BlockLibraryItem> = new Map(
  BLOCK_LIBRARY.map(item => [item.id, item] as const)
);

export function getBlockLibraryItem(id: string): BlockLibraryItem | undefined {
  return BLOCK_LIBRARY_BY_ID.get(id);
}

export interface BlockLibraryCategoryGroup {
  category: BlockLibraryCategory;
  label: string;
  items: BlockLibraryItem[];
}

/** 按分类分组（按 BLOCK_LIBRARY_CATEGORY_ORDER 顺序，跳过空分类）。 */
export function listBlockLibraryByCategory(): BlockLibraryCategoryGroup[] {
  const groups: BlockLibraryCategoryGroup[] = [];
  for (const category of BLOCK_LIBRARY_CATEGORY_ORDER) {
    const items = BLOCK_LIBRARY.filter(item => item.category === category);
    if (items.length === 0) continue;
    groups.push({ category, label: BLOCK_LIBRARY_CATEGORY_LABELS[category], items });
  }
  return groups;
}

/** 供 AI prompt 使用的 Block 清单（每行一个块：名称/id/分类/依赖/适用场景/生成提示），纯函数确定性输出。 */
export function blockLibraryPromptLines(): string[] {
  return BLOCK_LIBRARY.map(
    item =>
      `- ${item.name}（id: ${item.id}；分类: ${item.category}；依赖: ${item.dependencies.join(', ')}）：${item.ai.whenToUse} ${item.ai.promptHint}`
  );
}

/** 供 AI prompt 直接拼接的纯文本清单版本。 */
export function blockLibraryPromptText(): string {
  return blockLibraryPromptLines().join('\n');
}

/**
 * AI 生成工作台预设：起点模式、示例提示词（覆盖 12 类高频页面原型）、文案写入节点白名单。
 * 20261228-chenweihua STUDIO-FE-04
 */

import type { StudioProjectType } from '../../repository/types';
import type { GenerationIntent, GenerationTargetType } from './generationTypes';

export type WorkbenchMode = 'CREATE_PROJECT' | 'CREATE_PAGE' | 'EDIT_PAGE';

export interface WorkbenchModeOption {
  value: WorkbenchMode;
  label: string;
  intent: GenerationIntent;
  targetType: GenerationTargetType;
  hint: string;
}

export const WORKBENCH_MODE_OPTIONS: WorkbenchModeOption[] = [
  {
    value: 'EDIT_PAGE',
    label: '编辑当前页',
    intent: 'EDIT_PAGE',
    targetType: 'PAGE_PATCH',
    hint: '基于当前页面 revision 生成补丁草稿，应用前经差异高亮与人工确认。'
  },
  {
    value: 'CREATE_PAGE',
    label: '新建页面',
    intent: 'CREATE_PAGE',
    targetType: 'NEW_PAGE',
    hint: '在当前项目下新建页面草稿，可指定模板 / Block 起点素材。'
  },
  {
    value: 'CREATE_PROJECT',
    label: '新建项目',
    intent: 'CREATE_PROJECT',
    targetType: 'NEW_PROJECT',
    hint: '创建新项目及首个页面草稿。'
  }
];

export interface WorkbenchExample {
  id: string;
  archetype: string;
  label: string;
  prompt: string;
}

/** 「帮助我描述」示例：覆盖登录/工作台/看板/列表/树表/详情/表单/审批/日历/看板/报表/设置 12 类原型 */
export const WORKBENCH_EXAMPLES: WorkbenchExample[] = [
  {
    id: 'login',
    archetype: '登录页',
    label: '登录页',
    prompt: '生成一个登录页：标题、账号与密码输入框、记住我勾选、主登录按钮和忘记密码链接，整体居中卡片布局。'
  },
  {
    id: 'workbench',
    archetype: '工作台首页',
    label: '工作台首页',
    prompt: '生成一个工作台首页：顶部欢迎语与快捷入口、4 个待办统计卡片、最近处理列表和常用应用快捷入口。'
  },
  {
    id: 'dashboard',
    archetype: '数据看板',
    label: '数据看板',
    prompt: '生成一个数据看板：顶部 4 个指标卡（含环比），中间趋势折线图与分类柱状图，底部明细表格。'
  },
  {
    id: 'crud-list',
    archetype: '通用列表页',
    label: '通用列表页',
    prompt: '生成一个通用列表页：顶部筛选表单（关键词、状态下拉、查询/重置按钮），新增按钮，带分页的表格和行操作列。'
  },
  {
    id: 'tree-table',
    archetype: '树形表格',
    label: '树形表格',
    prompt: '生成一个树形表格页：左侧部门树，右侧带搜索表单和分页的表格，支持展开子级。'
  },
  {
    id: 'detail',
    archetype: '详情页',
    label: '详情页',
    prompt: '生成一个详情页：顶部标题与状态标签，基础信息卡片，标签页切换，以及审核/流转时间线。'
  },
  {
    id: 'form',
    archetype: '表单页',
    label: '表单页',
    prompt: '生成一个表单页：分组的基本信息表单（输入框、下拉、日期、文本域），必填提示，底部提交与取消按钮。'
  },
  {
    id: 'approval',
    archetype: '审批页',
    label: '审批页',
    prompt: '生成一个审批详情页：申请信息卡片、审批步骤条、审批记录时间线，以及同意/驳回按钮和审批意见输入框。'
  },
  {
    id: 'calendar',
    archetype: '日历排期',
    label: '日历排期',
    prompt: '生成一个日历排期页：顶部月份切换与今日按钮，月视图网格，右侧当日日程列表。'
  },
  {
    id: 'kanban',
    archetype: '看板',
    label: '任务看板',
    prompt: '生成一个任务看板页：待处理、进行中、已完成三列卡片，每张卡片含标题、负责人与截止日期。'
  },
  {
    id: 'report',
    archetype: '报表分析',
    label: '报表分析',
    prompt: '生成一个报表分析页：筛选条件栏、关键指标汇总卡、月度趋势折线图、部门对比柱状图和导出按钮。'
  },
  {
    id: 'settings',
    archetype: '系统设置',
    label: '系统设置',
    prompt: '生成一个系统设置页：左侧分组菜单，右侧基础设置表单（开关、输入框、下拉选择）和底部保存按钮。'
  }
];

export const PROJECT_TYPE_OPTIONS: { value: StudioProjectType; label: string }[] = [
  { value: 'design', label: '设计' },
  { value: 'proto', label: '原型' },
  { value: 'whiteboard', label: '白板' }
];

/** 文案写入仅限文本承载节点；其余节点需转人工在属性面板修改 */
export const COPYWRITING_NODE_TYPES = new Set(['text', 'sticky', 'button', 'input', 'textarea']);

/** 工作台起点模式 → 默认 intent / targetType */
export function modeToIntent(mode: WorkbenchMode): GenerationIntent {
  return WORKBENCH_MODE_OPTIONS.find(item => item.value === mode)?.intent ?? 'EDIT_PAGE';
}

export function modeToTargetType(mode: WorkbenchMode): GenerationTargetType {
  return WORKBENCH_MODE_OPTIONS.find(item => item.value === mode)?.targetType ?? 'PAGE_PATCH';
}

export function modeFromIntent(intent: string | null | undefined): WorkbenchMode | null {
  if (intent === 'CREATE_PROJECT') return 'CREATE_PROJECT';
  if (intent === 'CREATE_PAGE') return 'CREATE_PAGE';
  if (intent === 'EDIT_PAGE' || intent === 'REPAIR') return 'EDIT_PAGE';
  return null;
}

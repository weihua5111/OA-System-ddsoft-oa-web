/**
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）
 * 页面级组合件 Block 模板（§1.1.1：图表卡 / 数据卡片 / 筛选栏 / 操作工具栏 / 表格页容器 /
 * 详情描述块 / 步骤页头）。
 *
 * 约束：
 *   1. 以 Block 模板提供、不重复造组件；节点全部使用既有合法 ComponentType（含 chart / B1 / B2 组件）；
 *   2. build(left, top) 返回可直接入页的完整 ComponentSchema 数组，id 每次新建；
 *   3. 元数据含 id/name/description/category/dependencies/defaultProps/ai(whenToUse/promptHint)，
 *      defaultProps 必须是纯可序列化数据（AI / 模板面板可消费）；
 *   4. 不改 templates/apply.ts / builders.ts / resolve.ts / pageTemplates.ts / uiPresets.ts 的既有行为。
 */

import { chartDefaultProps } from '../core/chart/presets';
import { nextId } from '../core/id';
import { b2UiDefaultProps, basicUiDefaultProps } from '../core/ui/meta';
import type { ComponentSchema, ComponentType } from '../types/schema';
import { makeButton, makeDivider, makeFrame, makeInput, makeTable, makeText } from './builders';

const TEXT_MAIN = '#111827';
const STROKE_SUBTLE = '#cbd5e1';

export type BlockTemplateCategory = 'chart' | 'data' | 'filter' | 'toolbar' | 'table' | 'detail' | 'steps';

export interface BlockTemplateAiMeta {
  /** 什么时候用这个 Block（供 AI prompt 与模板面板提示） */
  whenToUse: string;
  /** 生成提示（块级补充信息：依赖组件 + 默认尺寸/关键 props） */
  promptHint: string;
}

export interface BlockTemplate {
  id: string;
  name: string;
  description: string;
  category: BlockTemplateCategory;
  /** 依赖的组件类型列表（去重） */
  dependencies: ComponentType[];
  /** 块级默认 props（示例/覆盖值，纯可序列化数据） */
  defaultProps: Record<string, unknown>;
  /** 以左上角原点生成整块节点；id 每次新建 */
  build: (left: number, top: number) => ComponentSchema[];
  ai: BlockTemplateAiMeta;
}

interface BlockNodeOptions {
  style?: ComponentSchema['style'];
  props?: Record<string, unknown>;
  radius?: number;
}

/** 通用节点工厂：字段齐全、可序列化，id 带类型前缀 */
function makeBlockNode(
  type: ComponentType,
  name: string,
  left: number,
  top: number,
  width: number,
  height: number,
  options: BlockNodeOptions = {}
): ComponentSchema {
  return {
    id: nextId(type.slice(0, 2) || 'bk'),
    type,
    left,
    top,
    width,
    height,
    rotate: 0,
    name,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: options.style ?? {},
    radius: options.radius ?? 0,
    opacity: 1,
    props: options.props ?? {}
  };
}

function makeChartCard(x: number, y: number): ComponentSchema[] {
  const frame = makeFrame('图表卡', x, y, 480, 320, STROKE_SUBTLE);
  return [
    frame,
    makeText('访问趋势', x + 16, y + 14, 280, 16),
    makeBlockNode('chart', '访问趋势图', x + 16, y + 48, 448, 208, {
      radius: 6,
      style: {
        fill: { type: 'solid', color: '#ffffff', opacity: 1 },
        stroke: { color: '#e5e7eb', width: 1 },
        color: TEXT_MAIN,
        fontSize: 12
      },
      props: { ...chartDefaultProps('line'), title: '访问趋势' }
    }),
    makeBlockNode('statistic', '本月访问', x + 16, y + 264, 180, 44, {
      style: { color: TEXT_MAIN, fontSize: 14 },
      props: {
        ...basicUiDefaultProps('statistic'),
        label: '本月访问',
        value: '8,642',
        prefix: '',
        suffix: ''
      }
    })
  ];
}

function makeStatCard(x: number, y: number): ComponentSchema[] {
  const frame = makeFrame('数据卡片', x, y, 260, 120, STROKE_SUBTLE);
  return [
    frame,
    makeBlockNode('statistic', '数据卡片数值', x + 16, y + 20, 200, 56, {
      style: { color: TEXT_MAIN, fontSize: 14 },
      props: {
        ...basicUiDefaultProps('statistic'),
        label: '活跃用户',
        value: '12,480',
        prefix: '',
        suffix: ''
      }
    }),
    makeText('较上周 +8.2%', x + 16, y + 82, 200, 14, '#16a34a')
  ];
}

function makeFilterBar(x: number, y: number): ComponentSchema[] {
  const frame = makeFrame('筛选栏', x, y, 960, 72, STROKE_SUBTLE);
  return [
    frame,
    makeInput('请输入关键字', x + 16, y + 16, 220, 36, '关键字'),
    makeBlockNode('popselect', '状态筛选', x + 252, y + 16, 180, 36, {
      props: {
        ...b2UiDefaultProps('popselect'),
        triggerText: '全部状态',
        options: ['全部状态', '启用', '停用'],
        value: '全部状态'
      }
    }),
    makeBlockNode('dateRange', '日期范围', x + 448, y + 16, 280, 36, {
      props: {
        ...basicUiDefaultProps('dateRange'),
        start: '2026-12-01',
        end: '2026-12-31'
      }
    }),
    makeButton('查询', x + 744, y + 16, 92, 36, 'primary'),
    makeButton('重置', x + 848, y + 16, 92, 36, 'secondary')
  ];
}

function makeActionToolbar(x: number, y: number): ComponentSchema[] {
  const frame = makeFrame('操作工具栏', x, y, 720, 56, STROKE_SUBTLE);
  return [
    frame,
    makeText('数据列表', x + 16, y + 16, 220, 18),
    makeButton('新建', x + 440, y + 12, 84, 32, 'primary'),
    makeButton('导出', x + 536, y + 12, 84, 32, 'secondary'),
    makeBlockNode('dropdown', '更多操作', x + 632, y + 12, 80, 32, {
      style: { color: TEXT_MAIN, fontSize: 13 },
      props: {
        ...basicUiDefaultProps('dropdown'),
        triggerText: '更多操作',
        options: ['批量删除', '同步数据', '刷新']
      }
    })
  ];
}

function makeTablePage(x: number, y: number): ComponentSchema[] {
  const frame = makeFrame('表格页容器', x, y, 1120, 640, STROKE_SUBTLE);
  return [
    frame,
    makeBlockNode('pageHeader', '页头', x + 16, y + 16, 500, 64, {
      props: {
        ...basicUiDefaultProps('pageHeader'),
        title: '数据列表',
        subtitle: '共 128 条记录',
        showBack: false,
        extra: ''
      }
    }),
    makeInput('搜索名称', x + 584, y + 28, 240, 36),
    makeButton('新建', x + 1008, y + 28, 96, 36, 'primary'),
    makeTable(x + 16, y + 96, 1088, 456),
    makeBlockNode('pagination', '分页', x + 16, y + 580, 360, 40, {
      props: {
        ...basicUiDefaultProps('pagination'),
        page: 1,
        pageCount: 8
      }
    })
  ];
}

function makeDetailDescription(x: number, y: number): ComponentSchema[] {
  const frame = makeFrame('详情描述块', x, y, 760, 360, STROKE_SUBTLE);
  return [
    frame,
    makeBlockNode('pageHeader', '详情页头', x + 16, y + 16, 520, 64, {
      props: {
        ...basicUiDefaultProps('pageHeader'),
        title: '详情信息',
        subtitle: '基础资料与扩展信息',
        showBack: false,
        extra: ''
      }
    }),
    makeButton('编辑', x + 648, y + 24, 96, 36, 'secondary'),
    makeDivider(x + 16, y + 92, 728, 8),
    makeBlockNode('descriptions', '详情描述列表', x + 16, y + 112, 728, 200, {
      props: {
        ...basicUiDefaultProps('descriptions'),
        title: '基本信息',
        columns: 2,
        bordered: true,
        labelPlacement: 'left',
        items: [
          { label: '姓名', value: '张三' },
          { label: '部门', value: '研发部' },
          { label: '角色', value: '管理员' },
          { label: '状态', value: '启用' }
        ]
      }
    })
  ];
}

function makeStepsHeader(x: number, y: number): ComponentSchema[] {
  const frame = makeFrame('步骤页头', x, y, 960, 132, STROKE_SUBTLE);
  return [
    frame,
    makeText('创建申请', x + 16, y + 16, 320, 20),
    makeBlockNode('steps', '步骤条', x + 16, y + 64, 928, 48, {
      style: { color: TEXT_MAIN, fontSize: 13 },
      props: {
        items: ['填写信息', '确认订单', '完成'],
        current: 1,
        direction: 'horizontal'
      }
    })
  ];
}

export const BLOCK_TEMPLATES: readonly BlockTemplate[] = [
  {
    id: 'block-chart-card',
    name: '图表卡',
    description: '卡片容器 + 标题 + ECharts 图表 + 汇总统计数值',
    category: 'chart',
    dependencies: ['frame', 'text', 'chart', 'statistic'],
    defaultProps: {
      title: '访问趋势',
      chartType: 'line',
      statLabel: '本月访问',
      statValue: '8,642'
    },
    build: makeChartCard,
    ai: {
      whenToUse: '仪表盘/报表页需要同时展示趋势图表与汇总数值时使用。',
      promptHint:
        '480x320 卡片：frame + text + chart(chartType=line) + statistic；props 仅填各组件 propsSchema 字段，图表数据用默认示例。'
    }
  },
  {
    id: 'block-stat-card',
    name: '数据卡片',
    description: '指标数值卡：容器 + 统计数值 + 同比说明',
    category: 'data',
    dependencies: ['frame', 'statistic', 'text'],
    defaultProps: {
      label: '活跃用户',
      value: '12,480',
      trend: '较上周 +8.2%'
    },
    build: makeStatCard,
    ai: {
      whenToUse: '工作台/概览页需要展示单个关键指标（KPI）时使用，可并排多个。',
      promptHint: '260x120 卡片：frame + statistic + text；数值与说明文案按业务替换。'
    }
  },
  {
    id: 'block-filter-bar',
    name: '筛选栏',
    description: '关键字输入 + 状态下拉 + 日期范围 + 查询/重置按钮',
    category: 'filter',
    dependencies: ['frame', 'input', 'popselect', 'dateRange', 'button'],
    defaultProps: {
      keywordPlaceholder: '请输入关键字',
      statusOptions: ['全部状态', '启用', '停用'],
      start: '2026-12-01',
      end: '2026-12-31'
    },
    build: makeFilterBar,
    ai: {
      whenToUse: '列表页/表格页顶部需要按关键字、状态、日期等条件过滤数据时使用。',
      promptHint: '960x72 横条：frame + input + popselect(状态) + dateRange + 查询/重置 button；按业务增删筛选项。'
    }
  },
  {
    id: 'block-action-toolbar',
    name: '操作工具栏',
    description: '标题 + 主/次操作按钮 + 更多操作下拉',
    category: 'toolbar',
    dependencies: ['frame', 'text', 'button', 'dropdown'],
    defaultProps: {
      title: '数据列表',
      primaryText: '新建',
      secondaryText: '导出',
      moreOptions: ['批量删除', '同步数据', '刷新']
    },
    build: makeActionToolbar,
    ai: {
      whenToUse: '列表页/详情页需要在内容上方放置批量操作与主操作入口时使用。',
      promptHint: '720x56 工具栏：frame + text 标题 + button 主/次操作 + dropdown 更多操作。'
    }
  },
  {
    id: 'block-table-page',
    name: '表格页容器',
    description: '页头 + 搜索 + 新建 + 数据表格 + 分页',
    category: 'table',
    dependencies: ['frame', 'pageHeader', 'input', 'button', 'table', 'pagination'],
    defaultProps: {
      title: '数据列表',
      subtitle: '共 128 条记录',
      searchPlaceholder: '搜索名称',
      page: 1,
      pageCount: 8
    },
    build: makeTablePage,
    ai: {
      whenToUse: '需要生成完整列表页主体（页头、搜索、新增、表格、分页）时使用。',
      promptHint:
        '1120x640 容器：frame + pageHeader + input + button + table(cells 含表头与 3 行示例) + pagination；替换表头与单元格数据。'
    }
  },
  {
    id: 'block-detail-description',
    name: '详情描述块',
    description: '页头 + 编辑按钮 + 分割线 + 描述列表',
    category: 'detail',
    dependencies: ['frame', 'pageHeader', 'button', 'divider', 'descriptions'],
    defaultProps: {
      title: '详情信息',
      subtitle: '基础资料与扩展信息',
      actionText: '编辑',
      columns: 2
    },
    build: makeDetailDescription,
    ai: {
      whenToUse: '详情页需要按字段展示一条记录的属性（只读描述列表）时使用。',
      promptHint:
        '760x360 容器：frame + pageHeader + button(编辑) + divider + descriptions(columns=2)；items 按业务字段替换。'
    }
  },
  {
    id: 'block-steps-header',
    name: '步骤页头',
    description: '标题 + 步骤条（多步流程页头）',
    category: 'steps',
    dependencies: ['frame', 'text', 'steps'],
    defaultProps: {
      title: '创建申请',
      steps: ['填写信息', '确认订单', '完成'],
      current: 1
    },
    build: makeStepsHeader,
    ai: {
      whenToUse: '多步骤表单/审批流程页面需要展示当前进度与步骤导航时使用。',
      promptHint: '960x132 页头：frame + text 标题 + steps(items/current/direction)；按流程步骤替换 items 与 current。'
    }
  }
];

export function findBlockTemplate(id: string): BlockTemplate | undefined {
  return BLOCK_TEMPLATES.find(item => item.id === id);
}

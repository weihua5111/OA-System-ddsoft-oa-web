/**
 * 20261227（STUDIO-AI-05-WP1）
 * Block 模板库节点构建器（32 个新增 Block；另 7 个页面级组合 Block 直接复用 blocks.ts）。
 *
 * 约束：
 *   1. 节点全部使用已注册 ComponentType（types/schema.ts），不新增类型；
 *   2. build(left, top) 返回完整 ComponentSchema 数组：id 由 nextId 每次新建，字段齐全可序列化；
 *   3. 默认 props 复用 core/ui/meta、core/chart/presets 的组件默认值，保持与 Catalog / 面板一致；
 *   4. 不修改 blocks.ts / catalog.ts / builders.ts 等既有文件。
 */

import { chartDefaultProps } from '../core/chart/presets';
import { nextId } from '../core/id';
import { b2UiDefaultProps, basicUiDefaultProps } from '../core/ui/meta';
import type { ComponentSchema, ComponentType } from '../types/schema';
import {
  makeAvatar,
  makeButton,
  makeCard,
  makeDivider,
  makeFrame,
  makeInput,
  makeTable,
  makeTabs,
  makeText
} from './builders';

const TEXT_MAIN = '#111827';
const TEXT_MUTED = '#6b7280';
const TEXT_FAINT = '#9ca3af';
const ACCENT = '#2563eb';
const STROKE_SUBTLE = '#cbd5e1';

interface BlockNodeOptions {
  style?: ComponentSchema['style'];
  props?: Record<string, unknown>;
  radius?: number;
}

/** 通用节点工厂：字段齐全、可序列化，id 带类型前缀。 */
function blockNode(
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

function frame(title: string, left: number, top: number, width: number, height: number): ComponentSchema {
  return makeFrame(title, left, top, width, height, STROKE_SUBTLE);
}

function checkboxNode(
  name: string,
  text: string,
  left: number,
  top: number,
  width: number,
  height = 26
): ComponentSchema {
  return blockNode('checkbox', name, left, top, width, height, {
    style: { color: TEXT_MAIN, fontSize: 14 },
    props: { text, options: [text], checked: [false], direction: 'h', gap: 16 }
  });
}

function switchNode(name: string, checked: boolean, left: number, top: number): ComponentSchema {
  return blockNode('switch', name, left, top, 48, 26, {
    props: { checked, disabled: false, size: 'md' }
  });
}

function statNode(
  name: string,
  label: string,
  value: string,
  left: number,
  top: number,
  width: number,
  height: number
): ComponentSchema {
  return blockNode('statistic', name, left, top, width, height, {
    style: { color: TEXT_MAIN, fontSize: 14 },
    props: { ...basicUiDefaultProps('statistic'), label, value, prefix: '', suffix: '' }
  });
}

/* ==========================================================================
 * KPI / 指标
 * ========================================================================== */

/** KPI 卡组：标题 + 4 个统计数值卡横向排开。 */
export function buildKpiCardGroup(x: number, y: number): ComponentSchema[] {
  const out: ComponentSchema[] = [frame('KPI 卡组', x, y, 880, 156), makeText('核心指标', x + 16, y + 14, 200, 16)];
  const cards = [
    { label: '销售额', value: '¥128.6万' },
    { label: '订单数', value: '3,420' },
    { label: '活跃客户', value: '1,286' },
    { label: '完成率', value: '92%' }
  ];
  cards.forEach((card, i) => {
    out.push(statNode(`指标-${card.label}`, card.label, card.value, x + 16 + i * 216, y + 52, 200, 76));
  });
  return out;
}

/** 进度指标卡：标题 + 统计数值 + 进度条 + 差值说明。 */
export function buildKpiProgressCard(x: number, y: number): ComponentSchema[] {
  return [
    frame('进度指标卡', x, y, 320, 164),
    makeText('季度目标完成率', x + 16, y + 14, 240, 16),
    statNode('目标完成数值', '已完成', '72%', x + 16, y + 44, 140, 48),
    blockNode('progress', '目标进度条', x + 16, y + 104, 288, 18, {
      props: { value: 72, status: 'normal', showInfo: true, color: ACCENT }
    }),
    makeText('较目标还差 28%', x + 16, y + 132, 240, 12, TEXT_MUTED)
  ];
}

/** 指标排行榜：标题 + 榜单列表 + 更新时间。 */
export function buildKpiRanking(x: number, y: number): ComponentSchema[] {
  return [
    frame('指标排行榜', x, y, 360, 320),
    makeText('成交排行 TOP5', x + 16, y + 14, 240, 16),
    blockNode('list', '成交排行列表', x + 16, y + 48, 328, 232, {
      style: { color: TEXT_MAIN, fontSize: 13 },
      props: {
        ...basicUiDefaultProps('list'),
        title: '',
        items: [
          { title: '1. 华东区', description: '¥328,000' },
          { title: '2. 华南区', description: '¥286,000' },
          { title: '3. 华北区', description: '¥241,000' },
          { title: '4. 西南区', description: '¥198,000' },
          { title: '5. 东北区', description: '¥152,000' }
        ]
      }
    }),
    makeText('更新于 2026-12-27', x + 16, y + 292, 240, 12, TEXT_FAINT)
  ];
}

/* ==========================================================================
 * 筛选
 * ========================================================================== */

/** 高级筛选面板：关键字 + 状态 + 日期范围 + 金额上限 + 查询/重置/展开。 */
export function buildFilterAdvanced(x: number, y: number): ComponentSchema[] {
  return [
    frame('高级筛选面板', x, y, 960, 176),
    makeText('高级筛选', x + 16, y + 12, 120, 16),
    makeInput('请输入名称', x + 16, y + 44, 220, 36, '名称'),
    blockNode('popselect', '状态筛选', x + 252, y + 44, 180, 36, {
      props: {
        ...b2UiDefaultProps('popselect'),
        triggerText: '全部状态',
        options: ['全部状态', '启用', '停用'],
        value: '全部状态'
      }
    }),
    blockNode('dateRange', '创建时间范围', x + 448, y + 44, 280, 36, {
      props: {
        ...basicUiDefaultProps('dateRange'),
        start: '2026-12-01',
        end: '2026-12-31'
      }
    }),
    blockNode('inputNumber', '金额上限', x + 744, y + 44, 200, 36, {
      props: { ...basicUiDefaultProps('inputNumber'), value: 10000, placeholder: '金额上限' }
    }),
    makeButton('查询', x + 656, y + 116, 92, 36, 'primary'),
    makeButton('重置', x + 760, y + 116, 92, 36, 'secondary'),
    makeButton('展开', x + 864, y + 116, 80, 36, 'ghost')
  ];
}

/** 页签筛选条：状态页签 + 搜索框 + 筛选/导出按钮。 */
export function buildFilterTabs(x: number, y: number): ComponentSchema[] {
  return [
    frame('页签筛选条', x, y, 960, 112),
    makeTabs(['全部', '待处理', '进行中', '已完成'], x + 16, y + 12, 420, 40, 0),
    makeInput('搜索任务名称', x + 16, y + 62, 260, 36),
    makeButton('筛选', x + 288, y + 62, 84, 36, 'primary'),
    makeButton('导出', x + 384, y + 62, 84, 36, 'secondary')
  ];
}

/* ==========================================================================
 * 表格
 * ========================================================================== */

/** 批量操作表格：全选 + 已选计数 + 批量按钮 + 表格 + 分页。 */
export function buildTableBatch(x: number, y: number): ComponentSchema[] {
  return [
    frame('批量操作表格', x, y, 1080, 560),
    checkboxNode('全选', '全选', x + 16, y + 16, 120),
    makeText('已选 0 项', x + 140, y + 20, 120, 14, TEXT_MUTED),
    makeButton('批量删除', x + 760, y + 12, 92, 34, 'secondary'),
    makeButton('导出选中', x + 864, y + 12, 100, 34, 'secondary'),
    makeButton('新建', x + 976, y + 12, 88, 34, 'primary'),
    makeTable(x + 16, y + 64, 1048, 420),
    blockNode('pagination', '分页', x + 16, y + 500, 360, 40, {
      props: { ...basicUiDefaultProps('pagination'), page: 1, pageCount: 8 }
    })
  ];
}

/** 树形数据表格：页头 + 搜索 + 新增 + 左侧树 + 右侧表格 + 分页。 */
export function buildTableTree(x: number, y: number): ComponentSchema[] {
  return [
    frame('树形数据表格', x, y, 1080, 580),
    blockNode('pageHeader', '部门管理页头', x + 16, y + 16, 480, 64, {
      props: {
        ...basicUiDefaultProps('pageHeader'),
        title: '部门管理',
        subtitle: '共 24 个部门',
        showBack: false,
        extra: ''
      }
    }),
    makeInput('搜索部门', x + 640, y + 28, 240, 36),
    makeButton('新增部门', x + 896, y + 28, 120, 36, 'primary'),
    blockNode('tree', '部门树', x + 16, y + 96, 240, 400, {
      style: { color: TEXT_MAIN, fontSize: 14 },
      props: {
        treeData: [
          { label: '总公司', children: '研发中心/市场部/财务部' },
          { label: '研发中心' },
          { label: '市场部' },
          { label: '财务部' }
        ],
        expanded: [0]
      }
    }),
    makeTable(x + 272, y + 96, 792, 400),
    blockNode('pagination', '分页', x + 16, y + 516, 360, 40, {
      props: { ...basicUiDefaultProps('pagination'), page: 1, pageCount: 4 }
    })
  ];
}

/* ==========================================================================
 * 表单
 * ========================================================================== */

/** 表单分组卡片：分组标题 + 两列字段 + 分割线 + 提交/取消。 */
export function buildFormGroup(x: number, y: number): ComponentSchema[] {
  return [
    frame('表单分组卡片', x, y, 720, 272),
    makeText('基本信息', x + 24, y + 20, 240, 18),
    makeInput('请输入姓名', x + 24, y + 56, 320, 38, '姓名'),
    makeInput('请输入手机号', x + 376, y + 56, 320, 38, '手机号'),
    makeInput('请输入所属部门', x + 24, y + 112, 320, 38, '所属部门'),
    makeInput('请输入岗位', x + 376, y + 112, 320, 38, '岗位'),
    makeDivider(x + 24, y + 172, 672, 8),
    makeButton('提交', x + 472, y + 204, 100, 36, 'primary'),
    makeButton('取消', x + 588, y + 204, 100, 36, 'secondary')
  ];
}

/** 表单校验提示块：错误提示 + 两个字段 + 重新提交/返回。 */
export function buildFormValidation(x: number, y: number): ComponentSchema[] {
  return [
    frame('表单校验提示块', x, y, 560, 260),
    blockNode('alert', '校验错误提示', x + 16, y + 16, 528, 60, {
      props: {
        ...basicUiDefaultProps('alert'),
        type: 'error',
        title: '校验未通过',
        content: '请检查标红字段后重新提交',
        showIcon: true,
        closable: false,
        bordered: true
      }
    }),
    makeInput('请输入邮箱', x + 16, y + 92, 528, 38, '邮箱'),
    makeInput('请输入手机号', x + 16, y + 144, 528, 38, '手机号'),
    makeButton('重新提交', x + 332, y + 200, 100, 36, 'primary'),
    makeButton('返回', x + 444, y + 200, 100, 36, 'secondary')
  ];
}

/** 分步表单块：步骤条 + 当前步骤字段 + 上一步/下一步。 */
export function buildFormStepper(x: number, y: number): ComponentSchema[] {
  return [
    frame('分步表单块', x, y, 760, 340),
    blockNode('steps', '表单步骤条', x + 16, y + 16, 728, 56, {
      style: { color: TEXT_MAIN, fontSize: 13 },
      props: { items: ['填写基本信息', '确认提交信息', '完成'], current: 0, direction: 'horizontal' }
    }),
    makeText('步骤一：填写基本信息', x + 24, y + 88, 360, 18),
    makeInput('请输入项目名称', x + 24, y + 128, 340, 38, '项目名称'),
    makeInput('请输入负责人', x + 396, y + 128, 340, 38, '负责人'),
    makeInput('请输入联系电话', x + 24, y + 184, 340, 38, '联系电话'),
    makeDivider(x + 24, y + 244, 712, 8),
    makeButton('上一步', x + 536, y + 276, 96, 36, 'secondary'),
    makeButton('下一步', x + 644, y + 276, 96, 36, 'primary')
  ];
}

/* ==========================================================================
 * 详情
 * ========================================================================== */

/** 详情头部摘要卡：头像 + 姓名/角色 + 状态标签 + 返回/编辑。 */
export function buildDetailProfileHeader(x: number, y: number): ComponentSchema[] {
  const avatar = makeAvatar(x + 20, y + 28, 64);
  avatar.name = '详情头像';
  avatar.props = { src: '', text: '张', status: 'none' };
  return [
    frame('详情头部摘要卡', x, y, 760, 144),
    avatar,
    makeText('张三', x + 104, y + 24, 240, 20),
    makeText('研发部 · 高级前端工程师', x + 104, y + 58, 360, 14, TEXT_MUTED),
    blockNode('tag', '在职状态', x + 104, y + 88, 72, 26, {
      style: { fill: { type: 'solid', color: '#eff6ff', opacity: 1 }, color: ACCENT, fontSize: 12 },
      props: { text: '在职' }
    }),
    makeButton('返回', x + 528, y + 24, 92, 36, 'secondary'),
    makeButton('编辑', x + 632, y + 24, 100, 36, 'primary')
  ];
}

/** 详情多页签块：页签 + 描述列表 + 导出按钮。 */
export function buildDetailTabs(x: number, y: number): ComponentSchema[] {
  return [
    frame('详情多页签块', x, y, 760, 392),
    makeTabs(['基本信息', '扩展信息', '操作日志'], x + 16, y + 16, 420, 44, 0),
    makeButton('导出档案', x + 632, y + 20, 110, 36, 'secondary'),
    blockNode('descriptions', '详情描述列表', x + 16, y + 76, 728, 288, {
      props: {
        ...basicUiDefaultProps('descriptions'),
        title: '基本信息',
        columns: 2,
        items: [
          { label: '姓名', value: '张三' },
          { label: '部门', value: '研发部' },
          { label: '职位', value: '高级前端工程师' },
          { label: '状态', value: '在职' },
          { label: '入职日期', value: '2024-03-01' },
          { label: '工号', value: 'E1024' }
        ]
      }
    })
  ];
}

/* ==========================================================================
 * 审批
 * ========================================================================== */

/** 审批时间线：页头 + 审批流转时间线 + 审批信息描述。 */
export function buildApprovalTimeline(x: number, y: number): ComponentSchema[] {
  return [
    frame('审批时间线', x, y, 720, 440),
    blockNode('pageHeader', '审批详情页头', x + 16, y + 16, 480, 64, {
      props: {
        ...basicUiDefaultProps('pageHeader'),
        title: '审批详情',
        subtitle: '合同审批 · 单号 HT-20261227',
        showBack: false,
        extra: ''
      }
    }),
    blockNode('timeline', '审批流转时间线', x + 24, y + 100, 320, 304, {
      style: { color: TEXT_MAIN, fontSize: 13 },
      props: {
        items: [
          { time: '2026-12-27 09:10', title: '提交申请 · 张三' },
          { time: '2026-12-27 10:30', title: '部门审批通过 · 李四' },
          { time: '2026-12-27 14:00', title: '财务审批中 · 王五' }
        ]
      }
    }),
    blockNode('descriptions', '审批信息', x + 368, y + 100, 336, 200, {
      props: {
        ...basicUiDefaultProps('descriptions'),
        title: '审批信息',
        columns: 1,
        items: [
          { label: '申请人', value: '张三' },
          { label: '当前节点', value: '财务审批' },
          { label: '金额', value: '¥28,600' }
        ]
      }
    })
  ];
}

/** 审批操作栏：提示条 + 审批意见 + 同意/驳回/转交。 */
export function buildApprovalActions(x: number, y: number): ComponentSchema[] {
  return [
    frame('审批操作栏', x, y, 720, 268),
    blockNode('alert', '待审批提示', x + 16, y + 16, 688, 56, {
      props: {
        ...basicUiDefaultProps('alert'),
        type: 'info',
        title: '待你审批',
        content: '请填写审批意见后提交',
        showIcon: true,
        closable: false,
        bordered: true
      }
    }),
    blockNode('textarea', '审批意见', x + 16, y + 88, 688, 88, {
      style: { color: TEXT_MAIN, fontSize: 14 },
      props: { placeholder: '请输入审批意见' }
    }),
    makeButton('转交', x + 392, y + 200, 92, 36, 'ghost'),
    makeButton('同意', x + 496, y + 200, 92, 36, 'primary'),
    makeButton('驳回', x + 600, y + 200, 92, 36, 'secondary')
  ];
}

/* ==========================================================================
 * 日历
 * ========================================================================== */

/** 日历月视图块：标题 + 新建按钮 + 业务日历组件。 */
export function buildCalendarMonth(x: number, y: number): ComponentSchema[] {
  return [
    frame('日历月视图块', x, y, 960, 560),
    makeText('日程日历', x + 16, y + 12, 240, 18),
    makeButton('新建日程', x + 832, y + 10, 112, 34, 'primary'),
    blockNode('biz-calendar', '月历视图', x + 16, y + 56, 928, 480, {
      props: { config: { type: 'calendar' }, type: 'calendar' }
    })
  ];
}

/** 今日日程列表块：标题 + 日期选择 + 日程时间线 + 新建日程。 */
export function buildCalendarSchedule(x: number, y: number): ComponentSchema[] {
  return [
    frame('今日日程列表块', x, y, 380, 360),
    makeText('今日日程', x + 16, y + 14, 200, 18),
    blockNode('date', '日期选择', x + 16, y + 44, 200, 36, {
      style: { color: TEXT_MAIN, fontSize: 14 },
      props: { placeholder: '选择日期' }
    }),
    blockNode('timeline', '日程时间线', x + 16, y + 92, 348, 196, {
      style: { color: TEXT_MAIN, fontSize: 13 },
      props: {
        items: [
          { time: '10:00', title: '项目周会 · 3 号会议室' },
          { time: '14:00', title: '客户回访 · 线上会议' },
          { time: '16:30', title: '需求评审 · 5 号会议室' }
        ]
      }
    }),
    makeButton('新建日程', x + 16, y + 304, 120, 36, 'primary')
  ];
}

/* ==========================================================================
 * 看板 / 任务
 * ========================================================================== */

/** 任务看板块：标题 + 新建任务 + 三列看板（列内任务卡与优先级标签）。 */
export function buildKanbanBoard(x: number, y: number): ComponentSchema[] {
  const out: ComponentSchema[] = [
    frame('任务看板块', x, y, 1120, 540),
    makeText('项目看板', x + 16, y + 12, 240, 18),
    makeButton('新建任务', x + 976, y + 10, 128, 34, 'primary')
  ];
  const columns = [
    {
      title: '待处理',
      cards: [
        { title: '需求评审', tag: '高优先级', owner: '王五' },
        { title: '接口联调', tag: '中优先级', owner: '李四' }
      ]
    },
    {
      title: '进行中',
      cards: [
        { title: '页面开发', tag: '高优先级', owner: '赵六' },
        { title: '组件测试', tag: '中优先级', owner: '孙七' }
      ]
    },
    {
      title: '已完成',
      cards: [
        { title: '技术选型', tag: '中优先级', owner: '王五' },
        { title: '数据库设计', tag: '高优先级', owner: '李四' }
      ]
    }
  ];
  columns.forEach((col, ci) => {
    const cx = x + 16 + ci * 368;
    out.push(frame(`看板列-${col.title}`, cx, y + 56, 344, 464));
    out.push(makeText(col.title, cx + 16, y + 70, 200, 16));
    col.cards.forEach((card, k) => {
      const cardTop = y + 104 + k * 112;
      out.push(makeCard(card.title, `负责人：${card.owner}`, cx + 14, cardTop, 316, 92));
      out.push(
        blockNode('tag', `${card.title}优先级`, cx + 240, cardTop + 12, 78, 24, {
          style: { fill: { type: 'solid', color: '#eff6ff', opacity: 1 }, color: ACCENT, fontSize: 12 },
          props: { text: card.tag }
        })
      );
    });
  });
  return out;
}

/** 任务清单块：标题 + 任务列表 + 分页。 */
export function buildTaskList(x: number, y: number): ComponentSchema[] {
  return [
    frame('任务清单块', x, y, 760, 440),
    makeText('我的任务', x + 16, y + 14, 240, 18),
    blockNode('list', '任务列表', x + 16, y + 48, 728, 300, {
      style: { color: TEXT_MAIN, fontSize: 13 },
      props: {
        ...basicUiDefaultProps('list'),
        title: '',
        items: [
          { title: '完成需求评审', description: '负责人：王五 · 截止 2026-12-28' },
          { title: '接口联调', description: '负责人：李四 · 截止 2026-12-29' },
          { title: '页面开发', description: '负责人：赵六 · 截止 2026-12-30' },
          { title: '组件测试', description: '负责人：孙七 · 截止 2026-12-31' }
        ]
      }
    }),
    blockNode('pagination', '任务分页', x + 16, y + 360, 360, 40, {
      props: { ...basicUiDefaultProps('pagination'), page: 1, pageCount: 4 }
    })
  ];
}

/* ==========================================================================
 * 图表卡
 * ========================================================================== */

/** 柱状图分析卡：标题 + 柱状图 + 数据说明。 */
export function buildChartBarCard(x: number, y: number): ComponentSchema[] {
  return [
    frame('柱状图分析卡', x, y, 480, 340),
    makeText('月度销售', x + 16, y + 14, 240, 16),
    blockNode('chart', '月度销售柱状图', x + 16, y + 48, 448, 224, {
      radius: 6,
      style: {
        fill: { type: 'solid', color: '#ffffff', opacity: 1 },
        stroke: { color: '#e5e7eb', width: 1 },
        color: TEXT_MAIN,
        fontSize: 12
      },
      props: { ...chartDefaultProps('bar'), title: '月度销售' }
    }),
    makeText('数据来源：销售系统 · 每日同步', x + 16, y + 292, 360, 12, TEXT_FAINT)
  ];
}

/** 饼图占比卡：标题 + 饼图。 */
export function buildChartPieCard(x: number, y: number): ComponentSchema[] {
  return [
    frame('饼图占比卡', x, y, 420, 348),
    makeText('访问来源占比', x + 16, y + 14, 240, 16),
    blockNode('chart', '访问来源饼图', x + 16, y + 48, 388, 260, {
      radius: 6,
      style: {
        fill: { type: 'solid', color: '#ffffff', opacity: 1 },
        stroke: { color: '#e5e7eb', width: 1 },
        color: TEXT_MAIN,
        fontSize: 12
      },
      props: { ...chartDefaultProps('pie'), title: '访问来源占比' }
    })
  ];
}

/* ==========================================================================
 * 登录 / 注册
 * ========================================================================== */

/** 登录卡片块：欢迎语 + 账号/密码 + 记住我 + 登录 + 忘记密码。 */
export function buildLoginCard(x: number, y: number): ComponentSchema[] {
  return [
    frame('登录卡片块', x, y, 400, 460),
    makeText('欢迎回来', x + 40, y + 40, 320, 24),
    makeText('请登录以继续使用系统', x + 40, y + 78, 320, 14, TEXT_MUTED),
    makeInput('请输入账号', x + 40, y + 124, 320, 38, '账号'),
    makeInput('请输入密码', x + 40, y + 184, 320, 38, '密码'),
    checkboxNode('记住我', '记住我', x + 40, y + 238, 180),
    makeButton('登录', x + 40, y + 282, 320, 40, 'primary'),
    makeButton('忘记密码？', x + 40, y + 338, 140, 32, 'ghost'),
    makeDivider(x + 40, y + 386, 320, 8),
    makeText('还没有账号？立即注册', x + 40, y + 408, 320, 13, ACCENT)
  ];
}

/** 注册卡片块：5 个字段 + 验证码 + 协议勾选 + 注册/去登录。 */
export function buildRegisterCard(x: number, y: number): ComponentSchema[] {
  return [
    frame('注册卡片块', x, y, 420, 572),
    makeText('创建账号', x + 40, y + 36, 320, 24),
    makeText('填写以下信息完成注册', x + 40, y + 74, 320, 14, TEXT_MUTED),
    makeInput('请输入用户名', x + 40, y + 116, 340, 38, '用户名'),
    makeInput('请输入手机号', x + 40, y + 170, 340, 38, '手机号'),
    blockNode('inputOtp', '短信验证码', x + 40, y + 224, 240, 44, {
      props: { ...b2UiDefaultProps('inputOtp') }
    }),
    makeButton('获取验证码', x + 292, y + 228, 116, 36, 'secondary'),
    makeInput('请输入密码', x + 40, y + 288, 340, 38, '密码'),
    makeInput('请再次输入密码', x + 40, y + 342, 340, 38, '确认密码'),
    checkboxNode('注册协议', '我已阅读并同意《用户协议》', x + 40, y + 396, 340),
    makeButton('注册', x + 40, y + 440, 340, 40, 'primary'),
    makeButton('已有账号？去登录', x + 40, y + 496, 180, 32, 'ghost')
  ];
}

/** 扫码登录块：标题 + 二维码 + 提示 + 刷新按钮。 */
export function buildAuthQrcode(x: number, y: number): ComponentSchema[] {
  return [
    frame('扫码登录块', x, y, 360, 400),
    makeText('扫码登录', x + 24, y + 24, 312, 20),
    blockNode('qrcode', '登录二维码', x + 80, y + 68, 200, 200, {
      style: {
        fill: { type: 'solid', color: '#ffffff', opacity: 1 },
        stroke: { color: '#9ca3af', width: 1 }
      },
      props: { ...b2UiDefaultProps('qrcode'), value: 'https://oa.example.com/studio/login', size: 200 }
    }),
    makeText('请使用企业微信扫码登录', x + 24, y + 284, 312, 14, TEXT_MUTED),
    makeButton('刷新二维码', x + 24, y + 324, 312, 36, 'secondary')
  ];
}

/* ==========================================================================
 * 个人中心
 * ========================================================================== */

/** 个人中心头部卡：头像 + 姓名/部门 + 简介 + 编辑资料。 */
export function buildProfileHeader(x: number, y: number): ComponentSchema[] {
  const avatar = makeAvatar(x + 20, y + 32, 64);
  avatar.name = '个人头像';
  avatar.props = { src: '', text: '张', status: 'none' };
  return [
    frame('个人中心头部卡', x, y, 760, 156),
    avatar,
    makeText('张三', x + 104, y + 28, 240, 20),
    makeText('产品研发部 · 产品经理', x + 104, y + 62, 320, 14, TEXT_MUTED),
    makeText('专注企业数字化与协同办公产品设计。', x + 104, y + 94, 440, 13, TEXT_FAINT),
    makeButton('编辑资料', x + 628, y + 32, 108, 36, 'primary')
  ];
}

/** 个人资料信息块：标题 + 描述列表（2 列）+ 编辑资料。 */
export function buildProfileInfo(x: number, y: number): ComponentSchema[] {
  return [
    frame('个人资料信息块', x, y, 760, 360),
    makeText('个人资料', x + 16, y + 16, 240, 18),
    blockNode('descriptions', '个人资料描述列表', x + 16, y + 52, 728, 220, {
      props: {
        ...basicUiDefaultProps('descriptions'),
        title: '',
        columns: 2,
        items: [
          { label: '手机号', value: '138****8000' },
          { label: '邮箱', value: 'zhangsan@example.com' },
          { label: '部门', value: '产品研发部' },
          { label: '职位', value: '产品经理' },
          { label: '工号', value: 'E1024' },
          { label: '入职日期', value: '2024-03-01' }
        ]
      }
    }),
    makeButton('编辑资料', x + 632, y + 300, 112, 36, 'primary')
  ];
}

/* ==========================================================================
 * 设置
 * ========================================================================== */

/** 设置分组块：分组标题 + 三行开关 + 分割线 + 保存。 */
export function buildSettingsSection(x: number, y: number): ComponentSchema[] {
  const out: ComponentSchema[] = [frame('设置分组块', x, y, 720, 340), makeText('通知设置', x + 24, y + 20, 240, 18)];
  const rows = [
    { label: '邮件通知', checked: true },
    { label: '短信通知', checked: false },
    { label: '系统消息', checked: true }
  ];
  rows.forEach((row, i) => {
    const ry = y + 64 + i * 56;
    out.push(makeText(row.label, x + 24, ry + 6, 300, 14));
    out.push(switchNode(`${row.label}开关`, row.checked, x + 648, ry));
  });
  out.push(makeDivider(x + 24, y + 240, 672, 8));
  out.push(makeButton('保存', x + 568, y + 276, 112, 36, 'primary'));
  return out;
}

/** 安全设置块：标题 + 安全项列表 + 两步验证开关 + 保存设置。 */
export function buildSettingsSecurity(x: number, y: number): ComponentSchema[] {
  return [
    frame('安全设置块', x, y, 720, 332),
    makeText('安全设置', x + 24, y + 20, 240, 18),
    blockNode('list', '安全设置列表', x + 24, y + 56, 672, 148, {
      style: { color: TEXT_MAIN, fontSize: 13 },
      props: {
        ...basicUiDefaultProps('list'),
        title: '',
        items: [
          { title: '登录密码', description: '建议每 90 天更新一次' },
          { title: '绑定手机', description: '已绑定 138****8000' },
          { title: '登录设备管理', description: '最近登录：Chrome · Windows' }
        ]
      }
    }),
    makeText('两步验证', x + 24, y + 224, 200, 14),
    switchNode('两步验证开关', true, x + 648, y + 222),
    makeButton('保存设置', x + 552, y + 272, 144, 36, 'primary')
  ];
}

/* ==========================================================================
 * 空态 / 结果 / 骨架
 * ========================================================================== */

/** 空状态块：空状态插图 + 新建按钮。 */
export function buildEmptyState(x: number, y: number): ComponentSchema[] {
  return [
    frame('空状态块', x, y, 480, 296),
    blockNode('empty', '空状态', x + 16, y + 24, 448, 160, {
      props: { ...basicUiDefaultProps('empty'), description: '暂无数据' }
    }),
    makeButton('新建记录', x + 176, y + 212, 128, 36, 'primary')
  ];
}

/** 错误结果块：错误结果页 + 重试/返回首页。 */
export function buildErrorResult(x: number, y: number): ComponentSchema[] {
  return [
    frame('错误结果块', x, y, 560, 348),
    blockNode('result', '错误结果', x + 16, y + 24, 528, 200, {
      props: {
        ...basicUiDefaultProps('result'),
        status: 'error',
        title: '页面出错',
        description: '请稍后重试，或联系系统管理员'
      }
    }),
    makeButton('重试', x + 172, y + 260, 100, 36, 'primary'),
    makeButton('返回首页', x + 288, y + 260, 100, 36, 'secondary')
  ];
}

/** 加载骨架块：骨架屏 + 加载文案。 */
export function buildLoadingSkeleton(x: number, y: number): ComponentSchema[] {
  return [
    frame('加载骨架块', x, y, 520, 248),
    blockNode('skeleton', '加载骨架', x + 16, y + 16, 488, 160, {
      props: { ...basicUiDefaultProps('skeleton'), text: true, count: 4 }
    }),
    makeText('加载中…', x + 16, y + 196, 200, 14, TEXT_MUTED)
  ];
}

/* ==========================================================================
 * 其他（公告 / 页头）
 * ========================================================================== */

/** 公告通知条：信息提示 + 查看详情按钮。 */
export function buildNoticeBanner(x: number, y: number): ComponentSchema[] {
  return [
    frame('公告通知条', x, y, 760, 76),
    blockNode('alert', '公告提示', x + 16, y + 12, 596, 52, {
      props: {
        ...basicUiDefaultProps('alert'),
        type: 'info',
        title: '系统通知',
        content: '今晚 22:00 进行例行维护，预计耗时 30 分钟',
        showIcon: true,
        closable: false,
        bordered: true
      }
    }),
    makeButton('查看详情', x + 628, y + 20, 116, 36, 'secondary')
  ];
}

/** 面包屑页头块：面包屑 + 页头 + 新建按钮。 */
export function buildBreadcrumbHeader(x: number, y: number): ComponentSchema[] {
  return [
    frame('面包屑页头块', x, y, 760, 120),
    blockNode('breadcrumb', '面包屑导航', x + 16, y + 12, 320, 32, {
      style: { color: TEXT_MUTED, fontSize: 13 },
      props: { ...basicUiDefaultProps('breadcrumb'), items: ['首页', '系统管理', '用户管理'], separator: '/' }
    }),
    blockNode('pageHeader', '页面页头', x + 16, y + 48, 520, 64, {
      props: {
        ...basicUiDefaultProps('pageHeader'),
        title: '用户管理',
        subtitle: '管理组织成员与角色权限',
        showBack: false,
        extra: ''
      }
    }),
    makeButton('新建用户', x + 624, y + 60, 120, 36, 'primary')
  ];
}

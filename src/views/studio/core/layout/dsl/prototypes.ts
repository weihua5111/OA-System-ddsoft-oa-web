/**
 * STUDIO-AI-04-WP1：12 类页面原型骨架（布局 DSL 预设）。
 *
 * 原型清单口径对齐规划文档 §3.1：
 *   1. 登录/注册页          2. 门户首页/工作台       3. 数据仪表盘        4. 列表管理页（CRUD）
 *   5. 树表/层级管理        6. 详情页               7. 新建/编辑表单      8. 审批/流程页
 *   9. 日历/排班/会议      10. 看板/任务板          11. 报表/统计分析    12. 系统设置/个人中心
 *
 * 全部由内置 block（PageShell / Header / FilterBar / FormGrid / StatsRow / TwoColumn 等）与
 * 合法叶子节点（text/button/image/table/chart/input/select/date/switch/checkbox/steps/timeline/
 * tree/tag/avatar/tabs + biz-calendar widget）组合，不依赖任何不存在或不可生成的组件类型；
 * 每个 build() 返回的 DslNode 可直接 compileDsl → ComponentSchema[] → UI Document v2。
 *
 * 20261227-chenweihua
 */

import { FilterBar, FormGrid, Header, PageShell, StatsRow, TabsSection, TwoColumn } from './blocks';
import type { ChartType } from './components';
import type { DslCardNode, DslLeafNode, DslNode, DslPageNode } from './types';

function txt(text: string, extra: Partial<DslLeafNode> = {}): DslLeafNode {
  return { type: 'text', text, ...extra };
}

function btn(text: string, extra: Partial<DslLeafNode> = {}): DslLeafNode {
  return { type: 'button', text, ...extra };
}

function inputField(label: string, placeholder: string, extra: Partial<DslLeafNode> = {}): DslLeafNode {
  return { type: 'input', props: { label, placeholder }, ...extra };
}

function selectField(label: string, placeholder: string, extra: Partial<DslLeafNode> = {}): DslLeafNode {
  return { type: 'select', props: { label, placeholder }, ...extra };
}

function dateField(placeholder: string, extra: Partial<DslLeafNode> = {}): DslLeafNode {
  return { type: 'date', props: { placeholder }, ...extra };
}

function textareaField(label: string, placeholder: string, extra: Partial<DslLeafNode> = {}): DslLeafNode {
  return { type: 'textarea', props: { label, placeholder }, ...extra };
}

function tableLeaf(cells: string[][], extra: Partial<DslLeafNode> = {}): DslLeafNode {
  return { type: 'table', cells, ...extra };
}

function chartLeaf(chartType: ChartType, title: string, extra: Partial<DslLeafNode> = {}): DslLeafNode {
  return { type: 'chart', props: { chartType, title }, ...extra };
}

/** 1. 登录/注册页：左侧品牌插画 + 右侧账号密码/验证码/记住密码/登录按钮 */
export function buildLoginPrototype(): DslPageNode {
  return PageShell({
    name: '登录/注册页',
    padding: 0,
    gap: 0,
    children: [
      {
        type: 'row',
        name: '登录主体',
        gap: 48,
        primary: 'center',
        cross: 'center',
        height: 900,
        children: [
          {
            type: 'stack',
            name: '品牌区',
            width: 420,
            gap: 16,
            children: [
              txt('企业 OA 协同平台', {
                name: '品牌标题',
                height: 40,
                style: { fontSize: 28, fontWeight: 600, color: '#111827' }
              }),
              txt('高效协同 · 安全可信 · 移动办公', { name: '品牌标语', style: { fontSize: 14, color: '#6b7280' } }),
              { type: 'image', name: '品牌插画', width: 420, height: 260, props: { alt: '品牌插画', fit: 'cover' } }
            ]
          },
          {
            type: 'card',
            name: '登录卡片',
            title: '欢迎登录',
            desc: '请输入账号信息',
            width: 400,
            padding: 20,
            gap: 12,
            children: [
              inputField('账号', '请输入账号'),
              inputField('密码', '请输入密码'),
              {
                type: 'row',
                name: '验证码行',
                gap: 12,
                cross: 'center',
                children: [
                  inputField('验证码', '请输入验证码', { grow: true }),
                  { type: 'image', name: '验证码图片', width: 100, height: 38, props: { alt: '验证码', fit: 'cover' } }
                ]
              },
              {
                type: 'checkbox',
                name: '记住密码',
                props: { text: '记住密码', options: ['记住密码'], checked: [true], direction: 'h', gap: 8 }
              },
              btn('登录', { name: '登录按钮', grow: true }),
              {
                type: 'row',
                name: '辅助链接',
                gap: 16,
                primary: 'center',
                cross: 'center',
                children: [
                  txt('忘记密码？', { name: '忘记密码', width: 80, style: { fontSize: 14, color: '#6b7280' } }),
                  txt('注册账号', { name: '注册账号', width: 64, style: { fontSize: 14, color: '#2563eb' } })
                ]
              }
            ]
          }
        ]
      }
    ]
  });
}

/** 2. 门户首页/工作台：顶部问候 + 4 张统计卡 + 待办列表 + 快捷入口 + 通知公告 */
export function buildWorkbenchPrototype(): DslPageNode {
  return PageShell({
    name: '门户首页/工作台',
    children: [
      Header({ title: '下午好，欢迎回来', subtitle: '2026-12-27 星期日 · 待办 6 项' }),
      StatsRow({
        items: [
          { label: '今日待办', value: '6' },
          { label: '我的发起', value: '18' },
          { label: '待我审批', value: '4' },
          { label: '本月完成', value: '32' }
        ]
      }),
      TwoColumn({
        ratio: 0.68,
        left: {
          type: 'stack',
          name: '主区',
          gap: 16,
          children: [
            {
              type: 'card',
              name: '待办任务卡片',
              title: '待办任务',
              children: [
                tableLeaf(
                  [
                    ['事项', '类型', '截止时间', '状态'],
                    ['采购申请审批', '审批', '今天 18:00', '待处理'],
                    ['月度报销单', '财务', '明天 12:00', '处理中'],
                    ['合同用印申请', '行政', '12-29', '待处理'],
                    ['员工入职登记', '人事', '12-30', '已读']
                  ],
                  { height: 220, props: { header: true, colWidths: [0.32, 0.18, 0.28, 0.22] } }
                )
              ]
            },
            {
              type: 'card',
              name: '快捷入口卡片',
              title: '快捷入口',
              children: [
                {
                  type: 'grid',
                  name: '快捷入口网格',
                  columns: 4,
                  gap: 12,
                  children: [btn('发起审批'), btn('请假申请'), btn('报销申请'), btn('会议室预约')]
                }
              ]
            }
          ]
        },
        right: {
          type: 'stack',
          name: '侧栏',
          gap: 16,
          children: [
            {
              type: 'card',
              name: '通知公告卡片',
              title: '通知公告',
              children: [
                {
                  type: 'timeline',
                  name: '公告列表',
                  height: 200,
                  props: {
                    items: [
                      { time: '09:00', title: '关于元旦放假安排的通知' },
                      { time: '11:30', title: '四季度绩效考核启动' },
                      { time: '18:00', title: '办公区网络升级公告' }
                    ]
                  }
                }
              ]
            },
            {
              type: 'card',
              name: '今日日程卡片',
              title: '今日日程',
              children: [
                {
                  type: 'stack',
                  name: '日程列表',
                  gap: 8,
                  children: [
                    txt('10:00 项目周会 · 3 号会议室'),
                    txt('14:00 客户回访 · 线上会议'),
                    txt('16:30 需求评审 · 5 号会议室')
                  ]
                }
              ]
            }
          ]
        }
      })
    ]
  });
}

/** 3. 数据仪表盘：筛选 + 4 个 KPI + 折线/饼图 + Top10 表格 */
export function buildDashboardPrototype(): DslPageNode {
  return PageShell({
    name: '数据仪表盘',
    children: [
      Header({ title: '销售数据仪表盘', subtitle: '数据更新时间 2026-12-27 09:00' }),
      FilterBar({
        fields: [
          selectField('时间范围', '请选择时间范围', { width: 180 }),
          inputField('销售区域', '请输入销售区域', { width: 220 })
        ]
      }),
      StatsRow({
        items: [
          { label: '销售额', value: '¥1,268,000' },
          { label: '订单数', value: '3,420' },
          { label: '客单价', value: '¥370' },
          { label: '同比增长', value: '+12.5%' }
        ]
      }),
      {
        type: 'grid',
        name: '图表区',
        columns: 2,
        gap: 16,
        children: [
          {
            type: 'card',
            name: '趋势卡片',
            title: '销售趋势',
            children: [chartLeaf('line', '月度销售趋势', { name: '销售趋势图', height: 280 })]
          },
          {
            type: 'card',
            name: '占比卡片',
            title: '品类占比',
            children: [chartLeaf('pie', '品类销售占比', { name: '品类占比图', height: 280 })]
          }
        ]
      },
      {
        type: 'card',
        name: 'TOP10 卡片',
        title: 'Top10 销售明细',
        children: [
          tableLeaf(
            [
              ['排名', '客户名称', '销售额', '订单数'],
              ['1', '华东制造', '¥128,000', '320'],
              ['2', '北方能源', '¥96,000', '210'],
              ['3', '南方科技', '¥88,500', '180'],
              ['4', '西部物流', '¥76,200', '150']
            ],
            { height: 200, props: { header: true, colWidths: [0.12, 0.4, 0.28, 0.2] } }
          )
        ]
      }
    ]
  });
}

/** 4. 列表管理页（CRUD）：查询区 + 表格（状态标签/操作列）+ 分页 + 批量操作 */
export function buildCrudListPrototype(): DslPageNode {
  return PageShell({
    name: '列表管理页（CRUD）',
    children: [
      Header({
        title: '订单管理',
        actions: [btn('新建订单', { name: '新建订单按钮' })]
      }),
      FilterBar({
        fields: [
          inputField('关键字', '订单号 / 客户名称', { width: 240 }),
          selectField('订单状态', '请选择订单状态', { width: 180 }),
          dateField('下单日期')
        ]
      }),
      {
        type: 'row',
        name: '批量操作行',
        gap: 12,
        cross: 'center',
        children: [
          btn('批量导出', { props: { text: '批量导出', tone: 'default', size: 'md' } }),
          btn('批量删除', { props: { text: '批量删除', tone: 'default', size: 'md' } }),
          txt('已选 2 项', { name: '已选提示', grow: true, style: { fontSize: 12, color: '#6b7280' } })
        ]
      },
      {
        type: 'card',
        name: '订单表格卡片',
        title: '订单列表',
        gap: 12,
        children: [
          tableLeaf(
            [
              ['订单号', '客户名称', '金额', '状态', '操作'],
              ['SO-20261227-001', '华东制造', '¥12,800', '已发货', '查看 / 编辑'],
              ['SO-20261226-018', '北方能源', '¥8,600', '待发货', '查看 / 编辑'],
              ['SO-20261226-009', '南方科技', '¥23,400', '已完成', '查看'],
              ['SO-20261225-032', '西部物流', '¥5,200', '已取消', '查看']
            ],
            { height: 320, props: { header: true, colWidths: [0.24, 0.24, 0.14, 0.14, 0.24] } }
          ),
          {
            type: 'row',
            name: '分页行',
            gap: 12,
            cross: 'center',
            children: [
              txt('共 128 条记录', { name: '总数', grow: true, style: { fontSize: 12, color: '#6b7280' } }),
              btn('上一页', { props: { text: '上一页', tone: 'default', size: 'md' } }),
              txt('1 / 13', { name: '页码' }),
              btn('下一页', { props: { text: '下一页', tone: 'default', size: 'md' } })
            ]
          }
        ]
      }
    ]
  });
}

/** 5. 树表/层级管理：左侧部门树 + 右侧搜索与表格 */
export function buildTreeTablePrototype(): DslPageNode {
  return PageShell({
    name: '树表/层级管理',
    children: [
      Header({ title: '部门管理', actions: [btn('新增部门', { name: '新增部门按钮' })] }),
      TwoColumn({
        ratio: 0.24,
        left: {
          type: 'card',
          name: '组织架构卡片',
          title: '组织架构',
          children: [
            {
              type: 'stack',
              name: '树搜索区',
              gap: 12,
              children: [
                inputField('部门名称', '搜索部门'),
                {
                  type: 'tree',
                  name: '部门树',
                  height: 420,
                  props: {
                    treeData: [
                      { label: '总部', children: '' },
                      { label: '研发中心', children: '' },
                      { label: '财务部', children: '' },
                      { label: '人力资源部', children: '' }
                    ],
                    expanded: [0]
                  }
                }
              ]
            }
          ]
        },
        right: {
          type: 'stack',
          name: '部门表格区',
          gap: 16,
          children: [
            {
              type: 'row',
              name: '部门搜索行',
              gap: 12,
              cross: 'center',
              children: [
                inputField('关键字', '请输入部门名称', { grow: true }),
                btn('查询'),
                btn('重置', { props: { text: '重置', tone: 'default', size: 'md' } })
              ]
            },
            {
              type: 'card',
              name: '部门列表卡片',
              title: '部门列表',
              children: [
                tableLeaf(
                  [
                    ['部门名称', '负责人', '人数', '操作'],
                    ['研发中心', '王经理', '48', '编辑 / 删除'],
                    ['产品部', '李经理', '16', '编辑 / 删除'],
                    ['财务部', '赵经理', '8', '编辑 / 删除'],
                    ['人力资源部', '钱经理', '6', '编辑 / 删除']
                  ],
                  { height: 430, props: { header: true, colWidths: [0.32, 0.22, 0.16, 0.3] } }
                )
              ]
            }
          ]
        }
      })
    ]
  });
}

/** 6. 详情页：基本信息描述 + 联系人表格 + 跟进记录时间线 + 操作按钮 */
export function buildDetailPrototype(): DslPageNode {
  return PageShell({
    name: '详情页',
    children: [
      Header({
        title: '客户详情',
        actions: [
          btn('编辑', { name: '编辑按钮' }),
          btn('返回', { name: '返回按钮', props: { text: '返回', tone: 'default', size: 'md' } })
        ]
      }),
      {
        type: 'grid',
        name: '概览栅格',
        columns: 2,
        gap: 16,
        children: [
          {
            type: 'card',
            name: '基本信息卡片',
            title: '基本信息',
            children: [
              {
                type: 'grid',
                name: '基本信息栅格',
                columns: 2,
                gap: 12,
                children: [
                  txt('客户名称：华东制造'),
                  txt('联系人：李经理'),
                  txt('联系电话：138****0000'),
                  txt('所属行业：制造业'),
                  txt('客户等级：A 级'),
                  txt('创建时间：2026-10-12')
                ]
              }
            ]
          },
          {
            type: 'card',
            name: '跟进概况卡片',
            title: '跟进概况',
            children: [
              {
                type: 'timeline',
                name: '跟进概况时间线',
                height: 120,
                props: {
                  items: [
                    { time: '2026-10-12', title: '首次拜访' },
                    { time: '2026-11-03', title: '方案确认' },
                    { time: '2026-12-20', title: '合同签署' }
                  ]
                }
              }
            ]
          }
        ]
      },
      {
        type: 'card',
        name: '联系人卡片',
        title: '联系人',
        children: [
          tableLeaf(
            [
              ['姓名', '职务', '电话', '邮箱'],
              ['李经理', '采购总监', '138****0000', 'li@example.com'],
              ['周主管', '设备主管', '139****1111', 'zhou@example.com']
            ],
            { height: 200, props: { header: true, colWidths: [0.2, 0.24, 0.26, 0.3] } }
          )
        ]
      },
      {
        type: 'card',
        name: '跟进记录卡片',
        title: '跟进记录',
        children: [
          {
            type: 'timeline',
            name: '跟进记录时间线',
            height: 140,
            props: {
              items: [
                { time: '2026-12-20', title: '合同签署完成' },
                { time: '2026-11-03', title: '技术方案确认' },
                { time: '2026-10-12', title: '首次拜访客户' }
              ]
            }
          }
        ]
      },
      {
        type: 'row',
        name: '详情操作行',
        gap: 12,
        cross: 'center',
        children: [btn('添加联系人'), btn('新建跟进', { props: { text: '新建跟进', tone: 'default', size: 'md' } })]
      }
    ]
  });
}

/** 7. 新建/编辑表单：3 分组 + 必填校验 + 条件字段（开关控制试用期） */
export function buildFormPrototype(): DslPageNode {
  return PageShell({
    name: '新建/编辑表单',
    children: [
      Header({ title: '员工入职登记表', showAvatar: false }),
      {
        type: 'card',
        name: '基本信息分组',
        title: '一、基本信息',
        children: [
          FormGrid({
            name: '基本信息表单',
            fields: [
              inputField('姓名', '请输入姓名（必填）'),
              inputField('手机号', '请输入手机号（必填）'),
              selectField('部门', '请选择部门'),
              dateField('选择入职日期'),
              inputField('岗位', '请输入岗位'),
              selectField('用工性质', '请选择用工性质')
            ]
          })
        ]
      },
      {
        type: 'card',
        name: '合同与试用分组',
        title: '二、合同与试用期',
        children: [
          FormGrid({
            name: '试用期表单',
            fields: [
              {
                type: 'switch',
                name: '是否有试用期',
                grow: true,
                props: { checked: true, disabled: false, size: 'md' }
              },
              dateField('试用期开始日期'),
              inputField('试用期时长', '如 3 个月'),
              textareaField('备注', '请输入备注')
            ]
          })
        ]
      },
      {
        type: 'card',
        name: '紧急联系人分组',
        title: '三、紧急联系人',
        children: [
          FormGrid({
            name: '紧急联系人表单',
            fields: [
              inputField('姓名', '请输入紧急联系人姓名'),
              inputField('关系', '如 配偶 / 父母'),
              inputField('联系电话', '请输入联系电话'),
              textareaField('联系地址', '请输入联系地址', { height: 72 })
            ]
          })
        ]
      },
      {
        type: 'row',
        name: '表单操作行',
        gap: 12,
        primary: 'end',
        cross: 'center',
        children: [
          btn('取消', { props: { text: '取消', tone: 'default', size: 'md' } }),
          btn('提交', { name: '提交按钮' })
        ]
      }
    ]
  });
}

/** 8. 审批/流程页：流程步骤条 + 只读表单 + 审批意见 + 同意/驳回按钮 */
export function buildApprovalPrototype(): DslPageNode {
  return PageShell({
    name: '审批/流程页',
    children: [
      Header({
        title: '请假审批',
        actions: [{ type: 'tag', name: '审批状态', text: '审批中' }]
      }),
      {
        type: 'card',
        name: '流程进度卡片',
        title: '流程进度',
        children: [
          {
            type: 'steps',
            name: '审批步骤条',
            props: { current: 2, items: ['提交申请', '部门审批', '人事审批', '完成'], direction: 'horizontal' }
          }
        ]
      },
      {
        type: 'grid',
        name: '审批内容栅格',
        columns: 2,
        gap: 16,
        children: [
          {
            type: 'card',
            name: '申请信息卡片',
            title: '申请信息',
            children: [
              {
                type: 'stack',
                name: '申请信息表单',
                gap: 12,
                children: [
                  { type: 'input', name: '申请人', props: { label: '申请人', value: '张三', disabled: true } },
                  { type: 'input', name: '请假类型', props: { label: '请假类型', value: '年假', disabled: true } },
                  {
                    type: 'date',
                    name: '开始日期',
                    props: { placeholder: '开始日期', value: '2026-12-28', disabled: true }
                  },
                  {
                    type: 'textarea',
                    name: '请假事由',
                    props: { label: '请假事由', value: '家中有事需处理', disabled: true },
                    height: 96
                  }
                ]
              }
            ]
          },
          {
            type: 'card',
            name: '审批意见卡片',
            title: '审批意见',
            children: [
              {
                type: 'stack',
                name: '审批意见表单',
                gap: 12,
                children: [
                  {
                    type: 'textarea',
                    name: '审批意见',
                    props: { label: '审批意见', placeholder: '请输入审批意见' },
                    height: 120
                  },
                  txt('审批人：李经理')
                ]
              }
            ]
          }
        ]
      },
      {
        type: 'row',
        name: '审批操作行',
        gap: 12,
        cross: 'center',
        children: [
          btn('同意', { name: '同意按钮' }),
          btn('驳回', { name: '驳回按钮', props: { text: '驳回', tone: 'default', size: 'md' } })
        ]
      }
    ]
  });
}

/** 9. 日历/排班/会议：月历视图 + 今日预约列表 + 预约表单 */
export function buildCalendarPrototype(): DslPageNode {
  return PageShell({
    name: '日历/排班/会议',
    children: [
      Header({ title: '会议室预约', actions: [btn('新建预约', { name: '新建预约按钮' })] }),
      TwoColumn({
        ratio: 0.66,
        left: {
          type: 'card',
          name: '预约日历卡片',
          title: '预约日历',
          children: [
            {
              type: 'widget',
              name: '月历视图',
              component: 'biz-calendar',
              height: 480,
              props: { config: { type: 'calendar' }, type: 'calendar' }
            }
          ]
        },
        right: {
          type: 'stack',
          name: '预约侧栏',
          gap: 16,
          children: [
            {
              type: 'card',
              name: '今日预约卡片',
              title: '今日预约',
              children: [
                tableLeaf(
                  [
                    ['时间', '会议室', '主题'],
                    ['09:00', '3 号会议室', '项目周会'],
                    ['14:00', '5 号会议室', '需求评审'],
                    ['16:00', '2 号会议室', '客户回访']
                  ],
                  { height: 220, props: { header: true, colWidths: [0.22, 0.3, 0.48] } }
                )
              ]
            },
            {
              type: 'card',
              name: '快速预约卡片',
              title: '快速预约',
              children: [
                {
                  type: 'stack',
                  name: '预约表单',
                  gap: 12,
                  children: [
                    inputField('会议主题', '请输入主题'),
                    selectField('会议室', '请选择会议室'),
                    dateField('选择日期'),
                    btn('提交预约', { grow: true })
                  ]
                }
              ]
            }
          ]
        }
      })
    ]
  });
}

function buildTaskCard(title: string, priority: string, owner: string): DslCardNode {
  return {
    type: 'card',
    name: `任务卡-${title}`,
    title,
    padding: 12,
    gap: 8,
    children: [
      {
        type: 'row',
        name: '任务元信息',
        gap: 8,
        cross: 'center',
        children: [
          { type: 'tag', name: '优先级', text: priority },
          txt(`负责人：${owner}`, { name: '负责人', grow: true, style: { fontSize: 12, color: '#6b7280' } })
        ]
      }
    ]
  };
}

/** 10. 看板/任务板：三列看板 + 任务卡片 + 筛选 */
export function buildKanbanPrototype(): DslPageNode {
  return PageShell({
    name: '看板/任务板',
    children: [
      Header({ title: '项目看板', actions: [btn('新建任务', { name: '新建任务按钮' })] }),
      {
        type: 'row',
        name: '看板筛选行',
        gap: 12,
        cross: 'center',
        children: [
          inputField('关键字', '搜索任务', { width: 240 }),
          selectField('负责人', '请选择负责人', { width: 200 }),
          btn('筛选')
        ]
      },
      {
        type: 'row',
        name: '看板列行',
        gap: 16,
        cross: 'stretch',
        children: [
          {
            type: 'card',
            name: '待处理列',
            title: '待处理',
            grow: true,
            gap: 12,
            children: [
              buildTaskCard('需求评审', '高优先级', '王五'),
              buildTaskCard('接口联调', '中优先级', '李四'),
              buildTaskCard('原型确认', '低优先级', '张三')
            ]
          },
          {
            type: 'card',
            name: '进行中列',
            title: '进行中',
            grow: true,
            gap: 12,
            children: [buildTaskCard('页面开发', '高优先级', '赵六'), buildTaskCard('组件测试', '中优先级', '孙七')]
          },
          {
            type: 'card',
            name: '已完成列',
            title: '已完成',
            grow: true,
            gap: 12,
            children: [buildTaskCard('技术选型', '中优先级', '王五'), buildTaskCard('数据库设计', '高优先级', '李四')]
          }
        ]
      }
    ]
  });
}

/** 11. 报表/统计分析：筛选栏 + 汇总卡 + 柱状图/折线图 + 明细表 + 导出按钮 */
export function buildReportPrototype(): DslPageNode {
  return PageShell({
    name: '报表/统计分析',
    children: [
      Header({ title: '考勤统计报表', actions: [btn('导出报表', { name: '导出按钮' })] }),
      FilterBar({
        fields: [
          selectField('统计月份', '请选择月份', { width: 160 }),
          selectField('部门', '请选择部门', { width: 180 }),
          dateField('开始日期')
        ]
      }),
      StatsRow({
        items: [
          { label: '出勤率', value: '96.5%' },
          { label: '迟到次数', value: '12' },
          { label: '请假人次', value: '28' },
          { label: '加班时长', value: '156h' }
        ]
      }),
      {
        type: 'grid',
        name: '报表图表区',
        columns: 2,
        gap: 16,
        children: [
          {
            type: 'card',
            name: '部门对比卡片',
            title: '部门出勤对比',
            children: [chartLeaf('bar', '部门出勤对比', { name: '出勤对比图', height: 260 })]
          },
          {
            type: 'card',
            name: '趋势卡片',
            title: '月度趋势',
            children: [chartLeaf('line', '月度出勤趋势', { name: '月度趋势图', height: 260 })]
          }
        ]
      },
      {
        type: 'card',
        name: '考勤明细卡片',
        title: '考勤明细',
        children: [
          tableLeaf(
            [
              ['姓名', '部门', '应出勤', '实出勤', '请假'],
              ['张三', '研发中心', '22', '22', '0'],
              ['李四', '研发中心', '22', '21', '1'],
              ['王五', '产品部', '22', '20', '2']
            ],
            { height: 180, props: { header: true, colWidths: [0.18, 0.24, 0.18, 0.18, 0.22] } }
          )
        ]
      }
    ]
  });
}

/** 12. 系统设置/个人中心：头像资料 + 页签（资料编辑/安全设置/通知设置）+ 通知开关 */
export function buildSettingsPrototype(): DslPageNode {
  return PageShell({
    name: '系统设置/个人中心',
    children: [
      {
        type: 'card',
        name: '个人资料卡片',
        padding: 16,
        children: [
          {
            type: 'row',
            name: '个人资料行',
            gap: 16,
            cross: 'center',
            children: [
              { type: 'avatar', name: '头像', width: 64, height: 64, radius: 32, text: '张' },
              {
                type: 'stack',
                name: '姓名与部门',
                grow: true,
                gap: 4,
                children: [
                  txt('张三', { name: '姓名', style: { fontSize: 18, fontWeight: 600, color: '#111827' } }),
                  txt('产品研发部 · 产品经理', { name: '部门职位', style: { fontSize: 12, color: '#6b7280' } })
                ]
              }
            ]
          }
        ]
      },
      TabsSection({
        name: '设置页签',
        items: [{ text: '资料编辑' }, { text: '安全设置' }, { text: '通知设置' }],
        active: 0,
        children: [
          FormGrid({
            name: '资料编辑表单',
            fields: [
              inputField('姓名', '请输入姓名'),
              inputField('手机号', '请输入手机号'),
              inputField('邮箱', '请输入邮箱'),
              selectField('部门', '请选择部门'),
              textareaField('个人简介', '介绍一下自己', { height: 72 })
            ]
          }),
          {
            type: 'row',
            name: '资料操作行',
            gap: 12,
            cross: 'center',
            children: [
              btn('保存', { name: '保存按钮' }),
              btn('取消', { name: '取消按钮', props: { text: '取消', tone: 'default', size: 'md' } })
            ]
          }
        ]
      }),
      {
        type: 'card',
        name: '通知设置卡片',
        title: '通知设置',
        children: [
          {
            type: 'stack',
            name: '通知开关列表',
            gap: 12,
            children: [
              {
                type: 'row',
                name: '邮件通知行',
                gap: 12,
                cross: 'center',
                children: [
                  txt('邮件通知', { grow: true }),
                  { type: 'switch', name: '邮件通知开关', props: { checked: true, disabled: false, size: 'md' } }
                ]
              },
              {
                type: 'row',
                name: '短信通知行',
                gap: 12,
                cross: 'center',
                children: [
                  txt('短信通知', { grow: true }),
                  { type: 'switch', name: '短信通知开关', props: { checked: false, disabled: false, size: 'md' } }
                ]
              },
              {
                type: 'row',
                name: '系统消息行',
                gap: 12,
                cross: 'center',
                children: [
                  txt('系统消息', { grow: true }),
                  { type: 'switch', name: '系统消息开关', props: { checked: true, disabled: false, size: 'md' } }
                ]
              }
            ]
          }
        ]
      }
    ]
  });
}

/** 12 类页面原型 ID */
export type PrototypeId =
  | 'login'
  | 'workbench'
  | 'dashboard'
  | 'crud-list'
  | 'tree-table'
  | 'detail'
  | 'form'
  | 'approval'
  | 'calendar'
  | 'kanban'
  | 'report'
  | 'settings';

/** 原型规格 */
export interface PrototypeSpec {
  id: PrototypeId;
  /** 规划文档 §3.1 序号 1..12 */
  index: number;
  name: string;
  instruction: string;
  build: () => DslPageNode;
}

/** 12 类页面原型注册表（顺序与规划文档 §3.1 一致） */
export const PAGE_PROTOTYPES: readonly PrototypeSpec[] = [
  {
    id: 'login',
    index: 1,
    name: '登录/注册页',
    instruction: '生成一个企业 OA 登录页，左侧品牌插画，右侧账号密码+验证码，记住密码',
    build: buildLoginPrototype
  },
  {
    id: 'workbench',
    index: 2,
    name: '门户首页/工作台',
    instruction: '生成一个员工工作台，顶部问候语+4 张统计卡+待办列表+快捷入口+通知公告',
    build: buildWorkbenchPrototype
  },
  {
    id: 'dashboard',
    index: 3,
    name: '数据仪表盘',
    instruction: '生成销售仪表盘：4 个 KPI、折线趋势图、饼图占比、Top10 表格、筛选条件',
    build: buildDashboardPrototype
  },
  {
    id: 'crud-list',
    index: 4,
    name: '列表管理页（CRUD）',
    instruction: '生成订单管理列表页：查询区+表格（含状态标签、操作列）+分页+批量操作',
    build: buildCrudListPrototype
  },
  {
    id: 'tree-table',
    index: 5,
    name: '树表/层级管理',
    instruction: '生成部门管理：左侧部门树，右侧表格，支持搜索过滤',
    build: buildTreeTablePrototype
  },
  {
    id: 'detail',
    index: 6,
    name: '详情页',
    instruction: '生成客户详情页：基本信息描述+联系人表格+跟进记录时间线+操作按钮',
    build: buildDetailPrototype
  },
  {
    id: 'form',
    index: 7,
    name: '新建/编辑表单',
    instruction: '生成员工入职登记表单：3 分组，必填校验，选择“是否有试用期”后显示试用期字段',
    build: buildFormPrototype
  },
  {
    id: 'approval',
    index: 8,
    name: '审批/流程页',
    instruction: '生成请假审批页：流程进度、表单只读、同意/驳回弹窗',
    build: buildApprovalPrototype
  },
  {
    id: 'calendar',
    index: 9,
    name: '日历/排班/会议',
    instruction: '生成会议室预约页：月历视图 + 今日预约列表 + 预约表单',
    build: buildCalendarPrototype
  },
  {
    id: 'kanban',
    index: 10,
    name: '看板/任务板',
    instruction: '生成项目看板：三列拖拽看板 + 任务卡片 + 筛选',
    build: buildKanbanPrototype
  },
  {
    id: 'report',
    index: 11,
    name: '报表/统计分析',
    instruction: '生成考勤统计报表：筛选栏、汇总卡、柱状图、明细表、导出按钮',
    build: buildReportPrototype
  },
  {
    id: 'settings',
    index: 12,
    name: '系统设置/个人中心',
    instruction: '生成个人中心：头像、资料编辑表单、安全设置、通知设置',
    build: buildSettingsPrototype
  }
];

/** 12 类原型 ID 列表 */
export const PROTOTYPE_IDS: readonly PrototypeId[] = PAGE_PROTOTYPES.map(p => p.id);

/** 按 ID 生成原型 DSL（未知 id 抛错） */
export function buildPrototype(id: PrototypeId): DslPageNode {
  const spec = PAGE_PROTOTYPES.find(p => p.id === id);
  if (!spec) throw new Error(`未知页面原型: ${String(id)}`);
  return spec.build();
}

/** 汇总辅助：提取 DSL 子树的 type 列表（供覆盖核对/报告使用） */
export function collectDslTypes(node: DslNode): string[] {
  const out: string[] = [];
  const walk = (n: DslNode): void => {
    out.push(n.type === 'widget' ? `widget:${n.component ?? ''}` : n.type);
    if ('children' in n && Array.isArray(n.children)) {
      for (const child of n.children) walk(child);
    }
  };
  walk(node);
  return out;
}

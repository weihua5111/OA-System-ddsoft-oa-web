// 20261113-chenweihua：伙伴 360° 业务数据装配层（把 SRM/DRM/PRM 三域的演示数据归到单个伙伴名下）。
// 依赖：demo/business（业务假数据）、demo/data（类型）。被依赖：views/partner/detail.vue。
// 约束：纯只读装配，绝不回写 bdb；关联键统一用 Partner.shortName——业务数据里的 supplier/dealer/partner
//       存的都是企业简称（如「华鼎精密」），用 name 全称过滤会一条都取不到。
import type { DataTableColumns } from 'naive-ui';
import type { Partner, RoleType } from './data';
import type { ChannelNode } from './business';
import { bdb } from './business';

/** 一个表格区块：标题 + 列定义 + 已过滤好的行 */
export interface Pv360Grid {
  title: string;
  columns: DataTableColumns<any>;
  rows: any[];
}
/** 页签：对应 SRM/DRM/PRM 原页面里的一个 tab，内部可叠多个区块 */
export interface Pv360Pane {
  name: string;
  tab: string;
  count: number;
  grids: Pv360Grid[];
}
/** 域：SRM / DRM / PRM，按伙伴角色决定是否出现 */
export interface Pv360Domain {
  name: string;
  tab: string;
  count: number;
  panes: Pv360Pane[];
}

/*
  20261113-chenweihua：业务状态中文表。
  三域原页面的状态文案各自散在 PvEntity 的 statusMap 里（局部常量、未导出），这里合并成一张只读表，
  避免为了取文案去改三个页面；同名值（confirmed / active / closed…）语义一致，合并后不冲突。
  命中不到就原样显示，将来后端直接回中文也不会退化成空白。
*/
const bizLabel: Record<string, string> = {
  quoting: '询价中',
  comparing: '比价中',
  awarded: '已授标',
  closed: '已关闭',
  pending: '待确认',
  confirmed: '已确认',
  partial: '部分到货',
  completed: '已完成',
  shipped: '已发货',
  received: '已收货',
  inspecting: '质检中',
  accepted: '已验收',
  rejected: '已拒收',
  pass: '合格',
  concession: '让步接收',
  draft: '草稿',
  sent: '已发出',
  disputed: '有争议',
  registered: '已登记',
  matched: '已匹配',
  mismatched: '不匹配',
  planned: '待排款',
  applied: '已申请',
  approved: '已审批',
  paid: '已付款',
  active: '生效中',
  expiring: '即将到期',
  expired: '已过期',
  normal: '正常',
  warning: '预警',
  blocked: '已冻结',
  calc: '已计算',
  open: '待处理',
  appeal: '申诉中',
  penalized: '已处罚',
  apply: '申请中',
  executed: '已执行',
  reimbursed: '已报销',
  assigned: '已派单',
  resolved: '已解决',
  sourced: '已寻源',
  refunded: '已退款',
  renovating: '装修中',
  protected: '保护中',
  conflict: '报备冲突',
  won: '已赢单',
  lost: '已丢单',
  lead: '线索',
  proposal: '方案',
  negotiation: '谈判',
  high: '高',
  medium: '中',
  low: '低'
};

type Col = DataTableColumns<any>[number];

const text = (title: string, key: string): Col => ({ title, key });
/** 数值列：千分位；非数字（缺失）留空，避免出现 undefined/NaN */
const num = (title: string, key: string): Col => ({
  title,
  key,
  render: r => (typeof r[key] === 'number' ? r[key].toLocaleString() : '')
});
/** 状态/枚举列：查中文表，查不到原样透出 */
const enumCol = (title: string, key: string): Col => ({
  title,
  key,
  render: r => bizLabel[r[key]] ?? r[key] ?? ''
});
const boolCol = (title: string, key: string): Col => ({ title, key, render: r => (r[key] ? '✓' : '—') });
/** 派生列：key 只作列标识，显示内容由 fn 现算（跨字段、跨表取值的都走这里） */
const dynCol = (title: string, key: string, fn: (r: any) => string): Col => ({ title, key, render: r => fn(r) });

/** 涨跌箭头：正为升、负为降、零持平（拆成函数而非嵌套三元，可读性与 lint 都更干净） */
function trendMark(v: number): string {
  if (v > 0) return '↑';
  if (v < 0) return '↓';
  return '—';
}

/** 按某个字段等于伙伴简称过滤（业务数据的三套关联字段名：supplier / dealer / partner） */
function rowsBy<T>(rows: T[], field: string, key: string): T[] {
  return rows.filter(r => (r as Record<string, any>)[field] === key);
}

/** 渠道树摊平成「节点 + 上级路径」，用于在详情里看清该经销商挂在渠道的哪一层 */
function flatChannel(nodes: ChannelNode[], path: string[] = []): any[] {
  return nodes.flatMap(n => [
    { name: n.name, level: n.level, region: n.region, amount: n.amount, parent: path.join(' › ') || '总部直管' },
    ...flatChannel(n.children ?? [], [...path, n.name])
  ]);
}

/** 组装页签：丢掉没有数据的区块，并把总条数并进页签标题 */
function mkPane(name: string, tab: string, grids: Pv360Grid[]): Pv360Pane {
  const filled = grids.filter(g => g.rows.length);
  const count = filled.reduce((s, g) => s + g.rows.length, 0);
  return { name, tab: count ? `${tab} (${count})` : tab, count, grids: filled };
}

function mkDomain(name: string, tab: string, panes: Pv360Pane[]): Pv360Domain {
  return { name, tab, count: panes.reduce((s, p) => s + p.count, 0), panes };
}

/** SRM：该供应商的寻源 → 订单 → 交付质检 → 结算 → 退货 → 绩效全链路 */
function srmPanes(key: string): Pv360Pane[] {
  // 该供应商已签价格协议的物料，用来把「无供应商字段」的需求池关联过来（同物料需求才有比价意义）
  const myMat = new Set(rowsBy(bdb.priceAgreements, 'supplier', key).map(a => a.material));
  // 该供应商的发货单号集合，用来反查挂在发货单上的质检单
  const myAsn = new Set(rowsBy(bdb.deliveries, 'supplier', key).map(d => d.asnNo));
  return [
    mkPane('req', '需求池', [
      {
        title: '涉及本方协议物料的需求',
        rows: bdb.requisitions.filter(r => myMat.has(r.material)),
        columns: [
          text('需求单号', 'reqNo'),
          text('物料', 'material'),
          num('数量', 'qty'),
          num('预算(元)', 'budget'),
          text('需求日期', 'needDate'),
          text('申请部门', 'dept'),
          text('申请人', 'requester'),
          enumCol('状态', 'status')
        ]
      }
    ]),
    mkPane('sourcing', '寻源比价', [
      {
        title: '参与询价',
        rows: bdb.rfqs.filter(r => r.quotes.some(q => q.supplier === key)),
        columns: [
          text('询价单号', 'rfqNo'),
          text('主题', 'title'),
          text('品类', 'category'),
          text('报价截止', 'deadline'),
          enumCol('状态', 'status'),
          // 只摘该伙伴自己那一行报价，同行的其它供应商不落到本档案里
          dynCol('我方报价', 'quotes', r => {
            const q = r.quotes.find((x: any) => x.supplier === key);
            return q ? `${q.price.toLocaleString()} 元 · 交期 ${q.lead} 天 · 评分 ${q.score}` : '—';
          })
        ]
      },
      {
        title: '价格协议',
        rows: rowsBy(bdb.priceAgreements, 'supplier', key),
        columns: [
          text('物料', 'material'),
          num('单价(元)', 'price'),
          text('税率(%)', 'taxRate'),
          text('币种', 'currency'),
          text('定价档', 'tier'),
          text('生效', 'validFrom'),
          text('失效', 'validTo')
        ]
      }
    ]),
    mkPane('orders', '采购订单', [
      {
        title: '采购订单',
        rows: rowsBy(bdb.purchaseOrders, 'supplier', key),
        columns: [
          text('订单号', 'poNo'),
          text('下单日期', 'orderDate'),
          text('约定交期', 'deliveryDate'),
          num('行项目数', 'items'),
          num('金额(元)', 'amount'),
          enumCol('状态', 'status')
        ]
      }
    ]),
    mkPane('delivery', '交付质检', [
      {
        title: '发货收货',
        rows: rowsBy(bdb.deliveries, 'supplier', key),
        columns: [
          text('发货单号', 'asnNo'),
          text('采购订单', 'poNo'),
          text('发货日', 'shipDate'),
          text('预计到货', 'eta'),
          num('数量', 'qty'),
          text('批次', 'batch'),
          enumCol('状态', 'status')
        ]
      },
      {
        title: '来料质检',
        rows: bdb.qualityChecks.filter(q => myAsn.has(q.asnNo)),
        columns: [
          text('检验单号', 'qcNo'),
          text('关联发货单', 'asnNo'),
          text('物料', 'material'),
          num('抽样数', 'sampleSize'),
          num('合格率(%)', 'passRate'),
          enumCol('判定', 'result'),
          text('检验员', 'inspector'),
          text('检验日期', 'date')
        ]
      }
    ]),
    mkPane('settlement', '对账结算', [
      {
        title: '对账单',
        rows: rowsBy(bdb.reconciliations, 'supplier', key),
        columns: [
          text('对账单号', 'recNo'),
          text('账期', 'period'),
          num('金额(元)', 'amount'),
          enumCol('状态', 'status')
        ]
      },
      {
        title: '发票',
        rows: rowsBy(bdb.invoices, 'supplier', key),
        columns: [
          text('发票号', 'invNo'),
          text('关联对账单', 'recNo'),
          num('金额(元)', 'amount'),
          text('税率(%)', 'taxRate'),
          // 三单匹配是三个布尔字段，合成一列「订单/收货/发票」逐项打勾，比三列 Yes/No 省宽
          dynCol(
            '订单/收货/发票',
            'poOk',
            r => `${r.poOk ? '✓' : '✗'} / ${r.receiptOk ? '✓' : '✗'} / ${r.invoiceOk ? '✓' : '✗'}`
          ),
          enumCol('状态', 'status')
        ]
      },
      {
        title: '付款',
        rows: rowsBy(bdb.payments, 'supplier', key),
        columns: [
          text('付款单号', 'payNo'),
          num('金额(元)', 'amount'),
          text('到期日', 'dueDate'),
          text('付款条件', 'terms'),
          enumCol('状态', 'status')
        ]
      }
    ]),
    mkPane('returns', '退货索赔', [
      {
        title: '退货索赔单',
        rows: rowsBy(bdb.returns, 'supplier', key),
        columns: [
          text('退货单号', 'retNo'),
          text('原采购订单', 'poNo'),
          text('类型', 'type'),
          text('原因', 'reason'),
          num('金额(元)', 'amount'),
          enumCol('状态', 'status')
        ]
      }
    ]),
    mkPane('performance', '绩效 QCDS', [
      {
        title: '季度绩效',
        rows: rowsBy(bdb.performance, 'supplier', key),
        columns: [
          num('质量 Q', 'q'),
          num('成本 C', 'c'),
          num('交付 D', 'd'),
          num('服务 S', 's'),
          num('综合', 'total'),
          text('等级', 'grade'),
          dynCol('趋势', 'trend', r => `${trendMark(r.trend)} ${Math.abs(r.trend)}`)
        ]
      }
    ])
  ];
}

/** DRM：经销商名下全链路——授权/层级 → 门店 → 目标与信用 → 返利 → 报单动销库存 → 秩序与 MDF */
function drmPanes(key: string): Pv360Pane[] {
  const mySettle = rowsBy(bdb.rebateSettlements, 'dealer', key);
  // 返利政策表是政策维度、无 dealer 字段，只能借该经销商结算单引用的政策名反查
  const myPolicyName = new Set(mySettle.map(s => s.policy));
  return [
    mkPane('auth', '授权与渠道', [
      {
        title: '授权书',
        rows: rowsBy(bdb.authorizations, 'dealer', key),
        columns: [
          text('授权区域', 'region'),
          text('授权产品', 'products'),
          text('渠道级别', 'level'),
          text('起始', 'start'),
          text('到期', 'end'),
          boolCol('独家', 'exclusive'),
          enumCol('状态', 'status')
        ]
      },
      {
        title: '渠道层级位置',
        rows: flatChannel(bdb.channelTree).filter(r => r.name === key),
        columns: [
          text('节点', 'name'),
          text('层级', 'level'),
          text('区域', 'region'),
          text('上级路径', 'parent'),
          num('年流水(万)', 'amount')
        ]
      }
    ]),
    mkPane('store', '门店', [
      {
        title: '终端门店',
        rows: rowsBy(bdb.stores, 'dealer', key),
        columns: [text('门店', 'name'), text('城市', 'city'), num('面积(㎡)', 'area'), enumCol('状态', 'status')]
      }
    ]),
    mkPane('target', '目标与信用', [
      {
        title: '销售目标',
        rows: rowsBy(bdb.targets, 'dealer', key),
        columns: [
          text('考核周期', 'period'),
          num('目标(万)', 'target'),
          num('达成(万)', 'achieved'),
          dynCol('达成率', 'rate', r => (r.target ? `${Math.round((r.achieved / r.target) * 100)}%` : '—'))
        ]
      },
      {
        title: '信用额度',
        rows: rowsBy(bdb.credits, 'dealer', key),
        columns: [
          num('额度(万)', 'limit'),
          num('已用(万)', 'used'),
          dynCol('剩余(万)', 'rest', r => (r.limit - r.used).toLocaleString()),
          text('账期', 'terms'),
          enumCol('状态', 'status')
        ]
      }
    ]),
    mkPane('price', '返利与价格', [
      {
        title: '返利结算',
        rows: mySettle,
        columns: [
          text('返利政策', 'policy'),
          text('结算期间', 'period'),
          num('计提基数(万)', 'base'),
          text('比例(%)', 'rate'),
          num('返利(万)', 'amount'),
          enumCol('状态', 'status')
        ]
      },
      {
        title: '适用返利政策',
        rows: bdb.rebatePolicies.filter(p => myPolicyName.has(p.name)),
        columns: [
          text('政策', 'name'),
          text('类型', 'type'),
          text('阶梯', 'tiers'),
          text('期间', 'period'),
          enumCol('状态', 'status')
        ]
      }
    ]),
    mkPane('report', '报单与库存', [
      {
        title: '向厂家报单',
        rows: rowsBy(bdb.sellOrders, 'dealer', key),
        columns: [
          text('订单号', 'orderNo'),
          text('下单日期', 'date'),
          num('金额(万)', 'amount'),
          enumCol('状态', 'status')
        ]
      },
      {
        title: '终端动销',
        rows: rowsBy(bdb.sellOut, 'dealer', key),
        columns: [text('期间', 'period'), text('SKU', 'sku'), num('动销数量', 'sold'), num('动销金额(万)', 'amount')]
      },
      {
        title: '库存报送',
        rows: rowsBy(bdb.stockReports, 'dealer', key),
        columns: [
          text('期间', 'period'),
          num('库存(台)', 'stock'),
          num('滞销(台)', 'slowMoving'),
          num('健康度', 'health')
        ]
      }
    ]),
    mkPane('order', '秩序与赋能', [
      {
        title: '市场秩序违规',
        rows: rowsBy(bdb.violations, 'dealer', key),
        columns: [
          text('违规类型', 'type'),
          text('涉及批次', 'batch'),
          text('区域', 'region'),
          text('处罚', 'penalty'),
          enumCol('状态', 'status')
        ]
      },
      {
        title: 'MDF 市场费用',
        rows: rowsBy(bdb.mdf, 'dealer', key),
        columns: [text('活动', 'activity'), num('金额(元)', 'amount'), enumCol('状态', 'status')]
      }
    ])
  ];
}

/** PRM：生态伙伴（服务商/代理商/ISV/外包商/战略伙伴）的认证、商机、分润、工单、培训 */
function prmPanes(key: string): Pv360Pane[] {
  return [
    mkPane('cert', '伙伴认证', [
      {
        title: '认证等级',
        rows: rowsBy(bdb.certifications, 'partner', key),
        columns: [text('认证等级', 'level'), text('有效期至', 'validTo'), enumCol('状态', 'status')]
      }
    ]),
    mkPane('deal', '商机报备', [
      {
        title: '报备商机',
        rows: rowsBy(bdb.dealRegs, 'partner', key),
        columns: [
          text('终端客户', 'customer'),
          text('项目', 'project'),
          num('金额(元)', 'amount'),
          text('预计签约', 'expectedDate'),
          text('保护期至', 'protectUntil'),
          enumCol('状态', 'status')
        ]
      }
    ]),
    mkPane('joint', '联合商机', [
      {
        title: '联合跟进商机',
        rows: rowsBy(bdb.jointOpps, 'partner', key),
        columns: [
          text('商机名称', 'name'),
          enumCol('阶段', 'stage'),
          num('金额(元)', 'amount'),
          text('负责人', 'owner'),
          text('对应 CRM 机会', 'crmOpp')
        ]
      }
    ]),
    mkPane('commission', '分润结算', [
      {
        title: '分润单',
        rows: rowsBy(bdb.commissions, 'partner', key),
        columns: [
          text('关联商机', 'deal'),
          num('金额(元)', 'amount'),
          text('比例(%)', 'rate'),
          enumCol('状态', 'status')
        ]
      }
    ]),
    mkPane('support', '支持工单', [
      {
        title: '支持工单',
        rows: rowsBy(bdb.tickets, 'partner', key),
        columns: [
          text('工单类型', 'type'),
          text('标题', 'title'),
          enumCol('优先级', 'priority'),
          enumCol('状态', 'status'),
          text('受理人', 'assignee')
        ]
      }
    ]),
    mkPane('training', '培训认证', [
      {
        title: '培训记录',
        rows: rowsBy(bdb.trainings, 'partner', key),
        columns: [text('课程', 'course'), num('成绩', 'score'), boolCol('已认证', 'certified'), text('日期', 'date')]
      }
    ])
  ];
}

/** 生态域覆盖的角色：供应商与经销商之外的伙伴类型 */
const PRM_ROLES: RoleType[] = ['service', 'agent', 'isv', 'outsourcer', 'strategic'];

/**
 * 按角色装配该伙伴的 360° 业务数据，顺序固定 SRM → DRM → PRM。
 * 角色一个都不命中时返回空数组，详情页据此不渲染业务页签。
 * 域是否出现只看角色、不看有没有数据：没有数据时页签保留并显示空态，
 * 否则「这个供应商一条订单都没有」和「没查到他的订单」看起来会一模一样。
 */
export function buildPartner360(p: Partner): Pv360Domain[] {
  const key = p.shortName || p.name;
  const roles = p.roles.map(r => r.type);
  const out: Pv360Domain[] = [];
  if (roles.includes('supplier')) out.push(mkDomain('srm', '供应商协同 SRM', srmPanes(key)));
  if (roles.includes('dealer')) out.push(mkDomain('drm', '渠道管理 DRM', drmPanes(key)));
  if (roles.some(r => PRM_ROLES.includes(r))) out.push(mkDomain('prm', '伙伴生态 PRM', prmPanes(key)));
  return out;
}

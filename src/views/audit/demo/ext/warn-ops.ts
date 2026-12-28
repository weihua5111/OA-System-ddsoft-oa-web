/**
 * 20261225-chenweihua：FE-W28-02/03/04 预警运营与合规体系增量演示内存库（reactive）。
 * 覆盖：预警事件 / 预警工单 / 预警报告与订阅 / 风险预警指数模型 / 预警对标方案 / 数据质量规则与问题。
 * 演示态新增 / 确认 / 忽略 / 合并 / 误报 / 工单流转 / 报告生成发布 / 权重保存 / 指数发布 /
 * 订阅开关与新增 / DQ 问题转工单等操作实时改写本内存库，resetWarnOpsDemo() 复位。
 * 口径对齐后端 WARN 服务：事件状态机、工单核实→整改→复核→关闭流转、权重合计必须 100%、超期天数按截止日计算。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 类型定义 ----------------

export type WarnEventLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type WarnEventStatus = 'NEW' | 'CONFIRMED' | 'IGNORED' | 'MERGED' | 'FALSE';

export interface WarnEvent {
  id: string;
  code: string;
  indicatorCode: string;
  indicatorName: string;
  objectName: string;
  orgName: string;
  level: WarnEventLevel;
  status: WarnEventStatus;
  currentValue: number;
  threshold: number;
  unit: string;
  exceedRatio: number;
  trend: number[];
  firstAt: string;
  lastAt: string;
  ownerName: string;
  ruleCode: string;
  opinion: string;
  mergedInto: string | null;
}

export type WarnTicketStageKey = 'VERIFY' | 'RECTIFY' | 'REVIEW' | 'CLOSED';

export interface WarnTicketStage {
  stage: WarnTicketStageKey;
  action: string;
  by: string;
  at: string;
  opinion: string;
}

export interface WarnTicketAttachment {
  name: string;
  size: string;
}

export interface WarnTicket {
  id: string;
  code: string;
  eventId: string | null;
  eventCode: string;
  eventName: string;
  orgName: string;
  title: string;
  level: WarnEventLevel;
  status: WarnTicketStageKey;
  overdueDays: number;
  deadline: string;
  assignee: string;
  createdAt: string;
  timeline: WarnTicketStage[];
  attachments: WarnTicketAttachment[];
}

export interface WarnTopIndicator {
  name: string;
  value: number;
  count: number;
}

export type WarnReportStatus = 'DRAFT' | 'GENERATED' | 'PUBLISHED';

export interface WarnReport {
  id: string;
  code: string;
  title: string;
  template: string;
  period: string;
  status: WarnReportStatus;
  generatedAt: string | null;
  publisher: string;
  total: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  handledRate: number;
  topIndicators: WarnTopIndicator[];
}

export interface WarnSubscription {
  id: string;
  name: string;
  channel: string;
  period: string;
  enabled: boolean;
}

export interface WarnIndexWeight {
  dimension: string;
  weight: number;
}

export interface WarnIndexTrendPoint {
  period: string;
  score: number;
}

export interface WarnIndexDimensionRow {
  dimension: string;
  score: number;
  weight: number;
  status: string;
}

export type WarnIndexStatus = 'DRAFT' | 'PUBLISHED';

export interface WarnIndexModel {
  id: string;
  code: string;
  name: string;
  scope: string;
  status: WarnIndexStatus;
  score: number;
  weights: WarnIndexWeight[];
  trend: WarnIndexTrendPoint[];
  dimensionRows: WarnIndexDimensionRow[];
  publishedAt: string | null;
}

export type WarnBenchBadge = 'RED' | 'BLACK' | 'NONE';

export interface WarnBenchmarkRow {
  id: string;
  code: string;
  name: string;
  mode: 'INTERNAL' | 'EXTERNAL';
  orgName: string;
  metricName: string;
  selfValue: number;
  benchmarkValue: number;
  unit: string;
  gap: number;
  rank: number;
  total: number;
  badge: WarnBenchBadge;
  note: string;
}

export interface WarnDqIssue {
  id: string;
  desc: string;
  level: WarnEventLevel;
  refCode: string;
}

export type WarnDqResult = 'PASS' | 'FAIL' | 'WARN';

export interface WarnDqRule {
  id: string;
  code: string;
  name: string;
  dataset: string;
  dimension: string;
  result: WarnDqResult;
  score: number;
  lastRunAt: string;
  issueCount: number;
  threshold: number;
  issues: WarnDqIssue[];
}

// ---------------- 工具 ----------------

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 1000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 播种 / 复位 ----------------

export const warnOpsState = reactive({
  events: [] as WarnEvent[],
  tickets: [] as WarnTicket[],
  reports: [] as WarnReport[],
  subscriptions: [] as WarnSubscription[],
  indexModels: [] as WarnIndexModel[],
  benchmarks: [] as WarnBenchmarkRow[],
  dqRules: [] as WarnDqRule[]
});

function seedEvents(): WarnEvent[] {
  const rows: Array<Omit<WarnEvent, 'opinion' | 'mergedInto'>> = [
    {
      id: 'evt-001',
      code: 'WARN-EVT-001',
      indicatorCode: 'KRI-001',
      indicatorName: '存货周转率',
      objectName: '制造一部 · 原材料仓',
      orgName: '制造一部',
      level: 'CRITICAL',
      status: 'NEW',
      currentValue: 32.4,
      threshold: 28,
      unit: '次/年',
      exceedRatio: 15.7,
      trend: [26, 27, 28, 27.5, 29, 30.5, 32.4],
      firstAt: '2026-12-18 09:20',
      lastAt: '2026-12-25 08:40',
      ownerName: '陈志华',
      ruleCode: 'WARN-RULE-01'
    },
    {
      id: 'evt-002',
      code: 'WARN-EVT-002',
      indicatorCode: 'KRI-002',
      indicatorName: '应收账款逾期率',
      objectName: '海外事业部 · 欧洲区客户',
      orgName: '海外事业部',
      level: 'HIGH',
      status: 'CONFIRMED',
      currentValue: 18.6,
      threshold: 15,
      unit: '%',
      exceedRatio: 24.0,
      trend: [12, 13.5, 14, 15.2, 16.8, 17.9, 18.6],
      firstAt: '2026-12-16 14:05',
      lastAt: '2026-12-25 09:10',
      ownerName: '林晓东',
      ruleCode: 'WARN-RULE-02'
    },
    {
      id: 'evt-003',
      code: 'WARN-EVT-003',
      indicatorCode: 'KRI-003',
      indicatorName: '付款审批超时率',
      objectName: '财务共享中心 · 对公付款',
      orgName: '财务共享中心',
      level: 'MEDIUM',
      status: 'NEW',
      currentValue: 9.2,
      threshold: 8,
      unit: '%',
      exceedRatio: 15.0,
      trend: [6.1, 6.8, 7.2, 7.5, 8.1, 8.6, 9.2],
      firstAt: '2026-12-20 11:30',
      lastAt: '2026-12-25 10:02',
      ownerName: '王雪梅',
      ruleCode: 'WARN-RULE-03'
    },
    {
      id: 'evt-004',
      code: 'WARN-EVT-004',
      indicatorCode: 'KRI-004',
      indicatorName: '采购价格偏差率',
      objectName: '供应链中心 · 钢材类采购',
      orgName: '供应链中心',
      level: 'HIGH',
      status: 'NEW',
      currentValue: 7.8,
      threshold: 5,
      unit: '%',
      exceedRatio: 56.0,
      trend: [3.2, 4.1, 4.6, 5.3, 6.1, 7.0, 7.8],
      firstAt: '2026-12-19 16:44',
      lastAt: '2026-12-25 07:55',
      ownerName: '李伟',
      ruleCode: 'WARN-RULE-04'
    },
    {
      id: 'evt-005',
      code: 'WARN-EVT-005',
      indicatorCode: 'KRI-005',
      indicatorName: '费用预算执行率',
      objectName: '营销中心 · 市场推广费用',
      orgName: '营销中心',
      level: 'LOW',
      status: 'IGNORED',
      currentValue: 104.5,
      threshold: 100,
      unit: '%',
      exceedRatio: 4.5,
      trend: [96, 98, 99, 101, 102, 103, 104.5],
      firstAt: '2026-12-15 10:12',
      lastAt: '2026-12-24 17:30',
      ownerName: '张静',
      ruleCode: 'WARN-RULE-05'
    },
    {
      id: 'evt-006',
      code: 'WARN-EVT-006',
      indicatorCode: 'KRI-006',
      indicatorName: '客户投诉率',
      objectName: '营销中心 · 售后服务工单',
      orgName: '营销中心',
      level: 'MEDIUM',
      status: 'NEW',
      currentValue: 4.7,
      threshold: 4,
      unit: '%',
      exceedRatio: 17.5,
      trend: [3.1, 3.4, 3.6, 3.9, 4.1, 4.4, 4.7],
      firstAt: '2026-12-21 09:48',
      lastAt: '2026-12-25 11:20',
      ownerName: '刘洋',
      ruleCode: 'WARN-RULE-06'
    },
    {
      id: 'evt-007',
      code: 'WARN-EVT-007',
      indicatorCode: 'KRI-007',
      indicatorName: '核心系统可用率',
      objectName: '信息技术部 · OA/ERP 生产环境',
      orgName: '信息技术部',
      level: 'CRITICAL',
      status: 'CONFIRMED',
      currentValue: 98.2,
      threshold: 99.5,
      unit: '%',
      exceedRatio: 1.3,
      trend: [99.6, 99.4, 99.7, 99.1, 98.8, 98.5, 98.2],
      firstAt: '2026-12-17 08:30',
      lastAt: '2026-12-25 06:15',
      ownerName: '赵磊',
      ruleCode: 'WARN-RULE-07'
    },
    {
      id: 'evt-008',
      code: 'WARN-EVT-008',
      indicatorCode: 'KRI-008',
      indicatorName: '合同合规率',
      objectName: '法务合规部 · 新签销售合同',
      orgName: '法务合规部',
      level: 'MEDIUM',
      status: 'FALSE',
      currentValue: 93.5,
      threshold: 95,
      unit: '%',
      exceedRatio: 1.6,
      trend: [96, 95.5, 95, 94.8, 94.2, 93.8, 93.5],
      firstAt: '2026-12-14 15:26',
      lastAt: '2026-12-23 14:10',
      ownerName: '黄敏',
      ruleCode: 'WARN-RULE-08'
    },
    {
      id: 'evt-009',
      code: 'WARN-EVT-009',
      indicatorCode: 'KRI-009',
      indicatorName: '关键岗位人员流失率',
      objectName: '人力资源部 · 技术与财务序列',
      orgName: '人力资源部',
      level: 'LOW',
      status: 'NEW',
      currentValue: 11.8,
      threshold: 10,
      unit: '%',
      exceedRatio: 18.0,
      trend: [8.2, 8.9, 9.4, 9.8, 10.2, 11.0, 11.8],
      firstAt: '2026-12-22 13:40',
      lastAt: '2026-12-25 10:55',
      ownerName: '周涛',
      ruleCode: 'WARN-RULE-09'
    },
    {
      id: 'evt-010',
      code: 'WARN-EVT-010',
      indicatorCode: 'KRI-010',
      indicatorName: '资金集中度',
      objectName: '财务共享中心 · 集团资金池',
      orgName: '财务共享中心',
      level: 'HIGH',
      status: 'MERGED',
      currentValue: 61.3,
      threshold: 70,
      unit: '%',
      exceedRatio: 12.4,
      trend: [74, 72, 70, 68, 65, 63, 61.3],
      firstAt: '2026-12-13 17:05',
      lastAt: '2026-12-24 16:20',
      ownerName: '吴倩',
      ruleCode: 'WARN-RULE-10'
    }
  ];
  return rows.map(r => ({ ...r, opinion: '', mergedInto: null }));
}

function seedTickets(): WarnTicket[] {
  const rows: WarnTicket[] = [
    {
      id: 'tkt-001',
      code: 'WARN-TKT-001',
      eventId: 'evt-002',
      eventCode: 'WARN-EVT-002',
      eventName: '应收账款逾期率（海外事业部 · 欧洲区客户）',
      orgName: '海外事业部',
      title: '核对应收账款逾期成因并制定回款计划',
      level: 'HIGH',
      status: 'RECTIFY',
      overdueDays: 3,
      deadline: '2026-12-22',
      assignee: '林晓东',
      createdAt: '2026-12-16 14:20',
      timeline: [
        {
          stage: 'VERIFY',
          action: '核实',
          by: '林晓东',
          at: '2026-12-16 15:02',
          opinion: '逾期集中在两笔 90 天以上出口回款，已核实销售合同与账期。'
        },
        {
          stage: 'RECTIFY',
          action: '整改',
          by: '林晓东',
          at: '2026-12-19 09:30',
          opinion: '已制定分批次回款计划，催收函已发出。'
        }
      ],
      attachments: [{ name: '逾期账款明细表.xlsx', size: '286 KB' }]
    },
    {
      id: 'tkt-002',
      code: 'WARN-TKT-002',
      eventId: 'evt-007',
      eventCode: 'WARN-EVT-007',
      eventName: '核心系统可用率（信息技术部 · OA/ERP 生产环境）',
      orgName: '信息技术部',
      title: '排查核心系统可用率下降原因并恢复 SLA',
      level: 'CRITICAL',
      status: 'REVIEW',
      overdueDays: 0,
      deadline: '2026-12-26',
      assignee: '赵磊',
      createdAt: '2026-12-17 09:00',
      timeline: [
        {
          stage: 'VERIFY',
          action: '核实',
          by: '赵磊',
          at: '2026-12-17 10:10',
          opinion: '定位到数据库主从切换抖动与备份窗口冲突。'
        },
        {
          stage: 'RECTIFY',
          action: '整改',
          by: '赵磊',
          at: '2026-12-21 18:40',
          opinion: '已拆分备份窗口并调整主从切换策略，连续观察 48 小时。'
        },
        {
          stage: 'REVIEW',
          action: '复核',
          by: '王雪梅',
          at: '2026-12-25 09:00',
          opinion: '待复核可用率与工单记录一致性。'
        }
      ],
      attachments: [
        { name: '可用率监控日志.csv', size: '1.2 MB' },
        { name: '整改方案.docx', size: '96 KB' }
      ]
    },
    {
      id: 'tkt-003',
      code: 'WARN-TKT-003',
      eventId: 'evt-004',
      eventCode: 'WARN-EVT-004',
      eventName: '采购价格偏差率（供应链中心 · 钢材类采购）',
      orgName: '供应链中心',
      title: '复核钢材采购报价与市场基准价偏差',
      level: 'HIGH',
      status: 'VERIFY',
      overdueDays: 0,
      deadline: '2026-12-29',
      assignee: '李伟',
      createdAt: '2026-12-19 17:02',
      timeline: [
        {
          stage: 'VERIFY',
          action: '核实',
          by: '李伟',
          at: '2026-12-20 10:15',
          opinion: '正在比对近三月钢材市场价与历史采购价。'
        }
      ],
      attachments: []
    },
    {
      id: 'tkt-004',
      code: 'WARN-TKT-004',
      eventId: 'evt-001',
      eventCode: 'WARN-EVT-001',
      eventName: '存货周转率（制造一部 · 原材料仓）',
      orgName: '制造一部',
      title: '清理呆滞库存并复盘存货周转异常',
      level: 'CRITICAL',
      status: 'VERIFY',
      overdueDays: 0,
      deadline: '2026-12-30',
      assignee: '陈志华',
      createdAt: '2026-12-18 09:40',
      timeline: [
        {
          stage: 'VERIFY',
          action: '核实',
          by: '陈志华',
          at: '2026-12-19 08:50',
          opinion: '初步盘点原材料库龄结构，待形成清单。'
        }
      ],
      attachments: []
    },
    {
      id: 'tkt-005',
      code: 'WARN-TKT-005',
      eventId: 'evt-003',
      eventCode: 'WARN-EVT-003',
      eventName: '付款审批超时率（财务共享中心 · 对公付款）',
      orgName: '财务共享中心',
      title: '分析付款审批流程瓶颈并压缩审批时长',
      level: 'MEDIUM',
      status: 'CLOSED',
      overdueDays: 0,
      deadline: '2026-12-18',
      assignee: '王雪梅',
      createdAt: '2026-12-15 11:00',
      timeline: [
        {
          stage: 'VERIFY',
          action: '核实',
          by: '王雪梅',
          at: '2026-12-15 14:20',
          opinion: '超时集中在跨部门会签节点。'
        },
        {
          stage: 'RECTIFY',
          action: '整改',
          by: '王雪梅',
          at: '2026-12-16 16:10',
          opinion: '会签节点改为并行审批并设置 4 小时提醒。'
        },
        { stage: 'REVIEW', action: '复核', by: '吴倩', at: '2026-12-17 10:30', opinion: '复核通过，超时率回落。' },
        { stage: 'CLOSED', action: '关闭', by: '吴倩', at: '2026-12-17 11:05', opinion: '工单关闭，纳入月度预警复盘。' }
      ],
      attachments: [{ name: '审批时长统计表.xlsx', size: '142 KB' }]
    },
    {
      id: 'tkt-006',
      code: 'WARN-TKT-006',
      eventId: 'evt-006',
      eventCode: 'WARN-EVT-006',
      eventName: '客户投诉率（营销中心 · 售后服务工单）',
      orgName: '营销中心',
      title: '跟踪售后投诉高发事项并推动闭环',
      level: 'MEDIUM',
      status: 'RECTIFY',
      overdueDays: 1,
      deadline: '2026-12-24',
      assignee: '刘洋',
      createdAt: '2026-12-21 10:00',
      timeline: [
        {
          stage: 'VERIFY',
          action: '核实',
          by: '刘洋',
          at: '2026-12-21 11:20',
          opinion: '投诉集中在交付周期与配件响应。'
        },
        {
          stage: 'RECTIFY',
          action: '整改',
          by: '刘洋',
          at: '2026-12-23 15:40',
          opinion: '已联动供应链调整配件备货优先级。'
        }
      ],
      attachments: []
    },
    {
      id: 'tkt-007',
      code: 'WARN-TKT-007',
      eventId: 'evt-009',
      eventCode: 'WARN-EVT-009',
      eventName: '关键岗位人员流失率（人力资源部 · 技术与财务序列）',
      orgName: '人力资源部',
      title: '复盘关键岗位流失原因并制定保留措施',
      level: 'LOW',
      status: 'VERIFY',
      overdueDays: 0,
      deadline: '2026-12-31',
      assignee: '周涛',
      createdAt: '2026-12-22 14:00',
      timeline: [
        {
          stage: 'VERIFY',
          action: '核实',
          by: '周涛',
          at: '2026-12-23 09:10',
          opinion: '正在访谈近半年离职人员所在部门。'
        }
      ],
      attachments: []
    },
    {
      id: 'tkt-008',
      code: 'WARN-TKT-008',
      eventId: 'evt-010',
      eventCode: 'WARN-EVT-010',
      eventName: '资金集中度（财务共享中心 · 集团资金池）',
      orgName: '财务共享中心',
      title: '提升资金归集比例并检查下属账户',
      level: 'HIGH',
      status: 'CLOSED',
      overdueDays: 0,
      deadline: '2026-12-16',
      assignee: '吴倩',
      createdAt: '2026-12-13 17:30',
      timeline: [
        {
          stage: 'VERIFY',
          action: '核实',
          by: '吴倩',
          at: '2026-12-14 09:20',
          opinion: '部分子公司账户未纳入资金池统一管理。'
        },
        { stage: 'RECTIFY', action: '整改', by: '吴倩', at: '2026-12-15 14:00', opinion: '已完成 3 个闲置账户归集。' },
        { stage: 'REVIEW', action: '复核', by: '王雪梅', at: '2026-12-16 10:40', opinion: '复核通过。' },
        { stage: 'CLOSED', action: '关闭', by: '王雪梅', at: '2026-12-16 11:12', opinion: '工单关闭。' }
      ],
      attachments: [{ name: '账户归集清单.xlsx', size: '210 KB' }]
    },
    {
      id: 'tkt-009',
      code: 'WARN-TKT-009',
      eventId: null,
      eventCode: 'DQ-ISSUE-001',
      eventName: '付款单收款方信息与主数据不一致（数据质量）',
      orgName: '财务共享中心',
      title: '清洗付款主数据并回写不一致记录',
      level: 'MEDIUM',
      status: 'VERIFY',
      overdueDays: 0,
      deadline: '2027-01-05',
      assignee: '王雪梅',
      createdAt: '2026-12-24 16:30',
      timeline: [
        {
          stage: 'VERIFY',
          action: '核实',
          by: '王雪梅',
          at: '2026-12-25 09:20',
          opinion: '由数据质量规则触发，待核对主数据来源系统。'
        }
      ],
      attachments: []
    }
  ];
  return rows;
}

function seedReports(): WarnReport[] {
  return [
    {
      id: 'rpt-001',
      code: 'WARN-RPT-001',
      title: '2026 年 12 月风险预警月度报告',
      template: '周期报告',
      period: '月度',
      status: 'PUBLISHED',
      generatedAt: '2026-12-25 08:30',
      publisher: '王雪梅',
      total: 42,
      critical: 3,
      high: 9,
      medium: 18,
      low: 12,
      handledRate: 71.4,
      topIndicators: [
        { name: '应收账款逾期率', value: 18.6, count: 7 },
        { name: '采购价格偏差率', value: 7.8, count: 5 },
        { name: '核心系统可用率', value: 98.2, count: 4 }
      ]
    },
    {
      id: 'rpt-002',
      code: 'WARN-RPT-002',
      title: '海外业务回款风险专项分析',
      template: '专项分析',
      period: '专项',
      status: 'GENERATED',
      generatedAt: '2026-12-24 17:10',
      publisher: '林晓东',
      total: 16,
      critical: 1,
      high: 6,
      medium: 7,
      low: 2,
      handledRate: 50.0,
      topIndicators: [
        { name: '应收账款逾期率', value: 18.6, count: 6 },
        { name: '客户投诉率', value: 4.7, count: 3 }
      ]
    },
    {
      id: 'rpt-003',
      code: 'WARN-RPT-003',
      title: '2026 年四季度预警指标对标报告',
      template: '对标报告',
      period: '季度',
      status: 'DRAFT',
      generatedAt: null,
      publisher: '',
      total: 0,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      handledRate: 0,
      topIndicators: []
    },
    {
      id: 'rpt-004',
      code: 'WARN-RPT-004',
      title: '信息技术部系统稳定性预警分析',
      template: '专项分析',
      period: '专项',
      status: 'GENERATED',
      generatedAt: '2026-12-23 11:00',
      publisher: '赵磊',
      total: 11,
      critical: 1,
      high: 2,
      medium: 5,
      low: 3,
      handledRate: 63.6,
      topIndicators: [{ name: '核心系统可用率', value: 98.2, count: 4 }]
    },
    {
      id: 'rpt-005',
      code: 'WARN-RPT-005',
      title: '2026 年下半年预警治理总结报告',
      template: '周期报告',
      period: '半年',
      status: 'DRAFT',
      generatedAt: null,
      publisher: '',
      total: 0,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      handledRate: 0,
      topIndicators: []
    },
    {
      id: 'rpt-006',
      code: 'WARN-RPT-006',
      title: '采购与供应链价格风险月度跟踪',
      template: '周期报告',
      period: '月度',
      status: 'PUBLISHED',
      generatedAt: '2026-12-20 09:00',
      publisher: '李伟',
      total: 23,
      critical: 0,
      high: 4,
      medium: 11,
      low: 8,
      handledRate: 78.3,
      topIndicators: [{ name: '采购价格偏差率', value: 7.8, count: 5 }]
    },
    {
      id: 'rpt-007',
      code: 'WARN-RPT-007',
      title: '费用与预算执行预警专项',
      template: '专项分析',
      period: '专项',
      status: 'GENERATED',
      generatedAt: '2026-12-19 15:30',
      publisher: '张静',
      total: 9,
      critical: 0,
      high: 1,
      medium: 4,
      low: 4,
      handledRate: 66.7,
      topIndicators: [{ name: '费用预算执行率', value: 104.5, count: 3 }]
    },
    {
      id: 'rpt-008',
      code: 'WARN-RPT-008',
      title: '2026 年度风险预警综合报告',
      template: '周期报告',
      period: '年度',
      status: 'DRAFT',
      generatedAt: null,
      publisher: '',
      total: 0,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      handledRate: 0,
      topIndicators: []
    }
  ];
}

function seedSubscriptions(): WarnSubscription[] {
  return [
    { id: 'sub-001', name: '内控管理部', channel: '邮件', period: '月度', enabled: true },
    { id: 'sub-002', name: '财务共享中心负责人', channel: '邮件', period: '月度', enabled: true },
    { id: 'sub-003', name: '海外事业部管理层', channel: '企业消息', period: '专项', enabled: true },
    { id: 'sub-004', name: '信息技术部负责人', channel: '企业消息', period: '周度', enabled: false },
    { id: 'sub-005', name: '供应链中心负责人', channel: '邮件', period: '月度', enabled: true },
    { id: 'sub-006', name: '法务合规部', channel: '邮件', period: '季度', enabled: false }
  ];
}

function seedIndexModels(): WarnIndexModel[] {
  return [
    {
      id: 'idx-001',
      code: 'WARN-IDX-001',
      name: '集团风险预警综合指数',
      scope: '全集团',
      status: 'PUBLISHED',
      score: 72.6,
      weights: [
        { dimension: '财务风险', weight: 28 },
        { dimension: '运营风险', weight: 26 },
        { dimension: '合规风险', weight: 22 },
        { dimension: '信息安全', weight: 14 },
        { dimension: '廉洁从业', weight: 10 }
      ],
      trend: [
        { period: '2026-07', score: 68.2 },
        { period: '2026-08', score: 69.5 },
        { period: '2026-09', score: 70.1 },
        { period: '2026-10', score: 71.0 },
        { period: '2026-11', score: 71.8 },
        { period: '2026-12', score: 72.6 }
      ],
      dimensionRows: [
        { dimension: '财务风险', score: 70.4, weight: 28, status: '关注' },
        { dimension: '运营风险', score: 73.8, weight: 26, status: '关注' },
        { dimension: '合规风险', score: 75.2, weight: 22, status: '正常' },
        { dimension: '信息安全', score: 68.5, weight: 14, status: '关注' },
        { dimension: '廉洁从业', score: 78.0, weight: 10, status: '正常' }
      ],
      publishedAt: '2026-12-20 10:00'
    },
    {
      id: 'idx-002',
      code: 'WARN-IDX-002',
      name: '财务领域预警指数',
      scope: '财务共享中心',
      status: 'PUBLISHED',
      score: 68.9,
      weights: [
        { dimension: '资金风险', weight: 34 },
        { dimension: '回款风险', weight: 30 },
        { dimension: '预算执行', weight: 20 },
        { dimension: '核算合规', weight: 16 }
      ],
      trend: [
        { period: '2026-07', score: 64.0 },
        { period: '2026-08', score: 65.6 },
        { period: '2026-09', score: 66.2 },
        { period: '2026-10', score: 67.4 },
        { period: '2026-11', score: 68.1 },
        { period: '2026-12', score: 68.9 }
      ],
      dimensionRows: [
        { dimension: '资金风险', score: 66.8, weight: 34, status: '关注' },
        { dimension: '回款风险', score: 65.2, weight: 30, status: '重点关注' },
        { dimension: '预算执行', score: 72.0, weight: 20, status: '正常' },
        { dimension: '核算合规', score: 73.5, weight: 16, status: '正常' }
      ],
      publishedAt: '2026-12-18 15:00'
    },
    {
      id: 'idx-003',
      code: 'WARN-IDX-003',
      name: '供应链领域预警指数',
      scope: '供应链中心',
      status: 'DRAFT',
      score: 74.2,
      weights: [
        { dimension: '价格风险', weight: 36 },
        { dimension: '交付风险', weight: 28 },
        { dimension: '供应商集中度', weight: 18 },
        { dimension: '质量风险', weight: 18 }
      ],
      trend: [
        { period: '2026-09', score: 76.0 },
        { period: '2026-10', score: 75.1 },
        { period: '2026-11', score: 74.6 },
        { period: '2026-12', score: 74.2 }
      ],
      dimensionRows: [
        { dimension: '价格风险', score: 71.5, weight: 36, status: '关注' },
        { dimension: '交付风险', score: 75.8, weight: 28, status: '正常' },
        { dimension: '供应商集中度', score: 76.0, weight: 18, status: '正常' },
        { dimension: '质量风险', score: 75.4, weight: 18, status: '正常' }
      ],
      publishedAt: null
    },
    {
      id: 'idx-004',
      code: 'WARN-IDX-004',
      name: '信息技术稳定性预警指数',
      scope: '信息技术部',
      status: 'PUBLISHED',
      score: 66.3,
      weights: [
        { dimension: '系统可用率', weight: 40 },
        { dimension: '故障响应', weight: 28 },
        { dimension: '变更风险', weight: 18 },
        { dimension: '数据备份', weight: 14 }
      ],
      trend: [
        { period: '2026-07', score: 71.0 },
        { period: '2026-08', score: 69.4 },
        { period: '2026-09', score: 68.0 },
        { period: '2026-10', score: 67.6 },
        { period: '2026-11', score: 67.0 },
        { period: '2026-12', score: 66.3 }
      ],
      dimensionRows: [
        { dimension: '系统可用率', score: 64.2, weight: 40, status: '重点关注' },
        { dimension: '故障响应', score: 68.0, weight: 28, status: '关注' },
        { dimension: '变更风险', score: 69.5, weight: 18, status: '正常' },
        { dimension: '数据备份', score: 68.8, weight: 14, status: '正常' }
      ],
      publishedAt: '2026-12-15 09:30'
    },
    {
      id: 'idx-005',
      code: 'WARN-IDX-005',
      name: '营销与客户预警指数',
      scope: '营销中心',
      status: 'DRAFT',
      score: 70.8,
      weights: [
        { dimension: '投诉风险', weight: 32 },
        { dimension: '回款风险', weight: 26 },
        { dimension: '客户流失', weight: 22 },
        { dimension: '合同合规', weight: 20 }
      ],
      trend: [
        { period: '2026-10', score: 72.5 },
        { period: '2026-11', score: 71.6 },
        { period: '2026-12', score: 70.8 }
      ],
      dimensionRows: [
        { dimension: '投诉风险', score: 69.0, weight: 32, status: '关注' },
        { dimension: '回款风险', score: 68.4, weight: 26, status: '关注' },
        { dimension: '客户流失', score: 72.2, weight: 22, status: '正常' },
        { dimension: '合同合规', score: 73.0, weight: 20, status: '正常' }
      ],
      publishedAt: null
    },
    {
      id: 'idx-006',
      code: 'WARN-IDX-006',
      name: '海外业务预警指数',
      scope: '海外事业部',
      status: 'PUBLISHED',
      score: 64.5,
      weights: [
        { dimension: '汇率风险', weight: 28 },
        { dimension: '回款风险', weight: 34 },
        { dimension: '合规风险', weight: 22 },
        { dimension: '地缘风险', weight: 16 }
      ],
      trend: [
        { period: '2026-07', score: 69.0 },
        { period: '2026-08', score: 67.8 },
        { period: '2026-09', score: 66.9 },
        { period: '2026-10', score: 66.0 },
        { period: '2026-11', score: 65.2 },
        { period: '2026-12', score: 64.5 }
      ],
      dimensionRows: [
        { dimension: '汇率风险', score: 67.0, weight: 28, status: '关注' },
        { dimension: '回款风险', score: 62.5, weight: 34, status: '重点关注' },
        { dimension: '合规风险', score: 66.8, weight: 22, status: '关注' },
        { dimension: '地缘风险', score: 64.0, weight: 16, status: '关注' }
      ],
      publishedAt: '2026-12-12 14:00'
    },
    {
      id: 'idx-007',
      code: 'WARN-IDX-007',
      name: '人力资源稳定性预警指数',
      scope: '人力资源部',
      status: 'DRAFT',
      score: 75.4,
      weights: [
        { dimension: '流失风险', weight: 38 },
        { dimension: '关键岗位覆盖', weight: 30 },
        { dimension: '合规用工', weight: 18 },
        { dimension: '培训覆盖', weight: 14 }
      ],
      trend: [
        { period: '2026-11', score: 76.2 },
        { period: '2026-12', score: 75.4 }
      ],
      dimensionRows: [
        { dimension: '流失风险', score: 73.0, weight: 38, status: '关注' },
        { dimension: '关键岗位覆盖', score: 76.5, weight: 30, status: '正常' },
        { dimension: '合规用工', score: 78.0, weight: 18, status: '正常' },
        { dimension: '培训覆盖', score: 75.8, weight: 14, status: '正常' }
      ],
      publishedAt: null
    },
    {
      id: 'idx-008',
      code: 'WARN-IDX-008',
      name: '合规管理预警指数',
      scope: '法务合规部',
      status: 'PUBLISHED',
      score: 77.1,
      weights: [
        { dimension: '合同合规', weight: 30 },
        { dimension: '义务变更跟踪', weight: 26 },
        { dimension: '违规线索', weight: 24 },
        { dimension: '合规培训', weight: 20 }
      ],
      trend: [
        { period: '2026-07', score: 75.0 },
        { period: '2026-08', score: 75.8 },
        { period: '2026-09', score: 76.2 },
        { period: '2026-10', score: 76.6 },
        { period: '2026-11', score: 76.9 },
        { period: '2026-12', score: 77.1 }
      ],
      dimensionRows: [
        { dimension: '合同合规', score: 76.0, weight: 30, status: '正常' },
        { dimension: '义务变更跟踪', score: 77.4, weight: 26, status: '正常' },
        { dimension: '违规线索', score: 78.0, weight: 24, status: '正常' },
        { dimension: '合规培训', score: 76.8, weight: 20, status: '正常' }
      ],
      publishedAt: '2026-12-10 11:00'
    }
  ];
}

function seedBenchmarks(): WarnBenchmarkRow[] {
  const rows: Array<Omit<WarnBenchmarkRow, 'badge'>> = [
    {
      id: 'bnc-001',
      code: 'WARN-BNC-001',
      name: '集团内存货周转对标',
      mode: 'INTERNAL',
      orgName: '制造一部',
      metricName: '存货周转率',
      selfValue: 32.4,
      benchmarkValue: 41.0,
      unit: '次/年',
      gap: -8.6,
      rank: 2,
      total: 10,
      note: '低于内部标杆单位 21%'
    },
    {
      id: 'bnc-002',
      code: 'WARN-BNC-002',
      name: '海外回款周期对标',
      mode: 'EXTERNAL',
      orgName: '海外事业部',
      metricName: '应收账款逾期率',
      selfValue: 18.6,
      benchmarkValue: 10.0,
      unit: '%',
      gap: 8.6,
      rank: 9,
      total: 10,
      note: '高于同行业标杆 8.6 个百分点'
    },
    {
      id: 'bnc-003',
      code: 'WARN-BNC-003',
      name: '付款审批时效对标',
      mode: 'INTERNAL',
      orgName: '财务共享中心',
      metricName: '付款审批超时率',
      selfValue: 9.2,
      benchmarkValue: 5.0,
      unit: '%',
      gap: 4.2,
      rank: 4,
      total: 10,
      note: '审批时长高于总部基准'
    },
    {
      id: 'bnc-004',
      code: 'WARN-BNC-004',
      name: '采购价格偏差对标',
      mode: 'EXTERNAL',
      orgName: '供应链中心',
      metricName: '采购价格偏差率',
      selfValue: 7.8,
      benchmarkValue: 3.0,
      unit: '%',
      gap: 4.8,
      rank: 7,
      total: 10,
      note: '主材价格偏差高于外部标杆'
    },
    {
      id: 'bnc-005',
      code: 'WARN-BNC-005',
      name: '费用预算执行对标',
      mode: 'INTERNAL',
      orgName: '营销中心',
      metricName: '费用预算执行率',
      selfValue: 104.5,
      benchmarkValue: 98.0,
      unit: '%',
      gap: 6.5,
      rank: 3,
      total: 10,
      note: '略超预算线'
    },
    {
      id: 'bnc-006',
      code: 'WARN-BNC-006',
      name: '客户服务质量对标',
      mode: 'INTERNAL',
      orgName: '营销中心',
      metricName: '客户投诉率',
      selfValue: 4.7,
      benchmarkValue: 2.5,
      unit: '%',
      gap: 2.2,
      rank: 6,
      total: 10,
      note: '投诉率高于内部平均水平'
    },
    {
      id: 'bnc-007',
      code: 'WARN-BNC-007',
      name: '系统可用性对标',
      mode: 'EXTERNAL',
      orgName: '信息技术部',
      metricName: '核心系统可用率',
      selfValue: 98.2,
      benchmarkValue: 99.8,
      unit: '%',
      gap: -1.6,
      rank: 10,
      total: 10,
      note: '未达到行业 SLA 标杆'
    },
    {
      id: 'bnc-008',
      code: 'WARN-BNC-008',
      name: '合同合规率对标',
      mode: 'INTERNAL',
      orgName: '法务合规部',
      metricName: '合同合规率',
      selfValue: 93.5,
      benchmarkValue: 97.0,
      unit: '%',
      gap: -3.5,
      rank: 1,
      total: 10,
      note: '差距在可接受区间'
    },
    {
      id: 'bnc-009',
      code: 'WARN-BNC-009',
      name: '关键岗位保留对标',
      mode: 'INTERNAL',
      orgName: '人力资源部',
      metricName: '关键岗位人员流失率',
      selfValue: 11.8,
      benchmarkValue: 8.0,
      unit: '%',
      gap: 3.8,
      rank: 5,
      total: 10,
      note: '流失率高于内部标杆'
    },
    {
      id: 'bnc-010',
      code: 'WARN-BNC-010',
      name: '资金归集效率对标',
      mode: 'EXTERNAL',
      orgName: '财务共享中心',
      metricName: '资金集中度',
      selfValue: 61.3,
      benchmarkValue: 80.0,
      unit: '%',
      gap: -18.7,
      rank: 8,
      total: 10,
      note: '资金归集率低于行业标杆'
    }
  ];
  return rows.map(r => ({ ...r, badge: badgeOfRank(r.rank) }));
}

function badgeOfRank(rank: number): WarnBenchBadge {
  if (rank <= 3) return 'RED';
  if (rank >= 8) return 'BLACK';
  return 'NONE';
}

function seedDqRules(): WarnDqRule[] {
  return [
    {
      id: 'dq-001',
      code: 'DQ-RULE-001',
      name: '付款单收款方主数据一致性',
      dataset: '财务共享中心 · 付款单',
      dimension: '一致性',
      result: 'FAIL',
      score: 82.4,
      lastRunAt: '2026-12-25 06:30',
      issueCount: 5,
      threshold: 95,
      issues: [
        { id: 'dq-iss-001', desc: '收款方银行账号与供应商主数据后四位不一致', level: 'HIGH', refCode: 'DQ-ISSUE-001' },
        { id: 'dq-iss-002', desc: '供应商名称存在简写与全称混用', level: 'MEDIUM', refCode: 'DQ-ISSUE-002' }
      ]
    },
    {
      id: 'dq-002',
      code: 'DQ-RULE-002',
      name: '订单关键字段完整性',
      dataset: '供应链中心 · 采购订单',
      dimension: '完整性',
      result: 'PASS',
      score: 97.8,
      lastRunAt: '2026-12-25 06:35',
      issueCount: 0,
      threshold: 95,
      issues: []
    },
    {
      id: 'dq-003',
      code: 'DQ-RULE-003',
      name: '销售合同条款准确性',
      dataset: '营销中心 · 销售合同',
      dimension: '准确性',
      result: 'WARN',
      score: 91.2,
      lastRunAt: '2026-12-25 06:40',
      issueCount: 3,
      threshold: 95,
      issues: [
        { id: 'dq-iss-003', desc: '交付期限条款与附件里程碑日期不一致', level: 'MEDIUM', refCode: 'DQ-ISSUE-003' }
      ]
    },
    {
      id: 'dq-004',
      code: 'DQ-RULE-004',
      name: '人事入离职信息及时性',
      dataset: '人力资源部 · 员工主数据',
      dimension: '及时性',
      result: 'PASS',
      score: 96.5,
      lastRunAt: '2026-12-25 06:45',
      issueCount: 1,
      threshold: 95,
      issues: [
        { id: 'dq-iss-004', desc: '离职生效日期晚于人事系统更新日期 2 天', level: 'LOW', refCode: 'DQ-ISSUE-004' }
      ]
    },
    {
      id: 'dq-005',
      code: 'DQ-RULE-005',
      name: '客户编码唯一性',
      dataset: '营销中心 · 客户主数据',
      dimension: '唯一性',
      result: 'FAIL',
      score: 88.0,
      lastRunAt: '2026-12-25 06:50',
      issueCount: 4,
      threshold: 95,
      issues: [
        { id: 'dq-iss-005', desc: '同一客户存在两个重复编码', level: 'HIGH', refCode: 'DQ-ISSUE-005' },
        { id: 'dq-iss-006', desc: '客户简称重复映射到多个编码', level: 'MEDIUM', refCode: 'DQ-ISSUE-006' }
      ]
    },
    {
      id: 'dq-006',
      code: 'DQ-RULE-006',
      name: '库存数量账实一致性',
      dataset: '制造一部 · 存货台账',
      dimension: '一致性',
      result: 'WARN',
      score: 93.1,
      lastRunAt: '2026-12-25 06:55',
      issueCount: 2,
      threshold: 95,
      issues: [
        { id: 'dq-iss-007', desc: '两批次原材料系统数量与盘点表存在尾差', level: 'MEDIUM', refCode: 'DQ-ISSUE-007' }
      ]
    },
    {
      id: 'dq-007',
      code: 'DQ-RULE-007',
      name: '费用报销单据完整性',
      dataset: '财务共享中心 · 报销单',
      dimension: '完整性',
      result: 'PASS',
      score: 98.6,
      lastRunAt: '2026-12-25 07:00',
      issueCount: 0,
      threshold: 95,
      issues: []
    },
    {
      id: 'dq-008',
      code: 'DQ-RULE-008',
      name: '主数据变更留痕及时性',
      dataset: '信息技术部 · 主数据日志',
      dimension: '及时性',
      result: 'WARN',
      score: 90.4,
      lastRunAt: '2026-12-25 07:05',
      issueCount: 3,
      threshold: 95,
      issues: [{ id: 'dq-iss-008', desc: '3 条主数据修改缺少变更审批人记录', level: 'MEDIUM', refCode: 'DQ-ISSUE-008' }]
    },
    {
      id: 'dq-009',
      code: 'DQ-RULE-009',
      name: '供应商资质有效期完整性',
      dataset: '供应链中心 · 供应商档案',
      dimension: '完整性',
      result: 'FAIL',
      score: 85.7,
      lastRunAt: '2026-12-25 07:10',
      issueCount: 6,
      threshold: 95,
      issues: [
        { id: 'dq-iss-009', desc: '供应商营业执照扫描件缺失', level: 'HIGH', refCode: 'DQ-ISSUE-009' },
        { id: 'dq-iss-010', desc: '资质证书到期日期未维护', level: 'MEDIUM', refCode: 'DQ-ISSUE-010' }
      ]
    }
  ];
}

export function resetWarnOpsDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  warnOpsState.events = clone(seedEvents());
  warnOpsState.tickets = clone(seedTickets());
  warnOpsState.reports = clone(seedReports());
  warnOpsState.subscriptions = clone(seedSubscriptions());
  warnOpsState.indexModels = clone(seedIndexModels());
  warnOpsState.benchmarks = clone(seedBenchmarks());
  warnOpsState.dqRules = clone(seedDqRules());
}

resetWarnOpsDemo();

// ---------------- 预警事件 ----------------

function findEvent(id: string): WarnEvent {
  const ev = warnOpsState.events.find(e => e.id === id);
  if (!ev) throw new Error('AUD-WARN-404 预警事件不存在');
  return ev;
}

export function eventPage(params: {
  keyword?: string;
  level?: string | null;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<WarnEvent> {
  const text = kw(params.keyword);
  const list = warnOpsState.events.filter(e => {
    if (params.level && e.level !== params.level) return false;
    if (params.status && e.status !== params.status) return false;
    if (text) {
      const hit = [e.code, e.indicatorName, e.objectName, e.orgName, e.ownerName, e.ruleCode].some(v =>
        kw(v).includes(text)
      );
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function eventDetail(id: string): { event: WarnEvent; ticket: WarnTicket | null } {
  const ev = findEvent(id);
  const ticket = warnOpsState.tickets.find(t => t.eventId === ev.id) || null;
  return { event: ev, ticket };
}

function assertEventMutable(ev: WarnEvent): void {
  if (ev.status === 'MERGED' || ev.status === 'FALSE') {
    throw new Error('AUD-WARN-409 已合并或标记误报的事件不可再流转');
  }
}

export function eventConfirm(id: string, opinion: string): void {
  const ev = findEvent(id);
  assertEventMutable(ev);
  if (!kw(opinion)) throw new Error('AUD-WARN-400 请填写核实意见');
  ev.status = 'CONFIRMED';
  ev.opinion = opinion.trim();
}

export function eventIgnore(id: string, opinion: string): void {
  const ev = findEvent(id);
  assertEventMutable(ev);
  if (!kw(opinion)) throw new Error('AUD-WARN-400 请填写忽略原因');
  ev.status = 'IGNORED';
  ev.opinion = opinion.trim();
}

export function eventMerge(id: string, targetId: string, opinion: string): void {
  const ev = findEvent(id);
  assertEventMutable(ev);
  if (id === targetId) throw new Error('AUD-WARN-400 不能合并到自身');
  const target = findEvent(targetId);
  if (target.status === 'MERGED' || target.status === 'FALSE') throw new Error('AUD-WARN-409 目标事件已不可合并');
  if (!kw(opinion)) throw new Error('AUD-WARN-400 请填写合并说明');
  ev.status = 'MERGED';
  ev.mergedInto = target.id;
  ev.opinion = opinion.trim();
}

export function eventFalse(id: string, opinion: string): void {
  const ev = findEvent(id);
  assertEventMutable(ev);
  if (!kw(opinion)) throw new Error('AUD-WARN-400 请填写误报判定依据');
  ev.status = 'FALSE';
  ev.opinion = opinion.trim();
}

// ---------------- 预警工单 ----------------

function findTicket(id: string): WarnTicket {
  const t = warnOpsState.tickets.find(x => x.id === id);
  if (!t) throw new Error('AUD-WARN-404 预警工单不存在');
  return t;
}

const TICKET_NEXT: Record<WarnTicketStageKey, WarnTicketStageKey | null> = {
  VERIFY: 'RECTIFY',
  RECTIFY: 'REVIEW',
  REVIEW: 'CLOSED',
  CLOSED: null
};

export function ticketPage(params: {
  keyword?: string;
  status?: string | null;
  overdue?: number | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<WarnTicket> {
  const text = kw(params.keyword);
  const list = warnOpsState.tickets.filter(t => {
    if (params.status && t.status !== params.status) return false;
    if (params.overdue === 1 && t.overdueDays <= 0) return false;
    if (params.overdue === 0 && t.overdueDays > 0) return false;
    if (text) {
      const hit = [t.code, t.title, t.eventName, t.orgName, t.assignee].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function ticketDetail(id: string): WarnTicket {
  return findTicket(id);
}

export function ticketAdvance(id: string, stage: WarnTicketStageKey, opinion: string): void {
  const t = findTicket(id);
  if (t.status === 'CLOSED') throw new Error('AUD-WARN-409 工单已关闭，不可再流转');
  const expected = TICKET_NEXT[t.status];
  if (stage !== t.status && stage !== expected) {
    throw new Error(`AUD-WARN-409 工单当前为「${ticketStageLabel(t.status)}」，不可直接流转到该环节`);
  }
  if (!kw(opinion)) throw new Error('AUD-WARN-400 请填写环节意见');
  t.status = stage;
  t.timeline.push({ stage, action: ticketStageLabel(stage), by: t.assignee, at: now(), opinion: opinion.trim() });
  if (stage === 'CLOSED') t.overdueDays = 0;
}

export function ticketUpload(id: string): WarnTicketAttachment {
  const t = findTicket(id);
  const att: WarnTicketAttachment = { name: `补充材料-${t.timeline.length}.pdf`, size: '180 KB' };
  t.attachments.push(att);
  return att;
}

export function ticketStageLabel(stage: WarnTicketStageKey): string {
  const map: Record<WarnTicketStageKey, string> = {
    VERIFY: '核实中',
    RECTIFY: '整改中',
    REVIEW: '复核中',
    CLOSED: '已关闭'
  };
  return map[stage];
}

// ---------------- 预警报告与订阅 ----------------

export function reportPage(params: {
  keyword?: string;
  template?: string | null;
  period?: string | null;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<WarnReport> {
  const text = kw(params.keyword);
  const list = warnOpsState.reports.filter(r => {
    if (params.template && r.template !== params.template) return false;
    if (params.period && r.period !== params.period) return false;
    if (params.status && r.status !== params.status) return false;
    if (text && ![r.code, r.title, r.publisher].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

function aggregateReport(): Pick<
  WarnReport,
  'total' | 'critical' | 'high' | 'medium' | 'low' | 'handledRate' | 'topIndicators'
> {
  const events = warnOpsState.events;
  const total = events.length;
  const by = (lv: WarnEventLevel) => events.filter(e => e.level === lv).length;
  const handled = events.filter(
    e =>
      e.status === 'CONFIRMED' ||
      String(e.status) === 'CLOSED' ||
      e.status === 'MERGED' ||
      e.status === 'FALSE' ||
      e.status === 'IGNORED'
  ).length;
  const indicatorMap = new Map<string, { value: number; count: number }>();
  events.forEach(e => {
    const cur = indicatorMap.get(e.indicatorName) || { value: e.currentValue, count: 0 };
    cur.count += 1;
    indicatorMap.set(e.indicatorName, cur);
  });
  const topIndicators = [...indicatorMap.entries()]
    .map(([name, v]) => ({ name, value: v.value, count: v.count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
  return {
    total,
    critical: by('CRITICAL'),
    high: by('HIGH'),
    medium: by('MEDIUM'),
    low: by('LOW'),
    handledRate: total ? Math.round((handled / total) * 1000) / 10 : 0,
    topIndicators
  };
}

export function reportGenerate(id: string): WarnReport {
  const r = warnOpsState.reports.find(x => x.id === id);
  if (!r) throw new Error('AUD-WARN-404 预警报告不存在');
  const agg = aggregateReport();
  Object.assign(r, agg, { generatedAt: now(), status: 'GENERATED' });
  return r;
}

export function reportPublish(id: string): WarnReport {
  const r = warnOpsState.reports.find(x => x.id === id);
  if (!r) throw new Error('AUD-WARN-404 预警报告不存在');
  if (r.status !== 'GENERATED') throw new Error('AUD-WARN-409 请先生成报告预览，再发布');
  r.status = 'PUBLISHED';
  r.publisher ||= '内控管理部';
  return r;
}

export function subscriptionList(): WarnSubscription[] {
  return [...warnOpsState.subscriptions];
}

export function subscriptionToggle(id: string): WarnSubscription {
  const s = warnOpsState.subscriptions.find(x => x.id === id);
  if (!s) throw new Error('AUD-WARN-404 订阅记录不存在');
  s.enabled = !s.enabled;
  return s;
}

export function subscriptionCreate(cmd: { name: string; channel: string; period: string }): WarnSubscription {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-WARN-400 订阅名称不能为空');
  const sub: WarnSubscription = {
    id: uid('sub'),
    name,
    channel: cmd.channel || '邮件',
    period: cmd.period || '月度',
    enabled: true
  };
  warnOpsState.subscriptions.push(sub);
  return sub;
}

// ---------------- 风险预警指数 ----------------

export function indexModelList(): WarnIndexModel[] {
  return [...warnOpsState.indexModels];
}

export function indexModelDetail(id: string): WarnIndexModel {
  const m = warnOpsState.indexModels.find(x => x.id === id);
  if (!m) throw new Error('AUD-WARN-404 指数模型不存在');
  return m;
}

export function indexSaveWeights(id: string, weights: WarnIndexWeight[]): WarnIndexModel {
  const m = indexModelDetail(id);
  const sum = weights.reduce((acc, w) => acc + Number(w.weight) || 0, 0);
  if (Math.abs(sum - 100) > 0.01) throw new Error(`AUD-WARN-400 权重合计必须为 100%，当前为 ${sum}%`);
  m.weights = weights.map(w => ({ dimension: w.dimension, weight: Number(w.weight) }));
  m.dimensionRows.forEach(row => {
    const hit = weights.find(w => w.dimension === row.dimension);
    if (hit) row.weight = Number(hit.weight);
  });
  return m;
}

export function indexPublish(id: string): WarnIndexModel {
  const m = indexModelDetail(id);
  if (m.status === 'PUBLISHED') throw new Error('AUD-WARN-409 模型已发布');
  m.status = 'PUBLISHED';
  m.publishedAt = now();
  return m;
}

// ---------------- 对标管理 ----------------

export function benchmarkList(params: {
  keyword?: string;
  mode?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<WarnBenchmarkRow> {
  const text = kw(params.keyword);
  const list = warnOpsState.benchmarks.filter(b => {
    if (params.mode && b.mode !== params.mode) return false;
    if (text && ![b.code, b.name, b.orgName, b.metricName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function benchmarkRedBlack(): { red: WarnBenchmarkRow[]; black: WarnBenchmarkRow[] } {
  const sorted = [...warnOpsState.benchmarks].sort((a, b) => a.rank - b.rank);
  return { red: sorted.slice(0, 3), black: sorted.slice(-3) };
}

// ---------------- 数据质量 ----------------

export function dqRuleList(): WarnDqRule[] {
  return [...warnOpsState.dqRules];
}

export function dqRuleDetail(id: string): WarnDqRule {
  const r = warnOpsState.dqRules.find(x => x.id === id);
  if (!r) throw new Error('AUD-WARN-404 数据质量规则不存在');
  return r;
}

export function dqGenerateTicket(ruleId: string, issueId: string): WarnTicket {
  const rule = dqRuleDetail(ruleId);
  const issue = rule.issues.find(i => i.id === issueId);
  if (!issue) throw new Error('AUD-WARN-404 质量问题不存在');
  const ticket: WarnTicket = {
    id: uid('tkt'),
    code: `WARN-TKT-${String(warnOpsState.tickets.length + 1).padStart(3, '0')}`,
    eventId: null,
    eventCode: issue.refCode,
    eventName: `${rule.name} · ${issue.desc}`,
    orgName: rule.dataset.split(' · ')[0] || '内控管理部',
    title: `数据质量问题整改：${issue.desc}`,
    level: issue.level,
    status: 'VERIFY',
    overdueDays: 0,
    deadline: dayjs().add(7, 'day').format('YYYY-MM-DD'),
    assignee: '内控管理部',
    createdAt: now(),
    timeline: [
      { stage: 'VERIFY', action: '核实', by: '内控管理部', at: now(), opinion: '由数据质量规则触发，待核实并整改。' }
    ],
    attachments: []
  };
  warnOpsState.tickets.push(ticket);
  return ticket;
}

// ============================================================================
// C08 深度补齐：台账新增 / 编辑 / 删除 / 子表维护（前端演示内存态，刷新复位）
// 既有种子 ID 与跨模块引用保持不变；以下函数仅做会话内增量与删除。
// ============================================================================

function assertText(v: unknown, label: string): string {
  const s = String(v ?? '').trim();
  if (!s) throw new Error(`AUD-WARN-400 ${label}不能为空`);
  return s;
}

// ---------------- 预警事件 ----------------

export interface EventCmd {
  indicatorName: string;
  indicatorCode?: string;
  objectName?: string;
  orgName?: string;
  level: WarnEventLevel;
  currentValue: number;
  threshold: number;
  unit?: string;
  ownerName?: string;
  ruleCode?: string;
}

export function eventCreate(cmd: EventCmd): string {
  const indicatorName = assertText(cmd.indicatorName, '预警指标');
  const currentValue = Number(cmd.currentValue);
  const threshold = Number(cmd.threshold);
  if (!Number.isFinite(currentValue) || !Number.isFinite(threshold)) {
    throw new TypeError('AUD-WARN-400 当前值与阈值必须为数字');
  }
  if (currentValue < 0 || threshold < 0) throw new Error('AUD-WARN-422 数值不能为负');
  const id = uid('evt');
  const ts = now();
  const ev: WarnEvent = {
    id,
    code: `WARN-EVT-${String(warnOpsState.events.length + 1).padStart(3, '0')}`,
    indicatorCode: cmd.indicatorCode || 'MANUAL',
    indicatorName,
    objectName: cmd.objectName || '人工登记',
    orgName: cmd.orgName || '内控管理部',
    level: cmd.level,
    status: 'NEW',
    currentValue,
    threshold,
    unit: cmd.unit || '',
    exceedRatio: threshold > 0 ? Math.round(((currentValue - threshold) / threshold) * 1000) / 10 : 0,
    trend: [currentValue],
    firstAt: ts,
    lastAt: ts,
    ownerName: cmd.ownerName || '值班审计员',
    ruleCode: cmd.ruleCode || 'MANUAL-REG',
    opinion: '',
    mergedInto: null
  };
  warnOpsState.events.unshift(ev);
  return id;
}

export function eventRemove(id: string): void {
  const ev = findEvent(id);
  const openTicket = warnOpsState.tickets.find(t => t.eventId === ev.id && t.status !== 'CLOSED');
  if (openTicket) {
    throw new Error(`AUD-WARN-409 事件已关联未关闭工单「${openTicket.code}」，请先闭环或删除工单`);
  }
  warnOpsState.events = warnOpsState.events.filter(e => e.id !== id);
}

// ---------------- 预警工单 ----------------

export interface TicketCmd {
  title: string;
  eventName?: string;
  orgName?: string;
  level?: WarnEventLevel;
  assignee?: string;
  deadline?: string;
}

export function ticketCreate(cmd: TicketCmd): string {
  const title = assertText(cmd.title, '工单标题');
  const id = uid('tkt');
  const ts = now();
  const ticket: WarnTicket = {
    id,
    code: `WARN-TKT-${String(warnOpsState.tickets.length + 1).padStart(3, '0')}`,
    eventId: null,
    eventCode: 'MANUAL',
    eventName: cmd.eventName || '人工建单',
    orgName: cmd.orgName || '内控管理部',
    title,
    level: cmd.level || 'MEDIUM',
    status: 'VERIFY',
    overdueDays: 0,
    deadline: cmd.deadline || dayjs().add(7, 'day').format('YYYY-MM-DD'),
    assignee: cmd.assignee || '内控管理部',
    createdAt: ts,
    timeline: [
      { stage: 'VERIFY', action: '核实', by: cmd.assignee || '内控管理部', at: ts, opinion: '人工创建工单，待核实。' }
    ],
    attachments: []
  };
  warnOpsState.tickets.unshift(ticket);
  return id;
}

export function ticketUpdate(
  id: string,
  patch: Partial<Pick<WarnTicket, 'title' | 'assignee' | 'deadline' | 'level' | 'orgName'>>
): void {
  const t = findTicket(id);
  if (t.status === 'CLOSED') throw new Error('AUD-WARN-409 已关闭工单不可编辑');
  if (patch.title !== undefined) t.title = assertText(patch.title, '工单标题');
  if (patch.assignee !== undefined) t.assignee = assertText(patch.assignee, '承办人');
  if (patch.deadline !== undefined) t.deadline = assertText(patch.deadline, '截止日期');
  if (patch.level !== undefined) t.level = patch.level;
  if (patch.orgName !== undefined) t.orgName = patch.orgName;
}

export function ticketRemove(id: string): void {
  const t = findTicket(id);
  if (t.status === 'CLOSED') throw new Error('AUD-WARN-409 已关闭工单为闭环留痕记录，不可删除');
  warnOpsState.tickets = warnOpsState.tickets.filter(x => x.id !== id);
}

export function ticketAttachmentRemove(id: string, index: number): void {
  const t = findTicket(id);
  if (index < 0 || index >= t.attachments.length) throw new Error('AUD-WARN-404 附件不存在');
  t.attachments.splice(index, 1);
}

// ---------------- 预警报告 / 订阅 ----------------

export interface ReportCmd {
  title: string;
  template: string;
  period: string;
}

export function reportCreate(cmd: ReportCmd): string {
  const title = assertText(cmd.title, '报告标题');
  const id = uid('rpt');
  const r: WarnReport = {
    id,
    code: `WARN-RPT-${String(warnOpsState.reports.length + 1).padStart(3, '0')}`,
    title,
    template: cmd.template || '月度预警报告',
    period: cmd.period || dayjs().format('YYYY-MM'),
    status: 'DRAFT',
    generatedAt: null,
    publisher: '',
    total: 0,
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    handledRate: 0,
    topIndicators: []
  };
  warnOpsState.reports.unshift(r);
  return id;
}

export function reportUpdate(id: string, cmd: ReportCmd): void {
  const r = warnOpsState.reports.find(x => x.id === id);
  if (!r) throw new Error('AUD-WARN-404 预警报告不存在');
  if (r.status !== 'DRAFT') throw new Error('AUD-WARN-409 仅草稿状态报告可编辑，已生成/发布报告请新建版本');
  r.title = assertText(cmd.title, '报告标题');
  r.template = cmd.template;
  r.period = cmd.period;
}

export function reportRemove(id: string): void {
  const r = warnOpsState.reports.find(x => x.id === id);
  if (!r) throw new Error('AUD-WARN-404 预警报告不存在');
  if (r.status !== 'DRAFT') throw new Error('AUD-WARN-409 仅草稿报告可删除，已生成/发布报告须保留留痕');
  warnOpsState.reports = warnOpsState.reports.filter(x => x.id !== id);
}

export function subscriptionRemove(id: string): void {
  warnOpsState.subscriptions = warnOpsState.subscriptions.filter(s => s.id !== id);
}

// ---------------- 指数模型 ----------------

export function indexModelRemove(id: string): void {
  const m = indexModelDetail(id);
  if (m.status === 'PUBLISHED') throw new Error('AUD-WARN-409 已发布指数模型不可删除，请先停用或保留版本');
  warnOpsState.indexModels = warnOpsState.indexModels.filter(x => x.id !== id);
}

export interface IndexModelCmd {
  name: string;
  code?: string;
  scope?: string;
}

export function indexModelCreate(cmd: IndexModelCmd): string {
  const name = assertText(cmd.name, '模型名称');
  const id = uid('idx');
  const dims = ['风险暴露', '控制有效性', '整改闭环', '数据质量'];
  const weights = dims.map(dimension => ({ dimension, weight: 25 }));
  const model: WarnIndexModel = {
    id,
    code: cmd.code || `WARN-IDX-${String(warnOpsState.indexModels.length + 1).padStart(3, '0')}`,
    name,
    scope: cmd.scope || '集团合并口径',
    status: 'DRAFT',
    score: 0,
    weights,
    trend: [],
    dimensionRows: dims.map(dimension => ({ dimension, score: 0, weight: 25, status: '待评估' })),
    publishedAt: null
  };
  warnOpsState.indexModels.unshift(model);
  return id;
}

// ---------------- 对标管理 ----------------

export interface BenchmarkCmd {
  code: string;
  name: string;
  mode: WarnBenchmarkRow['mode'];
  orgName: string;
  metricName: string;
  selfValue: number;
  benchmarkValue: number;
  unit: string;
  rank: number;
  total: number;
  note?: string;
}

function normalizeBenchmark(cmd: BenchmarkCmd): Omit<WarnBenchmarkRow, 'id'> {
  const code = assertText(cmd.code, '对标编号');
  const name = assertText(cmd.name, '对标名称');
  const metricName = assertText(cmd.metricName, '指标名称');
  const selfValue = Number(cmd.selfValue);
  const benchmarkValue = Number(cmd.benchmarkValue);
  if (!Number.isFinite(selfValue) || !Number.isFinite(benchmarkValue)) {
    throw new TypeError('AUD-WARN-400 对标数值必须为数字');
  }
  const gap = Math.round((selfValue - benchmarkValue) * 100) / 100;
  let badge: WarnBenchmarkRow['badge'] = 'NONE';
  if (gap > 0) badge = 'RED';
  else if (gap < 0) badge = 'BLACK';
  return {
    code,
    name,
    mode: cmd.mode === 'EXTERNAL' ? 'EXTERNAL' : 'INTERNAL',
    orgName: cmd.orgName || '集团总部',
    metricName,
    selfValue,
    benchmarkValue,
    unit: cmd.unit || '',
    gap,
    rank: Number(cmd.rank) || 0,
    total: Number(cmd.total) || 0,
    badge,
    note: cmd.note || ''
  };
}

export function benchmarkCreate(cmd: BenchmarkCmd): string {
  const row: WarnBenchmarkRow = { id: uid('bm'), ...normalizeBenchmark(cmd) };
  warnOpsState.benchmarks.unshift(row);
  return row.id;
}

export function benchmarkUpdate(id: string, cmd: BenchmarkCmd): void {
  const row = warnOpsState.benchmarks.find(b => b.id === id);
  if (!row) throw new Error('AUD-WARN-404 对标记录不存在');
  Object.assign(row, normalizeBenchmark(cmd));
}

export function benchmarkRemove(id: string): void {
  warnOpsState.benchmarks = warnOpsState.benchmarks.filter(b => b.id !== id);
}

// ---------------- 数据质量规则与问题 ----------------

export interface DqRuleCmd {
  code: string;
  name: string;
  dataset: string;
  dimension: string;
  threshold: number;
  result?: WarnDqResult;
}

export function dqRuleCreate(cmd: DqRuleCmd): string {
  const name = assertText(cmd.name, '规则名称');
  const id = uid('dq');
  const rule: WarnDqRule = {
    id,
    code: cmd.code || `DQ-RULE-${String(warnOpsState.dqRules.length + 1).padStart(3, '0')}`,
    name,
    dataset: assertText(cmd.dataset, '监控数据集'),
    dimension: cmd.dimension || '完整性',
    result: cmd.result || 'WARN',
    score: 0,
    lastRunAt: now(),
    issueCount: 0,
    threshold: Number(cmd.threshold) || 0,
    issues: []
  };
  warnOpsState.dqRules.unshift(rule);
  return id;
}

export function dqRuleUpdate(id: string, cmd: DqRuleCmd): void {
  const r = dqRuleDetail(id);
  r.name = assertText(cmd.name, '规则名称');
  r.dataset = assertText(cmd.dataset, '监控数据集');
  r.dimension = cmd.dimension || r.dimension;
  r.threshold = Number(cmd.threshold) || 0;
  if (cmd.result) r.result = cmd.result;
}

export function dqRuleRemove(id: string): void {
  warnOpsState.dqRules = warnOpsState.dqRules.filter(r => r.id !== id);
}

export function dqIssueAdd(ruleId: string, issue: { desc: string; level: WarnEventLevel; refCode: string }): string {
  const r = dqRuleDetail(ruleId);
  const desc = assertText(issue.desc, '问题描述');
  const id = uid('dq-iss');
  const refCode = issue.refCode || `DQ-${Date.now().toString(36).toUpperCase()}`;
  r.issues.push({ id, desc, level: issue.level || 'MEDIUM', refCode });
  r.issueCount = r.issues.length;
  return id;
}

export function dqIssueRemove(ruleId: string, issueId: string): void {
  const r = dqRuleDetail(ruleId);
  r.issues = r.issues.filter(i => i.id !== issueId);
  r.issueCount = r.issues.length;
}

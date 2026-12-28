/**
 * 20261225-chenweihua：W11 配置中心 · 日历 / 消息模板订阅 / 定时任务 / 开放集成演示内存库。
 * 演示态启停、试发、手动触发、投递重放等实时改写本内存库，resetCfgOpsDemo() 复位。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';
import { nowText } from './depth-C12';

// ---------------- 类型定义 ----------------

export interface Holiday {
  id: string;
  name: string;
  start: string;
  end: string;
  days: number;
}

export interface Milestone {
  id: string;
  name: string;
  date: string;
  description: string;
  enabled: boolean;
}

export type NotifyChannel = 'INNER' | 'EMAIL' | 'SMS';

export interface NotifyTemplate {
  id: string;
  scene: string;
  channel: NotifyChannel;
  title: string;
  body: string;
  variables: string[];
  status: 'ENABLE' | 'DISABLE';
  updatedAt: string;
  ownerName: string;
}

export interface Subscription {
  id: string;
  eventType: string;
  roleName: string;
  channel: NotifyChannel;
  enabled: boolean;
}

export type JobStatus = 'RUNNING' | 'PAUSED' | 'ERROR';

export interface ScheduledJob {
  id: string;
  name: string;
  cron: string;
  lastRun: string;
  nextRun: string;
  duration: string;
  status: JobStatus;
  description: string;
  ownerName: string;
}

export interface JobLog {
  id: string;
  jobId: string;
  startedAt: string;
  duration: string;
  result: '成功' | '失败';
  message: string;
}

export interface OpenApp {
  id: string;
  appKey: string;
  appName: string;
  status: 'ACTIVE' | 'DISABLED';
  createdAt: string;
  description: string;
}

export interface Webhook {
  id: string;
  name: string;
  appId: string;
  eventType: string;
  url: string;
  enabled: boolean;
  secretMask: string;
}

export type DeliveryStatus = 'SUCCESS' | 'FAIL' | 'RETRY';

export interface DeliveryLog {
  id: string;
  webhookId: string;
  event: string;
  at: string;
  status: DeliveryStatus;
  attempts: number;
  target: string;
}

// ---------------- 内存状态 ----------------

export const cfgOpsState = reactive({
  holidays: [] as Holiday[],
  milestones: [] as Milestone[],
  templates: [] as NotifyTemplate[],
  subscriptions: [] as Subscription[],
  jobs: [] as ScheduledJob[],
  jobLogs: [] as JobLog[],
  apps: [] as OpenApp[],
  webhooks: [] as Webhook[],
  deliveries: [] as DeliveryLog[]
});

let seq = 6000;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 播种 / 复位 ----------------

export function resetCfgOpsDemo(): void {
  cfgOpsState.holidays = [
    { id: 'HD-001', name: '元旦', start: '2026-01-01', end: '2026-01-01', days: 1 },
    { id: 'HD-002', name: '春节', start: '2026-02-16', end: '2026-02-22', days: 7 },
    { id: 'HD-003', name: '清明节', start: '2026-04-04', end: '2026-04-06', days: 3 },
    { id: 'HD-004', name: '劳动节', start: '2026-05-01', end: '2026-05-05', days: 5 },
    { id: 'HD-005', name: '端午节', start: '2026-06-19', end: '2026-06-21', days: 3 },
    { id: 'HD-006', name: '中秋节', start: '2026-09-25', end: '2026-09-27', days: 3 },
    { id: 'HD-007', name: '国庆节', start: '2026-10-01', end: '2026-10-07', days: 7 },
    { id: 'HD-008', name: '集团年中休', start: '2026-07-18', end: '2026-07-18', days: 1 }
  ];

  cfgOpsState.milestones = [
    {
      id: 'MS-001',
      name: '内控手册定稿时点',
      date: '2026-06-30',
      description: '年度内控手册、制度与风险分类框架完成定稿并发布。',
      enabled: true
    },
    {
      id: 'MS-002',
      name: '风险本地化归集时点',
      date: '2026-09-30',
      description: '各二级单位完成风险清单本地化填报与审核，归集至集团风险库。',
      enabled: true
    },
    {
      id: 'MS-003',
      name: '控制测试完成时点',
      date: '2026-10-31',
      description: '关键控制穿行测试与控制测试全部完成，形成测试底稿。',
      enabled: true
    },
    {
      id: 'MS-004',
      name: '年度内控评价时点',
      date: '2026-12-15',
      description: '完成年度内控评价与缺陷分级，形成评价报告征求意见稿。',
      enabled: true
    },
    {
      id: 'MS-005',
      name: '审计报告出具时点',
      date: '2026-12-31',
      description: '年度审计报告经三级复核后正式出具并归档。',
      enabled: false
    }
  ];

  cfgOpsState.templates = [
    {
      id: 'NT-001',
      scene: '项目立项审批提醒',
      channel: 'INNER',
      title: '【审计通知】项目立项待审批',
      body: '项目「{{项目名称}}」已提交立项，请{{审批角色}}及时审批。申请人：{{项目负责人}}。',
      variables: ['项目名称', '审批角色', '项目负责人'],
      status: 'ENABLE',
      updatedAt: '2026-12-08 09:15',
      ownerName: '张伟'
    },
    {
      id: 'NT-002',
      scene: '报告待复核提醒',
      channel: 'EMAIL',
      title: '审计报告待复核：{{报告编号}}',
      body: '复核人您好，报告「{{报告编号}} - {{项目名称}}」已提交复核，请于{{截止日期}}前完成复核。',
      variables: ['报告编号', '项目名称', '截止日期'],
      status: 'ENABLE',
      updatedAt: '2026-12-10 14:40',
      ownerName: '陈静'
    },
    {
      id: 'NT-003',
      scene: '缺陷整改超期预警',
      channel: 'SMS',
      title: '整改超期提醒：{{缺陷编号}}',
      body: '{{责任部门}}：缺陷「{{缺陷编号}}」整改已超期，请立即跟进并反馈证据。',
      variables: ['缺陷编号', '责任部门'],
      status: 'ENABLE',
      updatedAt: '2026-12-12 10:08',
      ownerName: '马丽'
    },
    {
      id: 'NT-004',
      scene: '证据上传提醒',
      channel: 'INNER',
      title: '请补充底稿证据：{{底稿编号}}',
      body: '底稿「{{底稿编号}}」缺少支撑证据，请{{项目负责人}}于{{截止日期}}前补充上传。',
      variables: ['底稿编号', '项目负责人', '截止日期'],
      status: 'ENABLE',
      updatedAt: '2026-12-15 16:22',
      ownerName: '刘志强'
    },
    {
      id: 'NT-005',
      scene: '法规变更通知',
      channel: 'EMAIL',
      title: '合规义务更新：{{法规名称}}',
      body: '《{{法规名称}}》已发布变更，涉及{{影响范围}}，请合规专员评估影响并更新义务清单。',
      variables: ['法规名称', '影响范围'],
      status: 'DISABLE',
      updatedAt: '2026-11-20 11:36',
      ownerName: '林芳'
    },
    {
      id: 'NT-006',
      scene: '外部账号到期提醒',
      channel: 'EMAIL',
      title: '外部账号 {{账号}} 即将到期',
      body: '账号 {{账号}}（{{单位}}）将于{{到期日期}}到期，请联系管理员办理延期或回收。',
      variables: ['账号', '单位', '到期日期'],
      status: 'ENABLE',
      updatedAt: '2026-12-18 09:50',
      ownerName: '李慧敏'
    },
    {
      id: 'NT-007',
      scene: '定时任务失败告警',
      channel: 'SMS',
      title: '定时任务执行失败：{{任务名称}}',
      body: '任务「{{任务名称}}」最近一次执行失败，耗时{{耗时}}，请运维人员排查。',
      variables: ['任务名称', '耗时'],
      status: 'ENABLE',
      updatedAt: '2026-12-19 18:05',
      ownerName: '何静'
    }
  ];

  cfgOpsState.subscriptions = [
    { id: 'SUB-001', eventType: '项目立项审批提醒', roleName: '审计项目负责人', channel: 'INNER', enabled: true },
    { id: 'SUB-002', eventType: '报告待复核提醒', roleName: '审计项目负责人', channel: 'EMAIL', enabled: true },
    { id: 'SUB-003', eventType: '缺陷整改超期预警', roleName: '风险业务 owner', channel: 'SMS', enabled: true },
    { id: 'SUB-004', eventType: '证据上传提醒', roleName: '审计专员', channel: 'INNER', enabled: true },
    { id: 'SUB-005', eventType: '法规变更通知', roleName: '合规法务专员', channel: 'EMAIL', enabled: false },
    { id: 'SUB-006', eventType: '外部账号到期提醒', roleName: '审计系统管理员', channel: 'EMAIL', enabled: true },
    { id: 'SUB-007', eventType: '定时任务失败告警', roleName: '信息安全专员', channel: 'SMS', enabled: true }
  ];

  cfgOpsState.jobs = [
    {
      id: 'JOB-001',
      name: '风险指标每日快照',
      cron: '0 30 6 * * ?',
      lastRun: '2026-12-25 06:30:12',
      nextRun: '2026-12-26 06:30:00',
      duration: '18.4s',
      status: 'RUNNING',
      description: '每日 6:30 采集 KRI/KCI 当前值并生成趋势快照。',
      ownerName: '何静'
    },
    {
      id: 'JOB-002',
      name: '底稿证据完整性校验',
      cron: '0 0 8 * * ?',
      lastRun: '2026-12-25 08:00:05',
      nextRun: '2026-12-26 08:00:00',
      duration: '42.1s',
      status: 'RUNNING',
      description: '校验在途项目底稿与证据的挂接完整性，缺失项生成待办。',
      ownerName: '刘志强'
    },
    {
      id: 'JOB-003',
      name: '缺陷整改超期扫描',
      cron: '0 15 9 * * 1-5',
      lastRun: '2026-12-25 09:15:40',
      nextRun: '2026-12-26 09:15:00',
      duration: '9.7s',
      status: 'RUNNING',
      description: '工作日扫描已超期未关闭缺陷，触发整改预警消息。',
      ownerName: '马丽'
    },
    {
      id: 'JOB-004',
      name: '合规义务到期跟踪',
      cron: '0 30 10 1 * ?',
      lastRun: '2026-12-01 10:30:18',
      nextRun: '2027-01-01 10:30:00',
      duration: '26.3s',
      status: 'RUNNING',
      description: '每月初梳理到期法规与合规义务，推送合规专员复核。',
      ownerName: '林芳'
    },
    {
      id: 'JOB-005',
      name: '审计数据归档清理',
      cron: '0 0 23 最后 * ?',
      lastRun: '2026-11-30 23:00:55',
      nextRun: '2026-12-31 23:00:00',
      duration: '1m 12s',
      status: 'PAUSED',
      description: '月末归档已结项项目的历史数据，清理临时缓存文件。',
      ownerName: '王建国'
    },
    {
      id: 'JOB-006',
      name: '外部访问日志汇总',
      cron: '0 20 17 * * ?',
      lastRun: '2026-12-25 17:20:31',
      nextRun: '2026-12-26 17:20:00',
      duration: '15.9s',
      status: 'ERROR',
      description: '汇总外部账号当日访问日志并生成异常行为摘要。',
      ownerName: '何静'
    },
    {
      id: 'JOB-007',
      name: 'AI 风险摘要批量生成',
      cron: '0 10 20 * * ?',
      lastRun: '2026-12-24 20:10:02',
      nextRun: '2026-12-25 20:10:00',
      duration: '3m 05s',
      status: 'RUNNING',
      description: '夜间批量为新增风险与缺陷生成 AI 摘要初稿，人工复核后入库。',
      ownerName: '李慧敏'
    },
    {
      id: 'JOB-008',
      name: '报表口径数据对账',
      cron: '0 0 5 * * ?',
      lastRun: '2026-12-25 05:00:44',
      nextRun: '2026-12-26 05:00:00',
      duration: '31.8s',
      status: 'PAUSED',
      description: '对账审计业务库与驾驶舱汇总口径，差异项输出对账报告。',
      ownerName: '陈静'
    }
  ];

  cfgOpsState.jobLogs = [
    {
      id: 'JLOG-001',
      jobId: 'JOB-001',
      startedAt: '2026-12-25 06:30:12',
      duration: '18.4s',
      result: '成功',
      message: '采集指标 126 项，快照已写入趋势表。'
    },
    {
      id: 'JLOG-002',
      jobId: 'JOB-002',
      startedAt: '2026-12-25 08:00:05',
      duration: '42.1s',
      result: '成功',
      message: '校验底稿 48 份，发现 3 份缺证据，已生成待办。'
    },
    {
      id: 'JLOG-003',
      jobId: 'JOB-003',
      startedAt: '2026-12-25 09:15:40',
      duration: '9.7s',
      result: '成功',
      message: '扫描缺陷 57 项，超期 2 项，预警消息已投递。'
    },
    {
      id: 'JLOG-004',
      jobId: 'JOB-006',
      startedAt: '2026-12-25 17:20:31',
      duration: '15.9s',
      result: '失败',
      message: '日志导出服务连接超时，重试 3 次后仍失败，请检查网络策略。'
    },
    {
      id: 'JLOG-005',
      jobId: 'JOB-007',
      startedAt: '2026-12-24 20:10:02',
      duration: '3m 05s',
      result: '成功',
      message: '批量生成摘要 34 条，其中 5 条待人工复核。'
    },
    {
      id: 'JLOG-006',
      jobId: 'JOB-001',
      startedAt: '2026-12-24 06:30:09',
      duration: '17.2s',
      result: '成功',
      message: '采集指标 124 项，快照已写入趋势表。'
    },
    {
      id: 'JLOG-007',
      jobId: 'JOB-008',
      startedAt: '2026-12-24 05:00:38',
      duration: '30.1s',
      result: '失败',
      message: '对账表锁等待超时，任务已暂停待人工处理。'
    }
  ];

  cfgOpsState.apps = [
    {
      id: 'APP-001',
      appKey: 'ak-8f2c****31a7',
      appName: '集团统一 OA 对接应用',
      status: 'ACTIVE',
      createdAt: '2026-02-11',
      description: '回调 OA 审批结果，同步立项、复核与发布流程状态。'
    },
    {
      id: 'APP-002',
      appKey: 'ak-4bd1****9c02',
      appName: '财务系统取数应用',
      status: 'ACTIVE',
      createdAt: '2026-03-02',
      description: '按授权范围读取财务科目、凭证与往来明细用于审计比对。'
    },
    {
      id: 'APP-003',
      appKey: 'ak-77e0****2b88',
      appName: '人力组织主数据应用',
      status: 'ACTIVE',
      createdAt: '2026-03-19',
      description: '同步组织架构、人员岗位与任职信息，支撑权限与责任部门口径。'
    },
    {
      id: 'APP-004',
      appKey: 'ak-91c6****5d40',
      appName: '合同管理系统应用',
      status: 'DISABLED',
      createdAt: '2026-04-08',
      description: '读取合同台账与履约节点，支撑合同专项审计（当前停用待升级）。'
    },
    {
      id: 'APP-005',
      appKey: 'ak-2a59****7e33',
      appName: '审计台账移动端应用',
      status: 'ACTIVE',
      createdAt: '2026-05-14',
      description: '移动端查看底稿、上传现场证据与接收审批待办。'
    },
    {
      id: 'APP-006',
      appKey: 'ak-60d4****0f91',
      appName: 'BI 报表集成应用',
      status: 'DISABLED',
      createdAt: '2026-06-20',
      description: '向外围 BI 推送风险与缺陷汇总指标（凭证已轮换，待重配）。'
    }
  ];

  cfgOpsState.webhooks = [
    {
      id: 'WH-001',
      name: 'OA 审批结果回调',
      appId: 'APP-001',
      eventType: 'flow.callback',
      url: 'https://oa.internal/api/audit/callback',
      enabled: true,
      secretMask: 'whsec-****2210'
    },
    {
      id: 'WH-002',
      name: '新风险事件推送',
      appId: 'APP-002',
      eventType: 'risk.created',
      url: 'https://fin.internal/api/risk/feed',
      enabled: true,
      secretMask: 'whsec-****8845'
    },
    {
      id: 'WH-003',
      name: '缺陷状态变更通知',
      appId: 'APP-005',
      eventType: 'issue.changed',
      url: 'https://m.audit.internal/hook/issue',
      enabled: true,
      secretMask: 'whsec-****0932'
    },
    {
      id: 'WH-004',
      name: '证据归档完成事件',
      appId: 'APP-003',
      eventType: 'evidence.archived',
      url: 'https://hr.internal/api/evidence/archived',
      enabled: false,
      secretMask: 'whsec-****5567'
    },
    {
      id: 'WH-005',
      name: '合规义务更新推送',
      appId: 'APP-004',
      eventType: 'compliance.updated',
      url: 'https://contract.internal/hook/compliance',
      enabled: false,
      secretMask: 'whsec-****3308'
    }
  ];

  cfgOpsState.deliveries = [
    {
      id: 'DLV-001',
      webhookId: 'WH-001',
      event: 'flow.callback',
      at: '2026-12-25 09:12:33',
      status: 'SUCCESS',
      attempts: 1,
      target: 'https://oa.internal/api/audit/callback'
    },
    {
      id: 'DLV-002',
      webhookId: 'WH-001',
      event: 'flow.callback',
      at: '2026-12-25 08:55:10',
      status: 'FAIL',
      attempts: 3,
      target: 'https://oa.internal/api/audit/callback'
    },
    {
      id: 'DLV-003',
      webhookId: 'WH-002',
      event: 'risk.created',
      at: '2026-12-24 16:40:02',
      status: 'SUCCESS',
      attempts: 1,
      target: 'https://fin.internal/api/risk/feed'
    },
    {
      id: 'DLV-004',
      webhookId: 'WH-003',
      event: 'issue.changed',
      at: '2026-12-24 15:18:47',
      status: 'RETRY',
      attempts: 2,
      target: 'https://m.audit.internal/hook/issue'
    },
    {
      id: 'DLV-005',
      webhookId: 'WH-002',
      event: 'risk.created',
      at: '2026-12-24 11:26:19',
      status: 'SUCCESS',
      attempts: 1,
      target: 'https://fin.internal/api/risk/feed'
    },
    {
      id: 'DLV-006',
      webhookId: 'WH-003',
      event: 'issue.changed',
      at: '2026-12-23 18:02:55',
      status: 'FAIL',
      attempts: 3,
      target: 'https://m.audit.internal/hook/issue'
    },
    {
      id: 'DLV-007',
      webhookId: 'WH-001',
      event: 'flow.callback',
      at: '2026-12-23 14:30:41',
      status: 'SUCCESS',
      attempts: 1,
      target: 'https://oa.internal/api/audit/callback'
    },
    {
      id: 'DLV-008',
      webhookId: 'WH-004',
      event: 'evidence.archived',
      at: '2026-12-22 10:15:26',
      status: 'RETRY',
      attempts: 1,
      target: 'https://hr.internal/api/evidence/archived'
    }
  ];
}

resetCfgOpsDemo();

// ---------------- 工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 10): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 10);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 日历 / 时点 ----------------

export function holidayList(): Holiday[] {
  return [...cfgOpsState.holidays];
}

function holidayDays(start: string, end: string): number {
  const s = new Date(`${start}T00:00:00`).getTime();
  const e = new Date(`${end}T00:00:00`).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return 1;
  return Math.round((e - s) / 86400000) + 1;
}

export function holidaySave(cmd: { id?: string; name: string; start: string; end: string }): void {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CFG-400 节假日名称不能为空');
  if (!cmd.start || !cmd.end) throw new Error('AUD-CFG-400 起止日期不能为空');
  const days = holidayDays(cmd.start, cmd.end);
  if (cmd.id) {
    const h = cfgOpsState.holidays.find(x => x.id === cmd.id);
    if (!h) throw new Error('AUD-CFG-404 节假日不存在');
    h.name = name;
    h.start = cmd.start;
    h.end = cmd.end;
    h.days = days;
    return;
  }
  cfgOpsState.holidays.push({ id: nextId('HD'), name, start: cmd.start, end: cmd.end, days });
}

export function holidayRemove(id: string): void {
  const idx = cfgOpsState.holidays.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 节假日不存在');
  cfgOpsState.holidays.splice(idx, 1);
}

export function milestoneList(): Milestone[] {
  return [...cfgOpsState.milestones];
}

export function milestoneToggle(id: string): void {
  const m = cfgOpsState.milestones.find(x => x.id === id);
  if (!m) throw new Error('AUD-CFG-404 时点设置不存在');
  m.enabled = !m.enabled;
}

export function milestoneSave(cmd: {
  id?: string;
  name: string;
  date: string;
  description: string;
  enabled?: boolean;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CFG-400 时点名称不能为空');
  if (!cmd.date) throw new Error('AUD-CFG-400 请选择时点日期');
  if (cmd.id) {
    const m = cfgOpsState.milestones.find(x => x.id === cmd.id);
    if (!m) throw new Error('AUD-CFG-404 时点设置不存在');
    m.name = name;
    m.date = cmd.date;
    m.description = cmd.description.trim();
    if (typeof cmd.enabled === 'boolean') m.enabled = cmd.enabled;
    return m.id;
  }
  const id = nextId('MS');
  cfgOpsState.milestones.push({
    id,
    name,
    date: cmd.date,
    description: cmd.description.trim(),
    enabled: cmd.enabled ?? true
  });
  return id;
}

export function milestoneRemove(id: string): void {
  const idx = cfgOpsState.milestones.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 时点设置不存在');
  cfgOpsState.milestones.splice(idx, 1);
}

// ---------------- 消息模板 / 订阅 ----------------

export function templatePage(params: {
  channel?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<NotifyTemplate> {
  const text = kw(params.keyword);
  const list = cfgOpsState.templates.filter(t => {
    if (params.channel && t.channel !== params.channel) return false;
    if (text && !t.scene.toLowerCase().includes(text) && !t.title.toLowerCase().includes(text)) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function templateDetail(id: string): NotifyTemplate {
  const t = cfgOpsState.templates.find(x => x.id === id);
  if (!t) throw new Error('AUD-CFG-404 消息模板不存在');
  return JSON.parse(JSON.stringify(t)) as NotifyTemplate;
}

export function templateSave(cmd: {
  id?: string;
  scene: string;
  channel: NotifyChannel;
  title: string;
  body: string;
  variables: string[];
}): string {
  const scene = (cmd.scene || '').trim();
  if (!scene) throw new Error('AUD-CFG-400 消息场景不能为空');
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-CFG-400 模板标题不能为空');
  const vars = [...new Set(cmd.variables || [])];
  if (cmd.id) {
    const t = cfgOpsState.templates.find(x => x.id === cmd.id);
    if (!t) throw new Error('AUD-CFG-404 消息模板不存在');
    t.scene = scene;
    t.channel = cmd.channel;
    t.title = title;
    t.body = cmd.body;
    t.variables = vars;
    t.updatedAt = nowText();
    return t.id;
  }
  const id = nextId('NT');
  cfgOpsState.templates.push({
    id,
    scene,
    channel: cmd.channel,
    title,
    body: cmd.body,
    variables: vars,
    status: 'ENABLE',
    updatedAt: nowText(),
    ownerName: '当前用户'
  });
  return id;
}

export function templateRemove(id: string): void {
  const idx = cfgOpsState.templates.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 消息模板不存在');
  cfgOpsState.templates.splice(idx, 1);
}

export function templateToggle(id: string): void {
  const t = cfgOpsState.templates.find(x => x.id === id);
  if (!t) throw new Error('AUD-CFG-404 消息模板不存在');
  t.status = t.status === 'ENABLE' ? 'DISABLE' : 'ENABLE';
  t.updatedAt = nowText();
}

export function subscriptionList(): Subscription[] {
  return [...cfgOpsState.subscriptions];
}

export function subscriptionToggle(id: string): void {
  const s = cfgOpsState.subscriptions.find(x => x.id === id);
  if (!s) throw new Error('AUD-CFG-404 订阅配置不存在');
  s.enabled = !s.enabled;
}

export function subscriptionSave(cmd: {
  id?: string;
  eventType: string;
  roleName: string;
  channel: NotifyChannel;
  enabled?: boolean;
}): string {
  const eventType = (cmd.eventType || '').trim();
  const roleName = (cmd.roleName || '').trim();
  if (!eventType) throw new Error('AUD-CFG-400 事件类型不能为空');
  if (!roleName) throw new Error('AUD-CFG-400 接收角色不能为空');
  if (cmd.id) {
    const s = cfgOpsState.subscriptions.find(x => x.id === cmd.id);
    if (!s) throw new Error('AUD-CFG-404 订阅配置不存在');
    s.eventType = eventType;
    s.roleName = roleName;
    s.channel = cmd.channel;
    if (typeof cmd.enabled === 'boolean') s.enabled = cmd.enabled;
    return s.id;
  }
  const id = nextId('SUB');
  cfgOpsState.subscriptions.push({
    id,
    eventType,
    roleName,
    channel: cmd.channel,
    enabled: cmd.enabled ?? true
  });
  return id;
}

export function subscriptionRemove(id: string): void {
  const idx = cfgOpsState.subscriptions.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 订阅配置不存在');
  cfgOpsState.subscriptions.splice(idx, 1);
}

export function notifySend(id: string): { success: boolean; message: string } {
  const t = cfgOpsState.templates.find(x => x.id === id);
  if (!t) throw new Error('AUD-CFG-404 消息模板不存在');
  if (t.status !== 'ENABLE') throw new Error('AUD-CFG-409 模板已停用，不能试发');
  const CHANNEL_LABEL: Record<string, string> = { INNER: '站内信', EMAIL: '邮件', SMS: '短信' };
  return {
    success: true,
    message: `已按「${CHANNEL_LABEL[t.channel] || t.channel}」渠道向测试接收人发送一条示例消息。`
  };
}

// ---------------- 定时任务 ----------------

export function jobPage(params: {
  status?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ScheduledJob> {
  const text = kw(params.keyword);
  const list = cfgOpsState.jobs.filter(j => {
    if (params.status && j.status !== params.status) return false;
    if (text && !j.name.toLowerCase().includes(text) && !j.cron.toLowerCase().includes(text)) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function jobToggle(id: string): void {
  const j = cfgOpsState.jobs.find(x => x.id === id);
  if (!j) throw new Error('AUD-CFG-404 定时任务不存在');
  j.status = j.status === 'PAUSED' ? 'RUNNING' : 'PAUSED';
}

const CRON_RE = /^(\S+\s+){4}\S+$/;

export function jobSave(cmd: {
  id?: string;
  name: string;
  cron: string;
  description: string;
  ownerName?: string;
}): string {
  const name = (cmd.name || '').trim();
  const cron = (cmd.cron || '').trim();
  if (!name) throw new Error('AUD-CFG-400 任务名称不能为空');
  if (!CRON_RE.test(cron)) throw new Error('AUD-CFG-400 Cron 表达式应为 5 段（分 时 日 月 周）');
  if (cmd.id) {
    const j = cfgOpsState.jobs.find(x => x.id === cmd.id);
    if (!j) throw new Error('AUD-CFG-404 定时任务不存在');
    j.name = name;
    j.cron = cron;
    j.description = cmd.description.trim();
    if (cmd.ownerName?.trim()) j.ownerName = cmd.ownerName.trim();
    return j.id;
  }
  const id = nextId('JOB');
  cfgOpsState.jobs.push({
    id,
    name,
    cron,
    lastRun: '—',
    nextRun: '待调度',
    duration: '—',
    status: 'PAUSED',
    description: cmd.description.trim(),
    ownerName: cmd.ownerName?.trim() || '当前用户'
  });
  return id;
}

export function jobRemove(id: string): void {
  const idx = cfgOpsState.jobs.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 定时任务不存在');
  cfgOpsState.jobs.splice(idx, 1);
}

export function jobTrigger(id: string): { success: boolean; message: string } {
  const j = cfgOpsState.jobs.find(x => x.id === id);
  if (!j) throw new Error('AUD-CFG-404 定时任务不存在');
  if (j.status === 'PAUSED') throw new Error('AUD-CFG-409 任务已暂停，请先启用');
  const log: JobLog = {
    id: nextId('JLOG'),
    jobId: j.id,
    startedAt: nowText(),
    duration: '12.6s',
    result: '成功',
    message: '手动触发执行完成，结果已写入执行日志（演示内存态）。'
  };
  cfgOpsState.jobLogs.unshift(log);
  j.lastRun = log.startedAt;
  j.duration = log.duration;
  return { success: true, message: '手动触发已执行完成，详见执行日志。' };
}

export function jobLogList(jobId?: string): JobLog[] {
  const list = cfgOpsState.jobLogs.filter(l => !jobId || l.jobId === jobId);
  return [...list];
}

// ---------------- 开放应用 / Webhook / 投递日志 ----------------

export function appList(): OpenApp[] {
  return [...cfgOpsState.apps];
}

export function appCreate(cmd: { appName: string; description: string }): string {
  const appName = (cmd.appName || '').trim();
  if (!appName) throw new Error('AUD-CFG-400 应用名称不能为空');
  const id = nextId('APP');
  const tail = Math.random().toString(16).slice(2, 6);
  cfgOpsState.apps.push({
    id,
    appKey: `ak-${tail}****${Math.random().toString(16).slice(2, 6)}`,
    appName,
    status: 'ACTIVE',
    createdAt: '2026-12-25',
    description: cmd.description || ''
  });
  return id;
}

export function appToggle(id: string): void {
  const a = cfgOpsState.apps.find(x => x.id === id);
  if (!a) throw new Error('AUD-CFG-404 应用不存在');
  a.status = a.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
}

export function appUpdate(cmd: { id: string; appName: string; description: string }): void {
  const a = cfgOpsState.apps.find(x => x.id === cmd.id);
  if (!a) throw new Error('AUD-CFG-404 应用不存在');
  const appName = cmd.appName.trim();
  if (!appName) throw new Error('AUD-CFG-400 应用名称不能为空');
  a.appName = appName;
  a.description = cmd.description.trim();
}

export function appRemove(id: string): void {
  const idx = cfgOpsState.apps.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 应用不存在');
  cfgOpsState.apps.splice(idx, 1);
  cfgOpsState.webhooks = cfgOpsState.webhooks.filter(w => w.appId !== id);
}

export function webhookList(): Webhook[] {
  return [...cfgOpsState.webhooks];
}

export function webhookToggle(id: string): void {
  const w = cfgOpsState.webhooks.find(x => x.id === id);
  if (!w) throw new Error('AUD-CFG-404 Webhook 不存在');
  w.enabled = !w.enabled;
}

export function webhookSave(cmd: {
  id?: string;
  name: string;
  appId: string;
  eventType: string;
  url: string;
  enabled?: boolean;
}): string {
  const name = cmd.name.trim();
  const eventType = cmd.eventType.trim();
  const url = cmd.url.trim();
  if (!name) throw new Error('AUD-CFG-400 订阅名称不能为空');
  if (!cmd.appId) throw new Error('AUD-CFG-400 请选择所属应用');
  if (!eventType) throw new Error('AUD-CFG-400 事件类型不能为空');
  if (!/^https?:\/\/.+/.test(url)) throw new Error('AUD-CFG-400 回调地址需以 http(s):// 开头');
  if (cmd.id) {
    const w = cfgOpsState.webhooks.find(x => x.id === cmd.id);
    if (!w) throw new Error('AUD-CFG-404 Webhook 不存在');
    w.name = name;
    w.appId = cmd.appId;
    w.eventType = eventType;
    w.url = url;
    if (typeof cmd.enabled === 'boolean') w.enabled = cmd.enabled;
    return w.id;
  }
  const id = nextId('WH');
  cfgOpsState.webhooks.push({
    id,
    name,
    appId: cmd.appId,
    eventType,
    url,
    enabled: cmd.enabled ?? true,
    secretMask: 'whsec-****'
  });
  return id;
}

export function webhookRemove(id: string): void {
  const idx = cfgOpsState.webhooks.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 Webhook 不存在');
  cfgOpsState.webhooks.splice(idx, 1);
}

export function deliveryPage(params: {
  status?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<DeliveryLog> {
  const text = kw(params.keyword);
  const list = cfgOpsState.deliveries.filter(d => {
    if (params.status && d.status !== params.status) return false;
    if (text && !d.event.toLowerCase().includes(text) && !d.target.toLowerCase().includes(text)) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function deliveryReplay(id: string): { success: boolean; message: string } {
  const d = cfgOpsState.deliveries.find(x => x.id === id);
  if (!d) throw new Error('AUD-CFG-404 投递日志不存在');
  if (d.status === 'SUCCESS') throw new Error('AUD-CFG-409 已成功投递的记录无需重放');
  d.status = 'RETRY';
  d.attempts += 1;
  d.at = nowText();
  return { success: true, message: '已加入重放队列，下一轮投递将自动重试（演示内存态）。' };
}

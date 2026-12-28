/**
 * 20261225-chenweihua：W11 配置中心 · AI 配置 / 监控运维 / 租户与国际化演示内存库。
 * 演示态供应商启停与连通测试、Agent 启停、租户维护、国际化保存等实时改写本内存库，resetCfgPlatformDemo() 复位。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';
import { nowText } from './depth-C12';

// ---------------- 类型定义 ----------------

export type ProviderStatus = 'ACTIVE' | 'DISABLED';

export interface AiProvider {
  id: string;
  name: string;
  vendorType: 'ZHIPU' | 'DEEPSEEK' | 'OPENAI' | 'CLAUDE' | 'LOCAL' | 'OTHER';
  model: string;
  endpoint: string;
  status: ProviderStatus;
  latency: number;
  keyMask: string;
  description: string;
  updatedAt: string;
}

export interface AiAgent {
  id: string;
  name: string;
  purpose: string;
  enabled: boolean;
  promptSummary: string;
  threshold: number;
  modelName: string;
  usageToday: number;
}

export interface EvalSet {
  id: string;
  name: string;
  caseCount: number;
  passRate: number;
  updatedAt: string;
}

export interface UsageRow {
  id: string;
  modelName: string;
  date: string;
  calls: number;
  tokens: number;
  cost: number;
}

export type HealthStatus = 'UP' | 'DEGRADED' | 'DOWN';

export interface HealthService {
  id: string;
  name: string;
  kind: string;
  status: HealthStatus;
  latency: number;
  uptime: string;
}

export interface MetricRow {
  id: string;
  label: string;
  value: string;
  trend: number[];
  unit: string;
}

export interface BackupRecord {
  id: string;
  name: string;
  type: '全量备份' | '增量备份';
  size: string;
  createdAt: string;
  status: '成功' | '失败';
}

export interface ReleaseRecord {
  id: string;
  version: string;
  title: string;
  releasedAt: string;
  by: string;
  note: string;
}

export type TenantStatus = 'ACTIVE' | 'EXPIRED' | 'DISABLED';

export interface Tenant {
  id: string;
  code: string;
  name: string;
  package: string;
  status: TenantStatus;
  expireAt: string;
  ownerName: string;
  userCount: number;
}

export interface I18nSetting {
  defaultLang: string;
  timezone: string;
  dateFormat: string;
  currency: string;
  weekStart: 'MONDAY' | 'SUNDAY';
}

// ---------------- 内存状态 ----------------

export const cfgPlatformState = reactive({
  providers: [] as AiProvider[],
  agents: [] as AiAgent[],
  evalSets: [] as EvalSet[],
  usageRows: [] as UsageRow[],
  health: [] as HealthService[],
  metrics: [] as MetricRow[],
  backups: [] as BackupRecord[],
  releases: [] as ReleaseRecord[],
  tenants: [] as Tenant[],
  i18n: {
    defaultLang: 'zh-CN',
    timezone: 'Asia/Shanghai',
    dateFormat: 'YYYY-MM-DD',
    currency: 'CNY',
    weekStart: 'MONDAY'
  } as I18nSetting
});

let seq = 7000;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 播种 / 复位 ----------------

export function resetCfgPlatformDemo(): void {
  cfgPlatformState.providers = [
    {
      id: 'PRV-001',
      name: '智谱通用对话模型',
      vendorType: 'ZHIPU',
      model: 'glm-4-plus',
      endpoint: 'https://open.bigmodel.cn/api/paas/v4',
      status: 'ACTIVE',
      latency: 682,
      keyMask: 'sk-****3f2a',
      description: '审计摘要、风险归纳与报告润色的主用模型。',
      updatedAt: '2026-12-22 09:40'
    },
    {
      id: 'PRV-002',
      name: 'DeepSeek 推理模型',
      vendorType: 'DEEPSEEK',
      model: 'deepseek-chat',
      endpoint: 'https://api.deepseek.com/v1',
      status: 'ACTIVE',
      latency: 914,
      keyMask: 'sk-****7c18',
      description: '复杂缺陷归因与制度条款比对的推理辅助模型。',
      updatedAt: '2026-12-20 15:12'
    },
    {
      id: 'PRV-003',
      name: '本地私有化模型',
      vendorType: 'LOCAL',
      model: 'audit-local-7b',
      endpoint: 'http://10.32.9.20:8080/v1',
      status: 'ACTIVE',
      latency: 246,
      keyMask: 'local',
      description: '敏感数据不出内网，承载字段抽取与台账打标。',
      updatedAt: '2026-12-18 11:05'
    },
    {
      id: 'PRV-004',
      name: 'OpenAI 备用通道',
      vendorType: 'OPENAI',
      model: 'gpt-4o-mini',
      endpoint: 'https://api.openai.com/v1',
      status: 'DISABLED',
      latency: 0,
      keyMask: 'sk-****9d03',
      description: '外部对照评测备用通道，当前未在生产环境启用。',
      updatedAt: '2026-11-30 17:26'
    },
    {
      id: 'PRV-005',
      name: 'Claude 长文本模型',
      vendorType: 'CLAUDE',
      model: 'claude-3-5-sonnet',
      endpoint: 'https://api.anthropic.com/v1',
      status: 'DISABLED',
      latency: 0,
      keyMask: 'sk-****5b77',
      description: '长制度文件解读备选，待合规评估后开放。',
      updatedAt: '2026-12-05 10:48'
    },
    {
      id: 'PRV-006',
      name: '自研嵌入向量服务',
      vendorType: 'OTHER',
      model: 'bge-large-zh-v1.5',
      endpoint: 'http://10.32.9.21:8200',
      status: 'ACTIVE',
      latency: 132,
      keyMask: 'internal',
      description: '知识检索与语义相似度比对的向量编码服务。',
      updatedAt: '2026-12-21 14:33'
    }
  ];

  cfgPlatformState.agents = [
    {
      id: 'AGT-001',
      name: '风险分析助手',
      purpose: '风险登记与评估',
      enabled: true,
      promptSummary: '按风险分类框架归纳风险成因、影响与可能性，输出标准化评估建议。',
      threshold: 0.72,
      modelName: 'glm-4-plus',
      usageToday: 128
    },
    {
      id: 'AGT-002',
      name: '底稿复核助手',
      purpose: '底稿与证据复核',
      enabled: true,
      promptSummary: '核对底稿结论与证据链一致性，标出缺失支撑与表述不严谨处。',
      threshold: 0.68,
      modelName: 'deepseek-chat',
      usageToday: 86
    },
    {
      id: 'AGT-003',
      name: '法规比对助手',
      purpose: '合规义务比对',
      enabled: true,
      promptSummary: '比对内控制度与最新法规条款差异，提示义务更新与风险缺口。',
      threshold: 0.75,
      modelName: 'glm-4-plus',
      usageToday: 54
    },
    {
      id: 'AGT-004',
      name: '报告起草助手',
      purpose: '审计报告撰写',
      enabled: false,
      promptSummary: '依据底稿与发现生成报告初稿，结论与定性须经人工复核确认。',
      threshold: 0.8,
      modelName: 'claude-3-5-sonnet',
      usageToday: 12
    },
    {
      id: 'AGT-005',
      name: '证据打标助手',
      purpose: '证据自动分类',
      enabled: true,
      promptSummary: '对内网上传证据做类型与业务主题打标，辅助检索与归集。',
      threshold: 0.6,
      modelName: 'audit-local-7b',
      usageToday: 210
    }
  ];

  cfgPlatformState.evalSets = [
    { id: 'EVAL-001', name: '风险归纳评测集', caseCount: 120, passRate: 86.7, updatedAt: '2026-12-20 16:00' },
    { id: 'EVAL-002', name: '底稿一致性评测集', caseCount: 96, passRate: 79.2, updatedAt: '2026-12-19 11:30' },
    { id: 'EVAL-003', name: '法规条款比对评测集', caseCount: 84, passRate: 82.1, updatedAt: '2026-12-18 09:15' },
    { id: 'EVAL-004', name: '证据打标准确率集', caseCount: 150, passRate: 91.3, updatedAt: '2026-12-21 14:40' }
  ];

  cfgPlatformState.usageRows = [
    { id: 'USG-001', modelName: 'glm-4-plus', date: '2026-12-22', calls: 486, tokens: 128400, cost: 326.5 },
    { id: 'USG-002', modelName: 'deepseek-chat', date: '2026-12-22', calls: 312, tokens: 96200, cost: 148.2 },
    { id: 'USG-003', modelName: 'audit-local-7b', date: '2026-12-22', calls: 540, tokens: 88100, cost: 0 },
    { id: 'USG-004', modelName: 'glm-4-plus', date: '2026-12-23', calls: 528, tokens: 135900, cost: 348.8 },
    { id: 'USG-005', modelName: 'deepseek-chat', date: '2026-12-23', calls: 288, tokens: 87400, cost: 135.6 },
    { id: 'USG-006', modelName: 'audit-local-7b', date: '2026-12-23', calls: 612, tokens: 95300, cost: 0 },
    { id: 'USG-007', modelName: 'glm-4-plus', date: '2026-12-24', calls: 571, tokens: 142600, cost: 365.2 },
    { id: 'USG-008', modelName: 'deepseek-chat', date: '2026-12-24', calls: 346, tokens: 104800, cost: 161.9 }
  ];

  cfgPlatformState.health = [
    { id: 'HS-001', name: '业务数据库', kind: 'MySQL 主库', status: 'UP', latency: 12, uptime: '99.99%' },
    { id: 'HS-002', name: '缓存服务', kind: 'Redis 集群', status: 'UP', latency: 3, uptime: '99.98%' },
    { id: 'HS-003', name: '对象存储', kind: 'MinIO / 附件存储', status: 'UP', latency: 18, uptime: '99.95%' },
    { id: 'HS-004', name: 'AI 网关', kind: '模型路由与限流', status: 'DEGRADED', latency: 146, uptime: '99.82%' },
    { id: 'HS-005', name: '工作流引擎', kind: '审批流程驱动', status: 'UP', latency: 21, uptime: '99.97%' },
    { id: 'HS-006', name: '向量检索服务', kind: '知识库检索', status: 'DOWN', latency: 0, uptime: '98.64%' }
  ];

  cfgPlatformState.metrics = [
    { id: 'MT-001', label: 'QPS（平均）', value: '42.6', trend: [30, 36, 33, 41, 38, 45, 42], unit: '次/秒' },
    { id: 'MT-002', label: 'P95 响应延迟', value: '186', trend: [210, 198, 176, 190, 182, 174, 186], unit: 'ms' },
    { id: 'MT-003', label: '错误率', value: '0.18%', trend: [0.32, 0.28, 0.22, 0.26, 0.19, 0.21, 0.18], unit: '' },
    { id: 'MT-004', label: '在线会话数', value: '318', trend: [260, 284, 272, 301, 296, 322, 318], unit: '个' }
  ];

  cfgPlatformState.backups = [
    {
      id: 'BK-001',
      name: '全量备份 2026-12-24 02:00',
      type: '全量备份',
      size: '4.86 GB',
      createdAt: '2026-12-24 02:00',
      status: '成功'
    },
    {
      id: 'BK-002',
      name: '增量备份 2026-12-25 02:00',
      type: '增量备份',
      size: '216 MB',
      createdAt: '2026-12-25 02:00',
      status: '成功'
    },
    {
      id: 'BK-003',
      name: '全量备份 2026-12-23 02:00',
      type: '全量备份',
      size: '4.82 GB',
      createdAt: '2026-12-23 02:00',
      status: '成功'
    },
    {
      id: 'BK-004',
      name: '增量备份 2026-12-24 14:00',
      type: '增量备份',
      size: '188 MB',
      createdAt: '2026-12-24 14:00',
      status: '失败'
    },
    {
      id: 'BK-005',
      name: '全量备份 2026-12-22 02:00',
      type: '全量备份',
      size: '4.78 GB',
      createdAt: '2026-12-22 02:00',
      status: '成功'
    },
    {
      id: 'BK-006',
      name: '增量备份 2026-12-23 14:00',
      type: '增量备份',
      size: '174 MB',
      createdAt: '2026-12-23 14:00',
      status: '成功'
    }
  ];

  cfgPlatformState.releases = [
    {
      id: 'REL-001',
      version: 'v2.6.0',
      title: 'AI 原生审计工作台升级',
      releasedAt: '2026-12-20 10:30',
      by: '王建国',
      note: '上线智能体编排入口、风险摘要助手与新版驾驶舱。'
    },
    {
      id: 'REL-002',
      version: 'v2.5.3',
      title: '内控矩阵与缺陷跟踪优化',
      releasedAt: '2026-12-08 15:20',
      by: '李慧敏',
      note: '修复矩阵覆盖率统计口径，缺陷整改超期提醒生效。'
    },
    {
      id: 'REL-003',
      version: 'v2.5.0',
      title: '合规义务与法规跟踪模块',
      releasedAt: '2026-11-26 09:45',
      by: '陈静',
      note: '新增法规变更评估流与义务清单到期提醒。'
    },
    {
      id: 'REL-004',
      version: 'v2.4.2',
      title: '证据底稿附件能力加固',
      releasedAt: '2026-11-12 17:10',
      by: '何静',
      note: '附件预览、版本留存与存储扩容，补全断点续传。'
    },
    {
      id: 'REL-005',
      version: 'v2.4.0',
      title: '多组织数据隔离上线',
      releasedAt: '2026-10-28 14:00',
      by: '王建国',
      note: '组织层级、项目成员与字段级权限隔离策略落地。'
    }
  ];

  cfgPlatformState.tenants = [
    {
      id: 'TN-001',
      code: 'TENANT-GROUP',
      name: '集团总部',
      package: '企业版',
      status: 'ACTIVE',
      expireAt: '2027-12-31',
      ownerName: '王建国',
      userCount: 486
    },
    {
      id: 'TN-002',
      code: 'TENANT-NORTH',
      name: '北方区域二级单位',
      package: '企业版',
      status: 'ACTIVE',
      expireAt: '2027-06-30',
      ownerName: '张伟',
      userCount: 128
    },
    {
      id: 'TN-003',
      code: 'TENANT-SOUTH',
      name: '南方区域二级单位',
      package: '专业版',
      status: 'ACTIVE',
      expireAt: '2027-03-31',
      ownerName: '陈静',
      userCount: 96
    },
    {
      id: 'TN-004',
      code: 'TENANT-PROJECT',
      name: '专项审计临时租户',
      package: '临时版',
      status: 'EXPIRED',
      expireAt: '2026-11-30',
      ownerName: '李慧敏',
      userCount: 24
    },
    {
      id: 'TN-005',
      code: 'TENANT-LOG',
      name: '物流板块试点单位',
      package: '专业版',
      status: 'ACTIVE',
      expireAt: '2027-09-30',
      ownerName: '郑晓峰',
      userCount: 72
    },
    {
      id: 'TN-006',
      code: 'TENANT-FIN',
      name: '金融板块子公司',
      package: '企业版',
      status: 'DISABLED',
      expireAt: '2026-08-31',
      ownerName: '马丽',
      userCount: 58
    },
    {
      id: 'TN-007',
      code: 'TENANT-TECH',
      name: '科技板块子公司',
      package: '专业版',
      status: 'ACTIVE',
      expireAt: '2027-12-31',
      ownerName: '孙浩然',
      userCount: 83
    }
  ];

  cfgPlatformState.i18n = {
    defaultLang: 'zh-CN',
    timezone: 'Asia/Shanghai',
    dateFormat: 'YYYY-MM-DD',
    currency: 'CNY',
    weekStart: 'MONDAY'
  };
}

resetCfgPlatformDemo();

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

// ---------------- AI 供应商 ----------------

export function providerList(): AiProvider[] {
  return [...cfgPlatformState.providers];
}

export function providerSave(cmd: {
  id?: string;
  name: string;
  vendorType: AiProvider['vendorType'];
  model: string;
  endpoint: string;
  description: string;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CFG-400 供应商名称不能为空');
  const model = (cmd.model || '').trim();
  if (!model) throw new Error('AUD-CFG-400 模型名称不能为空');
  if (cmd.id) {
    const p = cfgPlatformState.providers.find(x => x.id === cmd.id);
    if (!p) throw new Error('AUD-CFG-404 供应商不存在');
    p.name = name;
    p.vendorType = cmd.vendorType;
    p.model = model;
    p.endpoint = cmd.endpoint || '';
    p.description = cmd.description || '';
    p.updatedAt = '2026-12-25 10:30';
    return p.id;
  }
  const id = nextId('PRV');
  cfgPlatformState.providers.push({
    id,
    name,
    vendorType: cmd.vendorType,
    model,
    endpoint: cmd.endpoint || '',
    status: 'ACTIVE',
    latency: 0,
    keyMask: `sk-****${Math.random().toString(16).slice(2, 6)}`,
    description: cmd.description || '',
    updatedAt: '2026-12-25 10:30'
  });
  return id;
}

export function providerToggle(id: string): void {
  const p = cfgPlatformState.providers.find(x => x.id === id);
  if (!p) throw new Error('AUD-CFG-404 供应商不存在');
  p.status = p.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
}

export function providerTest(id: string): { success: boolean; latency: number; message: string } {
  const p = cfgPlatformState.providers.find(x => x.id === id);
  if (!p) throw new Error('AUD-CFG-404 供应商不存在');
  if (p.status !== 'ACTIVE') throw new Error('AUD-CFG-409 供应商已停用，不能测试连接');
  const latency = Math.round(180 + Math.random() * 600);
  p.latency = latency;
  return { success: true, latency, message: `连通正常，模型 ${p.model} 响应耗时 ${latency} ms。` };
}

export function providerRemove(id: string): void {
  const idx = cfgPlatformState.providers.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 供应商不存在');
  cfgPlatformState.providers.splice(idx, 1);
}

// ---------------- Agent ----------------

export function agentList(): AiAgent[] {
  return [...cfgPlatformState.agents];
}

export function agentToggle(id: string): void {
  const a = cfgPlatformState.agents.find(x => x.id === id);
  if (!a) throw new Error('AUD-CFG-404 Agent 不存在');
  a.enabled = !a.enabled;
}

export function agentSave(cmd: { id: string; threshold: number; promptSummary: string; enabled: boolean }): void {
  const a = cfgPlatformState.agents.find(x => x.id === cmd.id);
  if (!a) throw new Error('AUD-CFG-404 Agent 不存在');
  const threshold = Number(cmd.threshold);
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw new Error('AUD-CFG-400 匹配阈值需为 0-1 之间的数值');
  }
  if (!cmd.promptSummary.trim()) throw new Error('AUD-CFG-400 提示词摘要不能为空');
  a.threshold = threshold;
  a.promptSummary = cmd.promptSummary.trim();
  a.enabled = cmd.enabled;
}

// ---------------- 评测集 / 用量成本 ----------------

export function evalList(): EvalSet[] {
  return [...cfgPlatformState.evalSets];
}

export function usageRows(): UsageRow[] {
  return [...cfgPlatformState.usageRows];
}

export function usageCostSummary(): { totalCalls: number; totalTokens: number; totalCost: number } {
  const totalCalls = cfgPlatformState.usageRows.reduce((s, r) => s + r.calls, 0);
  const totalTokens = cfgPlatformState.usageRows.reduce((s, r) => s + r.tokens, 0);
  const totalCost = cfgPlatformState.usageRows.reduce((s, r) => s + r.cost, 0);
  return { totalCalls, totalTokens, totalCost: Number(totalCost.toFixed(2)) };
}

// ---------------- 监控运维 ----------------

export function healthList(): HealthService[] {
  return [...cfgPlatformState.health];
}

export function metricList(): MetricRow[] {
  return [...cfgPlatformState.metrics];
}

export function backupList(): BackupRecord[] {
  return [...cfgPlatformState.backups];
}

export function releaseList(): ReleaseRecord[] {
  return [...cfgPlatformState.releases];
}

export function healthProbe(id: string): { latency: number; status: HealthStatus; message: string } {
  const h = cfgPlatformState.health.find(x => x.id === id);
  if (!h) throw new Error('AUD-CFG-404 健康服务不存在');
  const latency = Math.round(20 + Math.random() * 180);
  h.latency = latency;
  if (h.status === 'DOWN') h.status = 'DEGRADED';
  return { latency, status: h.status, message: `探测完成：${h.name} 耗时 ${latency} ms，当前状态 ${h.status}。` };
}

export function healthRestart(id: string): { message: string } {
  const h = cfgPlatformState.health.find(x => x.id === id);
  if (!h) throw new Error('AUD-CFG-404 健康服务不存在');
  h.status = 'UP';
  h.latency = Math.round(30 + Math.random() * 120);
  h.uptime = '99.99%';
  return { message: `服务「${h.name}」已在演示内存态重启并恢复正常（不操作真实进程）。` };
}

export function backupCreate(cmd: { type: BackupRecord['type']; name?: string }): string {
  const id = nextId('BK');
  const now = nowText();
  const record: BackupRecord = {
    id,
    name: cmd.name?.trim() || `${cmd.type}-${now.replace(/[-: ]/g, '').slice(0, 14)}`,
    type: cmd.type,
    size:
      cmd.type === '全量备份'
        ? `${(1.2 + Math.random() * 0.8).toFixed(2)} GB`
        : `${(120 + Math.random() * 180).toFixed(0)} MB`,
    createdAt: now,
    status: '成功'
  };
  cfgPlatformState.backups.unshift(record);
  return id;
}

export function backupRemove(id: string): void {
  const idx = cfgPlatformState.backups.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 备份记录不存在');
  cfgPlatformState.backups.splice(idx, 1);
}

export function backupUpdate(id: string, cmd: { type: BackupRecord['type']; name?: string }): void {
  const record = cfgPlatformState.backups.find(x => x.id === id);
  if (!record) throw new Error('AUD-CFG-404 备份记录不存在');
  record.type = cmd.type;
  if (cmd.name?.trim()) record.name = cmd.name.trim();
}

export function releaseCreate(cmd: { version: string; title: string; note: string; by: string }): string {
  const version = cmd.version.trim();
  const title = cmd.title.trim();
  if (!version) throw new Error('AUD-CFG-400 版本号不能为空');
  if (!title) throw new Error('AUD-CFG-400 发布标题不能为空');
  const id = nextId('REL');
  cfgPlatformState.releases.unshift({
    id,
    version,
    title,
    releasedAt: nowText(),
    by: cmd.by.trim() || '当前用户',
    note: cmd.note.trim()
  });
  return id;
}

export function releaseRemove(id: string): void {
  const idx = cfgPlatformState.releases.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 发布记录不存在');
  cfgPlatformState.releases.splice(idx, 1);
}

export function releaseUpdate(id: string, cmd: { version: string; title: string; note: string; by: string }): void {
  const record = cfgPlatformState.releases.find(x => x.id === id);
  if (!record) throw new Error('AUD-CFG-404 发布记录不存在');
  const version = cmd.version.trim();
  const title = cmd.title.trim();
  if (!version) throw new Error('AUD-CFG-400 版本号不能为空');
  if (!title) throw new Error('AUD-CFG-400 发布标题不能为空');
  record.version = version;
  record.title = title;
  record.note = cmd.note.trim();
  record.by = cmd.by.trim() || record.by;
}

// ---------------- 租户 / 国际化 ----------------

export function tenantPage(params: {
  status?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<Tenant> {
  const text = kw(params.keyword);
  const list = cfgPlatformState.tenants.filter(t => {
    if (params.status && t.status !== params.status) return false;
    if (text && !t.name.toLowerCase().includes(text) && !t.code.toLowerCase().includes(text)) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function tenantCreate(cmd: {
  name: string;
  code: string;
  package: string;
  expireAt: string;
  ownerName: string;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CFG-400 租户名称不能为空');
  const code = (cmd.code || '').trim().toUpperCase();
  if (!code) throw new Error('AUD-CFG-400 租户编码不能为空');
  if (cfgPlatformState.tenants.some(x => x.code === code)) throw new Error('AUD-CFG-409 租户编码已存在');
  const id = nextId('TN');
  cfgPlatformState.tenants.push({
    id,
    code,
    name,
    package: cmd.package || '专业版',
    status: 'ACTIVE',
    expireAt: cmd.expireAt || '2027-12-31',
    ownerName: cmd.ownerName || '当前用户',
    userCount: 0
  });
  return id;
}

export function tenantToggle(id: string): void {
  const t = cfgPlatformState.tenants.find(x => x.id === id);
  if (!t) throw new Error('AUD-CFG-404 租户不存在');
  if (t.status === 'EXPIRED') throw new Error('AUD-CFG-409 租户已到期，须先续期再启用');
  t.status = t.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
}

export function tenantUpdate(cmd: {
  id: string;
  name: string;
  package: string;
  expireAt: string;
  ownerName: string;
}): void {
  const t = cfgPlatformState.tenants.find(x => x.id === cmd.id);
  if (!t) throw new Error('AUD-CFG-404 租户不存在');
  const name = cmd.name.trim();
  if (!name) throw new Error('AUD-CFG-400 租户名称不能为空');
  if (!cmd.expireAt) throw new Error('AUD-CFG-400 请选择到期日');
  t.name = name;
  t.package = cmd.package;
  t.expireAt = cmd.expireAt;
  t.ownerName = cmd.ownerName.trim() || t.ownerName;
  if (t.status === 'EXPIRED' && new Date(`${cmd.expireAt}T23:59:59`).getTime() > Date.now()) {
    t.status = 'ACTIVE';
  }
}

export function tenantRemove(id: string): void {
  const idx = cfgPlatformState.tenants.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 租户不存在');
  cfgPlatformState.tenants.splice(idx, 1);
}

export function tenantRenew(id: string, expireAt: string): void {
  const t = cfgPlatformState.tenants.find(x => x.id === id);
  if (!t) throw new Error('AUD-CFG-404 租户不存在');
  if (!expireAt) throw new Error('AUD-CFG-400 请选择续期到期日');
  t.expireAt = expireAt;
  if (new Date(`${expireAt}T23:59:59`).getTime() > Date.now()) t.status = 'ACTIVE';
}

export function i18nGet(): I18nSetting {
  return JSON.parse(JSON.stringify(cfgPlatformState.i18n)) as I18nSetting;
}

export function i18nSave(cmd: I18nSetting): void {
  if (!cmd.defaultLang) throw new Error('AUD-CFG-400 默认语言不能为空');
  cfgPlatformState.i18n = { ...cmd };
}

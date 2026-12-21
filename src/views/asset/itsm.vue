<script setup lang="ts">
// 20261220-chenweihua：ITSM 服务管理（ITIL 4 视图）：服务台 → 服务目录 → 问题与知识 → SLA 与升级 → 变更与 CAB → CMDB 与影响。
// 依赖：naive-ui、@/service/api/asset、As* 通用件、Ticket*/Problem*/Knowledge*/Change*/Sla*/Ci* 组件、demo/itsm-demo、demo/f1-*、itsm-charts。
// 约束：SLA / CI / 变更基础登记走后端接口 + 演示双态；工单/问题/知识/CAB 流转为演示态能力，后台态展示空态并拦截写入，不伪造数据。
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import { type DataTableColumns, NAlert, NButton, useDialog, useMessage } from 'naive-ui';
import * as api from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import type { ImpactVO, SlaAlertVO } from '@/types/api/asset';
import AsBackendPending from './components/AsBackendPending.vue';
import AsChart from './components/AsChart.vue';
import { type TagTone, tagCell, twoLineCell } from './components/cell';
import ChangeDrawer from './components/ChangeDrawer.vue';
import ChangeModal from './components/ChangeModal.vue';
import CiGraph from './components/CiGraph.vue';
import CiRelationModal from './components/CiRelationModal.vue';
import KnowledgeDrawer from './components/KnowledgeDrawer.vue';
import KnowledgeModal from './components/KnowledgeModal.vue';
import ProblemModal from './components/ProblemModal.vue';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import SlaAlertPanel from './components/SlaAlertPanel.vue';
import SlaClock from './components/SlaClock.vue';
import SlaModal from './components/SlaModal.vue';
import SlaRecordModal from './components/SlaRecordModal.vue';
import TicketDrawer from './components/TicketDrawer.vue';
import TicketModal from './components/TicketModal.vue';
import { db } from './demo';
import { mapChangeVO, mapCiRelationVO, mapSlaPolicyVO, mapSlaRecordVO } from './demo/f1-map';
import type { Change, CiRelation, SlaPolicy, SlaRecord } from './demo/f1-types';
import {
  type ItsmKnowledge,
  type ItsmProblem,
  type ItsmTicket,
  PRIORITY_TONE,
  PROBLEM_STATUS_TONE,
  TICKET_STATUS_TONE,
  ciCatalog,
  escalationLevels,
  itsmDemo,
  onCallRoster,
  serviceCatalog,
  ticketSlaState
} from './demo/itsm-demo';
import { isBackendMode } from './demo/source';
import { ASSET_F1_PERMS } from './perms';
import { type ChangeActionCode, analyzeAffected, changeNextAction, findConflicts } from './itsm-change-utils';
import { ticketStatusOption, ticketTrendOption } from './itsm-desk-charts';
defineOptions({ name: 'AssetItsm' });

const message = useMessage();
const dialog = useDialog();
// 20261220-chenweihua：写操作按钮按 perms.ts 权限码门控，读操作不门控。
const { hasAuth } = useAuth();
const activeTab = ref('desk');

// ===== 后台态数据承接 =====
const backendPolicies = ref<SlaPolicy[]>([]);
const backendRecords = ref<SlaRecord[]>([]);
const backendRelations = ref<CiRelation[]>([]);
const backendChanges = ref<Change[]>([]);
const backendAlerts = ref<SlaAlertVO[]>([]);
// 20261220-chenweihua：记录本次加载失败的后台区块名，页内提示可见；不重复弹 message。
const loadFailures = ref<string[]>([]);
const policyRows = computed(() => (isBackendMode() ? backendPolicies.value : db.slaPolicies));
const recordRows = computed(() => (isBackendMode() ? backendRecords.value : db.slaRecords));
const relationRows = computed(() => (isBackendMode() ? backendRelations.value : db.ciRelations));
const changeRows = computed(() => (isBackendMode() ? backendChanges.value : db.changes));

const parseTime = (text: string): number => (text ? Date.parse(text.replace(' ', 'T')) : 0);
const fmtTime = (ms: number): string => {
  const d = new Date(ms);
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
// 固定种子日期在真实时钟下会全部超时：取最晚 startTime 后移 30 分钟作为未完成记录的观察基准。
const observeAt = computed(() => {
  if (isBackendMode()) return Date.now();
  const starts = recordRows.value.map(r => parseTime(r.startTime)).filter(Boolean);
  return starts.length ? Math.max(...starts) + 30 * 60000 : Date.now();
});
const observeText = computed(() => fmtTime(observeAt.value));

// ===== 服务台：工单 / 队列 / 时间线 =====
const tickets = computed(() => (isBackendMode() ? [] : itsmDemo.tickets));
const problems = computed(() => (isBackendMode() ? [] : itsmDemo.problems));
const knowledge = computed(() => (isBackendMode() ? [] : itsmDemo.knowledge));
const openTicket = (s: string): boolean => s === '待受理' || s === '处理中' || s === '待验证';
const activeTicketCount = computed(() => tickets.value.filter(t => openTicket(t.status)).length);
const pendingTicketCount = computed(() => tickets.value.filter(t => t.status === '待受理').length);
const majorTicketCount = computed(() => tickets.value.filter(t => t.majorIncident && openTicket(t.status)).length);
const todayTicketCount = computed(
  () => tickets.value.filter(t => t.startTime.slice(0, 10) === observeText.value.slice(0, 10)).length
);

type TicketRow = ItsmTicket & { slaText: string; slaTone: 'success' | 'warning' | 'error' | 'info' };
const allTicketRows = computed<TicketRow[]>(() =>
  tickets.value.map(t => {
    const state = ticketSlaState(t, observeText.value);
    return { ...t, slaText: state.text, slaTone: state.tone };
  })
);
type QueueKey = 'all' | 'pending' | 'processing' | 'verifying' | 'risk';
const queueFilter = ref<QueueKey>('all');
const riskTicketRows = computed(() =>
  allTicketRows.value.filter(t => openTicket(t.status) && (t.slaTone === 'error' || t.slaTone === 'warning'))
);
const riskOverdueCount = computed(() => riskTicketRows.value.filter(t => t.slaTone === 'error').length);
const riskNearCount = computed(() => riskTicketRows.value.filter(t => t.slaTone === 'warning').length);
const queueTabs = computed<{ key: QueueKey; label: string; count: number }[]>(() => [
  { key: 'all', label: '全部', count: allTicketRows.value.length },
  { key: 'pending', label: '待受理', count: allTicketRows.value.filter(t => t.status === '待受理').length },
  { key: 'processing', label: '处理中', count: allTicketRows.value.filter(t => t.status === '处理中').length },
  { key: 'verifying', label: '待验证', count: allTicketRows.value.filter(t => t.status === '待验证').length },
  { key: 'risk', label: '临期 / 超时', count: riskTicketRows.value.length }
]);
const ticketTableRows = computed<TicketRow[]>(() => {
  if (queueFilter.value === 'all') return allTicketRows.value;
  if (queueFilter.value === 'risk') return riskTicketRows.value;
  const statusMap: Partial<Record<QueueKey, TicketRow['status']>> = {
    pending: '待受理',
    processing: '处理中',
    verifying: '待验证'
  };
  const target = statusMap[queueFilter.value];
  return target ? allTicketRows.value.filter(t => t.status === target) : allTicketRows.value;
});
const ticketStatusChart = computed(() => ticketStatusOption(tickets.value));
const ticketTrendChart = computed(() => ticketTrendOption(tickets.value));
const ticketFilters = [
  {
    key: 'status',
    label: '状态',
    options: ['待受理', '处理中', '待验证', '已解决', '已关闭'].map(v => ({ label: v, value: v }))
  },
  { key: 'priority', label: '优先级', options: ['P1', 'P2', 'P3', 'P4'].map(v => ({ label: v, value: v })) },
  { key: 'type', label: '类型', options: ['事件', '服务请求'].map(v => ({ label: v, value: v })) }
];
const ticketColumns: DataTableColumns<TicketRow> = [
  { title: '工单号', key: 'ticketNo', width: 150, render: r => h('span', { class: 'tk-mono' }, r.ticketNo) },
  { title: '标题', key: 'title', width: 200, ellipsis: { tooltip: true } },
  {
    title: '类型',
    key: 'type',
    width: 88,
    render: r => tagCell(r.type, r.type === '事件' ? 'error' : 'info')
  },
  { title: '优先级', key: 'priority', width: 74, render: r => tagCell(r.priority, PRIORITY_TONE[r.priority]) },
  { title: '服务项', key: 'serviceName', width: 112 },
  { title: '处理人', key: 'assignee', width: 84 },
  { title: '状态', key: 'status', width: 84, render: r => tagCell(r.status, TICKET_STATUS_TONE[r.status]) },
  { title: 'SLA', key: 'slaText', width: 132, render: r => tagCell(r.slaText, r.slaTone) }
];
const showTicketModal = ref(false);
const showTicketDrawer = ref(false);
const selectedTicketId = ref('');
const ticketPresetServiceId = ref('');
const selectedTicket = computed(() => itsmDemo.tickets.find(t => t.id === selectedTicketId.value) ?? null);
function openTicketDetail(row: TicketRow): void {
  selectedTicketId.value = row.id;
  showTicketDrawer.value = true;
}
function openNewTicket(): void {
  ticketPresetServiceId.value = '';
  showTicketModal.value = true;
}
function onTicketSaved(): void {
  activeTab.value = 'desk';
  queueFilter.value = 'all';
}

// ===== 服务目录 =====
const catalogKeyword = ref('');
const catalogType = ref<'全部' | ItsmTicket['type']>('全部');
const catalogTypes: ('全部' | ItsmTicket['type'])[] = ['全部', '事件', '服务请求'];
const filteredCatalog = computed(() => {
  const key = catalogKeyword.value.trim().toLowerCase();
  return serviceCatalog.filter(s => {
    if (catalogType.value !== '全部' && s.type !== catalogType.value) return false;
    if (!key) return true;
    return [s.name, s.group, s.description ?? '', s.category ?? ''].some(v => v.toLowerCase().includes(key));
  });
});
const serviceTicketCount = (name: string): number => allTicketRows.value.filter(t => t.serviceName === name).length;
function requestService(svc: (typeof serviceCatalog)[number]): void {
  if (isBackendMode()) {
    message.warning('后台模式暂未接入服务台工单接口，切回演示数据后可发起申请');
    return;
  }
  ticketPresetServiceId.value = svc.id;
  showTicketModal.value = true;
}

// ===== 问题管理 / 知识库 =====
const openProblemCount = computed(() => problems.value.filter(p => p.status !== '已解决').length);
const publishedKnowledge = computed(() => knowledge.value.filter(k => k.status === '已发布').length);
const problemEditor = reactive({ show: false, row: null as ItsmProblem | null });
const LEVEL_TONE: Record<string, TagTone> = { 高: 'error', 中: 'warning', 低: 'info' };
const problemRows = computed(() => problems.value.map(p => ({ ...p, knownText: p.knownError ? '是' : '否' })));
const problemFilters = [
  { key: 'status', label: '状态', options: ['分析中', '已定位', '已解决'].map(v => ({ label: v, value: v })) },
  { key: 'priority', label: '优先级', options: ['高', '中', '低'].map(v => ({ label: v, value: v })) },
  {
    key: 'knownText',
    label: '已知错误',
    options: [
      { label: '是', value: '是' },
      { label: '否', value: '否' }
    ]
  }
];
const problemColumns: DataTableColumns<ItsmProblem & { knownText: string }> = [
  { title: '问题单', key: 'title', width: 226, render: r => twoLineCell(r.title, r.problemNo) },
  {
    title: '优先级',
    key: 'priority',
    width: 64,
    render: r => tagCell(r.priority ?? '中', LEVEL_TONE[r.priority ?? '中'])
  },
  { title: '状态', key: 'status', width: 76, render: r => tagCell(r.status, PROBLEM_STATUS_TONE[r.status]) },
  {
    title: '已知错误',
    key: 'knownText',
    width: 82,
    render: r => (r.knownError ? tagCell('已知错误', 'error') : h('span', { class: 'cell-muted' }, '—'))
  },
  { title: '负责人', key: 'owner', width: 72 },
  {
    title: '关联事件',
    key: 'relatedTicketNos',
    width: 78,
    render: r => `${r.relatedTicketNos.length} 条`
  },
  { title: '临时措施', key: 'workaround', width: 200, ellipsis: { tooltip: true } },
  { title: '更新', key: 'updatedAt', width: 96, render: r => (r.updatedAt ?? r.createdAt).slice(5) }
];
function openProblem(row?: ItsmProblem): void {
  if (isBackendMode()) {
    message.warning('后台暂未接入问题管理接口，请在演示数据模式下操作');
    return;
  }
  problemEditor.row = row ?? null;
  problemEditor.show = true;
}
function persistProblem(payload: ItsmProblem): void {
  const idx = itsmDemo.problems.findIndex(p => p.id === payload.id);
  if (idx >= 0) Object.assign(itsmDemo.problems[idx], payload);
  else itsmDemo.problems.unshift(payload);
}
function submitProblem(payload: ItsmProblem): void {
  if (isBackendMode()) {
    message.warning('后台暂未接入问题管理接口，请在演示数据模式下操作');
    return;
  }
  persistProblem(payload);
  message.success(`问题单 ${payload.problemNo} 已保存（${payload.status}）`);
}
function guessKbCategory(text: string): string {
  if (/网络|交换机|防火墙|丢包/.test(text)) return '网络';
  if (/数据库/.test(text)) return '数据库';
  if (/终端|蓝屏|驱动|办公/.test(text)) return '终端';
  if (/机房|空调|环境|漏水/.test(text)) return '设施';
  if (/存储|备份|磁盘/.test(text)) return '存储';
  return '服务台';
}
const kbEditor = reactive({
  show: false,
  row: null as ItsmKnowledge | null,
  preset: null as Partial<ItsmKnowledge> | null
});
const showKbDrawer = ref(false);
const selectedKbId = ref('');
const selectedKb = computed(() => itsmDemo.knowledge.find(k => k.id === selectedKbId.value) ?? null);
const kbKeyword = ref('');
const kbCategory = ref('全部');
const kbStatus = ref<'全部' | ItsmKnowledge['status']>('全部');
const kbCategoryOptions = computed(() => [
  { label: '全部分类', value: '全部' },
  ...[...new Set(knowledge.value.map(k => k.category))].map(v => ({ label: v, value: v }))
]);
const kbStatusOptions = [
  { label: '全部状态', value: '全部' },
  { label: '已发布', value: '已发布' },
  { label: '草稿', value: '草稿' }
];
const filteredKnowledge = computed(() => {
  const key = kbKeyword.value.trim().toLowerCase();
  return knowledge.value.filter(k => {
    if (kbCategory.value !== '全部' && k.category !== kbCategory.value) return false;
    if (kbStatus.value !== '全部' && k.status !== kbStatus.value) return false;
    if (!key) return true;
    return [k.kbNo, k.title, k.summary, k.author, ...(k.tags ?? [])].some(v => v.toLowerCase().includes(key));
  });
});
function openKb(k: ItsmKnowledge): void {
  selectedKbId.value = k.id;
  showKbDrawer.value = true;
}
function openKbModal(row?: ItsmKnowledge, preset?: Partial<ItsmKnowledge>): void {
  if (isBackendMode()) {
    message.warning('后台暂未接入知识库接口，请在演示数据模式下操作');
    return;
  }
  kbEditor.row = row ?? null;
  kbEditor.preset = preset ?? null;
  kbEditor.show = true;
}
function problemToKb(p: ItsmProblem): void {
  persistProblem(p);
  const category = guessKbCategory(`${p.title} ${p.rootCause}`);
  const preset: Partial<ItsmKnowledge> = {
    title: `${p.title} 根因与处置指引`,
    category,
    summary: p.rootCause.slice(0, 80) || p.workaround.slice(0, 80),
    status: '草稿',
    content: `【问题现象】\n${p.title}（关联事件：${p.relatedTicketNos.join('、') || '—'}）\n\n【根因分析】\n${p.rootCause}\n\n【临时措施】\n${p.workaround || '—'}\n\n【永久修复】\n${p.permanentFix || '待补充'}`,
    tags: [category, p.knownError ? '已知错误' : '问题复盘'],
    linkedProblemNo: p.problemNo
  };
  openKbModal(undefined, preset);
  message.success(`已由 ${p.problemNo} 生成知识草稿，可继续补充后发布`);
}
function nextKbNo(): string {
  const day = observeText.value.slice(0, 10).replace(/-/g, '');
  const seq = itsmDemo.knowledge.length + 1;
  return `KB-${day}-${String(seq).padStart(3, '0')}`;
}
function submitKb(payload: ItsmKnowledge): void {
  if (isBackendMode()) {
    message.warning('后台暂未接入知识库接口，请在演示数据模式下操作');
    return;
  }
  const editing = kbEditor.row;
  if (editing) {
    const idx = itsmDemo.knowledge.findIndex(k => k.id === editing.id);
    if (idx >= 0) {
      Object.assign(itsmDemo.knowledge[idx], payload, { updatedAt: observeText.value, author: editing.author });
    }
    message.success(`知识 ${editing.kbNo} 已更新`);
    return;
  }
  const row: ItsmKnowledge = {
    ...payload,
    kbNo: nextKbNo(),
    author: '管理员',
    views: 0,
    updatedAt: observeText.value
  };
  itsmDemo.knowledge.unshift(row);
  message.success(`知识 ${row.kbNo} 已${row.status === '已发布' ? '发布' : '保存为草稿'}`);
}
function editKbFromDrawer(article: ItsmKnowledge): void {
  showKbDrawer.value = false;
  openKbModal(article);
}
function toggleKbStatus(article: ItsmKnowledge): void {
  if (isBackendMode()) {
    message.warning('后台暂未接入知识库接口，请在演示数据模式下操作');
    return;
  }
  article.status = article.status === '已发布' ? '草稿' : '已发布';
  article.updatedAt = observeText.value;
  message.success(`《${article.title}》已${article.status === '已发布' ? '发布' : '退回草稿'}`);
}

// ===== SLA =====
const activePolicies = computed(() => policyRows.value.filter(p => p.status === '启用').length);
const activeRecords = computed(() => recordRows.value.filter(r => r.status !== '已解决').length);
const breachedRecords = computed(() => recordRows.value.filter(r => r.breachFlag).length);
const slaRate = computed(() => {
  const total = recordRows.value.length;
  if (!total) return 0;
  return Number((((total - breachedRecords.value) / total) * 100).toFixed(1));
});
const RECORD_STATUS_TONE: Record<SlaRecord['status'], TagTone> = {
  计时中: 'info',
  已响应: 'warning',
  已超时: 'error',
  已解决: 'success'
};
const slaRecordFilters = [
  {
    key: 'status',
    label: '状态',
    options: ['计时中', '已响应', '已超时', '已解决'].map(v => ({ label: v, value: v }))
  },
  {
    key: 'breachFlag',
    label: '超时',
    options: [
      { label: '已超时', value: 'true' },
      { label: '未超时', value: 'false' }
    ]
  }
];
const slaRecordColumns: DataTableColumns<SlaRecord> = [
  { title: '业务单', key: 'bizId', width: 190, render: r => twoLineCell(r.bizId, `${r.bizType} · ${r.id}`) },
  { title: 'SLA 策略', key: 'policyName', width: 180, ellipsis: { tooltip: true } },
  { title: '开始时间', key: 'startTime', width: 118 },
  { title: '响应截止', key: 'responseDue', width: 118 },
  { title: '解决截止', key: 'resolveDue', width: 118 },
  { title: '状态', key: 'status', width: 78, render: r => tagCell(r.status, RECORD_STATUS_TONE[r.status]) },
  {
    title: '升级',
    key: 'escalateLevel',
    width: 92,
    render: r => tagCell(`L${r.escalateLevel}${r.breachFlag ? ' · 超时' : ''}`, r.breachFlag ? 'error' : 'info')
  }
];
const slaEditor = reactive({ show: false, mode: 'add' as 'add' | 'edit', row: null as SlaPolicy | null });
const showRecord = ref(false);
// 20261220-chenweihua：SLA 策略行内写操作按权限过滤。
const slaPolicyActions = computed<('view' | 'edit')[]>(() => {
  const actions: ('view' | 'edit')[] = [];
  if (hasAuth(ASSET_F1_PERMS.itsmSlaEdit.code)) actions.push('view');
  if (hasAuth(ASSET_F1_PERMS.itsmSlaRemove.code)) actions.push('edit');
  return actions;
});

function confirmDanger(title: string, ok: string, apply: () => Promise<unknown>): Promise<void> {
  return new Promise(resolve => {
    dialog.warning({
      title,
      content: `${title}：确认${ok}？操作不可撤销。`,
      positiveText: ok,
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          await apply();
        } catch {
          resolve();
          return;
        }
        message.success(isBackendMode() ? `${ok}完成（已同步后台）` : `${ok}完成（演示数据仅存当前会话）`);
        await loadAll();
        resolve();
      },
      onNegativeClick: () => resolve()
    });
  });
}
function deleteSla(r: SlaPolicy): void {
  confirmDanger('删除 SLA 策略', '删除', async () => {
    if (isBackendMode()) return api.removeSla(r.id);
    const i = db.slaPolicies.findIndex(p => p.id === r.id);
    if (i >= 0) db.slaPolicies.splice(i, 1);
    return undefined;
  }).catch(() => undefined);
}
function escalateRecord(id: string): void {
  // 20261220-chenweihua：SlaClock 内已按权限隐藏「升级」按钮，此处入口守卫兜底。
  if (!hasAuth(ASSET_F1_PERMS.itsmRecordEscalate.code)) {
    message.warning('暂无 SLA 超时升级权限');
    return;
  }
  const row = recordRows.value.find(r => r.id === id);
  if (!row || row.status === '已超时' || row.status === '已解决') {
    message.warning('当前状态不可升级');
    return;
  }
  confirmDanger('SLA 超时升级', '升级', async () => {
    if (isBackendMode()) return api.escalateSlaRecord(id);
    row.escalateLevel += 1;
    row.breachFlag = true;
    row.status = '已超时';
    return undefined;
  }).catch(() => undefined);
}
function openSla(mode: 'add' | 'edit', row?: SlaPolicy): void {
  slaEditor.mode = mode;
  slaEditor.row = row ?? null;
  slaEditor.show = true;
}
const policyColumns: DataTableColumns<SlaPolicy> = [
  { title: '策略名称', key: 'policyName', width: 190 },
  { title: '优先级', key: 'priority', width: 70 },
  { title: '业务线', key: 'bizLine', width: 110 },
  { title: '响应(分)', key: 'responseMin', width: 82 },
  { title: '解决(分)', key: 'resolveMin', width: 82 },
  { title: '升级阈值(分)', key: 'escalateMin', width: 98 },
  { title: '升级对象', key: 'escalateTo', width: 110, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 70,
    render: r => tagCell(r.status, r.status === '启用' ? 'success' : 'default')
  }
];

// ===== 变更管理（CAB / 窗口冲突 / 影响评估） =====
const changeTypeTone: Record<string, TagTone> = { 标准变更: 'default', 普通变更: 'info', 紧急变更: 'error' };
const changeStatusTone: Record<Change['status'], TagTone> = {
  已登记: 'default',
  已评估: 'info',
  待审批: 'warning',
  已批准: 'info',
  实施中: 'warning',
  已完成: 'success',
  已回滚: 'error',
  已驳回: 'error'
};
const riskTone: Record<string, TagTone> = { 高: 'error', 中: 'warning', 低: 'info' };
const showChangeModal = ref(false);
const showChangeDrawer = ref(false);
const drawerChangeId = ref('');
const drawerChange = computed(() => changeRows.value.find(c => c.id === drawerChangeId.value) ?? null);
const radiusOf = (r: Change): number => r.affectedAssetIds.split(',').filter(Boolean).length;
const maxRadius = computed(() => Math.max(1, ...changeRows.value.map(radiusOf)));
const changeStage = ref('all');
const changeKeyword = ref('');
const pipelineStages: { key: string; label: string; statuses: Change['status'][] }[] = [
  { key: 'all', label: '全部', statuses: [] },
  { key: 'registered', label: '已登记', statuses: ['已登记'] },
  { key: 'assessed', label: '已评估', statuses: ['已评估'] },
  { key: 'pending', label: '待审批', statuses: ['待审批'] },
  { key: 'approved', label: '已批准', statuses: ['已批准'] },
  { key: 'impl', label: '实施中', statuses: ['实施中'] },
  { key: 'closed', label: '已完成 / 回滚 / 驳回', statuses: ['已完成', '已回滚', '已驳回'] }
];
const pipeline = computed(() =>
  pipelineStages.map(stage => ({
    ...stage,
    count:
      stage.key === 'all'
        ? changeRows.value.length
        : changeRows.value.filter(c => stage.statuses.includes(c.status)).length
  }))
);
const statusRank: Record<Change['status'], number> = {
  待审批: 0,
  实施中: 1,
  已批准: 2,
  已评估: 3,
  已登记: 4,
  已驳回: 5,
  已回滚: 6,
  已完成: 7
};
const visibleChanges = computed(() => {
  const stage = pipelineStages.find(s => s.key === changeStage.value);
  const key = changeKeyword.value.trim().toLowerCase();
  return changeRows.value
    .filter(c => !stage || stage.key === 'all' || stage.statuses.includes(c.status))
    .filter(c => !key || [c.id, c.changeDesc, c.assetName, c.assetId].some(v => v.toLowerCase().includes(key)))
    .slice()
    .sort((a, b) => (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9) || b.id.localeCompare(a.id));
});
const pendingChanges = computed(() => changeRows.value.filter(c => c.status === '待审批'));
const activeChangeCount = computed(
  () => changeRows.value.filter(c => c.status === '实施中' || c.status === '已批准').length
);
const highChanges = computed(() => changeRows.value.filter(ch => ch.impactLevel === '高').length);
const cabDecidedCount = computed(
  () => changeRows.value.filter(c => c.cabStatus === '已批准' || c.cabStatus === '已驳回').length
);
const conflicts = computed(() => findConflicts(changeRows.value));
const drawerConflicts = computed(() => {
  const ch = drawerChange.value;
  if (!ch) return [];
  return conflicts.value
    .filter(c => c.a.id === ch.id || c.b.id === ch.id)
    .map(c => {
      const other = c.a.id === ch.id ? c.b : c.a;
      return `与 ${other.id}「${other.changeDesc}」窗口重叠且共享 ${c.shared.join('、')}`;
    });
});
const assetNames = computed<Record<string, string>>(() => {
  const names: Record<string, string> = {};
  Object.values(ciCatalog).forEach(ci => {
    names[ci.assetId] = ci.model;
  });
  relationRows.value.forEach(r => {
    names[r.fromAssetId] = r.fromAssetName || names[r.fromAssetId] || r.fromAssetId;
    names[r.toAssetId] = r.toAssetName || names[r.toAssetId] || r.toAssetId;
  });
  return names;
});
const radiusRank = computed(() =>
  changeRows.value
    .slice()
    .sort((a, b) => radiusOf(b) - radiusOf(a) || b.id.localeCompare(a.id))
    .slice(0, 7)
);
const changeColumns: DataTableColumns<Change> = [
  {
    title: '变更单',
    key: 'changeDesc',
    width: 226,
    render: r => twoLineCell(r.changeDesc, `${r.id} · ${r.changeType ?? '普通变更'}`)
  },
  { title: '变更资产', key: 'assetName', width: 224, render: r => twoLineCell(r.assetName || r.assetId, r.assetId) },
  {
    title: '影响',
    key: 'impactLevel',
    width: 68,
    render: r => tagCell(r.impactLevel, riskTone[r.impactLevel])
  },
  {
    title: '风险',
    key: 'riskLevel',
    width: 68,
    render: r => tagCell(r.riskLevel ?? r.impactLevel, riskTone[r.riskLevel ?? r.impactLevel])
  },
  {
    title: '变更窗口',
    key: 'changeWindow',
    width: 142,
    render: r => {
      if (!r.changeWindow) return h('span', { class: 'cell-muted' }, '未排期');
      const [start, end] = r.changeWindow.split('~').map(v => v.trim());
      return twoLineCell(start.slice(5), end ? `→ ${end.slice(5)}` : '');
    }
  },
  { title: '状态', key: 'status', width: 80, render: r => tagCell(r.status, changeStatusTone[r.status]) },
  {
    title: '操作',
    key: 'ops',
    width: 128,
    render: r => {
      const next = changeNextAction(r.status);
      const nodes = [
        h(
          NButton,
          { text: true, size: 'tiny', type: 'primary', onClick: () => openChangeDrawer(r) },
          { default: () => '详情' }
        )
      ];
      if (next) {
        const label = next.code === 'review' ? '审批' : next.label;
        nodes.push(
          h(
            NButton,
            {
              text: true,
              size: 'tiny',
              type: next.code === 'assess' ? 'default' : 'primary',
              onClick: () => (next.code === 'review' ? openChangeDrawer(r) : advanceChange(r))
            },
            { default: () => label }
          )
        );
      }
      return h('div', { class: 'cell-ops' }, nodes);
    }
  }
];
function openChangeDrawer(ch: Change): void {
  drawerChangeId.value = ch.id;
  showChangeDrawer.value = true;
}
function guardChangeWrite(): boolean {
  if (isBackendMode()) {
    message.warning('后台暂未开放变更流转接口，请在演示数据模式下操作');
    return true;
  }
  return false;
}
function advanceChange(ch: Change): void {
  if (guardChangeWrite()) return;
  const next = changeNextAction(ch.status);
  if (!next) return;
  if (next.code === 'assess') {
    const affected = analyzeAffected(ch.assetId, relationRows.value);
    ch.affectedAssetIds = affected.join(',');
    ch.riskLevel = ch.impactLevel;
    ch.status = '已评估';
    ch.cabStatus = '未提交';
    message.success(`${ch.id} 影响评估完成：影响 ${affected.length} 个下游资产，风险等级 ${ch.riskLevel}`);
    return;
  }
  if (next.code === 'submit') {
    if (!ch.implementPlan || !ch.rollbackPlan) {
      message.warning('提交 CAB 前需补充实施计划与回滚方案');
      return;
    }
    ch.status = '待审批';
    ch.cabStatus = '待审批';
    message.success(`${ch.id} 已提交 CAB，等待评审`);
    return;
  }
  if (next.code === 'start') {
    ch.status = '实施中';
    message.success(`${ch.id} 已开始实施，请在窗口内按实施计划执行`);
    return;
  }
  if (next.code === 'complete') {
    ch.status = '已完成';
    ch.completedAt = observeText.value;
    message.success(`${ch.id} 已完成实施并归档`);
  }
}
function handleChangeAction(payload: { change: Change; code: ChangeActionCode; note?: string }): void {
  if (guardChangeWrite()) return;
  const { change: ch, code, note } = payload;
  if (code === 'assess' || code === 'submit' || code === 'start' || code === 'complete') {
    advanceChange(ch);
    return;
  }
  if (code === 'approve') {
    ch.status = '已批准';
    ch.cabStatus = '已批准';
    ch.approver = '运维经理 李伟';
    ch.approvedAt = observeText.value;
    ch.approvalNote = note || '同意按窗口实施';
    message.success(`${ch.id} 已批准，等待变更窗口开始`);
    return;
  }
  if (code === 'reject') {
    if (!note) {
      message.warning('驳回需填写审批意见');
      return;
    }
    ch.status = '已驳回';
    ch.cabStatus = '已驳回';
    ch.approver = 'CAB 评审组';
    ch.approvedAt = observeText.value;
    ch.approvalNote = note;
    message.warning(`${ch.id} 已驳回：${note}`);
    return;
  }
  ch.status = '已回滚';
  ch.completedAt = observeText.value;
  message.warning(`${ch.id} 已执行回滚并记录完成时间`);
}

// ===== CMDB 与影响分析 =====
const effectiveRelations = computed(() => relationRows.value.filter(r => r.status === '有效').length);
const nodeCount = computed(() => new Set(relationRows.value.flatMap(r => [r.fromAssetId, r.toAssetId])).size);
const selectedAsset = ref('');
const impactRows = ref<ImpactRow[]>([]);
const showRelation = ref(false);
const selectedCi = computed(() => ciCatalog[selectedAsset.value] ?? null);
const selectedAssetName = computed(() => {
  const hit = relationRows.value.find(
    r => r.fromAssetId === selectedAsset.value || r.toAssetId === selectedAsset.value
  );
  if (hit) return hit.fromAssetId === selectedAsset.value ? hit.fromAssetName : hit.toAssetName;
  return ciCatalog[selectedAsset.value]?.model ?? selectedAsset.value;
});
const selectedRelations = computed(() => {
  const valid = relationRows.value.filter(r => r.status === '有效');
  return {
    incoming: valid.filter(r => r.toAssetId === selectedAsset.value),
    outgoing: valid.filter(r => r.fromAssetId === selectedAsset.value)
  };
});
const selectedAssetStats = computed(() => ({
  tickets: tickets.value.filter(t => t.relatedAssetId === selectedAsset.value).length,
  changes: changeRows.value.filter(
    ch =>
      ch.assetId === selectedAsset.value ||
      ch.affectedAssetIds
        .split(',')
        .map(v => v.trim())
        .includes(selectedAsset.value)
  ).length,
  relations: selectedRelations.value.incoming.length + selectedRelations.value.outgoing.length
}));
const cmdbQuality = computed(() => {
  const valid = relationRows.value.filter(r => r.status === '有效');
  const invalid = relationRows.value.length - valid.length;
  const ids = new Set<string>([
    ...Object.keys(ciCatalog),
    ...relationRows.value.flatMap(r => [r.fromAssetId, r.toAssetId])
  ]);
  const degree = new Map<string, number>();
  valid.forEach(r => {
    degree.set(r.fromAssetId, (degree.get(r.fromAssetId) ?? 0) + 1);
    degree.set(r.toAssetId, (degree.get(r.toAssetId) ?? 0) + 1);
  });
  const orphans = [...ids].filter(id => (degree.get(id) ?? 0) === 0).length;
  const missingMeta = [...ids].filter(id => !ciCatalog[id]).length;
  const dupKeys = new Set<string>();
  let duplicates = 0;
  relationRows.value.forEach(r => {
    const key = `${r.fromAssetId}|${r.toAssetId}|${r.relationType}`;
    if (dupKeys.has(key)) duplicates += 1;
    dupKeys.add(key);
  });
  return {
    nodes: ids.size,
    valid: valid.length,
    invalid,
    orphans,
    missingMeta,
    duplicates,
    coverage: ids.size ? Math.round(((ids.size - missingMeta) / ids.size) * 100) : 100
  };
});
const relationColumns: DataTableColumns<CiRelation> = [
  { title: '起始资产', key: 'fromAssetName', width: 210 },
  { title: '目标资产', key: 'toAssetName', width: 210 },
  { title: '关系', key: 'relationType', width: 88 },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: r => tagCell(r.status, r.status === '有效' ? 'success' : 'default')
  }
];
const relationFilters = [
  { key: 'status', label: '状态', options: ['有效', '失效'].map(v => ({ label: v, value: v })) }
];
function downstreamReach(root: string, relations: CiRelation[]): number {
  const seen = new Set<string>([root]);
  const queue = [root];
  while (queue.length) {
    const cur = queue.shift() ?? '';
    relations
      .filter(r => r.status === '有效' && r.relationType === '依赖' && r.fromAssetId === cur)
      .forEach(r => {
        if (!seen.has(r.toAssetId)) {
          seen.add(r.toAssetId);
          queue.push(r.toAssetId);
        }
      });
  }
  return seen.size - 1;
}
function ensureSelection(): void {
  const valid = relationRows.value.filter(r => r.status === '有效');
  if (!valid.length) {
    selectedAsset.value = '';
    impactRows.value = [];
    return;
  }
  if (
    selectedAsset.value &&
    valid.some(r => r.fromAssetId === selectedAsset.value || r.toAssetId === selectedAsset.value)
  ) {
    return;
  }
  const degree = new Map<string, number>();
  valid.forEach(r => {
    degree.set(r.fromAssetId, (degree.get(r.fromAssetId) ?? 0) + 1);
    degree.set(r.toAssetId, (degree.get(r.toAssetId) ?? 0) + 1);
  });
  const score = (id: string): number => (degree.get(id) ?? 0) + downstreamReach(id, valid) * 2;
  const top = [...degree.keys()].sort((a, b) => score(b) - score(a) || a.localeCompare(b))[0] ?? '';
  selectedAsset.value = top;
  if (top) analyze(top).catch(() => undefined);
}
interface ImpactRow {
  level: number;
  assets: { assetId: string; assetName: string; relationType: string }[];
}
async function analyze(id: string): Promise<void> {
  if (!id) return;
  if (!isBackendMode()) return;
  try {
    const data: ImpactVO = await api.getImpact(id);
    impactRows.value = (data.levels ?? []).map(l => ({
      level: l.level,
      assets: (l.assets ?? []).map(a => ({
        assetId: a.assetId,
        assetName: a.assetName ?? a.assetId,
        relationType: a.relationType ?? ''
      }))
    }));
  } catch {
    impactRows.value = [];
  }
}
function onSelect(id: string): void {
  selectedAsset.value = id;
  impactRows.value = [];
  analyze(id).catch(() => undefined);
}
function locateAsset(assetId: string): void {
  const hit = relationRows.value.find(
    r => r.status === '有效' && (r.fromAssetId === assetId || r.toAssetId === assetId)
  );
  if (!hit) {
    message.info(`配置项 ${assetId} 暂未纳入 CMDB 依赖关系`);
    return;
  }
  activeTab.value = 'cmdb';
  showTicketDrawer.value = false;
  showChangeDrawer.value = false;
  selectedAsset.value = assetId;
  impactRows.value = [];
  analyze(assetId).catch(() => undefined);
}
function deleteRelation(r: CiRelation): void {
  confirmDanger('删除依赖关系', '删除', async () => {
    if (isBackendMode()) return api.removeCiRelation(r.id);
    const i = db.ciRelations.findIndex(x => x.id === r.id);
    if (i >= 0) db.ciRelations.splice(i, 1);
    return undefined;
  }).catch(() => undefined);
}

async function loadAll(): Promise<void> {
  if (!isBackendMode()) {
    loadFailures.value = [];
    ensureSelection();
    return;
  }
  const [p, r, a, rel, ch] = await Promise.allSettled([
    api.getSlaPage({ pageNum: 1, pageSize: 200 }),
    api.getSlaRecordPage({ pageNum: 1, pageSize: 200 }),
    api.getSlaAlerts(),
    api.getCiRelationPage({ pageNum: 1, pageSize: 200 }),
    api.getChangePage({ pageNum: 1, pageSize: 200 })
  ]);
  backendPolicies.value = p.status === 'fulfilled' ? p.value.rows.map(mapSlaPolicyVO) : [];
  backendRecords.value = r.status === 'fulfilled' ? r.value.rows.map(mapSlaRecordVO) : [];
  backendAlerts.value = a.status === 'fulfilled' ? a.value : [];
  backendRelations.value = rel.status === 'fulfilled' ? rel.value.rows.map(mapCiRelationVO) : [];
  backendChanges.value = ch.status === 'fulfilled' ? ch.value.rows.map(mapChangeVO) : [];
  // 20261220-chenweihua：失败区块统一在页内提示，请求层已提示具体错误，这里不再弹 message。
  const failed: string[] = [];
  if (p.status === 'rejected') failed.push('SLA 策略');
  if (r.status === 'rejected') failed.push('SLA 计时记录');
  if (a.status === 'rejected') failed.push('SLA 超时预警');
  if (rel.status === 'rejected') failed.push('CMDB 依赖关系');
  if (ch.status === 'rejected') failed.push('变更台账');
  loadFailures.value = failed;
  ensureSelection();
}
watch(relationRows, ensureSelection);
onMounted(() => {
  ensureSelection();
  loadAll();
});
watch(isBackendMode, loadAll);

// ===== 页头主按钮（随页签切换） =====
const actionLabel = computed(
  () =>
    ({
      desk: '＋ 新建工单',
      kb: '＋ 新建知识',
      sla: '＋ 新建计时',
      change: '＋ 登记变更',
      cmdb: '＋ 新增依赖'
    })[activeTab.value] ?? ''
);
const actionPerm = computed(
  () =>
    ({
      sla: ASSET_F1_PERMS.itsmRecordAdd.code,
      change: ASSET_F1_PERMS.itsmChangeLogAdd.code,
      cmdb: ASSET_F1_PERMS.itsmCmdbAdd.code
    })[activeTab.value] ?? ''
);
function addCurrent(): void {
  if (activeTab.value === 'desk') openNewTicket();
  else if (activeTab.value === 'kb') openKbModal();
  else if (activeTab.value === 'sla') showRecord.value = true;
  else if (activeTab.value === 'change') showChangeModal.value = true;
  else if (activeTab.value === 'cmdb') showRelation.value = true;
}

// ===== 全局 KPI =====
type KpiTone = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
interface KpiSpec {
  label: string;
  value: string | number;
  unit: string;
  sub: string;
  icon: string;
  tone: KpiTone;
  hint?: string;
}
const kpi = (spec: KpiSpec): Required<KpiSpec> => ({ ...spec, hint: spec.hint ?? '' });
const slaTone = computed<KpiTone>(() => {
  if (!recordRows.value.length) return 'default';
  if (slaRate.value >= 90) return 'success';
  if (slaRate.value >= 80) return 'warning';
  return 'danger';
});
const riskToneKpi = computed<KpiTone>(() => {
  if (riskOverdueCount.value > 0) return 'danger';
  if (riskNearCount.value > 0) return 'warning';
  return 'success';
});
const kpis = computed<Required<KpiSpec>[]>(() => [
  kpi({
    label: '未闭环工单',
    value: activeTicketCount.value,
    unit: '条',
    sub: `今日新增 ${todayTicketCount.value} 条 · 待受理 ${pendingTicketCount.value} 条`,
    icon: 'mdi:headset',
    tone: pendingTicketCount.value > 0 ? 'warning' : 'primary',
    hint: '口径：状态为 待受理 / 处理中 / 待验证 的工单数；服务台工单为演示态数据。'
  }),
  kpi({
    label: '临期与超时',
    value: riskTicketRows.value.length,
    unit: '条',
    sub: `已超时 ${riskOverdueCount.value} 条 · 临期 ${riskNearCount.value} 条`,
    icon: 'mdi:alert-decagram-outline',
    tone: riskToneKpi.value,
    hint: '口径：未闭环工单按 SLA 响应 / 解决时限判定，剩余时间进入升级阈值记为临期。'
  }),
  kpi({
    label: 'SLA 达成率',
    value: recordRows.value.length ? slaRate.value : '—',
    unit: recordRows.value.length ? '%' : '',
    sub: `计时 ${recordRows.value.length} 条 · 超时 ${breachedRecords.value} 条`,
    icon: 'mdi:clock-check',
    tone: slaTone.value,
    hint: '口径：未标记 breachFlag 的计时记录占比；未完成记录按种子最晚开始时间 +30 分钟推算。'
  }),
  kpi({
    label: '待审批变更',
    value: pendingChanges.value.length,
    unit: '条',
    sub: `实施中 / 已批准 ${activeChangeCount.value} 条 · 高风险 ${highChanges.value} 条`,
    icon: 'mdi:swap-horizontal',
    tone: pendingChanges.value.length ? 'warning' : 'success',
    hint: '口径：状态为「待审批」的变更单数；影响半径按依赖边扩散计算。'
  })
]);
</script>

<template>
  <AsPage
    title="ITSM 服务管理"
    desc="ITIL 4 实践视图：服务台工单闭环 → 服务目录 → 问题与知识 → SLA 三线升级 → 变更与 CAB → CMDB 影响分析；写操作在后台态拦截，破坏操作二次确认。"
  >
    <template #actions>
      <NButton
        v-if="actionLabel && (!actionPerm || hasAuth(actionPerm))"
        size="small"
        type="primary"
        @click="addCurrent"
      >
        {{ actionLabel }}
      </NButton>
    </template>

    <AsBackendPending :keys="['knowledgeBase']" label="服务台与问题知识" />

    <NAlert v-if="loadFailures.length" type="warning" :bordered="false" class="load-alert">
      <div class="load-alert-body">
        <span>以下区块本次加载失败：{{ loadFailures.join('、') }}，暂按空数据展示，可重试。</span>
        <NButton size="tiny" secondary @click="loadAll">重试</NButton>
      </div>
    </NAlert>

    <div class="kpi-grid"><AsKpi v-for="k in kpis" :key="k.label" v-bind="k" /></div>

    <NTabs v-model:value="activeTab" type="line" size="small" class="itsm-tabs">
      <NTabPane name="desk">
        <template #tab>
          <span class="tab-label">
            服务台
            <em>{{ activeTicketCount }}</em>
          </span>
        </template>
        <div class="two-col">
          <AsPanel title="工单状态分布" :extra="`共 ${tickets.length} 条工单`">
            <AsChart v-if="tickets.length" :option="ticketStatusChart" :height="210" />
            <NEmpty v-else size="small" description="暂无工单数据" class="pad-empty" />
          </AsPanel>
          <AsPanel title="近 7 日工单趋势" extra="按事件 / 服务请求堆叠">
            <AsChart v-if="tickets.length" :option="ticketTrendChart" :height="210" />
            <NEmpty v-else size="small" description="暂无工单数据" class="pad-empty" />
          </AsPanel>
        </div>

        <AsPanel title="工单队列" :extra="`未闭环 ${activeTicketCount} 条 · P1 重大事件 ${majorTicketCount} 条`">
          <div class="queue-bar">
            <button
              v-for="q in queueTabs"
              :key="q.key"
              type="button"
              class="queue-tab"
              :class="{ 'is-active': queueFilter === q.key }"
              @click="queueFilter = q.key"
            >
              {{ q.label }}
              <em>{{ q.count }}</em>
            </button>
            <span class="queue-hint">点击「详情」查看处理记录并推进受理 / 解决 / 升级</span>
          </div>
          <AsTable
            :key="queueFilter"
            :rows="ticketTableRows"
            :columns="ticketColumns"
            :search-keys="['ticketNo', 'title', 'serviceName', 'assignee', 'requester', 'dept']"
            search-placeholder="搜索工单号 / 标题 / 服务项 / 处理人…"
            :filters="ticketFilters"
            :actions="['view']"
            :action-labels="{ view: '详情' }"
            :page-size="8"
            :empty-text="
              isBackendMode() ? '后台模式暂未接入服务台工单，切回演示数据可查看完整工单队列' : '当前队列暂无工单'
            "
            @view="openTicketDetail"
          />
        </AsPanel>
      </NTabPane>

      <NTabPane name="catalog">
        <template #tab>
          <span class="tab-label">
            服务目录
            <em>{{ serviceCatalog.length }}</em>
          </span>
        </template>
        <AsPanel
          title="IT 服务目录"
          :extra="`${filteredCatalog.length} 项服务 · 按服务项承诺响应 / 解决时限与交付流程`"
        >
          <template #extra>
            <NTag v-if="isBackendMode()" size="tiny" :bordered="false" type="default">静态目录，待接口化</NTag>
          </template>
          <div class="catalog-bar">
            <NInput
              v-model:value="catalogKeyword"
              size="small"
              clearable
              placeholder="搜索服务名称 / 支持组 / 说明"
              class="catalog-search"
            />
            <NRadioGroup v-model:value="catalogType" size="small">
              <NRadioButton v-for="t in catalogTypes" :key="t" :value="t">{{ t }}</NRadioButton>
            </NRadioGroup>
            <span class="catalog-note">默认优先级由服务目录定义，提交时可按影响范围 × 紧急程度重新派生</span>
          </div>

          <div v-if="filteredCatalog.length" class="catalog-grid">
            <div v-for="svc in filteredCatalog" :key="svc.id" class="svc-card">
              <div class="svc-head">
                <div class="svc-name">
                  <span class="svc-id">{{ svc.id }}</span>
                  {{ svc.name }}
                </div>
                <div class="svc-tags">
                  <NTag size="small" :bordered="false" :type="svc.type === '事件' ? 'error' : 'info'">
                    {{ svc.type }}
                  </NTag>
                  <NTag size="small" :bordered="false" :type="PRIORITY_TONE[svc.defaultPriority]">
                    {{ svc.defaultPriority }}
                  </NTag>
                </div>
              </div>
              <div class="svc-desc">{{ svc.description }}</div>
              <div class="svc-meta">
                <div class="svc-meta-item">
                  <span>支持组</span>
                  <b>{{ svc.group }}</b>
                </div>
                <div class="svc-meta-item">
                  <span>响应时限</span>
                  <b>{{ svc.responseMin }} 分钟</b>
                </div>
                <div class="svc-meta-item">
                  <span>解决时限</span>
                  <b>{{ svc.resolveMin }} 分钟</b>
                </div>
                <div class="svc-meta-item">
                  <span>审批要求</span>
                  <b :title="svc.approval">{{ svc.approval }}</b>
                </div>
              </div>
              <div class="svc-steps">
                <template v-for="(step, idx) in svc.steps ?? []" :key="step">
                  <span class="svc-step">{{ step }}</span>
                  <i v-if="idx < (svc.steps?.length ?? 0) - 1" class="svc-arrow">→</i>
                </template>
              </div>
              <div class="svc-foot">
                <span class="svc-queue">当前相关工单 {{ serviceTicketCount(svc.name) }} 条</span>
                <NButton size="small" type="primary" secondary @click="requestService(svc)">发起工单</NButton>
              </div>
            </div>
          </div>
          <NEmpty v-else size="small" description="没有匹配的服务项" class="pad-empty" />
        </AsPanel>
      </NTabPane>

      <NTabPane name="kb">
        <template #tab>
          <span class="tab-label">
            问题与知识
            <em>{{ openProblemCount }}</em>
          </span>
        </template>
        <AsPanel
          title="问题管理 · Problem"
          :extra="`根因分析中 ${openProblemCount} 条 · 已解决 ${problems.length - openProblemCount} 条`"
        >
          <AsTable
            :rows="problemRows"
            :columns="problemColumns"
            :search-keys="['problemNo', 'title', 'owner', 'rootCause', 'workaround']"
            search-placeholder="搜索问题单号 / 标题 / 负责人 / 根因 / 临时措施…"
            :filters="problemFilters"
            :actions="['view']"
            :action-labels="{ view: '编辑 / 推进' }"
            :page-size="6"
            :empty-text="isBackendMode() ? '后台模式暂未接入问题管理，切回演示数据查看问题单' : '暂无问题单'"
            @view="openProblem"
          />
        </AsPanel>

        <AsPanel title="知识库 · Knowledge">
          <template #extra>
            <div class="panel-extra">
              <span>已发布 {{ publishedKnowledge }} 篇 · 草稿 {{ knowledge.length - publishedKnowledge }} 篇</span>
              <NButton size="tiny" type="primary" secondary @click="openKbModal()">＋ 新建知识</NButton>
            </div>
          </template>
          <div class="kb-bar">
            <NInput
              v-model:value="kbKeyword"
              size="small"
              clearable
              placeholder="搜索标题 / 编号 / 摘要 / 标签"
              class="kb-search"
            />
            <NSelect v-model:value="kbCategory" size="small" :options="kbCategoryOptions" class="kb-filter" />
            <NSelect v-model:value="kbStatus" size="small" :options="kbStatusOptions" class="kb-filter" />
          </div>
          <div v-if="filteredKnowledge.length" class="kb-grid">
            <button v-for="kb in filteredKnowledge" :key="kb.id" type="button" class="kb-card" @click="openKb(kb)">
              <div class="kb-card-head">
                <NTag size="tiny" :bordered="false" type="info">{{ kb.category }}</NTag>
                <span class="kb-card-no">{{ kb.kbNo }}</span>
                <NTag size="tiny" :bordered="false" :type="kb.status === '已发布' ? 'success' : 'warning'">
                  {{ kb.status }}
                </NTag>
              </div>
              <div class="kb-card-title">{{ kb.title }}</div>
              <div class="kb-card-summary">{{ kb.summary }}</div>
              <div class="kb-card-tags">
                <span v-for="tag in kb.tags ?? []" :key="tag" class="kb-tag">{{ tag }}</span>
                <span v-if="kb.linkedProblemNo" class="kb-tag is-link">关联 {{ kb.linkedProblemNo }}</span>
              </div>
              <div class="kb-card-meta">{{ kb.author }} · 浏览 {{ kb.views }} · 更新 {{ kb.updatedAt.slice(5) }}</div>
            </button>
          </div>
          <NEmpty
            v-else
            size="small"
            :description="isBackendMode() ? '后台模式暂未接入知识库，切回演示数据查看' : '没有匹配的知识条目'"
            class="pad-empty"
          />
        </AsPanel>
      </NTabPane>

      <NTabPane name="sla">
        <template #tab>
          <span class="tab-label">
            SLA 与升级
            <em v-if="isBackendMode()" :title="`SLA 超时预警 ${backendAlerts.length} 条`">
              {{ backendAlerts.length }}
            </em>
          </span>
        </template>
        <SlaAlertPanel :alerts="backendAlerts" :backend="isBackendMode()" :policies="policyRows" />
        <SlaClock :records="recordRows" :policies="policyRows" :now="observeAt" @escalate="escalateRecord" />

        <div class="two-col">
          <AsPanel title="三线升级路径" extra="进入阈值自动提级，超时逐级上报">
            <template #extra>
              <NTag v-if="isBackendMode()" size="tiny" :bordered="false" type="default">静态目录，待接口化</NTag>
            </template>
            <div v-for="lv in escalationLevels" :key="lv.level" class="esc-item">
              <span class="esc-badge" :class="`esc-${lv.level.toLowerCase()}`">{{ lv.level }}</span>
              <div class="esc-body">
                <div class="esc-head">
                  <b>{{ lv.name }}</b>
                  <span class="esc-target">{{ lv.target }}</span>
                </div>
                <div class="esc-meta">触发：{{ lv.trigger }}</div>
                <div class="esc-meta">通知：{{ lv.notify }}</div>
              </div>
            </div>
          </AsPanel>
          <AsPanel title="支持组值班表" extra="工作日 08:00–20:00 · 设施组 24 小时轮值">
            <template #extra>
              <NTag v-if="isBackendMode()" size="tiny" :bordered="false" type="default">静态目录，待接口化</NTag>
            </template>
            <div class="oncall-row oncall-head">
              <span>支持组</span>
              <span>一线值班</span>
              <span>备份二线</span>
              <span>升级对象</span>
              <span>时段 / 内线</span>
            </div>
            <div v-for="r in onCallRoster" :key="r.group" class="oncall-row">
              <b>{{ r.group }}</b>
              <span>{{ r.primary }}</span>
              <span>{{ r.secondary }}</span>
              <span>{{ r.escalation }}</span>
              <span>{{ r.shift }} · {{ r.extension }}</span>
            </div>
            <div class="oncall-note">
              升级动作同步写入工单处理记录与 SLA 计时记录；P1 重大事件自动通知 L3 并触发 CAB 应急评估。
            </div>
          </AsPanel>
        </div>

        <AsPanel
          title="SLA 计时记录"
          :extra="`${recordRows.length} 条 · 活跃 ${activeRecords} 条 · 超时 ${breachedRecords} 条`"
        >
          <AsTable
            :rows="recordRows"
            :columns="slaRecordColumns"
            :search-keys="['bizId', 'policyName', 'bizType']"
            search-placeholder="搜索业务单号 / SLA 策略 / 业务类型…"
            :filters="slaRecordFilters"
            :actions="hasAuth(ASSET_F1_PERMS.itsmRecordEscalate.code) ? ['view'] : []"
            :action-labels="{ view: '升级' }"
            :action-visible="(row: SlaRecord) => row.status !== '已解决' && row.status !== '已超时'"
            :page-size="6"
            :empty-text="isBackendMode() ? '后台暂无 SLA 计时记录' : '暂无计时记录'"
            @view="escalateRecord($event.id)"
          />
        </AsPanel>

        <AsPanel title="SLA 策略明细">
          <template #extra>
            <div class="panel-extra">
              <span>启用 {{ activePolicies }} / 共 {{ policyRows.length }} 条</span>
              <NButton
                v-if="hasAuth(ASSET_F1_PERMS.itsmSlaAdd.code)"
                size="tiny"
                type="primary"
                @click="openSla('add')"
              >
                ＋ 新增策略
              </NButton>
            </div>
          </template>
          <AsTable
            :rows="policyRows"
            :columns="policyColumns"
            :search-keys="['policyName', 'bizLine', 'escalateTo']"
            search-placeholder="搜索策略名称 / 业务线 / 升级对象…"
            :actions="slaPolicyActions"
            :action-labels="{ view: '编辑', edit: '删除' }"
            @view="openSla('edit', $event)"
            @edit="deleteSla"
          />
        </AsPanel>
      </NTabPane>

      <NTabPane name="change">
        <template #tab>
          <span class="tab-label">
            变更与 CAB
            <em v-if="pendingChanges.length">{{ pendingChanges.length }}</em>
          </span>
        </template>

        <div class="pipeline">
          <button
            v-for="p in pipeline"
            :key="p.key"
            type="button"
            class="pipe-step"
            :class="{ 'is-active': changeStage === p.key }"
            @click="changeStage = p.key"
          >
            <span class="pipe-count">{{ p.count }}</span>
            <span class="pipe-label">{{ p.label }}</span>
          </button>
          <div class="pipe-tools">
            <NInput
              v-model:value="changeKeyword"
              size="small"
              clearable
              placeholder="搜索变更单 / 资产"
              class="pipe-search"
            />
          </div>
        </div>

        <AsPanel title="变更台账" :extra="`${visibleChanges.length} 条 · 待审批 ${pendingChanges.length} 条`">
          <NDataTable
            :columns="changeColumns"
            :data="visibleChanges"
            :bordered="false"
            size="small"
            :row-key="(r: Change) => r.id"
            :pagination="false"
          />
          <NEmpty
            v-if="!visibleChanges.length"
            size="small"
            :description="isBackendMode() ? '后台暂无该阶段变更' : '该阶段暂无变更单'"
            class="pad-empty"
          />
        </AsPanel>

        <div class="three-col">
          <AsPanel title="CAB 审批队列" :extra="`${pendingChanges.length} 条待审批`">
            <div v-if="pendingChanges.length" class="cab-list">
              <div v-for="ch in pendingChanges" :key="ch.id" class="cab-item">
                <div class="cab-head">
                  <span class="cab-id">{{ ch.id }}</span>
                  <NTag size="tiny" :bordered="false" :type="changeTypeTone[ch.changeType ?? '普通变更']">
                    {{ ch.changeType ?? '普通变更' }}
                  </NTag>
                  <NTag size="tiny" :bordered="false" :type="riskTone[ch.riskLevel ?? ch.impactLevel]">
                    风险{{ ch.riskLevel ?? ch.impactLevel }}
                  </NTag>
                </div>
                <div class="cab-title">{{ ch.changeDesc }}</div>
                <div class="cab-meta">{{ ch.changeWindow || '未排期' }} · {{ radiusOf(ch) }} 个影响资产</div>
                <div class="cab-foot">
                  <NButton size="tiny" type="primary" secondary @click="openChangeDrawer(ch)">去审批</NButton>
                </div>
              </div>
            </div>
            <NEmpty v-else size="small" description="暂无待审批变更" class="pad-empty" />
            <div class="cab-summary">已形成审批结论 {{ cabDecidedCount }} 条 · 待审批时需填写审批意见</div>
          </AsPanel>

          <AsPanel title="维护窗口冲突" :extra="`${conflicts.length} 处重叠`">
            <div v-if="conflicts.length" class="conflict-list">
              <div v-for="c in conflicts" :key="`${c.a.id}-${c.b.id}`" class="conflict-item">
                <div class="conflict-head">
                  <button type="button" class="conflict-link" @click="openChangeDrawer(c.a)">{{ c.a.id }}</button>
                  <span class="conflict-x">×</span>
                  <button type="button" class="conflict-link" @click="openChangeDrawer(c.b)">{{ c.b.id }}</button>
                </div>
                <div class="conflict-desc">{{ c.a.changeDesc }} / {{ c.b.changeDesc }}</div>
                <div class="conflict-meta">
                  共享资产 {{ c.shared.join('、') }} · 窗口分别 {{ c.a.changeWindow }}、{{ c.b.changeWindow }}
                </div>
              </div>
            </div>
            <div v-else class="conflict-ok">所有未关闭变更的维护窗口与资产范围互不冲突。</div>
            <div class="cab-summary">口径：窗口存在时间交集且涉及同一资产（含受影响下游）即判定冲突。</div>
          </AsPanel>

          <AsPanel title="影响半径排行" extra="受影响资产数">
            <div v-for="ch in radiusRank" :key="ch.id" class="radius-row">
              <span class="radius-name" :title="`${ch.assetName} · ${ch.changeDesc}`">
                {{ ch.assetName || ch.assetId }}
              </span>
              <div class="radius-bar">
                <i
                  class="radius-fill"
                  :class="`lv-${riskTone[ch.impactLevel]}`"
                  :style="{ width: `${(radiusOf(ch) / maxRadius) * 100}%` }"
                />
              </div>
              <b class="radius-num">{{ radiusOf(ch) }}</b>
            </div>
            <NEmpty v-if="!radiusRank.length" size="small" description="暂无变更记录" class="pad-empty" />
            <div class="radius-foot">
              <span>高风险 {{ highChanges }} 条</span>
              <span>实施中 / 已批准 {{ activeChangeCount }} 条</span>
              <span>已完成 {{ changeRows.filter(c => c.status === '已完成').length }} 条</span>
            </div>
          </AsPanel>
        </div>
      </NTabPane>

      <NTabPane name="cmdb">
        <template #tab>
          <span class="tab-label">CMDB 与影响</span>
        </template>
        <AsPanel
          title="配置项依赖关系"
          :extra="`${nodeCount} 节点 · ${effectiveRelations} 有效边 · ${relationRows.length - effectiveRelations} 失效 · 点击节点分析影响`"
        >
          <CiGraph
            :relations="relationRows"
            :impact-levels="impactRows"
            :selected-id="selectedAsset"
            :local-analysis="!isBackendMode()"
            @select="onSelect"
            @impact="impactRows = $event"
          />
        </AsPanel>

        <div class="two-col">
          <AsPanel title="影响分析" :extra="selectedAsset ? `分析起点 ${selectedAssetName}` : '未选节点'">
            <template v-if="selectedAsset">
              <div v-if="selectedCi" class="ci-meta">
                <div class="ci-meta-item">
                  <span>CI 类型</span>
                  <b>{{ selectedCi.ciClass }}</b>
                </div>
                <div class="ci-meta-item">
                  <span>负责人 / 支持组</span>
                  <b>{{ selectedCi.owner }} · {{ selectedCi.group }}</b>
                </div>
                <div class="ci-meta-item">
                  <span>重要级别</span>
                  <b>
                    <NTag
                      size="tiny"
                      :bordered="false"
                      :type="
                        selectedCi.criticality === '核心'
                          ? 'error'
                          : selectedCi.criticality === '重要'
                            ? 'warning'
                            : 'info'
                      "
                    >
                      {{ selectedCi.criticality }}
                    </NTag>
                  </b>
                </div>
                <div class="ci-meta-item">
                  <span>运行环境 / 状态</span>
                  <b>{{ selectedCi.env }} · {{ selectedCi.status }}</b>
                </div>
                <div class="ci-meta-item ci-meta-wide">
                  <span>所在位置</span>
                  <b>{{ selectedCi.location }}</b>
                </div>
                <div class="ci-meta-item ci-meta-wide">
                  <span>关联影响</span>
                  <b>
                    关联工单 {{ selectedAssetStats.tickets }} 条 · 关联变更 {{ selectedAssetStats.changes }} 条 ·
                    有效关系 {{ selectedAssetStats.relations }} 条
                  </b>
                </div>
              </div>
              <div v-else class="ci-meta-fallback">该配置项未登记 CI 台账属性：{{ selectedAsset }}</div>

              <div class="ci-section-title">沿「依赖」边扩散影响</div>
              <div v-if="impactRows.length" class="impact-list">
                <div v-for="row in impactRows" :key="row.level" class="impact-level">
                  <div class="impact-title">
                    <span class="impact-badge" :class="`lv-${Math.min(row.level, 3)}`">L{{ row.level }}</span>
                    第 {{ row.level }} 层 · {{ row.assets.length }} 个受影响资产
                  </div>
                  <div class="impact-chips">
                    <button
                      v-for="asset in row.assets"
                      :key="asset.assetId"
                      type="button"
                      class="impact-chip"
                      @click="onSelect(asset.assetId)"
                    >
                      <span class="impact-chip-name">{{ asset.assetName }}</span>
                      <em class="impact-chip-rel">{{ asset.relationType }}</em>
                    </button>
                  </div>
                </div>
              </div>
              <NEmpty v-else size="small" description="该配置项无下游依赖，变更不影响其他配置项" class="pad-empty" />
            </template>
            <NEmpty v-else size="small" description="请在依赖图中选择配置项" class="pad-empty" />
          </AsPanel>

          <AsPanel
            title="选中配置项关系"
            :extra="`上游 ${selectedRelations.incoming.length} · 下游 ${selectedRelations.outgoing.length}`"
          >
            <template v-if="selectedAsset">
              <div class="rel-group-title">上游（依赖 / 承载于本配置项）</div>
              <div v-if="selectedRelations.incoming.length" class="rel-list">
                <div v-for="r in selectedRelations.incoming" :key="r.id" class="rel-row">
                  <button type="button" class="rel-name" @click="onSelect(r.fromAssetId)">{{ r.fromAssetName }}</button>
                  <NTag size="small" :bordered="false" :type="r.relationType === '依赖' ? 'primary' : 'warning'">
                    {{ r.relationType }}
                  </NTag>
                  <span class="rel-arrow">→ 本项</span>
                </div>
              </div>
              <div v-else class="rel-none">无上游配置项</div>
              <div class="rel-group-title">下游（本配置项依赖 / 承载于）</div>
              <div v-if="selectedRelations.outgoing.length" class="rel-list">
                <div v-for="r in selectedRelations.outgoing" :key="r.id" class="rel-row">
                  <button type="button" class="rel-name" @click="onSelect(r.toAssetId)">{{ r.toAssetName }}</button>
                  <NTag size="small" :bordered="false" :type="r.relationType === '依赖' ? 'primary' : 'warning'">
                    {{ r.relationType }}
                  </NTag>
                  <span class="rel-arrow">本项 →</span>
                </div>
              </div>
              <div v-else class="rel-none">无下游配置项</div>
              <div class="rel-tip">点击配置项名称可切换分析起点，影响范围随选中节点实时刷新。</div>
            </template>
            <NEmpty v-else size="small" description="请在依赖图中选择配置项" class="pad-empty" />
          </AsPanel>
        </div>

        <AsPanel title="依赖明细" :extra="`${relationRows.length} 条关系 · 失效关系不参与影响扩散`">
          <div class="dq-row">
            <div class="dq-item">
              <span>CI 节点</span>
              <b>{{ cmdbQuality.nodes }}</b>
            </div>
            <div class="dq-item">
              <span>有效关系</span>
              <b>{{ cmdbQuality.valid }}</b>
            </div>
            <div class="dq-item" :class="{ 'is-warn': cmdbQuality.invalid > 0 }">
              <span>失效关系</span>
              <b>{{ cmdbQuality.invalid }}</b>
            </div>
            <div class="dq-item" :class="{ 'is-warn': cmdbQuality.orphans > 0 }">
              <span>孤立 CI</span>
              <b>{{ cmdbQuality.orphans }}</b>
            </div>
            <div class="dq-item" :class="{ 'is-warn': cmdbQuality.missingMeta > 0 }">
              <span>缺失台账属性</span>
              <b>{{ cmdbQuality.missingMeta }}</b>
            </div>
            <div class="dq-item" :class="{ 'is-warn': cmdbQuality.duplicates > 0 }">
              <span>重复关系</span>
              <b>{{ cmdbQuality.duplicates }}</b>
            </div>
            <div class="dq-item">
              <span>台账覆盖率</span>
              <b>{{ cmdbQuality.coverage }}%</b>
            </div>
          </div>
          <AsTable
            :rows="relationRows"
            :columns="relationColumns"
            :search-keys="['fromAssetName', 'toAssetName', 'relationType']"
            search-placeholder="搜索资产名称 / 关系类型…"
            :filters="relationFilters"
            :actions="hasAuth(ASSET_F1_PERMS.itsmCmdbRemove.code) ? ['edit'] : []"
            :action-labels="{ edit: '删除' }"
            @edit="deleteRelation"
          />
        </AsPanel>
      </NTabPane>
    </NTabs>

    <SlaModal v-model:show="slaEditor.show" :mode="slaEditor.mode" :record="slaEditor.row" @saved="loadAll" />
    <SlaRecordModal v-model:show="showRecord" :policies="policyRows" @saved="loadAll" />
    <CiRelationModal v-model:show="showRelation" @saved="loadAll" />
    <ChangeModal v-model:show="showChangeModal" :now-text="observeText" @saved="loadAll" />
    <TicketModal
      v-model:show="showTicketModal"
      :now-text="observeText"
      :preset-service-id="ticketPresetServiceId"
      @saved="onTicketSaved"
    />
    <TicketDrawer
      v-model:show="showTicketDrawer"
      :ticket="selectedTicket"
      :now-text="observeText"
      @locate="locateAsset"
    />
    <ProblemModal
      v-model:show="problemEditor.show"
      :problem="problemEditor.row"
      :tickets="tickets"
      :now-text="observeText"
      @submit="submitProblem"
      @to-kb="problemToKb"
    />
    <KnowledgeModal v-model:show="kbEditor.show" :article="kbEditor.row" :preset="kbEditor.preset" @submit="submitKb" />
    <KnowledgeDrawer
      v-model:show="showKbDrawer"
      :article="selectedKb"
      @edit="editKbFromDrawer"
      @toggle-status="toggleKbStatus"
    />
    <ChangeDrawer
      v-model:show="showChangeDrawer"
      :change="drawerChange"
      :conflicts="drawerConflicts"
      :asset-names="assetNames"
      @action="handleChangeAction"
      @locate="locateAsset"
    />
  </AsPage>
</template>

<style scoped>
.load-alert {
  border-radius: 6px;
}
.load-alert-body {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 16px;
}
.itsm-tabs {
  margin-top: 4px;
}
.tab-label {
  display: inline-flex;
  gap: 5px;
  align-items: center;
}
.tab-label em {
  padding: 0 5px;
  font-size: 11px;
  font-style: normal;
  font-weight: 500;
  line-height: 17px;
  color: var(--text-2);
  background: var(--hover-bg-color);
  border-radius: 9px;
  font-variant-numeric: tabular-nums;
}
.two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
.three-col {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.pad-empty {
  padding: 24px 0;
}
.panel-extra {
  display: inline-flex;
  gap: 10px;
  align-items: center;
}
:deep(.tk-mono) {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
:deep(.cell-two) {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  line-height: 1.4;
}
:deep(.cell-main) {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
:deep(.cell-sub) {
  overflow: hidden;
  font-size: 11.5px;
  color: var(--text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
:deep(.cell-muted) {
  color: var(--text-3);
}
:deep(.cell-ops) {
  display: flex;
  gap: 12px;
  align-items: center;
  white-space: nowrap;
}

/* 服务台队列分段 */
.queue-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-bottom: 10px;
}
.queue-tab {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 4px 10px;
  font: inherit;
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
  background: var(--hover-bg-color);
  border: 1px solid transparent;
  border-radius: 6px;
}
.queue-tab em {
  font-size: 11px;
  font-style: normal;
  font-weight: 600;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.queue-tab:hover {
  color: var(--text-1);
}
.queue-tab.is-active {
  color: rgb(var(--primary-color));
  background: rgba(var(--primary-color), 0.08);
  border-color: rgba(var(--primary-color), 0.28);
}
.queue-tab.is-active em {
  color: rgb(var(--primary-color));
}
.queue-hint {
  margin-left: auto;
  font-size: 11.5px;
  color: var(--text-3);
}

/* 服务目录 */
.catalog-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  margin-bottom: 12px;
}
.catalog-search {
  width: 240px;
}
.catalog-note {
  margin-left: auto;
  font-size: 11.5px;
  color: var(--text-3);
}
.catalog-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.svc-card {
  display: flex;
  flex-direction: column;
  padding: 12px 14px;
  background: var(--card-color);
  border: 1px solid var(--line-color);
  border-radius: 8px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}
.svc-card:hover {
  border-color: rgba(var(--primary-color), 0.35);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
}
.svc-head {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  justify-content: space-between;
}
.svc-name {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.svc-id {
  padding: 1px 6px;
  font-size: 11px;
  font-weight: 500;
  color: var(--text-2);
  background: var(--hover-bg-color);
  border-radius: 4px;
  font-variant-numeric: tabular-nums;
}
.svc-tags {
  display: inline-flex;
  flex: 0 0 auto;
  gap: 6px;
}
.svc-desc {
  min-height: 36px;
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.55;
  color: var(--text-2);
}
.svc-meta {
  display: grid;
  grid-template-columns: 0.8fr 0.8fr 0.8fr 1.6fr;
  gap: 8px;
  padding: 8px 10px;
  margin-top: 8px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}
.svc-meta-item {
  min-width: 0;
}
.svc-meta-item span {
  display: block;
  font-size: 10.5px;
  color: var(--text-3);
}
.svc-meta-item b {
  display: block;
  overflow: hidden;
  margin-top: 2px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.svc-steps {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  margin-top: 8px;
  font-size: 11.5px;
  color: var(--text-2);
}
.svc-step {
  padding: 1px 6px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}
.svc-arrow {
  font-style: normal;
  color: var(--text-3);
}
.svc-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 10px;
  margin-top: 10px;
  border-top: 1px dashed var(--line-color);
}
.svc-queue {
  font-size: 11.5px;
  color: var(--text-3);
}

/* 问题与知识 */
.kb-bar {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 12px;
}
.kb-search {
  flex: 1 1 auto;
  max-width: 360px;
}
.kb-filter {
  width: 128px;
}
.kb-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.kb-card {
  display: block;
  width: 100%;
  padding: 12px 14px;
  font: inherit;
  text-align: left;
  cursor: pointer;
  background: var(--card-color);
  border: 1px solid var(--line-color);
  border-radius: 8px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}
.kb-card:hover {
  border-color: rgba(var(--primary-color), 0.35);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
}
.kb-card-head {
  display: flex;
  gap: 8px;
  align-items: center;
}
.kb-card-no {
  flex: 1 1 auto;
  font-size: 11.5px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.kb-card-title {
  margin-top: 6px;
  overflow: hidden;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kb-card-summary {
  display: -webkit-box;
  margin-top: 4px;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-2);
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.kb-card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 8px;
}
.kb-tag {
  padding: 1px 6px;
  font-size: 10.5px;
  color: var(--text-2);
  background: var(--hover-bg-color);
  border-radius: 4px;
}
.kb-tag.is-link {
  color: rgb(var(--warning-color));
}
.kb-card-meta {
  margin-top: 8px;
  font-size: 11px;
  color: var(--text-3);
}

/* SLA 升级与值班 */
.esc-item {
  display: flex;
  gap: 10px;
  padding: 9px 0;
  border-bottom: 1px dashed var(--line-color);
}
.esc-item:last-child {
  border-bottom: none;
}
.esc-badge {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 30px;
  height: 30px;
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  background: var(--text-3);
  border-radius: 8px;
}
.esc-badge.esc-l1 {
  background: rgb(var(--info-color));
}
.esc-badge.esc-l2 {
  background: rgb(var(--warning-color));
}
.esc-badge.esc-l3 {
  background: rgb(var(--error-color));
}
.esc-body {
  flex: 1 1 auto;
  min-width: 0;
}
.esc-head {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: baseline;
  justify-content: space-between;
}
.esc-head b {
  font-size: 13px;
  color: var(--text-1);
}
.esc-target {
  font-size: 11.5px;
  color: rgb(var(--primary-color));
}
.esc-meta {
  margin-top: 3px;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--text-2);
}
.oncall-row {
  display: grid;
  grid-template-columns: 0.8fr 0.8fr 0.8fr 1.3fr 1.5fr;
  gap: 8px;
  align-items: center;
  padding: 7px 0;
  font-size: 12px;
  color: var(--text-2);
  border-bottom: 1px dashed var(--line-color);
}
.oncall-row b {
  color: var(--text-1);
}
.oncall-head {
  font-size: 11px;
  color: var(--text-3);
  border-bottom: 1px solid var(--line-color);
}
.oncall-note {
  padding-top: 10px;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--text-3);
}

/* 变更流水线与看板 */
.pipeline {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
}
.pipe-step {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 6px 11px;
  font: inherit;
  color: var(--text-2);
  cursor: pointer;
  background: var(--card-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
}
.pipe-step:hover {
  border-color: rgba(var(--primary-color), 0.4);
}
.pipe-step.is-active {
  color: rgb(var(--primary-color));
  background: rgba(var(--primary-color), 0.08);
  border-color: rgba(var(--primary-color), 0.35);
}
.pipe-count {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.pipe-step.is-active .pipe-count {
  color: rgb(var(--primary-color));
}
.pipe-label {
  font-size: 12px;
}
.pipe-tools {
  margin-left: auto;
}
.pipe-search {
  width: 190px;
}
.cab-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.cab-item {
  padding: 9px 10px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
}
.cab-head {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.cab-id {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.cab-title {
  margin-top: 4px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-1);
}
.cab-meta {
  margin-top: 3px;
  font-size: 11.5px;
  color: var(--text-3);
}
.cab-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 6px;
}
.cab-summary {
  padding-top: 9px;
  margin-top: 9px;
  font-size: 11.5px;
  color: var(--text-3);
  border-top: 1px solid var(--line-color);
}
.conflict-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.conflict-item {
  padding: 9px 10px;
  background: rgba(var(--warning-color), 0.06);
  border-left: 3px solid rgb(var(--warning-color));
  border-radius: 4px;
}
.conflict-head {
  display: flex;
  gap: 6px;
  align-items: center;
}
.conflict-link {
  padding: 0;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  color: rgb(var(--warning-color));
  cursor: pointer;
  background: transparent;
  border: none;
}
.conflict-link:hover {
  text-decoration: underline;
}
.conflict-x {
  color: var(--text-3);
}
.conflict-desc {
  margin-top: 3px;
  font-size: 12px;
  color: var(--text-1);
}
.conflict-meta {
  margin-top: 3px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--text-3);
}
.conflict-ok {
  padding: 12px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-2);
  text-align: center;
  background: var(--hover-bg-color);
  border-radius: 6px;
}
.radius-row {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 6px 0;
}
.radius-name {
  flex: 0 0 116px;
  overflow: hidden;
  font-size: 12px;
  color: var(--text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.radius-bar {
  flex: 1 1 auto;
  height: 10px;
  overflow: hidden;
  background: var(--hover-bg-color);
  border-radius: 5px;
}
.radius-fill {
  display: block;
  height: 100%;
  border-radius: 5px;
}
.radius-fill.lv-error {
  background: rgb(var(--error-color));
}
.radius-fill.lv-warning {
  background: rgb(var(--warning-color));
}
.radius-fill.lv-info {
  background: rgb(var(--info-color));
}
.radius-num {
  flex: 0 0 20px;
  font-size: 12px;
  color: var(--text-1);
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.radius-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  padding-top: 10px;
  margin-top: 10px;
  font-size: 11.5px;
  color: var(--text-3);
  border-top: 1px solid var(--line-color);
}

/* CMDB 影响分析 */
.ci-meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 14px;
  padding: 10px 12px;
  margin-bottom: 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}
.ci-meta-item {
  min-width: 0;
}
.ci-meta-item span {
  display: block;
  font-size: 10.5px;
  color: var(--text-3);
}
.ci-meta-item b {
  display: block;
  margin-top: 2px;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.45;
  color: var(--text-1);
}
.ci-meta-wide {
  grid-column: 1 / -1;
}
.ci-meta-fallback {
  padding: 10px 12px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--text-3);
  background: var(--hover-bg-color);
  border-radius: 6px;
}
.ci-section-title {
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-2);
}
.impact-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.impact-level {
  padding: 10px 12px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
}
.impact-title {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-1);
}
.impact-badge {
  display: inline-grid;
  place-items: center;
  min-width: 24px;
  height: 18px;
  padding: 0 5px;
  font-size: 11px;
  font-weight: 600;
  color: #fff;
  background: var(--text-3);
  border-radius: 9px;
}
.impact-badge.lv-1 {
  background: rgb(var(--error-color));
}
.impact-badge.lv-2 {
  background: rgb(var(--warning-color));
}
.impact-badge.lv-3 {
  background: rgb(var(--info-color));
}
.impact-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.impact-chip {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 4px 8px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  background: var(--hover-bg-color);
  border: 1px solid transparent;
  border-radius: 4px;
}
.impact-chip:hover {
  border-color: rgba(var(--primary-color), 0.35);
}
.impact-chip-name {
  color: var(--text-1);
}
.impact-chip-rel {
  font-style: normal;
  color: var(--text-3);
}
.rel-group-title {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-2);
}
.rel-group-title:not(:first-child) {
  margin-top: 14px;
}
.rel-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.rel-row {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 6px 10px;
  background: var(--hover-bg-color);
  border-radius: 5px;
}
.rel-name {
  flex: 1 1 auto;
  min-width: 0;
  padding: 0;
  overflow: hidden;
  font: inherit;
  font-size: 12.5px;
  color: var(--text-1);
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: none;
}
.rel-name:hover {
  color: rgb(var(--primary-color));
  text-decoration: underline;
}
.rel-arrow {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--text-3);
}
.rel-none {
  padding: 6px 10px;
  font-size: 12px;
  color: var(--text-3);
  background: var(--hover-bg-color);
  border-radius: 5px;
}
.rel-tip {
  margin-top: 10px;
  font-size: 11px;
  color: var(--text-3);
}
.dq-row {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 12px;
}
.dq-item {
  padding: 7px 10px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}
.dq-item span {
  display: block;
  font-size: 10.5px;
  color: var(--text-3);
}
.dq-item b {
  display: block;
  margin-top: 2px;
  font-size: 15px;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.dq-item.is-warn b {
  color: rgb(var(--warning-color));
}

@media (max-width: 1280px) {
  .two-col,
  .three-col,
  .catalog-grid,
  .kb-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .dq-row {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>

<script setup lang="ts">
// 20261115-chenweihua：统一审批工作流中心（§12.2 D 域；含 X3 流程 SLA 与升级路径）。
// 依赖：demo/workflow（统一待办 / SLA 判定 / 审批轨迹 / 审批动作）。被依赖：无（侧边栏入口 /partner/approvals）。
// 约束：只调数据层动作函数，页面不改数据层对象；比率类指标由数据层返回 0–1，页面 ×100 格式化。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { type DataTableColumns, NButton, NTag } from 'naive-ui';
import {
  type ApprovalSource,
  type ApprovalStatus,
  type ApprovalTask,
  approvalMetrics,
  approvalSourceLabel,
  approvalStatusLabel,
  approvalStatusTagType,
  approvalTasks,
  approveTask,
  delegateTask,
  partnerName,
  rejectTask,
  slaRuleList,
  slaStateOf,
  withdrawTask
} from './demo/workflow';
import { pushToast } from './demo/store';
import PvApprovalDetail from './components/PvApprovalDetail.vue';
import PvPage from './components/PvPage.vue';
import PvHelpTip from './components/PvHelpTip.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PartnerApprovals' });

/** 弹窗宽度写在脚本里，模板不写内联样式（vue/no-static-inline-styles） */
const MODAL_STYLE = { width: '720px' };

const keyword = ref('');
const sourceFilter = ref<ApprovalSource | null>(null);
const statusFilter = ref<ApprovalStatus | null>(null);

const sourceOptions = (Object.keys(approvalSourceLabel) as ApprovalSource[]).map(k => ({
  label: approvalSourceLabel[k],
  value: k
}));
const statusOptions = (Object.keys(approvalStatusLabel) as ApprovalStatus[]).map(k => ({
  label: approvalStatusLabel[k],
  value: k
}));

const filterDefs = [
  { key: 'source', label: '业务来源', options: sourceOptions },
  { key: 'status', label: '审批状态', options: statusOptions }
];
const filterValues = computed(() => ({ source: sourceFilter.value, status: statusFilter.value }));
function onFilterChange(key: string, value: string | null): void {
  if (key === 'source') sourceFilter.value = value as ApprovalSource | null;
  if (key === 'status') statusFilter.value = value as ApprovalStatus | null;
}
function resetAll(): void {
  keyword.value = '';
  sourceFilter.value = null;
  statusFilter.value = null;
}

const rows = computed(() =>
  approvalTasks({ source: sourceFilter.value, status: statusFilter.value, keyword: keyword.value })
);

const metrics = computed(() => approvalMetrics());

/** 指标卡：key 即状态筛选值，null＝全部 */
const statCards = computed(() => [
  {
    key: null,
    label: '全部单据',
    value: metrics.value.total,
    icon: 'mdi:clipboard-text-outline',
    tone: 'primary' as const
  },
  {
    key: 'in_progress',
    label: '待我审批',
    value: metrics.value.open,
    icon: 'mdi:clock-alert-outline',
    tone: 'warning' as const
  },
  {
    key: 'overdue',
    label: '已超时',
    value: metrics.value.overdue,
    icon: 'mdi:alarm-light-outline',
    tone: 'danger' as const
  },
  {
    key: 'dueSoon',
    label: '临期',
    value: metrics.value.dueSoon,
    icon: 'mdi:timer-sand-outline',
    tone: 'warning' as const
  },
  {
    key: 'approved',
    label: '已通过',
    value: metrics.value.approved,
    icon: 'mdi:check-circle-outline',
    tone: 'success' as const
  },
  {
    key: 'rejected',
    label: '已驳回',
    value: metrics.value.rejected,
    icon: 'mdi:close-circle-outline',
    tone: 'danger' as const
  }
]);

/** 特殊筛选值：超时 / 临期不是审批状态，单独用 ref 记 */
const slaFilter = ref<'overdue' | 'dueSoon' | null>(null);
const visibleRows = computed(() => {
  if (!slaFilter.value) return rows.value;
  return rows.value.filter(t => {
    const s = slaStateOf(t);
    return slaFilter.value === 'overdue' ? s.overdue : s.dueSoon;
  });
});
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => visibleRows.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function clickStat(key: string | null): void {
  if (key === 'overdue' || key === 'dueSoon') {
    slaFilter.value = key;
    statusFilter.value = null;
    return;
  }
  slaFilter.value = null;
  statusFilter.value = key as ApprovalStatus | null;
}

// 审批操作弹窗
const target = ref<ApprovalTask | null>(null);

function openTask(t: ApprovalTask): void {
  target.value = t;
}
function closeModal(): void {
  target.value = null;
}

function doApprove(p: { actor: string; opinion: string }): void {
  const t = target.value;
  if (!t) return;
  const res = approveTask({ id: t.id, actor: p.actor, opinion: p.opinion });
  if (!res.ok) {
    // 20261115-chenweihua：校验失败必须点名原因（约定 D4），否则用户只看到按钮没反应
    pushToast('warning', res.message);
    return;
  }
  closeModal();
}
function doReject(p: { actor: string; opinion: string }): void {
  const t = target.value;
  if (!t) return;
  const res = rejectTask({ id: t.id, actor: p.actor, opinion: p.opinion });
  if (!res.ok) {
    pushToast('warning', res.message);
    return;
  }
  closeModal();
}
function doDelegate(p: { actor: string; opinion: string; delegateTo: string }): void {
  const t = target.value;
  if (!t) return;
  const res = delegateTask({
    id: t.id,
    actor: p.actor,
    delegateTo: p.delegateTo,
    opinion: p.opinion
  });
  if (!res.ok) {
    pushToast('warning', res.message);
    return;
  }
  closeModal();
}
function doWithdraw(p: { reason: string }): void {
  const t = target.value;
  if (!t) return;
  const res = withdrawTask({ id: t.id, actor: t.submitter, reason: p.reason });
  if (!res.ok) {
    pushToast('warning', res.message);
    return;
  }
  closeModal();
}

/** SLA 单元格渲染：超时红 / 临期黄 / 正常 */
function renderSla(t: ApprovalTask) {
  const s = slaStateOf(t);
  const cls = slaClassOf(s);
  const text = slaTextOfState(s);
  return h('span', { class: cls }, `${s.text}｜${text}`);
}
/** SLA 样式档位 */
function slaClassOf(s: ReturnType<typeof slaStateOf>): string {
  if (s.overdue) return 'sla-overdue';
  if (s.dueSoon) return 'sla-soon';
  return 'sla-normal';
}
/** SLA 文案 */
function slaTextOfState(s: ReturnType<typeof slaStateOf>): string {
  if (s.overdue) return `已超时 ${Math.abs(s.remainDays)} 天`;
  return `剩 ${s.remainDays} 天`;
}

const columns: DataTableColumns<ApprovalTask> = [
  { title: '业务单号', key: 'bizNo', width: 130 },
  {
    title: '业务来源',
    key: 'source',
    width: 100,
    render: t => h(NTag, { size: 'small', bordered: false }, () => approvalSourceLabel[t.source])
  },
  { title: '事项', key: 'title', minWidth: 220 },
  {
    title: '伙伴',
    key: 'partnerId',
    width: 110,
    render: t => h('span', { class: 'cell-name' }, partnerName(t.partnerId))
  },
  {
    title: '金额（万元）',
    key: 'amount',
    width: 110,
    sorter: (a, b) => a.amount - b.amount,
    render: t => h('span', { class: 'cell-num' }, t.amount ? t.amount.toFixed(2) : '—')
  },
  { title: '提交人', key: 'submitter', width: 120 },
  { title: '提交时间', key: 'submittedAt', width: 110 },
  { title: '时限', key: 'sla', width: 160, render: t => renderSla(t) },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: t =>
      h(
        NTag,
        { size: 'small', type: approvalStatusTagType[t.status], bordered: false },
        () => approvalStatusLabel[t.status]
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: t =>
      h('div', { class: 'row-actions' }, [
        h(NButton, { size: 'tiny', type: 'primary', onClick: () => openTask(t) }, () =>
          t.status === 'in_progress' || t.status === 'pending' ? '审批' : '查看'
        ),
        t.delegateTo ? h('span', { class: 'cell-muted' }, `→ ${t.delegateTo}`) : null
      ])
  }
];

/** 时限口径说明表（X3 规则展示） */
const ruleRows = slaRuleList();
</script>

<template>
  <PvPage
    title="审批工作流中心"
    desc="统一待办（准入/询比价/PO/价格保护/激励/分层/退出/合同）· 审批轨迹 · 时限与升级路径（SLA 不新建引擎，只做时限提醒与超时升级）。"
  >
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索事项 / 单号 / 伙伴 / 提交人"
        :filters="filterDefs"
        :values="filterValues"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilterChange"
        @reset="resetAll"
      >
        <template #actions>
          <span class="hint">
            按时率 {{ (metrics.onTimeRate * 100).toFixed(0) }}%（已处理单据口径）· 待办金额
            {{ metrics.openAmount.toFixed(2) }} 万元
          </span>
        </template>
      </PvSearchBar>
    </template>
    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="slaFilter === c.key || (!slaFilter && c.key !== null && statusFilter === c.key)"
          @click="clickStat(c.key)"
        />
      </NGi>
    </NGrid>

    <section class="panel sla-panel">
      <!-- 20261226-chenweihua：时限口径由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h3 class="p-title">时限口径（X3）</h3>
        <PvHelpTip>超时的单据自动升级给对应负责人；时限规则只在本模块定义，不新建流程引擎。</PvHelpTip>
      </div>
      <div class="sla-grid">
        <div v-for="r in ruleRows" :key="r.source" class="sla-item">
          <span class="sla-name">{{ r.label }}</span>
          <b class="sla-time">{{ r.text }}</b>
          <span class="sla-esc">超时升级：{{ r.escalateTo }}</span>
        </div>
      </div>
    </section>

    <NDataTable
      :ref="setTable"
      remote
      :columns="columns"
      :data="visibleRows"
      :row-key="(r: ApprovalTask) => r.id"
      :bordered="false"
      size="small"
      :pagination="pagination"
      :scroll-x="1500"
    />

    <NModal
      :show="!!target"
      preset="card"
      title="审批详情"
      :style="MODAL_STYLE"
      @update:show="
        (v: boolean) => {
          if (!v) closeModal();
        }
      "
    >
      <PvApprovalDetail
        v-if="target"
        :task="target"
        @close="closeModal"
        @approve="doApprove"
        @reject="doReject"
        @delegate="doDelegate"
        @withdraw="doWithdraw"
      />
    </NModal>
  </PvPage>
</template>

<style scoped>
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.hint {
  overflow: hidden;
  max-width: 460px;
  font-size: 12px;
  color: var(--pv-faint);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.sla-panel {
  margin-bottom: 12px;
}
.sla-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 8px;
}
.sla-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.sla-name {
  font-size: 12px;
  color: var(--pv-text-2);
}
.sla-time {
  font-size: 15px;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
}
.sla-esc {
  font-size: 11px;
  color: var(--pv-faint);
}
:deep(.cell-name) {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.cell-num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
:deep(.cell-muted) {
  margin-left: 6px;
  font-size: 11px;
  color: var(--pv-faint);
}
:deep(.sla-overdue) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-error);
}
:deep(.sla-soon) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-warning);
}
:deep(.sla-normal) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.row-actions) {
  display: flex;
  align-items: center;
}
</style>

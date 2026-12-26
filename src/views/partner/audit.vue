<script setup lang="ts">
// 20261115-chenweihua：伙伴现场审核与持续监控页（审核计划全流程 + 发现项整改闭环 + 监控告警 + KYB 联动）。
// 依赖：demo/audit（审核/整改/告警口径与动作）、PvAuditFinding（整改面板）、PvAuditMonitor（监控面板）。
// 被依赖：路由 /partner/audit。约束：整改时限与逾期判定取数据层；完成审核须得分与结论；写操作只走动作函数。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  type AuditPlan,
  type AuditStatus,
  type AuditType,
  adb,
  auditMetrics,
  auditStatusLabel,
  auditStatusTagType,
  auditTypeLabel,
  cancelAudit,
  completeAudit,
  createAudit,
  partnerName,
  startAudit
} from './demo/audit';
import { db } from './demo/store';
import type { PvStatItem } from './demo/theme';
import PvAuditFinding from './components/PvAuditFinding.vue';
import PvAuditMonitor from './components/PvAuditMonitor.vue';
import PvPage from './components/PvPage.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PvAudit' });

// 筛选
const keyword = ref('');
const partnerFilter = ref<string | null>(null);
const typeFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const searchValues = ref<Record<string, string | null>>({ partner: null, type: null, status: null });
const partnerOptions = computed(() => db.partners.map(p => ({ label: p.shortName, value: p.id })));
const typeOptions = Object.entries(auditTypeLabel).map(([value, label]) => ({ label, value }));
const statusOptions = Object.entries(auditStatusLabel).map(([value, label]) => ({ label, value }));
const filterDefs = [
  { key: 'partner', label: '伙伴', options: partnerOptions.value },
  { key: 'type', label: '类型', options: typeOptions },
  { key: 'status', label: '状态', options: statusOptions }
];
function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'partner') partnerFilter.value = value;
  if (key === 'type') typeFilter.value = value;
  if (key === 'status') statusFilter.value = value;
}
function onReset(): void {
  keyword.value = '';
  partnerFilter.value = null;
  typeFilter.value = null;
  statusFilter.value = null;
  searchValues.value = { partner: null, type: null, status: null };
}

// 指标卡
const metrics = computed(() => auditMetrics());
const pct = (v: number | null): string => (v === null ? '—' : `${(v * 100).toFixed(1)}%`);
const tab = ref('plans');
const statCards = computed<PvStatItem[]>(() => {
  const m = metrics.value;
  const rows: [string, string, string | number, string, PvStatItem['tone']][] = [
    ['total', '审核计划', m.totalAudits, 'mdi:clipboard-search-outline', 'primary'],
    ['inProgress', '审核中', m.inProgress, 'mdi:magnify-scan', 'info'],
    ['findings', '发现项', m.totalFindings, 'mdi:file-alert-outline', 'warning'],
    ['overdue', '逾期整改', m.overdueFindings, 'mdi:timer-alert-outline', 'danger'],
    ['closedRate', '整改闭环率', pct(m.rectifyClosedRate), 'mdi:check-decagram-outline', 'success'],
    ['highAlerts', '高危待处理告警', m.highOpenAlerts, 'mdi:alarm-light-outline', 'danger']
  ];
  return rows.map(([key, label, value, icon, tone]) => ({ key, label, value, icon, tone }));
});
function cardActive(key?: string | null): boolean {
  if (!key) return false;
  if (key === 'inProgress') return statusFilter.value === 'in_progress' && tab.value === 'plans';
  if (key === 'overdue' || key === 'findings') return tab.value === 'findings';
  if (key === 'highAlerts') return tab.value === 'monitor';
  return false;
}
function pickCard(key?: string | null): void {
  if (!key) return;
  if (key === 'inProgress') {
    statusFilter.value = statusFilter.value === 'in_progress' ? null : 'in_progress';
    searchValues.value.status = statusFilter.value;
    tab.value = 'plans';
  } else if (key === 'overdue' || key === 'findings') {
    tab.value = 'findings';
  } else if (key === 'highAlerts') {
    tab.value = 'monitor';
  }
}

// 列表（审核中在前 → 待审核 → 已完成 → 已取消，按计划日期升序）
const statusOrder: Record<AuditStatus, number> = { in_progress: 0, planned: 1, completed: 2, cancelled: 3 };
function compareAudits(a: AuditPlan, b: AuditPlan): number {
  const so = statusOrder[a.status] - statusOrder[b.status];
  if (so !== 0) return so;
  return a.plannedDate.localeCompare(b.plannedDate);
}
const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase();
  return adb.audits
    .filter(a => {
      if (partnerFilter.value && a.partnerId !== partnerFilter.value) return false;
      if (typeFilter.value && a.type !== typeFilter.value) return false;
      if (statusFilter.value && a.status !== statusFilter.value) return false;
      if (!k) return true;
      return (
        a.auditNo.toLowerCase().includes(k) ||
        a.scope.toLowerCase().includes(k) ||
        partnerName(a.partnerId).toLowerCase().includes(k) ||
        a.auditor.toLowerCase().includes(k)
      );
    })
    .sort(compareAudits);
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

// 表格
const completeTarget = ref<AuditPlan | null>(null);
const cancelTarget = ref<AuditPlan | null>(null);
function renderActions(a: AuditPlan) {
  if (a.status === 'completed' || a.status === 'cancelled') return h('span', { class: 'muted' }, '—');
  const btns = [];
  if (a.status === 'planned') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => startAudit(a.id) },
        { default: () => '启动' }
      )
    );
  }
  if (a.status === 'in_progress') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'success', onClick: () => openComplete(a) },
        { default: () => '完成' }
      )
    );
  }
  btns.push(
    h(
      NButton,
      { size: 'tiny', quaternary: true, type: 'error', onClick: () => openCancel(a) },
      { default: () => '取消' }
    )
  );
  return h('div', { class: 'row-actions' }, btns);
}
const columns: DataTableColumns<AuditPlan> = [
  {
    title: '审核',
    key: 'auditNo',
    minWidth: 220,
    render: a =>
      h('div', [
        h('div', { class: 't-no' }, a.auditNo),
        h('div', a.scope),
        h('div', { class: 't-sub' }, partnerName(a.partnerId))
      ])
  },
  { title: '类型', key: 'type', width: 90, render: a => auditTypeLabel[a.type] },
  { title: '计划日期', key: 'plannedDate', width: 110, render: a => h('span', { class: 'num' }, a.plannedDate) },
  { title: '审核员', key: 'auditor', width: 110 },
  { title: '得分', key: 'score', width: 70, render: a => h('span', { class: 'num' }, a.score ?? '—') },
  {
    title: '状态',
    key: 'status',
    width: 85,
    render: a =>
      h(NTag, { size: 'small', type: auditStatusTagType[a.status], bordered: false }, () => auditStatusLabel[a.status])
  },
  { title: '操作', key: 'actions', width: 130, fixed: 'right', render: renderActions }
];

// 新建审核
const showCreate = ref(false);
const form = reactive({
  partnerId: null as string | null,
  type: 'onsite' as AuditType,
  scope: '',
  plannedDate: '',
  auditor: ''
});
function openCreate(): void {
  form.partnerId = null;
  form.type = 'onsite';
  form.scope = '';
  form.plannedDate = '';
  form.auditor = '';
  showCreate.value = true;
}
function doCreate(): void {
  const ok = createAudit({
    partnerId: form.partnerId ?? '',
    type: form.type,
    scope: form.scope,
    plannedDate: form.plannedDate,
    auditor: form.auditor
  });
  if (ok) showCreate.value = false;
}

// 完成审核（得分 + 结论）
const completeForm = reactive({ score: null as number | null, conclusion: '' });
function openComplete(a: AuditPlan): void {
  completeTarget.value = a;
  completeForm.score = null;
  completeForm.conclusion = '';
}
function doComplete(): void {
  if (!completeTarget.value) return;
  const ok = completeAudit({
    id: completeTarget.value.id,
    score: completeForm.score,
    conclusion: completeForm.conclusion
  });
  if (ok) completeTarget.value = null;
}

// 取消审核（原因必填）
const cancelReason = ref('');
function openCancel(a: AuditPlan): void {
  cancelTarget.value = a;
  cancelReason.value = '';
}
function doCancel(): void {
  if (!cancelTarget.value) return;
  if (cancelAudit(cancelTarget.value.id, cancelReason.value)) cancelTarget.value = null;
}

const summary = computed(() => {
  const m = metrics.value;
  return `审核完成率 ${pct(m.completionRate)} · 平均得分 ${m.avgScore === null ? '—' : m.avgScore.toFixed(1)} · 整改闭环率 ${pct(m.rectifyClosedRate)} · 待处理告警 ${m.openAlerts}（高危 ${m.highOpenAlerts}）· KYB 风险 ${m.kybRisk}`;
});

// 20261226-chenweihua：原「审核与整改口径」NAlert 说明与汇总指标并入页头疑问号（与 desc 同款），不再用整块提示占用版面
const pageDesc = computed(
  () =>
    '审核计划 → 现场审核 → 发现项整改闭环 → 持续监控告警：整改时限按严重度分级，验证人≠责任人，KYB 核验风险只读联动。' +
    ' 审核与整改口径（阈值来自数据层）：整改时限：重大 30 天 / 一般 60 天 / 观察 90 天；' +
    '发现项须经整改→验证→关闭逐级闭环，验证人不得与整改责任人相同；完成审核须填写得分与结论；监控告警解除须填写说明留痕。' +
    `${summary.value}。`
);
const createModalStyle = { width: '560px' };
const completeModalStyle = { width: '500px' };
const cancelModalStyle = { width: '460px' };
</script>

<template>
  <!-- 20261226-chenweihua：页头 desc 改为计算属性以并入原 NAlert 的审核整改口径与汇总指标 -->
  <PvPage title="现场审核与持续监控" :desc="pageDesc">
    <!-- 20261226-chenweihua：审核计划检索条提到页头行，与标题同排；只在「审核计划」页签显示 -->
    <template #nav>
      <PvSearchBar
        v-if="tab === 'plans'"
        placeholder="搜索审核号 / 范围 / 伙伴 / 审核员"
        :keyword="keyword"
        :filters="filterDefs"
        :values="searchValues"
        keyword-width="240px"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>

    <template #actions>
      <NButton type="primary" @click="openCreate">＋ 新建审核</NButton>
    </template>

    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="cardActive(c.key)"
          @click="pickCard(c.key)"
        />
      </NGi>
    </NGrid>

    <NTabs :value="tab" type="line" @update:value="(v: string) => (tab = v)">
      <NTabPane name="plans" tab="审核计划" display-directive="show:lazy">
        <div class="tab-body">
          <NDataTable
            :ref="setTable"
            :columns="columns"
            :data="filtered"
            :row-key="(r: AuditPlan) => r.id"
            :pagination="pagination"
            :scroll-x="900"
            size="small"
          />
        </div>
      </NTabPane>
      <NTabPane name="findings" tab="发现项整改" display-directive="show:lazy">
        <PvAuditFinding :active="tab === 'findings'" />
      </NTabPane>
      <NTabPane name="monitor" tab="持续监控" display-directive="show:lazy">
        <PvAuditMonitor :active="tab === 'monitor'" />
      </NTabPane>
    </NTabs>

    <NModal
      :show="showCreate"
      preset="card"
      title="新建审核计划"
      :style="createModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => (showCreate = v)"
    >
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="伙伴">
          <NSelect
            :value="form.partnerId"
            :options="partnerOptions"
            placeholder="选择伙伴"
            filterable
            @update:value="(v: string | null) => (form.partnerId = v)"
          />
        </NFormItem>
        <NFormItem label="审核类型">
          <NSelect :value="form.type" :options="typeOptions" @update:value="(v: AuditType) => (form.type = v)" />
        </NFormItem>
        <NFormItem label="审核范围">
          <NInput
            :value="form.scope"
            type="textarea"
            :rows="2"
            placeholder="必填，如：质量体系与产线过程审核"
            @update:value="(v: string) => (form.scope = v)"
          />
        </NFormItem>
        <NFormItem label="计划日期">
          <NDatePicker
            type="date"
            value-format="yyyy-MM-dd"
            class="num-input"
            :formatted-value="form.plannedDate || null"
            @update:formatted-value="(v: number | string | null) => (form.plannedDate = typeof v === 'string' ? v : '')"
          />
        </NFormItem>
        <NFormItem label="审核员">
          <NInput
            :value="form.auditor"
            placeholder="如：质量部·何琳"
            @update:value="(v: string) => (form.auditor = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showCreate = false">取消</NButton>
          <NButton type="primary" @click="doCreate">创建计划</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(completeTarget)"
      preset="card"
      title="完成审核"
      :style="completeModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => !v && (completeTarget = null)"
    >
      <p class="hint">
        {{ completeTarget?.auditNo }} · {{ partnerName(completeTarget?.partnerId ?? '') }} · {{ completeTarget?.scope }}
      </p>
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="审核得分">
          <NInputNumber
            :value="completeForm.score"
            :min="0"
            :max="100"
            :precision="0"
            placeholder="0–100 整数"
            class="num-input"
            @update:value="(v: number | null) => (completeForm.score = v)"
          />
        </NFormItem>
        <NFormItem label="审核结论">
          <NInput
            :value="completeForm.conclusion"
            type="textarea"
            :rows="3"
            placeholder="必填，审核结论与跟进要求"
            @update:value="(v: string) => (completeForm.conclusion = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="completeTarget = null">返回</NButton>
          <NButton type="success" @click="doComplete">完成审核</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(cancelTarget)"
      preset="card"
      title="取消审核"
      :style="cancelModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => !v && (cancelTarget = null)"
    >
      <p class="hint">{{ cancelTarget?.auditNo }} · {{ partnerName(cancelTarget?.partnerId ?? '') }}</p>
      <NForm label-placement="left" label-width="80" size="small">
        <NFormItem label="取消原因">
          <NInput
            :value="cancelReason"
            type="textarea"
            :rows="3"
            placeholder="必填，便于追溯"
            @update:value="(v: string) => (cancelReason = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="cancelTarget = null">返回</NButton>
          <NButton type="error" @click="doCancel">确认取消</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
.tab-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 12px;
}
.t-no {
  font-weight: 600;
  font-size: 12px;
  color: var(--pv-muted);
}
.t-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
.row-actions {
  display: flex;
  gap: 2px;
}
.num {
  font-variant-numeric: tabular-nums;
}
.num-input {
  width: 100%;
}
.muted {
  color: var(--pv-faint);
}
.hint {
  margin: 0 0 10px;
  font-size: 13px;
  color: var(--pv-text-2);
}
</style>

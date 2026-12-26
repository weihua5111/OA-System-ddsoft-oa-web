<script setup lang="ts">
// 20261115-chenweihua：伙伴退出与承接页（退出案件全流程 + 承接方案 + 资产回收）。
// 依赖：demo/exit（口径与门禁）、PvExitCaseModals（发起/审批/取消/完成）、PvExitSuccessor、PvExitRecovery。
// 被依赖：路由 /partner/exit。约束：前置清单阻塞禁批、审批人≠发起人、完成须回收全结清+承接全覆盖，口径全在数据层。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  type ExitCase,
  compareExits,
  exitChecklist,
  exitMetrics,
  exitStatusLabel,
  exitStatusTagType,
  exitTypeLabel,
  isBlockedCase,
  partnerName,
  retainStrategyLabel,
  startExecution,
  submitExit,
  xdb
} from './demo/exit';
import { db } from './demo/store';
import type { PvStatItem } from './demo/theme';
import PvExitCaseModals from './components/PvExitCaseModals.vue';
import PvExitRecovery from './components/PvExitRecovery.vue';
import PvExitSuccessor from './components/PvExitSuccessor.vue';
import PvPage from './components/PvPage.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PvExit' });

const modals = ref<InstanceType<typeof PvExitCaseModals> | null>(null);

// 筛选
const keyword = ref('');
const partnerFilter = ref<string | null>(null);
const typeFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const specialFilter = ref<string | null>(null);
const searchValues = ref<Record<string, string | null>>({ partner: null, type: null, status: null, special: null });
const partnerOptions = computed(() => db.partners.map(p => ({ label: p.shortName, value: p.id })));
const typeOptions = Object.entries(exitTypeLabel).map(([value, label]) => ({ label, value }));
const statusOptions = Object.entries(exitStatusLabel).map(([value, label]) => ({ label, value }));
const filterDefs = [
  { key: 'partner', label: '伙伴', options: partnerOptions.value },
  { key: 'type', label: '类型', options: typeOptions },
  { key: 'status', label: '状态', options: statusOptions },
  { key: 'special', label: '专项', options: [{ label: '清单受阻', value: 'blocked' }] }
];
function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'partner') partnerFilter.value = value;
  if (key === 'type') typeFilter.value = value;
  if (key === 'status') statusFilter.value = value;
  if (key === 'special') specialFilter.value = value;
}
function onReset(): void {
  keyword.value = '';
  partnerFilter.value = null;
  typeFilter.value = null;
  statusFilter.value = null;
  specialFilter.value = null;
  searchValues.value = { partner: null, type: null, status: null, special: null };
}

// 指标卡
const metrics = computed(() => exitMetrics());
const tab = ref('cases');
const statCards = computed<PvStatItem[]>(() => {
  const m = metrics.value;
  const rows: [string, string, string | number, string, PvStatItem['tone']][] = [
    ['total', '退出案件', m.total, 'mdi:logout-variant', 'primary'],
    ['executing', '执行中', m.executing, 'mdi:run-fast', 'info'],
    ['pending', '待审批', m.pendingApproval, 'mdi:clock-outline', 'warning'],
    ['blocked', '清单受阻', m.blockedCases, 'mdi:alert-octagon-outline', 'danger'],
    ['openAmount', '未结清回收(万)', m.recoveryOpenAmount, 'mdi:cash-refund', 'warning'],
    [
      'settledRate',
      '回收结清率',
      m.recoverySettledRate === null ? '—' : `${Math.round(m.recoverySettledRate * 100)}%`,
      'mdi:percent-outline',
      'success'
    ]
  ];
  return rows.map(([key, label, value, icon, tone]) => ({ key, label, value, icon, tone }));
});
function cardActive(key?: string | null): boolean {
  if (!key) return false;
  if (key === 'executing') return tab.value === 'cases' && statusFilter.value === 'executing';
  if (key === 'pending') return tab.value === 'cases' && statusFilter.value === 'checklist';
  if (key === 'blocked') return specialFilter.value === 'blocked';
  if (key === 'openAmount' || key === 'settledRate') return tab.value === 'recoveries';
  return false;
}
function pickCard(key?: string | null): void {
  if (!key) return;
  if (key === 'openAmount' || key === 'settledRate') {
    tab.value = 'recoveries';
    return;
  }
  tab.value = 'cases';
  if (key === 'total') {
    onReset();
    return;
  }
  if (key === 'blocked') {
    specialFilter.value = specialFilter.value === 'blocked' ? null : 'blocked';
    searchValues.value.special = specialFilter.value;
    statusFilter.value = null;
    searchValues.value.status = null;
    return;
  }
  const v = key === 'executing' ? 'executing' : 'checklist';
  statusFilter.value = statusFilter.value === v ? null : v;
  searchValues.value.status = statusFilter.value;
  specialFilter.value = null;
  searchValues.value.special = null;
}

// 列表
const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase();
  return xdb.cases
    .filter(c => {
      if (partnerFilter.value && c.partnerId !== partnerFilter.value) return false;
      if (typeFilter.value && c.type !== typeFilter.value) return false;
      if (statusFilter.value && c.status !== statusFilter.value) return false;
      if (specialFilter.value === 'blocked' && !isBlockedCase(c)) return false;
      if (!k) return true;
      return (
        c.exitNo.toLowerCase().includes(k) ||
        partnerName(c.partnerId).toLowerCase().includes(k) ||
        c.reason.toLowerCase().includes(k) ||
        c.initiator.toLowerCase().includes(k)
      );
    })
    .sort(compareExits);
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

// 表格
const detailTarget = ref<ExitCase | null>(null);
const detailChecklist = computed(() => (detailTarget.value ? exitChecklist(detailTarget.value.partnerId) : []));
function renderChecklist(c: ExitCase) {
  if (c.status === 'draft') return h('span', { class: 'muted' }, '待核查');
  if (c.status === 'completed') return h('span', { class: 'muted' }, '已结清');
  if (c.status === 'cancelled') return h('span', { class: 'muted' }, '—');
  const blocked = exitChecklist(c.partnerId).filter(i => i.blocked).length;
  if (blocked) return h(NTag, { size: 'small', type: 'error', bordered: false }, () => `${blocked} 项阻塞`);
  return h(NTag, { size: 'small', type: 'success', bordered: false }, () => '通过');
}
function renderActions(c: ExitCase) {
  const btns = [];
  if (c.status === 'draft') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => submitExit(c.id) },
        { default: () => '提交核查' }
      )
    );
  }
  if (c.status === 'checklist') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => modals.value?.openApprove(c) },
        { default: () => '审批' }
      )
    );
  }
  if (c.status === 'approved') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'success', onClick: () => startExecution(c.id) },
        { default: () => '启动执行' }
      )
    );
  }
  if (c.status === 'executing') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => modals.value?.openComplete(c) },
        { default: () => '完成退出' }
      )
    );
  }
  if (['draft', 'checklist', 'approved'].includes(c.status)) {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'warning', onClick: () => modals.value?.openCancel(c) },
        { default: () => '取消' }
      )
    );
  }
  btns.push(
    h(NButton, { size: 'tiny', quaternary: true, onClick: () => (detailTarget.value = c) }, { default: () => '详情' })
  );
  return h('div', { class: 'row-actions' }, btns);
}
const columns: DataTableColumns<ExitCase> = [
  {
    title: '案件',
    key: 'exitNo',
    minWidth: 220,
    render: c =>
      h('div', [
        h('div', { class: 't-no' }, c.exitNo),
        h('div', partnerName(c.partnerId)),
        h('div', { class: 't-sub' }, c.reason)
      ])
  },
  {
    title: '类型 / 保留',
    key: 'type',
    width: 130,
    render: c =>
      h('div', [h('div', exitTypeLabel[c.type]), h('div', { class: 't-sub' }, retainStrategyLabel[c.retainStrategy])])
  },
  {
    title: '发起',
    key: 'init',
    width: 120,
    render: c => h('div', [h('div', c.initiator), h('div', { class: 't-sub num' }, c.initiatedAt)])
  },
  { title: '前置清单', key: 'checklist', width: 100, render: renderChecklist },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: c =>
      h(NTag, { size: 'small', type: exitStatusTagType[c.status], bordered: false }, () => exitStatusLabel[c.status])
  },
  { title: '操作', key: 'actions', width: 180, fixed: 'right', render: renderActions }
];

// 汇总
const detailModalStyle = { width: '600px' };
const summary = computed(() => {
  const m = metrics.value;
  return `执行中 ${m.executing} · 待审批 ${m.pendingApproval}（受阻 ${m.blockedCases}）· 承接已覆盖 ${m.successorCovered} 案 · 平均退出周期 ${m.avgExitDays} 天`;
});
// 20261226-chenweihua：退出管控口径由整块 NAlert 收进页头疑问号（PvPage desc），不再占用首屏版面；
// 因含 summary 汇总，desc 改为 computed 字符串
const pageDesc = computed(
  () =>
    '退出申请 → 前置清单核查（未清事项阻塞）→ 审批（职务分离）→ 承接方案与资产回收 → 完成退出；关系按保留策略处理，合作历史完整保留。' +
    ` 退出管控口径（阈值与判定来自数据层）：前置清单任一阻塞项未清零禁止批准；审批人不得与发起人相同且意见必填；完成退出须回收项全部结清、承接比例合计 100%。${summary.value}。`
);
</script>

<template>
  <PvPage title="伙伴退出与承接" :desc="pageDesc">
    <!-- 20261226-chenweihua：退出案件检索条提到页头行，与标题同排；只在「退出案件」页签显示 -->
    <template #nav>
      <PvSearchBar
        v-if="tab === 'cases'"
        placeholder="搜索案件号 / 伙伴 / 原因 / 发起人"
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
      <NButton type="primary" @click="modals?.openCreate()">＋ 发起退出</NButton>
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
      <NTabPane name="cases" tab="退出案件" display-directive="show:lazy">
        <div class="tab-body">
          <NDataTable
            :ref="setTable"
            :columns="columns"
            :data="filtered"
            :row-key="(r: ExitCase) => r.id"
            :pagination="pagination"
            :scroll-x="900"
            size="small"
          />
        </div>
      </NTabPane>
      <NTabPane name="successors" tab="承接方案" display-directive="show:lazy">
        <PvExitSuccessor />
      </NTabPane>
      <NTabPane name="recoveries" tab="资产回收" display-directive="show:lazy">
        <PvExitRecovery />
      </NTabPane>
    </NTabs>

    <PvExitCaseModals ref="modals" />

    <NModal
      :show="Boolean(detailTarget)"
      preset="card"
      title="退出案件详情"
      :style="detailModalStyle"
      @update:show="(v: boolean) => !v && (detailTarget = null)"
    >
      <template v-if="detailTarget">
        <NDescriptions :column="1" label-placement="left" bordered size="small">
          <NDescriptionsItem label="案件号">{{ detailTarget.exitNo }}</NDescriptionsItem>
          <NDescriptionsItem label="伙伴">{{ partnerName(detailTarget.partnerId) }}</NDescriptionsItem>
          <NDescriptionsItem label="类型 / 保留">
            {{ exitTypeLabel[detailTarget.type] }} · {{ retainStrategyLabel[detailTarget.retainStrategy] }}
          </NDescriptionsItem>
          <NDescriptionsItem label="退出原因">{{ detailTarget.reason }}</NDescriptionsItem>
          <NDescriptionsItem label="发起">
            {{ detailTarget.initiator }} · {{ detailTarget.initiatedAt }}
          </NDescriptionsItem>
          <NDescriptionsItem label="状态">{{ exitStatusLabel[detailTarget.status] }}</NDescriptionsItem>
          <NDescriptionsItem v-if="detailTarget.approver" label="审批">
            {{ detailTarget.approver }} · {{ detailTarget.approvedAt }} · {{ detailTarget.opinion }}
          </NDescriptionsItem>
          <NDescriptionsItem v-if="detailTarget.startedAt" label="启动执行">
            {{ detailTarget.startedAt }}
          </NDescriptionsItem>
          <NDescriptionsItem v-if="detailTarget.completedAt" label="完成">
            {{ detailTarget.completedAt }} · {{ detailTarget.completeNote }}
          </NDescriptionsItem>
          <NDescriptionsItem v-if="detailTarget.cancelledAt" label="取消">
            {{ detailTarget.cancelledAt }} · {{ detailTarget.cancelOperator }} · {{ detailTarget.cancelReason }}
          </NDescriptionsItem>
        </NDescriptions>
        <div class="detail-check">
          <div class="detail-check-title">前置清单（实时）</div>
          <div v-for="i in detailChecklist" :key="i.code" class="check-row">
            <NTag size="small" :type="i.blocked ? 'error' : 'success'" :bordered="false">
              {{ i.blocked ? '阻塞' : '通过' }}
            </NTag>
            <span class="check-label">{{ i.label }}</span>
            <span class="check-detail">{{ i.detail }}</span>
          </div>
        </div>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="detailTarget = null">关闭</NButton>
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
.muted {
  color: var(--pv-faint);
}
.detail-check {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.detail-check-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.check-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 13px;
}
.check-label {
  min-width: 110px;
  font-weight: 600;
  color: var(--pv-text);
}
.check-detail {
  color: var(--pv-muted);
}
</style>

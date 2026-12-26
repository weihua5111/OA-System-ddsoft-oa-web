<script setup lang="ts">
// 20261115-chenweihua：伙伴变更管理页（信息变更 + 工程变更 ECN 统一审批流 + 价格变更只读复用）。
// 依赖：demo/change（变更口径与动作）、PvChangeModals（提交/审批/实施）、PvChangePrice（价格只读）。
// 被依赖：路由 /partner/change。约束：审批人≠提交人、意见必填、批准→实施需生效日期与实施说明，口径全在数据层；
//       写操作只走动作函数，校验失败点名提示且弹窗不关。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  type ChangeRequest,
  type ChangeStatus,
  categoryLabel,
  cdb,
  changeImpactLabel,
  changeImpactTagType,
  changeMetrics,
  changeStatusLabel,
  changeStatusTagType,
  changeTypeLabel,
  isHighPending,
  partnerName
} from './demo/change';
import { db } from './demo/store';
import type { PvStatItem } from './demo/theme';
import PvChangeModals from './components/PvChangeModals.vue';
import PvChangePrice from './components/PvChangePrice.vue';
import PvPage from './components/PvPage.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PvChange' });

const modals = ref<InstanceType<typeof PvChangeModals> | null>(null);

// 筛选
const keyword = ref('');
const partnerFilter = ref<string | null>(null);
const typeFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const impactFilter = ref<string | null>(null);
const specialFilter = ref<string | null>(null);
const searchValues = ref<Record<string, string | null>>({
  partner: null,
  type: null,
  status: null,
  impact: null,
  special: null
});
const partnerOptions = computed(() => db.partners.map(p => ({ label: p.shortName, value: p.id })));
const typeOptions = Object.entries(changeTypeLabel).map(([value, label]) => ({ label, value }));
const statusOptions = Object.entries(changeStatusLabel).map(([value, label]) => ({ label, value }));
const impactOptions = Object.entries(changeImpactLabel).map(([value, label]) => ({ label, value }));
const specialOptions = [{ label: '高影响待审', value: 'highPending' }];
const filterDefs = [
  { key: 'partner', label: '伙伴', options: partnerOptions.value },
  { key: 'type', label: '类型', options: typeOptions },
  { key: 'status', label: '状态', options: statusOptions },
  { key: 'impact', label: '影响', options: impactOptions },
  { key: 'special', label: '专项', options: specialOptions }
];
function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'partner') partnerFilter.value = value;
  if (key === 'type') typeFilter.value = value;
  if (key === 'status') statusFilter.value = value;
  if (key === 'impact') impactFilter.value = value;
  if (key === 'special') specialFilter.value = value;
}
function onReset(): void {
  keyword.value = '';
  partnerFilter.value = null;
  typeFilter.value = null;
  statusFilter.value = null;
  impactFilter.value = null;
  specialFilter.value = null;
  searchValues.value = { partner: null, type: null, status: null, impact: null, special: null };
}

// 指标卡
const metrics = computed(() => changeMetrics());
const pct = (v: number | null): string => (v === null ? '—' : `${(v * 100).toFixed(1)}%`);
const tab = ref('requests');
const statCards = computed<PvStatItem[]>(() => {
  const m = metrics.value;
  const rows: [string, string, string | number, string, PvStatItem['tone']][] = [
    ['total', '变更总数', m.total, 'mdi:swap-horizontal', 'primary'],
    ['pending', '待审批', m.pending, 'mdi:clock-outline', 'warning'],
    ['highPending', '高影响待审', m.pendingHigh, 'mdi:alert-decagram-outline', 'danger'],
    ['toImplement', '待实施', m.toImplement, 'mdi:playlist-check', 'info'],
    ['implemented', '已实施', m.implemented, 'mdi:check-circle-outline', 'success'],
    ['approvalRate', '批准率', pct(m.approvalRate), 'mdi:percent-outline', 'primary']
  ];
  return rows.map(([key, label, value, icon, tone]) => ({ key, label, value, icon, tone }));
});
function cardActive(key?: string | null): boolean {
  if (!key) return false;
  if (key === 'highPending') return specialFilter.value === 'highPending';
  if (key === 'pending') return statusFilter.value === 'pending';
  if (key === 'toImplement') return statusFilter.value === 'approved';
  if (key === 'implemented') return statusFilter.value === 'implemented';
  return false;
}
function setStatusFilter(v: string | null): void {
  statusFilter.value = statusFilter.value === v ? null : v;
  searchValues.value.status = statusFilter.value;
  specialFilter.value = null;
  searchValues.value.special = null;
  tab.value = 'requests';
}
function pickCard(key?: string | null): void {
  if (!key) return;
  if (key === 'highPending') {
    specialFilter.value = specialFilter.value === 'highPending' ? null : 'highPending';
    searchValues.value.special = specialFilter.value;
    statusFilter.value = null;
    searchValues.value.status = null;
    tab.value = 'requests';
  } else if (key === 'pending') setStatusFilter('pending');
  else if (key === 'toImplement') setStatusFilter('approved');
  else if (key === 'implemented') setStatusFilter('implemented');
}

// 列表（高影响待审在前 → 待审批 → 待实施 → 其余按提交日期降序）
const statusOrder: Record<ChangeStatus, number> = { pending: 0, approved: 1, implemented: 2, rejected: 3 };
function compareChanges(a: ChangeRequest, b: ChangeRequest): number {
  const ao = isHighPending(a) ? 0 : 1;
  const bo = isHighPending(b) ? 0 : 1;
  if (ao !== bo) return ao - bo;
  const so = statusOrder[a.status] - statusOrder[b.status];
  if (so !== 0) return so;
  return b.submittedAt.localeCompare(a.submittedAt);
}
function matchDims(c: ChangeRequest): boolean {
  if (partnerFilter.value && c.partnerId !== partnerFilter.value) return false;
  if (typeFilter.value && c.type !== typeFilter.value) return false;
  if (statusFilter.value && c.status !== statusFilter.value) return false;
  if (impactFilter.value && c.impact !== impactFilter.value) return false;
  return true;
}
function matchSpecial(c: ChangeRequest): boolean {
  if (!specialFilter.value) return true;
  if (specialFilter.value === 'highPending') return isHighPending(c);
  return true;
}
const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase();
  return cdb.changes
    .filter(c => {
      if (!matchDims(c) || !matchSpecial(c)) return false;
      if (!k) return true;
      return (
        c.changeNo.toLowerCase().includes(k) ||
        c.title.toLowerCase().includes(k) ||
        partnerName(c.partnerId).toLowerCase().includes(k) ||
        c.submitter.toLowerCase().includes(k)
      );
    })
    .sort(compareChanges);
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

// 表格
const detailTarget = ref<ChangeRequest | null>(null);
function renderContent(c: ChangeRequest) {
  if (!c.oldValue && !c.newValue) return h('span', { class: 'muted' }, '—');
  return h('div', [
    c.fieldName ? h('div', { class: 't-sub' }, c.fieldName) : null,
    h('div', { class: 'num' }, `${c.oldValue ?? '—'} → ${c.newValue ?? '—'}`)
  ]);
}
function renderActions(c: ChangeRequest) {
  const btns = [];
  if (c.status === 'pending') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => modals.value?.openReview(c) },
        { default: () => '审批' }
      )
    );
  }
  if (c.status === 'approved') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'success', onClick: () => modals.value?.openImplement(c) },
        { default: () => '实施' }
      )
    );
  }
  btns.push(
    h(NButton, { size: 'tiny', quaternary: true, onClick: () => (detailTarget.value = c) }, { default: () => '详情' })
  );
  return h('div', { class: 'row-actions' }, btns);
}
const columns: DataTableColumns<ChangeRequest> = [
  {
    title: '变更',
    key: 'changeNo',
    minWidth: 200,
    render: c =>
      h('div', [
        h('div', { class: 't-no' }, c.changeNo),
        h('div', c.title),
        h('div', { class: 't-sub' }, partnerName(c.partnerId))
      ])
  },
  {
    title: '类型 / 分类',
    key: 'type',
    width: 130,
    render: c =>
      h('div', [h('div', changeTypeLabel[c.type]), h('div', { class: 't-sub' }, categoryLabel(c.type, c.category))])
  },
  { title: '变更内容', key: 'content', width: 180, render: renderContent },
  {
    title: '影响',
    key: 'impact',
    width: 70,
    render: c =>
      h(
        NTag,
        { size: 'small', type: changeImpactTagType[c.impact], bordered: false },
        () => changeImpactLabel[c.impact]
      )
  },
  {
    title: '提交',
    key: 'submit',
    width: 130,
    render: c => h('div', [h('div', c.submitter), h('div', { class: 't-sub num' }, c.submittedAt)])
  },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: c =>
      h(
        NTag,
        { size: 'small', type: changeStatusTagType[c.status], bordered: false },
        () => changeStatusLabel[c.status]
      )
  },
  { title: '操作', key: 'actions', width: 130, fixed: 'right', render: renderActions }
];

// 详情（只读）
const detailModalStyle = { width: '560px' };
const summary = computed(() => {
  const m = metrics.value;
  return `信息变更 ${m.infoCount} · 工程变更 ${m.ecnCount} · 待审批 ${m.pending}（高影响 ${m.pendingHigh}）· 批准率 ${pct(m.approvalRate)}`;
});

// 20261226-chenweihua：原「变更审批口径」NAlert 说明与汇总指标并入页头疑问号（与 desc 同款），不再用整块提示占用版面
const pageDesc = computed(
  () =>
    '信息变更与工程变更 ECN 统一审批：提交 → 审批（不相容职务分离）→ 实施留痕；价格变更审批在价盘域完成，本域只读复用。' +
    ' 变更审批口径（阈值与判定来自数据层）：审批人不得与提交人相同（不相容职务分离）；批准与驳回均须填写审批意见；' +
    '已批准变更须填写生效日期与实施说明后方可实施。高影响待审是最优先待办。' +
    `${summary.value}。`
);
</script>

<template>
  <!-- 20261226-chenweihua：页头 desc 改为计算属性以并入原 NAlert 的审批口径与汇总指标 -->
  <PvPage title="伙伴变更管理" :desc="pageDesc">
    <!-- 20261226-chenweihua：变更申请检索条提到页头行，与标题同排；只在「变更申请」页签显示 -->
    <template #nav>
      <PvSearchBar
        v-if="tab === 'requests'"
        placeholder="搜索变更号 / 标题 / 伙伴 / 提交人"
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
      <NButton type="primary" @click="modals?.openSubmit()">＋ 提交变更</NButton>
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
      <NTabPane name="requests" tab="变更申请" display-directive="show:lazy">
        <div class="tab-body">
          <NDataTable
            :ref="setTable"
            :columns="columns"
            :data="filtered"
            :row-key="(r: ChangeRequest) => r.id"
            :pagination="pagination"
            :scroll-x="950"
            size="small"
          />
        </div>
      </NTabPane>
      <NTabPane name="price" tab="价格变更（只读）" display-directive="show:lazy">
        <PvChangePrice :active="tab === 'price'" />
      </NTabPane>
    </NTabs>

    <PvChangeModals ref="modals" />

    <NModal
      :show="Boolean(detailTarget)"
      preset="card"
      title="变更详情"
      :style="detailModalStyle"
      @update:show="(v: boolean) => !v && (detailTarget = null)"
    >
      <NDescriptions v-if="detailTarget" :column="1" label-placement="left" bordered size="small">
        <NDescriptionsItem label="变更号">{{ detailTarget.changeNo }}</NDescriptionsItem>
        <NDescriptionsItem label="标题">{{ detailTarget.title }}</NDescriptionsItem>
        <NDescriptionsItem label="伙伴">{{ partnerName(detailTarget.partnerId) }}</NDescriptionsItem>
        <NDescriptionsItem label="类型 / 分类">
          {{ changeTypeLabel[detailTarget.type] }} · {{ categoryLabel(detailTarget.type, detailTarget.category) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="变更内容">
          {{ detailTarget.fieldName ? `${detailTarget.fieldName}：` : '' }}{{ detailTarget.oldValue ?? '—' }} →
          {{ detailTarget.newValue ?? '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="影响程度">{{ changeImpactLabel[detailTarget.impact] }}</NDescriptionsItem>
        <NDescriptionsItem label="变更原因">{{ detailTarget.reason }}</NDescriptionsItem>
        <NDescriptionsItem label="提交">
          {{ detailTarget.submitter }} · {{ detailTarget.submittedAt }}
        </NDescriptionsItem>
        <NDescriptionsItem label="状态">{{ changeStatusLabel[detailTarget.status] }}</NDescriptionsItem>
        <NDescriptionsItem v-if="detailTarget.approver" label="审批">
          {{ detailTarget.approver }} · {{ detailTarget.approvedAt }} · {{ detailTarget.opinion }}
        </NDescriptionsItem>
        <NDescriptionsItem v-if="detailTarget.implementedAt" label="实施">
          {{ detailTarget.implementedAt }} 生效 {{ detailTarget.effectiveDate }} · {{ detailTarget.implementNote }}
        </NDescriptionsItem>
      </NDescriptions>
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
</style>

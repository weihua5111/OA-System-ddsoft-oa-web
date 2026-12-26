<script setup lang="ts">
// 20261114-chenweihua：价格保护（申请 → 审批 → 兑付；六要素齐全 + 敞口统计）。
// 依赖：demo/incentive(idb/settleProtection/protectionStatusLabel)、demo/store(db)、components/Pv*。被依赖：路由 /partner/price-protection。
// 约束：原价/现价/库存量/差额/保护期/适用库存范围六要素必须同时可见；驳回与批准均走数据层动作并有反馈。
import { type ComponentPublicInstance, type VNode, computed, h, reactive, ref } from 'vue';
import { type DataTableColumns, NButton, NPopconfirm, NSpace } from 'naive-ui';
import { idb, protectionStatusLabel, settleProtection } from './demo/incentive';
import type { PriceProtection } from './demo/incentive';
import { db } from './demo/store';
import PvPage from './components/PvPage.vue';
import PvStatCard from './components/PvStatCard.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvProtectionApplyForm from './components/PvProtectionApplyForm.vue';
import PvProtectionExposure from './components/PvProtectionExposure.vue';
import { useFitPageSize } from './components/useFitPageSize';

type StatusFilter = 'all' | 'submitted' | 'approved' | 'settled' | 'rejected' | 'exposure';

const statusFilter = ref<StatusFilter>('all');
const keyword = ref('');
const filters = reactive<Record<string, string | null>>({ partner: null });
const formShow = ref(false);

const scopeLabel: Record<string, string> = {
  batch: '批次（batch）',
  sku: 'SKU',
  channel: '渠道（channel）'
};

function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.name ?? id;
}

const partnerOptions = computed(() => db.partners.map(p => ({ label: p.name, value: p.id })));
const searchFilters = computed(() => [{ key: 'partner', label: '伙伴', options: partnerOptions.value }]);

const exposureAmount = computed(() =>
  Number(
    idb.protections
      .filter(p => p.status === 'approved' || p.status === 'settled')
      .reduce((s, p) => s + p.diffAmount, 0)
      .toFixed(2)
  )
);

const statCards = computed(() => [
  {
    key: 'all',
    label: '申请总数',
    value: idb.protections.length,
    icon: 'mdi:shield-refresh-outline',
    tone: 'primary' as const,
    active: statusFilter.value === 'all'
  },
  {
    key: 'submitted',
    label: '待审批',
    value: idb.protections.filter(p => p.status === 'submitted').length,
    icon: 'mdi:clock-outline',
    tone: 'warning' as const,
    active: statusFilter.value === 'submitted'
  },
  {
    key: 'approved',
    label: '已批准',
    value: idb.protections.filter(p => p.status === 'approved').length,
    icon: 'mdi:check-circle-outline',
    tone: 'info' as const,
    active: statusFilter.value === 'approved'
  },
  {
    key: 'settled',
    label: '已兑付',
    value: idb.protections.filter(p => p.status === 'settled').length,
    icon: 'mdi:wallet-outline',
    tone: 'success' as const,
    active: statusFilter.value === 'settled'
  },
  {
    key: 'exposure',
    label: '价格保护敞口（万）',
    value: exposureAmount.value.toFixed(2),
    icon: 'mdi:alert-decagram-outline',
    tone: 'danger' as const,
    active: statusFilter.value === 'exposure'
  }
]);

function pickCard(key: string): void {
  statusFilter.value = key as StatusFilter;
}

const rows = computed(() =>
  idb.protections.filter(p => {
    // 敞口筛选 = 已批准 + 已兑付，与敞口卡金额同口径，避免卡上数字与列表对不上
    if (statusFilter.value === 'exposure') {
      if (p.status !== 'approved' && p.status !== 'settled') return false;
    } else if (statusFilter.value !== 'all' && p.status !== statusFilter.value) return false;
    if (filters.partner && p.partnerId !== filters.partner) return false;
    if (keyword.value) {
      const hay = `${partnerName(p.partnerId)} ${p.sku} ${p.product} ${p.applicant}`.toLowerCase();
      if (!hay.includes(keyword.value.toLowerCase())) return false;
    }
    return true;
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => rows.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function resetAll(): void {
  keyword.value = '';
  filters.partner = null;
  statusFilter.value = 'all';
}

const columns: DataTableColumns<PriceProtection> = [
  {
    title: '伙伴',
    key: 'partnerId',
    width: 150,
    render: p => h('span', { class: 'p-partner' }, partnerName(p.partnerId))
  },
  { title: '周期', key: 'period', width: 85 },
  {
    title: 'SKU',
    key: 'sku',
    width: 130,
    render: p => h('span', { class: 'p-sku' }, p.sku)
  },
  { title: '产品', key: 'product', width: 120 },
  {
    title: '原价',
    key: 'origPrice',
    width: 80,
    render: p => h('span', { class: 'p-num' }, p.origPrice.toFixed(4))
  },
  {
    title: '现价',
    key: 'newPrice',
    width: 80,
    render: p => h('span', { class: 'p-num' }, p.newPrice.toFixed(4))
  },
  {
    title: '库存量',
    key: 'stockQty',
    width: 90,
    render: p => h('span', { class: 'p-num' }, p.stockQty.toLocaleString())
  },
  {
    title: '差额金额（万）',
    key: 'diffAmount',
    width: 115,
    render: p => h('span', { class: 'p-diff' }, p.diffAmount.toFixed(2))
  },
  {
    title: '保护期',
    key: 'protect',
    width: 170,
    render: p => h('span', { class: 'p-num' }, `${p.protectFrom} ~ ${p.protectTo}`)
  },
  {
    title: '适用库存范围',
    key: 'stockScope',
    width: 115,
    render: p => h('span', { class: 'p-scope' }, scopeLabel[p.stockScope] ?? p.stockScope)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: p => h('span', { class: `p-status st-${p.status}` }, protectionStatusLabel[p.status])
  },
  {
    title: '兑付方式',
    key: 'settleType',
    width: 85,
    render: p => h('span', {}, p.settleType === 'deduct' ? '抵扣' : '付款')
  },
  { title: '申请人', key: 'applicant', width: 120 },
  {
    title: '申请原因',
    key: 'reason',
    minWidth: 220,
    render: p => h('span', { class: 'p-reason', title: p.reason }, p.reason)
  },
  { title: '申请时间', key: 'applyTime', width: 100 },
  {
    title: '操作',
    key: 'act',
    width: 170,
    fixed: 'right',
    render: p =>
      h(NSpace, { size: 4 }, () => {
        const acts: VNode[] = [];
        if (p.status === 'submitted') {
          acts.push(
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'primary', onClick: () => settleProtection(p.id, 'approved') },
              () => '批准'
            ),
            h(
              NPopconfirm,
              { onPositiveClick: () => settleProtection(p.id, 'rejected') },
              {
                trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '驳回'),
                default: () => '确认驳回该价格保护申请？驳回后需重新提交。'
              }
            )
          );
        }
        if (p.status === 'approved') {
          acts.push(
            h(
              NButton,
              { size: 'tiny', quaternary: true, onClick: () => settleProtection(p.id, 'settled') },
              () => '兑付'
            )
          );
        }
        if (!acts.length) acts.push(h('span', { class: 'p-done' }, '已完结'));
        return acts;
      })
  }
];
</script>

<template>
  <!-- 20261226-chenweihua：原「六要素缺一不可」NAlert 说明并入页头 desc 疑问号，不再用整块提示占用版面 -->
  <PvPage
    title="价格保护"
    desc='官方降价后对伙伴渠道库存补差：原价/现价/库存量/差额/保护期/适用库存范围六要素齐全才可审批，兑付全链路留痕。 六要素缺一不可：价格保护的补偿对象是"伙伴手上那批按旧价进的货"，所以必须同时给出：原价、现价、库存量、差额金额、保护期、适用库存范围（批次 / SKU / 渠道）。少任何一项都无法判断该不该补、补多少、补给哪批货。'
  >
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索伙伴 / SKU / 产品 / 申请人"
        :filters="searchFilters"
        :values="filters"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="(k: string, v: string | null) => (filters[k] = v)"
        @reset="resetAll"
      />
    </template>
    <template #actions>
      <NButton type="primary" @click="formShow = true">＋ 提交价格保护申请</NButton>
    </template>

    <NGrid cols="1 s:2 m:3 l:5" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.key">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="c.active"
          @click="pickCard(c.key)"
        />
      </NGi>
    </NGrid>

    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :row-key="(r: PriceProtection) => r.id"
      :pagination="pagination"
      :max-height="520"
    />

    <section class="panel">
      <h3 class="p-title">价格保护敞口</h3>
      <PvProtectionExposure :partners="db.partners" />
    </section>

    <PvProtectionApplyForm :show="formShow" @update:show="(v: boolean) => (formShow = v)" />
  </PvPage>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.p-title {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.p-partner) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.p-sku) {
  font-size: 12px;
  color: var(--pv-primary);
}
:deep(.p-num) {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
/* 申请原因较长，单行省略，完整内容走 title */
:deep(.p-reason) {
  font-size: 12px;
  color: var(--pv-muted);
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}
:deep(.p-diff) {
  font-size: 13px;
  font-weight: 700;
  color: var(--pv-warning);
  font-variant-numeric: tabular-nums;
}
:deep(.p-scope) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.p-status) {
  font-size: 12px;
  color: var(--pv-muted);
}
:deep(.p-status.st-submitted) {
  color: var(--pv-warning);
}
:deep(.p-status.st-approved) {
  color: var(--pv-primary);
}
:deep(.p-status.st-settled) {
  color: var(--pv-success);
}
:deep(.p-status.st-rejected) {
  color: var(--pv-error);
}
:deep(.p-done) {
  font-size: 12px;
  color: var(--pv-faint);
}
</style>

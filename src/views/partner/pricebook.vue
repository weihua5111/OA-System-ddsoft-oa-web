<script setup lang="ts">
// 20261114-chenweihua：价格与政策管理页（价盘四级价格 + 一致性整改 + 变更审批 + 政策绑定）。
// 依赖：demo/pricebook（数据与派生口径）、Pv* 壳组件。被依赖：路由 /partner/pricebook。
// 约束：层级/促销/有效期判定一律取数据层函数，页面不实现规则；写操作只走数据层动作函数。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  PRICE_EXPIRING_DAYS,
  type PriceItem,
  type RebatePolicy,
  activatePrice,
  consistencyIssuesOf,
  daysToExpiry,
  isExpiringSoon,
  pdb,
  policyBaseLabel,
  policyOf,
  policyStatusLabel,
  policyStatusTagType,
  policyTypeLabel,
  priceStatusLabel,
  priceStatusTagType,
  pricebookMetrics
} from './demo/pricebook';
import type { PvStatItem } from './demo/theme';
import PvPage from './components/PvPage.vue';
import PvHelpTip from './components/PvHelpTip.vue';
import PvPriceChangePanel from './components/PvPriceChangePanel.vue';
import PvPriceConsistency from './components/PvPriceConsistency.vue';
import PvPriceModals from './components/PvPriceModals.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PvPricebook' });

// 筛选
const keyword = ref('');
const categoryFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const specialFilter = ref<'all' | 'issue' | 'expiring' | 'changing'>('all');
const locateId = ref('');
const searchValues = ref<Record<string, string | null>>({ category: null, status: null, special: null });

const categoryOptions = computed(() =>
  [...new Set(pdb.prices.map(p => p.category))].map(c => ({ label: c, value: c }))
);
const statusOptions = Object.entries(priceStatusLabel).map(([value, label]) => ({ label, value }));

const metrics = computed(() => pricebookMetrics());

// 20261114-chenweihua：元组表 + map 收敛指标卡，避免逐张展开对象撑过 500 行
const statCards = computed<PvStatItem[]>(() => {
  const m = metrics.value;
  const rows: [string, string, string | number, string, PvStatItem['tone']][] = [
    ['all', '价盘 SKU 总数', m.skuCount, 'mdi:tag-multiple-outline', 'primary'],
    ['active', '生效中', m.activeCount, 'mdi:check-circle-outline', 'success'],
    ['issue', '一致性异常 SKU', m.issueSkuCount, 'mdi:alert-circle-outline', 'danger'],
    ['changing', '待审批变更', m.pendingChanges, 'mdi:file-sign', 'warning'],
    ['expiring', `${PRICE_EXPIRING_DAYS} 天内到期`, m.expiringCount, 'mdi:calendar-clock', 'info'],
    ['bound', '政策绑定率', `${(m.policyBoundRate * 100).toFixed(1)}%`, 'mdi:link-variant', 'default']
  ];
  return rows.map(([key, label, value, icon, tone]) => ({ key, label, value, icon, tone }));
});

function pickCard(key?: string | null): void {
  if (key === 'issue' || key === 'expiring' || key === 'changing') {
    specialFilter.value = specialFilter.value === key ? 'all' : key;
    searchValues.value.special = specialFilter.value === 'all' ? null : specialFilter.value;
  } else if (key === 'active') {
    statusFilter.value = statusFilter.value === 'active' ? null : 'active';
    searchValues.value.status = statusFilter.value;
  }
}

function hasPendingChange(p: PriceItem): boolean {
  return pdb.changes.some(c => c.priceId === p.id && c.status === 'pending');
}

const filteredPrices = computed(() =>
  pdb.prices.filter(p => {
    if (categoryFilter.value && p.category !== categoryFilter.value) return false;
    if (statusFilter.value && p.status !== statusFilter.value) return false;
    if (specialFilter.value === 'issue' && !consistencyIssuesOf(p).length) return false;
    if (specialFilter.value === 'expiring' && !isExpiringSoon(p)) return false;
    if (specialFilter.value === 'changing' && !hasPendingChange(p)) return false;
    const k = keyword.value.trim().toLowerCase();
    if (!k) return true;
    return p.sku.toLowerCase().includes(k) || p.product.toLowerCase().includes(k);
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => filteredPrices.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

/** 一致性面板「定位到清单」：清筛选并按 SKU 搜索，保证目标行落在第一页 */
function locate(priceId: string): void {
  const p = pdb.prices.find(x => x.id === priceId);
  if (!p) return;
  locateId.value = priceId;
  keyword.value = p.sku;
  categoryFilter.value = null;
  statusFilter.value = null;
  specialFilter.value = 'all';
  searchValues.value = { category: null, status: null, special: null };
}

// 表格
function tinyBtn(label: string, onClick: () => void, primary = false) {
  return h(
    NButton,
    { size: 'tiny', quaternary: !primary, type: primary ? 'primary' : 'default', onClick },
    { default: () => label }
  );
}

const modals = ref<InstanceType<typeof PvPriceModals> | null>(null);

const priceColumns: DataTableColumns<PriceItem> = [
  {
    title: 'SKU / 产品',
    key: 'sku',
    minWidth: 170,
    render: p =>
      h('div', { class: locateId.value === p.id ? 'p-name located' : 'p-name' }, [
        h('div', p.sku),
        h('div', { class: 'p-sub' }, p.product)
      ])
  },
  { title: '品类', key: 'category', width: 80 },
  { title: '标准价', key: 'standardPrice', width: 95, render: p => h('span', { class: 'num' }, p.standardPrice) },
  { title: '渠道价', key: 'channelPrice', width: 95, render: p => h('span', { class: 'num' }, p.channelPrice) },
  { title: '授权价', key: 'authPrice', width: 95, render: p => h('span', { class: 'num' }, p.authPrice) },
  {
    title: '促销价',
    key: 'promoPrice',
    width: 120,
    render: p =>
      p.promoPrice === null
        ? h('span', { class: 'muted' }, '—')
        : h('span', { class: 'num' }, `${p.promoPrice}（${p.promoStart ?? '?'} ~ ${p.promoEnd ?? '?'}）`)
  },
  {
    title: '有效期',
    key: 'effective',
    width: 190,
    render: p => {
      const days = daysToExpiry(p);
      const warn = isExpiringSoon(p);
      return h(
        'span',
        { class: warn ? 'num warn' : 'num' },
        `${p.effectiveFrom} ~ ${p.effectiveTo}${warn ? `（余 ${days} 天）` : ''}`
      );
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 85,
    render: p =>
      h(NTag, { size: 'small', type: priceStatusTagType[p.status], bordered: false }, () => priceStatusLabel[p.status])
  },
  {
    title: '绑定政策',
    key: 'policy',
    width: 140,
    ellipsis: { tooltip: true },
    render: p => policyOf(p)?.name ?? '未绑定'
  },
  {
    title: '一致性',
    key: 'issues',
    width: 90,
    render: p => {
      const n = consistencyIssuesOf(p).length;
      return n
        ? h(NTag, { size: 'small', type: 'error', bordered: false }, () => `${n} 项异常`)
        : h(NTag, { size: 'small', type: 'success', bordered: false }, () => '通过');
    }
  },
  {
    title: '操作',
    key: 'op',
    minWidth: 190,
    render: p =>
      h('div', { class: 'ops' }, [
        tinyBtn('申请变更', () => modals.value?.openChange(p)),
        tinyBtn('绑定政策', () => modals.value?.openBind(p)),
        p.status === 'draft' ? tinyBtn('启用', () => activatePrice(p.id), true) : null
      ])
  }
];

const policyColumns: DataTableColumns<RebatePolicy> = [
  { title: '政策名称', key: 'name', minWidth: 160 },
  { title: '类型', key: 'type', width: 130, render: p => policyTypeLabel[p.type] },
  { title: '计提比率', key: 'rate', width: 90, render: p => `${(p.rate * 100).toFixed(1)}%` },
  { title: '计提基准', key: 'base', width: 150, render: p => policyBaseLabel[p.base] },
  { title: '有效期', key: 'period', width: 210, render: p => `${p.start} ~ ${p.end}` },
  {
    title: '状态',
    key: 'status',
    width: 85,
    render: p =>
      h(
        NTag,
        { size: 'small', type: policyStatusTagType[p.status], bordered: false },
        () => policyStatusLabel[p.status]
      )
  },
  {
    title: '绑定 SKU 数',
    key: 'bound',
    width: 100,
    render: p => String(pdb.prices.filter(x => x.policyId === p.id).length)
  }
];

function onKeyword(v: string): void {
  keyword.value = v;
  locateId.value = '';
}
function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'category') categoryFilter.value = value;
  if (key === 'status') statusFilter.value = value;
  if (key === 'special') specialFilter.value = (value as 'all' | 'issue' | 'expiring' | 'changing') ?? 'all';
}
function onReset(): void {
  keyword.value = '';
  categoryFilter.value = null;
  statusFilter.value = null;
  specialFilter.value = 'all';
  locateId.value = '';
  searchValues.value = { category: null, status: null, special: null };
}
</script>

<template>
  <!-- 20261226-chenweihua：口径说明由整块 NAlert 收进页头疑问号（PvPage desc），不再占用首屏版面 -->
  <PvPage
    title="价格与政策管理"
    desc="价盘四级价格（标准 / 渠道 / 授权 / 促销）+ 有效期 + 变更审批 + 返利政策绑定；一致性校验守住渠道价格秩序。 为什么价盘要分四级、变更要审批：标准价是目录锚点，渠道价是普通提货价，授权价只给授权经销商——层级一旦倒挂，授权体系就失去意义；促销价必须落在 [授权价, 渠道价) 区间，击穿下限等于向非授权渠道串货供价。价格变更走审批并升版本，是为了让每一次调价都有依据、可追溯；授权价绑定返利政策后，结算才能按 sell-in / sell-out 口径计提。"
  >
    <!-- 20261226-chenweihua：页级检索条从「价盘清单」面板提到页头行，与标题同排，面板只留标题与表格 -->
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索 SKU / 产品"
        :filters="[
          { key: 'category', label: '品类', options: categoryOptions },
          { key: 'status', label: '状态', options: statusOptions },
          {
            key: 'special',
            label: '专项',
            options: [
              { label: '仅一致性异常', value: 'issue' },
              { label: '仅即将到期', value: 'expiring' },
              { label: '仅有待审变更', value: 'changing' }
            ]
          }
        ]"
        :values="searchValues"
        @update:keyword="onKeyword"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>

    <template #actions>
      <NButton type="primary" @click="modals?.openCreate()">＋ 新建价盘</NButton>
    </template>

    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="c.key === specialFilter || (c.key === 'active' && statusFilter === 'active')"
          @click="pickCard(c.key)"
        />
      </NGi>
    </NGrid>

    <section class="panel">
      <h3 class="p-title">价盘清单</h3>
      <NDataTable
        :ref="setTable"
        size="small"
        :bordered="false"
        striped
        :columns="priceColumns"
        :data="filteredPrices"
        :row-key="(p: PriceItem) => p.id"
        :pagination="pagination"
        :scroll-x="1400"
        :max-height="440"
      />
    </section>

    <PvPriceConsistency :locate-id="locateId" @locate="locate" />
    <PvPriceChangePanel :prices="pdb.prices" />

    <section class="panel">
      <!-- 20261226-chenweihua：计提口径由整块说明收成标题旁问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h3 class="p-title">返利与激励政策</h3>
        <PvHelpTip>
          政策决定计提口径：返利按进货或动销比率期末结算；SPIF 是单笔/单活动即时激励；Ship&Debit
          发货即按授权价扣减、期末清算补差。
        </PvHelpTip>
      </div>
      <NDataTable
        size="small"
        :bordered="false"
        striped
        :columns="policyColumns"
        :data="pdb.policies"
        :row-key="(p: RebatePolicy) => p.id"
        :pagination="false"
        :scroll-x="950"
      />
    </section>

    <PvPriceModals ref="modals" />
  </PvPage>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 10px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.p-name) {
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.p-name.located) {
  color: var(--pv-primary);
}
:deep(.p-sub) {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.warn) {
  color: var(--pv-warning);
}
:deep(.muted) {
  color: var(--pv-faint);
}
:deep(.ops) {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
}
</style>

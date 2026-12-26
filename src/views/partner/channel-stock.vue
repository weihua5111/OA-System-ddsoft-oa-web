<script setup lang="ts">
// 20261114-chenweihua：渠道库存与 POS 导入（防压货视角）。依赖：demo/incentive(idb)、demo/store(db)、Pv* 壳组件。
// 被依赖：路由 /partner/channel-stock。约束：库存/动销口径只读 idb，页面不实现任何计提公式；
// 库龄 > 90 天标红（滞销·防压货）、60–90 天标黄；指标卡与列表筛选联动。
import { computed, h, reactive, ref } from 'vue';
import { type DataTableColumns, NTag, NTooltip } from 'naive-ui';
import type { StockSnapshot } from './demo/incentive';
import { idb } from './demo/incentive';
import { db } from './demo/store';
import type { PvStatItem } from './demo/theme';
import PvPage from './components/PvPage.vue';
import PvPosImportPanel from './components/PvPosImportPanel.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
import PvStockTurnover from './components/PvStockTurnover.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from './components/useFitPageSize';

/** 库龄阈值：超过即滞销，60 天以上进入关注区 */
const AGED_STALE = 90;
const AGED_WARN = 60;

const keyword = ref('');
const levelFilter = ref<string | null>(null);
const searchValues = reactive<Record<string, string | null>>({ level: null });
const posOnlyPending = ref(false);

function pName(id: string): string {
  return db.partners.find(p => p.id === id)?.name ?? '—';
}

const channelLevels = computed(() =>
  Array.from(new Set(idb.stocks.map(s => s.channelLevel))).map(v => ({ label: v, value: v }))
);

const filteredStocks = computed(() =>
  idb.stocks.filter(s => {
    if (levelFilter.value && s.channelLevel !== levelFilter.value) return false;
    const k = keyword.value.trim().toLowerCase();
    if (!k) return true;
    return (
      pName(s.partnerId).toLowerCase().includes(k) ||
      s.sku.toLowerCase().includes(k) ||
      s.product.toLowerCase().includes(k)
    );
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable, pagination } = useFitPageSize({ fallback: 8, count: () => filteredStocks.value.length });

// 指标口径
const stockValue = computed(() => idb.stocks.reduce((s, x) => s + x.value, 0));
const staleValue = computed(() => idb.stocks.filter(x => x.agedDays > AGED_STALE).reduce((s, x) => s + x.value, 0));
/**
 * 已导入动销（POS）数据的伙伴集合。
 * 20261114-chenweihua：动销率的分子分母都只取这批伙伴 ——
 * 把「没导数据」当成 0 动销会把缺数据误读成 63% 压货，与下方明细表口径也不一致。
 */
const posPartnerIds = computed(() => new Set(idb.txns.filter(t => t.txnType === 'sell_out').map(t => t.partnerId)));
const sellInAmount = computed(() =>
  idb.txns
    .filter(t => t.txnType === 'sell_in' && posPartnerIds.value.has(t.partnerId))
    .reduce((s, t) => s + t.amount, 0)
);
const sellOutAmount = computed(() =>
  idb.txns
    .filter(t => t.txnType === 'sell_out' && posPartnerIds.value.has(t.partnerId))
    .reduce((s, t) => s + t.amount, 0)
);
/** POS 成功率：只统计有行数的文件，失败文件（0 行）不进分母 */
const posRate = computed(() => {
  const total = idb.posImports.filter(p => p.totalRows > 0).reduce((s, p) => s + p.totalRows, 0);
  const ok = idb.posImports.filter(p => p.totalRows > 0).reduce((s, p) => s + p.successRows, 0);
  return total > 0 ? ok / total : 0;
});
const pendingImports = computed(() => idb.posImports.filter(p => p.status !== 'parsed').length);

const statCards = computed<PvStatItem[]>(() => [
  { label: '库存总额(万)', value: stockValue.value.toFixed(1), icon: 'mdi:package-variant-closed', tone: 'primary' },
  {
    label: `动销率（已导 POS ${posPartnerIds.value.size} 家）`,
    value: sellInAmount.value > 0 ? `${((sellOutAmount.value / sellInAmount.value) * 100).toFixed(1)}%` : '—',
    icon: 'mdi:chart-line',
    tone: 'success'
  },
  {
    label: '滞销占比(库龄>90天)',
    value: stockValue.value > 0 ? `${((staleValue.value / stockValue.value) * 100).toFixed(1)}%` : '—',
    icon: 'mdi:package-variant-remove',
    tone: 'danger'
  },
  {
    label: 'POS 导入成功率',
    value: `${(posRate.value * 100).toFixed(1)}%`,
    icon: 'mdi:file-check-outline',
    tone: 'info'
  },
  {
    key: 'pending',
    label: '本期待处理导入',
    value: pendingImports.value,
    icon: 'mdi:file-alert-outline',
    tone: 'warning'
  }
]);

function onStatClick(key?: string | null): void {
  if (key === 'pending') posOnlyPending.value = !posOnlyPending.value;
}

function onKeyword(value: string): void {
  keyword.value = value;
}

function onFilter(key: string, value: string | null): void {
  searchValues[key] = value;
  levelFilter.value = value;
}

function onReset(): void {
  keyword.value = '';
  levelFilter.value = null;
  searchValues.level = null;
}

// 库存快照表
/** 库龄分级：>90 天滞销（红）、60–90 天偏高（黄），两档必须一眼可分 */
function agedClass(s: StockSnapshot): string {
  if (s.agedDays > AGED_STALE) return 'num aged-stale';
  return s.agedDays >= AGED_WARN ? 'num aged-warn' : 'num';
}

const stockColumns: DataTableColumns<StockSnapshot> = [
  {
    title: '伙伴',
    key: 'partnerId',
    minWidth: 190,
    render: s => h('span', { class: 'p-name' }, pName(s.partnerId))
  },
  { title: '周期', key: 'period', width: 90 },
  { title: 'SKU', key: 'sku', width: 150 },
  { title: '产品', key: 'product', minWidth: 140 },
  { title: '数量', key: 'qty', width: 90, render: s => h('span', { class: 'num' }, String(s.qty)) },
  {
    title: '库龄(天)',
    key: 'agedDays',
    width: 110,
    sorter: (a, b) => a.agedDays - b.agedDays,
    render: s => h('span', { class: agedClass(s) }, String(s.agedDays))
  },
  {
    title: '库存金额(万)',
    key: 'value',
    width: 120,
    sorter: (a, b) => a.value - b.value,
    render: s => h('span', { class: 'num' }, s.value.toFixed(1))
  },
  { title: '渠道层级', key: 'channelLevel', width: 110 },
  {
    title: '风险提示',
    key: 'risk',
    minWidth: 160,
    render: s => {
      if (s.agedDays > AGED_STALE) {
        return h(
          NTooltip,
          { placement: 'top' },
          {
            trigger: () => h(NTag, { size: 'small', type: 'error', bordered: false }, () => '滞销·防压货'),
            default: () =>
              `库龄 ${s.agedDays} 天（>${AGED_STALE} 天）：库存视为滞销，返利按 sell-through 计提，不因压货产生收益`
          }
        );
      }
      if (s.agedDays >= AGED_WARN) {
        return h(
          NTooltip,
          { placement: 'top' },
          {
            trigger: () => h(NTag, { size: 'small', type: 'warning', bordered: false }, () => '库龄偏高'),
            default: () => `库龄 ${s.agedDays} 天（${AGED_WARN}–${AGED_STALE} 天）：临近滞销线，需关注出货`
          }
        );
      }
      return h('span', { class: 'num muted' }, '正常');
    }
  }
];
</script>

<template>
  <PvPage
    title="渠道库存与 POS 导入"
    desc="库存快照 + 压货/周转分析 + POS 动销导入。返利按 sell-through 计提可防压货；未导入动销数据不计提、不得回退 sell-in。"
  >
    <!-- 20261226-chenweihua：渠道库存快照的检索条提到页头行，与标题同排，下方区块只留标题与表格 -->
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索伙伴 / SKU / 产品"
        :filters="[{ key: 'level', label: '渠道层级', options: channelLevels }]"
        :values="searchValues"
        @update:keyword="onKeyword"
        @filter="onFilter"
        @reset="onReset"
      >
        <template #actions>
          <span class="hint">点击表头「库龄(天)」可排序；库龄 &gt; 90 天标红（滞销·防压货），60–90 天标黄。</span>
        </template>
      </PvSearchBar>
    </template>

    <NGrid cols="1 s:2 m:3 l:5" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          :clickable="c.key === 'pending'"
          :active="c.key === 'pending' && posOnlyPending"
          @click="onStatClick(c.key)"
        />
      </NGi>
    </NGrid>

    <p class="scope-note">
      动销率仅统计已导入 POS 动销数据的 {{ posPartnerIds.size }} 家伙伴（分子分母同口径）； 其余
      {{ db.partners.length - posPartnerIds.size }} 家伙伴未导入动销数据，不计入分母 ——
      缺数据不等于压货，明细见下方压货分析表。
    </p>

    <div class="block">
      <div class="p-head">渠道库存快照</div>
      <NDataTable
        :ref="setTable"
        size="small"
        :bordered="false"
        striped
        :columns="stockColumns"
        :data="filteredStocks"
        :row-key="(s: StockSnapshot) => s.id"
        :pagination="pagination"
        :max-height="420"
      />
    </div>

    <PvStockTurnover />
    <PvPosImportPanel :only-pending="posOnlyPending" @clear-filter="posOnlyPending = false" />
  </PvPage>
</template>

<style scoped>
.block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.p-head {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.hint {
  overflow: hidden;
  max-width: 460px;
  font-size: 12px;
  color: var(--pv-faint);
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* 指标口径说明：让读者知道动销率只统计哪批伙伴，避免把「没导数据」读成压货 */
.scope-note {
  margin: 0;
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
  background: var(--pv-primary-softer);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
:deep(.p-name) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.num) {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
:deep(.num.aged-stale) {
  font-weight: 700;
  color: var(--pv-error);
}
:deep(.num.aged-warn) {
  font-weight: 600;
  color: var(--pv-warning);
}
:deep(.num.muted) {
  font-size: 12px;
  color: var(--pv-faint);
}
</style>

<script setup lang="ts">
// 20261115-mavis：采购门户内部作业台 · 开标与唱标（待开标标段、唱标开标、开标记录留痕）。
// 依赖：demo/procurement（标段/投标/开标动作与字典）、demo/identity（角色权限）。
// 被依赖：路由 /partner/procurement/openings。
// 约束：状态推进只走 openLot 动作，页面不直接改 pdb 字段；状态值一律经字典映射中文；
//       颜色只用 --pv-* 变量，字号只用 11/12/13/14/16。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import PvPage from '@/views/partner/components/PvPage.vue';
import PvSearchBar from '@/views/partner/components/PvSearchBar.vue';
import PvStatCard from '@/views/partner/components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '@/views/partner/components/useFitPageSize';
import {
  bidStatusLabel,
  bidsOf,
  openLot,
  pdb,
  projectOf,
  projectStatusLabel,
  supplierName
} from '@/views/partner/demo/procurement';
import type { Bid, OpeningRecord, TenderLot } from '@/views/partner/demo/procurement';
import { can, currentIdentity } from '@/views/partner/demo/identity';
import type { PvStatItem } from '@/views/partner/demo/theme';

defineOptions({ name: 'PqOpenings' });

/** 开标状态：待开标 / 已开标 / 已流标（流标口径取项目状态字典） */
type OpeningState = 'pending' | 'opened' | 'failed';

const OPENING_STATE_LABEL: Record<OpeningState, string> = {
  pending: '待开标',
  opened: '已开标',
  failed: projectStatusLabel.failed
};

/** 进入开标环节的标段状态 */
const OPENABLE_STATES = ['bidding', 'opening', 'evaluating', 'awarding', 'publicity', 'awarded', 'closed', 'failed'];

interface OpeningRow {
  lotId: string;
  lotNo: string;
  lotTitle: string;
  projectName: string;
  bidDeadline: string;
  openedAt: string;
  bidCount: number;
  validBidCount: number;
  state: OpeningState;
  opening?: OpeningRecord;
}

function fmtTime(iso?: string): string {
  if (!iso) return '—';
  return iso.replace('T', ' ').slice(0, 16);
}

function stateOf(lot: TenderLot, opening: OpeningRecord | undefined): OpeningState {
  if (opening) return 'opened';
  if (lot.status === 'failed') return 'failed';
  return 'pending';
}

function validBidCount(bids: Bid[]): number {
  return bids.filter(b => b.status === 'submitted' || b.status === 'opened').length;
}

const allRows = computed<OpeningRow[]>(() =>
  pdb.lots
    .filter(lot => OPENABLE_STATES.includes(lot.status))
    .map(lot => {
      const opening = pdb.openings.find(o => o.lotId === lot.id);
      const bids = bidsOf(lot.id);
      const project = projectOf(lot.projectId);
      return {
        lotId: lot.id,
        lotNo: lot.lotNo,
        lotTitle: lot.title,
        projectName: project ? project.name : '—',
        bidDeadline: lot.bidDeadline,
        openedAt: opening ? opening.openedAt : '',
        bidCount: bids.length,
        validBidCount: validBidCount(bids),
        state: stateOf(lot, opening)
      };
    })
);

// 筛选
const keyword = ref('');
const stateFilter = ref<string | null>(null);
const projectFilter = ref<string | null>(null);
const searchValues = ref<Record<string, string | null>>({ state: null, project: null });

const stateOptions = [
  { label: '待开标', value: 'pending' },
  { label: '已开标', value: 'opened' },
  { label: '已流标', value: 'failed' }
];
const projectOptions = computed(() => {
  const names = new Map<string, string>();
  allRows.value.forEach(r => names.set(r.projectName, r.projectName));
  return Array.from(names.values()).map(name => ({ label: name, value: name }));
});
const filterDefs = [
  { key: 'state', label: '开标状态', options: stateOptions },
  { key: 'project', label: '关联项目', options: projectOptions.value }
];

function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'state') stateFilter.value = value;
  if (key === 'project') projectFilter.value = value;
}

function onReset(): void {
  keyword.value = '';
  stateFilter.value = null;
  projectFilter.value = null;
  searchValues.value = { state: null, project: null };
}

const filtered = computed<OpeningRow[]>(() => {
  const k = keyword.value.trim().toLowerCase();
  return allRows.value.filter(row => {
    if (stateFilter.value && row.state !== stateFilter.value) return false;
    if (projectFilter.value && row.projectName !== projectFilter.value) return false;
    if (!k) return true;
    return (
      row.lotNo.toLowerCase().includes(k) ||
      row.lotTitle.toLowerCase().includes(k) ||
      row.projectName.toLowerCase().includes(k)
    );
  });
});

// 指标卡
const statCards = computed<PvStatItem[]>(() => {
  const rows = allRows.value;
  return [
    {
      key: 'pending',
      label: '待开标标段',
      value: rows.filter(r => r.state === 'pending').length,
      icon: 'mdi:calendar-clock-outline',
      tone: 'warning'
    },
    {
      key: 'opened',
      label: '已开标标段',
      value: rows.filter(r => r.state === 'opened').length,
      icon: 'mdi:seal',
      tone: 'success'
    },
    {
      key: 'bids',
      label: '有效投标份数',
      value: rows.reduce((sum, r) => sum + r.validBidCount, 0),
      icon: 'mdi:file-document-multiple-outline',
      tone: 'primary'
    },
    {
      key: 'failed',
      label: '流标数',
      value: rows.filter(r => r.state === 'failed').length,
      icon: 'mdi:close-octagon-outline',
      tone: 'danger'
    }
  ];
});

// 动作
const canOpen = computed(() => can(currentIdentity.value, 'publish'));
const recordTarget = ref<OpeningRow | null>(null);
const showRecord = ref(false);

function doOpen(row: OpeningRow): void {
  try {
    openLot(row.lotId, { actor: '开标人' });
    recordTarget.value = allRows.value.find(r => r.lotId === row.lotId) ?? row;
    showRecord.value = true;
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

function openRecord(row: OpeningRow): void {
  recordTarget.value = row;
  showRecord.value = true;
}

function stateTagType(state: OpeningState): 'default' | 'success' | 'warning' | 'error' {
  if (state === 'opened') return 'success';
  if (state === 'failed') return 'error';
  return 'warning';
}

function renderActions(row: OpeningRow) {
  const btns = [];
  if (row.state === 'pending' && canOpen.value) {
    btns.push(
      h(
        NButton,
        { size: 'tiny', type: 'primary', tertiary: true, onClick: () => doOpen(row) },
        { default: () => '唱标开标' }
      )
    );
  }
  btns.push(
    h(NButton, { size: 'tiny', tertiary: true, onClick: () => openRecord(row) }, { default: () => '开标记录' })
  );
  return h('div', { class: 'row-actions' }, btns);
}

const columns: DataTableColumns<OpeningRow> = [
  {
    title: '标段',
    key: 'lotNo',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: row => h('div', [h('div', { class: 't-sub' }, row.lotNo), h('div', row.lotTitle)])
  },
  { title: '关联项目', key: 'projectName', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '投标截止', key: 'bidDeadline', width: 140, render: row => fmtTime(row.bidDeadline) },
  { title: '开标时间', key: 'openedAt', width: 140, render: row => fmtTime(row.openedAt) },
  { title: '投标份数', key: 'bidCount', width: 100, render: row => `${row.bidCount} 份` },
  {
    title: '开标状态',
    key: 'state',
    width: 100,
    render: row =>
      h(NTag, { size: 'small', type: stateTagType(row.state), bordered: false }, () => OPENING_STATE_LABEL[row.state])
  },
  { title: '操作', key: 'actions', width: 150, fixed: 'right', render: renderActions }
];

// 开标记录（唱标明细）
interface RecordRow {
  supplier: string;
  sealState: string;
  quote: number;
  confirm: string;
  at: string;
}

const recordRows = computed<RecordRow[]>(() => {
  const row = recordTarget.value;
  if (!row) return [];
  const opening = pdb.openings.find(o => o.lotId === row.lotId);
  return bidsOf(row.lotId).map(bid => {
    const name = supplierName(bid.supplierId);
    const rec = opening ? opening.records.find(r => r.supplierName === name) : undefined;
    return {
      supplier: name,
      sealState: bidStatusLabel[bid.status],
      quote: bid.quoteAmount,
      confirm: rec ? '已唱标确认' : '未唱标',
      at: rec ? rec.at : ''
    };
  });
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableARaw, pagination: paginationA } = useFitPageSize({
  fallback: 10,
  count: () => filtered.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableA = (el: Element | ComponentPublicInstance | null): void => {
  setTableARaw(el as unknown as Parameters<typeof setTableARaw>[0]);
};
const { setTable: setTableBRaw, pagination: paginationB } = useFitPageSize({
  fallback: 10,
  count: () => recordRows.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableB = (el: Element | ComponentPublicInstance | null): void => {
  setTableBRaw(el as unknown as Parameters<typeof setTableBRaw>[0]);
};

const disqualified = computed(() => {
  const row = recordTarget.value;
  if (!row) return [];
  const opening = pdb.openings.find(o => o.lotId === row.lotId);
  return opening ? opening.disqualified : [];
});

const recordColumns: DataTableColumns<RecordRow> = [
  { title: '投标人', key: 'supplier', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '报价密封状态', key: 'sealState', width: 120 },
  { title: '报价（万元）', key: 'quote', width: 110, render: row => row.quote.toFixed(2) },
  {
    title: '报价确认结果',
    key: 'confirm',
    width: 120,
    render: row =>
      h(
        NTag,
        { size: 'small', type: row.confirm === '已唱标确认' ? 'success' : 'default', bordered: false },
        () => row.confirm
      )
  },
  { title: '唱标时间', key: 'at', width: 140, render: row => fmtTime(row.at) }
];
</script>

<template>
  <PvPage title="开标与唱标" desc="逐标段唱标开标：开启时间与主持人留痕，生成不可篡改的唱标记录，废标逐项登记理由。">
    <template #nav>
      <PvSearchBar
        placeholder="搜索标段号 / 标段名称 / 关联项目"
        :keyword="keyword"
        :filters="filterDefs"
        :values="searchValues"
        keyword-width="240px"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>
    <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard :label="c.label" :value="c.value" :icon="c.icon" :tone="c.tone" />
      </NGi>
    </NGrid>

    <NDataTable
      :ref="setTableA"
      :columns="columns"
      :data="filtered"
      :row-key="(r: OpeningRow) => r.lotId"
      :pagination="paginationA"
      :scroll-x="1100"
      :bordered="false"
      size="small"
      :max-height="560"
    />

    <NDrawer :show="showRecord" :width="620" title="开标记录" @update:show="(v: boolean) => (showRecord = v)">
      <NDescriptions v-if="recordTarget" :column="1" label-placement="left" bordered size="small">
        <NDescriptionsItem label="标段">{{ recordTarget.lotNo }} · {{ recordTarget.lotTitle }}</NDescriptionsItem>
        <NDescriptionsItem label="关联项目">{{ recordTarget.projectName }}</NDescriptionsItem>
        <NDescriptionsItem label="投标截止">{{ fmtTime(recordTarget.bidDeadline) }}</NDescriptionsItem>
        <NDescriptionsItem label="开标时间">{{ fmtTime(recordTarget.openedAt) }}</NDescriptionsItem>
        <NDescriptionsItem label="投标份数">{{ recordTarget.bidCount }} 份</NDescriptionsItem>
      </NDescriptions>

      <div class="sec-title">唱标明细</div>
      <NDataTable
        :ref="setTableB"
        :columns="recordColumns"
        :data="recordRows"
        :row-key="(r: RecordRow) => r.supplier"
        :bordered="false"
        size="small"
        :max-height="560"
        :pagination="paginationB"
      />

      <template v-if="disqualified.length">
        <div class="sec-title">废标登记</div>
        <NSpace vertical :size="8">
          <NTag v-for="d in disqualified" :key="d.supplierName" type="warning" size="small" :bordered="false">
            {{ d.supplierName }}：{{ d.reason }}
          </NTag>
        </NSpace>
      </template>

      <NEmpty v-if="!recordRows.length" description="该标段尚无唱标记录，开标后生成" class="record-empty" />
    </NDrawer>
  </PvPage>
</template>

<style scoped>
.t-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
.row-actions {
  display: flex;
  gap: 2px;
}
.sec-title {
  margin: 16px 0 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.record-empty {
  margin-top: 16px;
}
</style>

<script setup lang="ts">
// 20261114-chenweihua：终端门店与铺货面板——铺货率进度 + 静默识别 + 扩铺/闭店/恢复。
// 口径取数据层（coverageOf / isSilent / COVERAGE_WARN / SILENT_DAYS），写操作只走动作函数。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NProgress, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  COVERAGE_WARN,
  PRODUCT_LINES,
  SILENT_DAYS,
  type TerminalStore,
  cdb,
  closeStore,
  coverageOf,
  expandCoverage,
  isSilent,
  partnerName,
  reopenStore,
  silentDaysOf,
  storeStatusLabel,
  storeStatusTagType,
  storeTypeLabel
} from '../demo/channel';
import { useFitPageSize } from './useFitPageSize';
import PvHelpTip from './PvHelpTip.vue';

const keyword = ref('');
const partnerFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const locateId = ref('');

const partnerOptions = computed(() =>
  [...new Set(cdb.stores.map(s => s.partnerId))].map(id => ({ label: partnerName(id), value: id }))
);
const statusOptions = Object.entries(storeStatusLabel).map(([value, label]) => ({ label, value }));

const filteredStores = computed(() =>
  cdb.stores.filter(s => {
    if (partnerFilter.value && s.partnerId !== partnerFilter.value) return false;
    if (statusFilter.value && s.status !== statusFilter.value) return false;
    const k = keyword.value.trim().toLowerCase();
    if (!k) return true;
    return (
      s.storeNo.toLowerCase().includes(k) ||
      s.name.toLowerCase().includes(k) ||
      s.city.toLowerCase().includes(k) ||
      partnerName(s.partnerId).toLowerCase().includes(k)
    );
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({
  fallback: 10,
  count: () => filteredStores.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function covTone(ratio: number): 'success' | 'warning' | 'error' {
  if (ratio === 0) return 'error';
  if (ratio < COVERAGE_WARN) return 'warning';
  return 'success';
}

function tinyBtn(label: string, onClick: () => void, primary = false) {
  return h(
    NButton,
    { size: 'tiny', quaternary: !primary, type: primary ? 'primary' : 'default', onClick },
    { default: () => label }
  );
}

// 扩铺 / 闭店弹窗
const modalStyle = { width: '480px' };
const expandTarget = ref<TerminalStore | null>(null);
const expandLine = ref<string | null>(null);
const closeTarget = ref<TerminalStore | null>(null);
const closeReason = ref('');

const expandLineOptions = computed(() =>
  PRODUCT_LINES.filter(l => !expandTarget.value?.lines.includes(l)).map(l => ({ label: l, value: l }))
);

function openExpand(s: TerminalStore): void {
  expandTarget.value = s;
  expandLine.value = null;
}
async function submitExpand(): Promise<void> {
  if (!expandTarget.value) return;
  const ok = await expandCoverage(expandTarget.value.id, expandLine.value ?? '');
  if (ok) expandTarget.value = null;
}
function openClose(s: TerminalStore): void {
  closeTarget.value = s;
  closeReason.value = '';
}
async function submitClose(): Promise<void> {
  if (!closeTarget.value) return;
  const ok = await closeStore(closeTarget.value.id, closeReason.value);
  if (ok) closeTarget.value = null;
}

// 表格
const columns: DataTableColumns<TerminalStore> = [
  {
    title: '门店 / 城市',
    key: 'name',
    minWidth: 170,
    render: s =>
      h('div', { class: locateId.value === s.id ? 'p-name located' : 'p-name' }, [
        h('div', `${s.storeNo} ${s.name}`),
        h('div', { class: 'p-sub' }, s.city)
      ])
  },
  { title: '伙伴', key: 'partnerId', width: 110, render: s => partnerName(s.partnerId) },
  { title: '区域', key: 'region', width: 80 },
  { title: '类型', key: 'type', width: 90, render: s => storeTypeLabel[s.type] },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: s =>
      h('div', { class: 'status-cell' }, [
        h(
          NTag,
          { size: 'small', type: storeStatusTagType[s.status], bordered: false },
          () => storeStatusLabel[s.status]
        ),
        s.closeReason ? h('div', { class: 'p-sub' }, s.closeReason) : null
      ])
  },
  {
    title: '铺货率（已铺/目标 SKU）',
    key: 'coverage',
    width: 190,
    render: s => {
      const ratio = coverageOf(s);
      return h('div', { class: 'cov-cell' }, [
        h(NProgress, {
          type: 'line',
          percentage: Math.round(ratio * 100),
          status: covTone(ratio),
          showIndicator: false
        }),
        h(
          'span',
          { class: `cov-num ${covTone(ratio)}` },
          `${s.coveredSkus}/${s.targetSkus}（${(ratio * 100).toFixed(0)}%）`
        )
      ]);
    }
  },
  { title: '已铺产品线', key: 'lines', minWidth: 150, render: s => s.lines.join(' / ') || '无' },
  {
    title: '最近动销',
    key: 'lastOrderAt',
    width: 150,
    render: s => {
      const silent = isSilent(s);
      return h('div', { class: 'status-cell' }, [
        h('span', { class: 'num' }, s.lastOrderAt),
        silent ? h(NTag, { size: 'small', type: 'error', bordered: false }, () => `静默 ${silentDaysOf(s)} 天`) : null
      ]);
    }
  },
  {
    title: '操作',
    key: 'op',
    width: 170,
    render: s =>
      h('div', { class: 'ops' }, [
        s.status !== 'closed' ? tinyBtn('扩铺', () => openExpand(s)) : null,
        s.status === 'active' ? tinyBtn('闭店', () => openClose(s)) : null,
        s.status !== 'active' ? tinyBtn('恢复营业', () => reopenStore(s.id), true) : null
      ])
  }
];

// 页面 Alert / 指标卡联动：定位到具体门店（清筛选按编号搜索，保证落在第一页）
function locate(storeId: string): void {
  const s = cdb.stores.find(x => x.id === storeId);
  if (!s) return;
  locateId.value = storeId;
  keyword.value = s.storeNo;
  partnerFilter.value = null;
  statusFilter.value = null;
}
function focusPartner(pid: string): void {
  partnerFilter.value = pid;
  keyword.value = '';
  locateId.value = '';
}
defineExpose({ locate, focusPartner });
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明收进标题后的问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">终端门店与铺货（{{ filteredStores.length }} / {{ cdb.stores.length }} 家）</h3>
      <PvHelpTip>
        门店铺货率 = 已铺 SKU / 目标 SKU；低于 {{ COVERAGE_WARN * 100 }}% 预警、零铺货标红。静默门店 = 营业中且超过
        {{ SILENT_DAYS }} 天无 sell-out 订单。扩铺按「新增一条产品线 + 4 个
        SKU」推进；闭店必填原因，闭店后新订单入口拦截。
      </PvHelpTip>
    </div>
    <div class="toolbar">
      <NInput
        :value="keyword"
        placeholder="搜索门店编号 / 名称 / 城市 / 伙伴"
        clearable
        class="kw"
        @update:value="
          (v: string) => {
            keyword = v;
            locateId = '';
          }
        "
      />
      <NSelect
        :value="partnerFilter"
        :options="partnerOptions"
        placeholder="伙伴"
        clearable
        filterable
        class="sel"
        @update:value="(v: string | null) => (partnerFilter = v)"
      />
      <NSelect
        :value="statusFilter"
        :options="statusOptions"
        placeholder="状态"
        clearable
        class="sel"
        @update:value="(v: string | null) => (statusFilter = v)"
      />
    </div>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="filteredStores"
      :row-key="(s: TerminalStore) => s.id"
      :pagination="pagination"
      :scroll-x="1350"
      :max-height="460"
    />

    <NModal
      :show="!!expandTarget"
      preset="card"
      title="扩铺：新增产品线"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) expandTarget = null;
        }
      "
    >
      <template v-if="expandTarget">
        <p class="modal-info">
          {{ expandTarget.storeNo }} {{ expandTarget.name }}（{{ partnerName(expandTarget.partnerId) }}）
          <br />
          已铺：{{ expandTarget.lines.join(' / ') || '无' }}；当前铺货 {{ expandTarget.coveredSkus }}/{{
            expandTarget.targetSkus
          }}
          个 SKU。新增一条产品线按 +4 个 SKU 计（不超过目标）。
        </p>
        <NSelect
          :value="expandLine"
          :options="expandLineOptions"
          placeholder="选择要铺货的产品线"
          @update:value="(v: string | null) => (expandLine = v)"
        />
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="expandTarget = null">取消</NButton>
          <NButton type="primary" @click="submitExpand">确定扩铺</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="!!closeTarget"
      preset="card"
      title="闭店"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) closeTarget = null;
        }
      "
    >
      <template v-if="closeTarget">
        <p class="modal-info">
          {{ closeTarget.storeNo }} {{ closeTarget.name }}（{{ partnerName(closeTarget.partnerId) }}）。
          闭店后该门店不能再下 sell-out 订单，历史订单保留留痕；可随时「恢复营业」。
        </p>
        <NInput
          :value="closeReason"
          type="textarea"
          placeholder="闭店原因（必填，渠道结构要能追溯）"
          :rows="3"
          @update:value="(v: string) => (closeReason = v)"
        />
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="closeTarget = null">取消</NButton>
          <NButton type="error" @click="submitClose">确定闭店</NButton>
        </NSpace>
      </template>
    </NModal>
  </section>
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
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}
.kw {
  width: 280px;
}
.sel {
  width: 180px;
}
.modal-info {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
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
:deep(.status-cell) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: flex-start;
}
:deep(.cov-cell) {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
:deep(.cov-num) {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
:deep(.cov-num.warning) {
  color: var(--pv-warning);
}
:deep(.cov-num.error) {
  color: var(--pv-error);
  font-weight: 600;
}
:deep(.ops) {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
}
</style>

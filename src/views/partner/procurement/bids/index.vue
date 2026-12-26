<script setup lang="ts">
// 20261115-mavis：投标与标书管理作业台（列表筛选 / 标书详情 / 撤回二次确认）。
// 依赖：demo/procurement（数据与动作）、demo/identity（权限）。被依赖：/partner/procurement/bids。
// 约束：状态推进只走 withdrawBid；撤回必须二次确认；状态一律经 bidStatusLabel 映射中文；颜色只用 --pv-*；
//       动作失败提示由数据层 fail() 统一推送，页面 catch 只兜异常不重复提示。
import { type ComponentPublicInstance, type VNode, computed, h, reactive, ref, watch } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { bidStatusLabel, lotOf, pdb, supplierName, withdrawBid } from '../../demo/procurement';
import type { Bid, BidStatus } from '../../demo/procurement';
import { can, currentIdentity } from '../../demo/identity';
import PvPage from '../../components/PvPage.vue';
import PvSearchBar from '../../components/PvSearchBar.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';

defineOptions({ name: 'PqBids' });

interface FilterOption {
  label: string;
  value: string;
}

interface FilterDef {
  key: string;
  label: string;
  options: FilterOption[];
}

const keyword = ref('');
const filterValues = ref<Record<string, string | null>>({ status: null });

const filters: FilterDef[] = [
  {
    key: 'status',
    label: '投标状态',
    options: Object.entries(bidStatusLabel).map(([value, label]) => ({ label, value }))
  }
];

const canView = computed(() => can(currentIdentity.value, 'viewBid'));
const canWithdraw = computed(() => can(currentIdentity.value, 'submitBid'));

function fmtTime(value?: string): string {
  if (!value) return '—';
  return value.slice(0, 16).replace('T', ' ');
}

function money(value: number): string {
  return `${value.toFixed(2)} 万元`;
}

function lotTitle(bid: Bid): string {
  const lot = lotOf(bid.lotId);
  return lot ? `${lot.lotNo} ${lot.title}` : bid.lotId;
}

function statusTagType(status: BidStatus): 'default' | 'success' | 'warning' | 'error' {
  if (status === 'opened') return 'success';
  if (status === 'submitted') return 'warning';
  if (status === 'rejected' || status === 'disqualified') return 'error';
  if (status === 'withdrawn') return 'default';
  return 'default';
}

/** 解密与开标状态：未加密 / 已加密未解密 / 已解密开标 */
function decryptLabel(bid: Bid): string {
  if (bid.status === 'opened') return '已解密并开标';
  if (bid.status === 'encrypted' || bid.status === 'submitted') return '已加密，未解密';
  if (bid.status === 'draft') return '未加密';
  return '无加密记录';
}

const rows = computed<Bid[]>(() => {
  const kw = keyword.value.trim();
  const status = filterValues.value.status;
  return pdb.bids.filter(b => {
    if (status && b.status !== status) return false;
    if (!kw) return true;
    const haystack = `${b.id}${lotTitle(b)}${supplierName(b.supplierId)}`;
    return haystack.includes(kw);
  });
});

/** 20261226-chenweihua：表格分页（每页 10 条）；筛选条件变化回到第 1 页，避免停在空页 */
const pagination = reactive({ page: 1, pageSize: 10 });
watch(
  [keyword, filterValues],
  () => {
    pagination.page = 1;
  },
  { deep: true }
);
// 20261226-chenweihua：每页条数按表格可用高度现算（兜底 10 条），写回 pagination.pageSize
const { setTable: setTableRaw } = useFitPageSize({ fallback: 10, count: () => rows.value.length, pagination });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

/** 标书详情弹窗 */
const detailOpen = ref(false);
const detailTarget = ref<Bid | null>(null);
const detailModalStyle = { width: '640px' };

function openDetail(bid: Bid): void {
  detailTarget.value = bid;
  detailOpen.value = true;
}

function onDetailShow(show: boolean): void {
  detailOpen.value = show;
}

/** 撤回二次确认 */
const withdrawOpen = ref(false);
const withdrawTarget = ref<Bid | null>(null);
const withdrawModalStyle = { width: '480px' };

function openWithdraw(bid: Bid): void {
  withdrawTarget.value = bid;
  withdrawOpen.value = true;
}

function onWithdrawShow(show: boolean): void {
  withdrawOpen.value = show;
}

function confirmWithdraw(): void {
  const bid = withdrawTarget.value;
  if (!bid) return;
  try {
    withdrawBid(bid.id, { actor: '供应商' });
    withdrawOpen.value = false;
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

function rowKey(bid: Bid): string {
  return bid.id;
}

function onFilter(key: string, value: string | null): void {
  filterValues.value[key] = value;
}

function onReset(): void {
  keyword.value = '';
  filterValues.value = { status: null };
}

const columns = computed<DataTableColumns<Bid>>(() => [
  { title: '投标编号', key: 'id', minWidth: 132, ellipsis: { tooltip: true } },
  { title: '标段', key: 'lot', minWidth: 132, ellipsis: { tooltip: true }, render: row => lotTitle(row) },
  {
    title: '供应商',
    key: 'supplier',
    minWidth: 132,
    ellipsis: { tooltip: true },
    render: row => supplierName(row.supplierId)
  },
  { title: '投标报价', key: 'quoteAmount', minWidth: 132, render: row => money(row.quoteAmount) },
  { title: '递交时间', key: 'submittedAt', minWidth: 132, render: row => fmtTime(row.submittedAt) },
  {
    title: '状态',
    key: 'status',
    minWidth: 132,
    render: row =>
      h(NTag, { size: 'small', type: statusTagType(row.status), bordered: false }, () => bidStatusLabel[row.status])
  },
  {
    title: '操作',
    key: 'actions',
    minWidth: 132,
    fixed: 'right',
    render: row => {
      const buttons: VNode[] = [];
      if (canView.value) {
        buttons.push(h(NButton, { size: 'small', tertiary: true, onClick: () => openDetail(row) }, () => '标书详情'));
      }
      if (canWithdraw.value && (row.status === 'encrypted' || row.status === 'submitted')) {
        buttons.push(
          h(NButton, { size: 'small', type: 'error', tertiary: true, onClick: () => openWithdraw(row) }, () => '撤回')
        );
      }
      return h('div', { class: 'pq-row-actions' }, buttons);
    }
  }
]);
</script>

<template>
  <PvPage title="投标与标书管理" desc="投标文件递交状态、标书内容查阅与投标撤回">
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        :filters="filters"
        :values="filterValues"
        placeholder="搜索投标编号 / 标段 / 供应商"
        @update:keyword="keyword = $event"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>

    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="rows"
      :row-key="rowKey"
      :bordered="false"
      size="small"
      :max-height="560"
      :pagination="pagination"
    >
      <template #empty>
        <NEmpty description="没有符合条件的投标记录" />
      </template>
    </NDataTable>

    <NModal :show="detailOpen" preset="card" title="标书详情" :style="detailModalStyle" @update:show="onDetailShow">
      <div v-if="detailTarget" class="pq-detail">
        <NDescriptions :column="2" size="small" label-placement="left">
          <NDescriptionsItem label="投标编号">{{ detailTarget.id }}</NDescriptionsItem>
          <NDescriptionsItem label="标段">{{ lotTitle(detailTarget) }}</NDescriptionsItem>
          <NDescriptionsItem label="供应商">{{ supplierName(detailTarget.supplierId) }}</NDescriptionsItem>
          <NDescriptionsItem label="投标报价">{{ money(detailTarget.quoteAmount) }}</NDescriptionsItem>
          <NDescriptionsItem label="文件版本">第 {{ detailTarget.version }} 版</NDescriptionsItem>
          <NDescriptionsItem label="当前状态">{{ bidStatusLabel[detailTarget.status] }}</NDescriptionsItem>
          <NDescriptionsItem label="加密时间">{{ fmtTime(detailTarget.encryptedAt) }}</NDescriptionsItem>
          <NDescriptionsItem label="递交时间">{{ fmtTime(detailTarget.submittedAt) }}</NDescriptionsItem>
          <NDescriptionsItem label="解密与开标">{{ decryptLabel(detailTarget) }}</NDescriptionsItem>
          <NDescriptionsItem label="拒收原因">{{ detailTarget.rejectReason || '无' }}</NDescriptionsItem>
        </NDescriptions>

        <div class="pq-section-title">标书文件</div>
        <div class="pq-att-list">
          <div class="pq-att">
            <SvgIcon icon="mdi:file-document-outline" />
            <span class="pq-att-name">技术标：{{ detailTarget.techFile }}</span>
          </div>
          <div class="pq-att">
            <SvgIcon icon="mdi:file-certificate-outline" />
            <span class="pq-att-name">商务标：{{ detailTarget.bizFile }}</span>
          </div>
        </div>

        <div class="pq-section-title">澄清与补正</div>
        <div v-if="detailTarget.clarifications.length" class="pq-att-list">
          <div v-for="c in detailTarget.clarifications" :key="`${c.round}-${c.at}`" class="pq-att pq-clar">
            <span class="pq-clar-round">第 {{ c.round }} 轮</span>
            <span class="pq-att-name">{{ c.question }}</span>
            <span class="pq-clar-answer">{{ c.answer || '待答复' }}</span>
          </div>
        </div>
        <NEmpty v-else description="该标书暂无澄清记录" size="small" />
      </div>
    </NModal>

    <NModal
      :show="withdrawOpen"
      preset="card"
      title="撤回投标"
      :style="withdrawModalStyle"
      :mask-closable="false"
      @update:show="onWithdrawShow"
    >
      <p class="pq-confirm-text">
        撤回后该投标不再参与评标，仅在投标截止前可撤回。确认撤回「{{ withdrawTarget ? withdrawTarget.id : '' }}」？
      </p>
      <div class="pq-modal-footer">
        <NButton @click="withdrawOpen = false">取消</NButton>
        <NButton type="error" @click="confirmWithdraw">确认撤回</NButton>
      </div>
    </NModal>
  </PvPage>
</template>

<style scoped>
.pq-row-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.pq-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pq-section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}

.pq-confirm-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--pv-text-2);
}

.pq-modal-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 16px;
}

.pq-att-list {
  display: flex;
  flex-direction: column;
}

.pq-att {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 10px 4px;
  font-size: 13px;
  color: var(--pv-text-2);
  border-bottom: 1px solid var(--pv-border-soft);
}

.pq-att-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pq-clar {
  align-items: flex-start;
}

.pq-clar-round {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-faint);
}

.pq-clar-answer {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-muted);
}
</style>

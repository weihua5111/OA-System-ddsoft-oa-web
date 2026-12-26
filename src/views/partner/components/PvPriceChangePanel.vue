<script setup lang="ts">
// 20261114-chenweihua：价格变更审批面板——变更台账 + 审批弹窗（意见必填，通过才回写价盘）。
// 依赖：demo/pricebook（pdb / reviewPriceChange / 字典）。被依赖：pricebook.vue。
// 约束：审批动作只走数据层 reviewPriceChange；本组件不直接改价盘对象，驳回不回写。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  type PriceChange,
  type PriceItem,
  changeFieldLabel,
  changeStatusLabel,
  pdb,
  reviewPriceChange
} from '../demo/pricebook';
import { useFitPageSize } from './useFitPageSize';
import PvHelpTip from './PvHelpTip.vue';

const props = defineProps<{ prices: PriceItem[] }>();

const statusTagType: Record<PriceChange['status'], 'warning' | 'success' | 'error'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'error'
};

function skuOf(priceId: string): string {
  const p = props.prices.find(x => x.id === priceId);
  return p ? `${p.sku} ${p.product}` : priceId;
}

// 20261114-chenweihua：「只改期不改价」的促销变更要展示期变化，避免「80 → 80」这种看起来像 bug 的显示
function promoPeriods(c: PriceChange): { oldRange: string; newRange: string } | null {
  if (c.field !== 'promoPrice') return null;
  const oldRange = c.oldPromoStart && c.oldPromoEnd ? `${c.oldPromoStart} ~ ${c.oldPromoEnd}` : '无';
  const newRange = c.promoStart && c.promoEnd ? `${c.promoStart} ~ ${c.promoEnd}` : '无';
  return oldRange === newRange ? null : { oldRange, newRange };
}

function isPeriodOnly(c: PriceChange): boolean {
  return c.field === 'promoPrice' && c.oldValue === c.newValue && promoPeriods(c) !== null;
}

function priceLine(c: PriceChange): string {
  return isPeriodOnly(c)
    ? `促销价 ${c.newValue}（不变）`
    : `${changeFieldLabel[c.field]} ${c.oldValue} → ${c.newValue}`;
}

const reviewShow = ref(false);
const reviewing = ref<PriceChange | null>(null);
const opinion = ref('');
const approveMode = ref(true);

function openReview(c: PriceChange, approved: boolean): void {
  reviewing.value = c;
  approveMode.value = approved;
  opinion.value = '';
  reviewShow.value = true;
}

async function submitReview(): Promise<void> {
  if (!reviewing.value) return;
  const ok = await reviewPriceChange(reviewing.value.id, {
    approved: approveMode.value,
    approver: '采购总监·何静',
    opinion: opinion.value
  });
  if (ok) reviewShow.value = false;
}

const columns: DataTableColumns<PriceChange> = [
  { title: 'SKU', key: 'priceId', minWidth: 170, render: c => skuOf(c.priceId) },
  { title: '变更字段', key: 'field', width: 90, render: c => (isPeriodOnly(c) ? '促销期' : changeFieldLabel[c.field]) },
  {
    title: '旧值 → 新值',
    key: 'delta',
    width: 190,
    render: c => {
      const periods = promoPeriods(c);
      const lines = [isPeriodOnly(c) ? `促销价 ${c.newValue}（不变）` : `${c.oldValue} → ${c.newValue}`];
      if (periods) lines.push(`期 ${periods.oldRange}`, `→ ${periods.newRange}`);
      return h(
        'div',
        { class: 'num delta' },
        lines.map(t => h('div', t))
      );
    }
  },
  { title: '原因', key: 'reason', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '申请人 / 日期', key: 'applicant', width: 150, render: c => `${c.applicant} ${c.appliedAt}` },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: c =>
      h(NTag, { size: 'small', type: statusTagType[c.status], bordered: false }, () => changeStatusLabel[c.status])
  },
  {
    title: '审批留痕',
    key: 'trail',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: c => (c.approver ? `${c.approver} ${c.approvedAt}：${c.opinion}` : '—')
  },
  {
    title: '操作',
    key: 'op',
    width: 130,
    render: c =>
      c.status === 'pending'
        ? h('div', { class: 'ops' }, [
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'success', onClick: () => openReview(c, true) },
              () => '通过'
            ),
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'error', onClick: () => openReview(c, false) },
              () => '驳回'
            )
          ])
        : h('span', { class: 'muted' }, '已完结')
  }
];

const sorted = computed(() =>
  [...pdb.changes].sort((a, b) => {
    if (a.status === 'pending' && b.status !== 'pending') return -1;
    if (b.status === 'pending' && a.status !== 'pending') return 1;
    return b.appliedAt.localeCompare(a.appliedAt);
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 6 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 6, count: () => sorted.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};
const modalStyle = { width: '560px' };
const reviewPeriods = computed(() => (reviewing.value ? promoPeriods(reviewing.value) : null));
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明收进标题后的问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">价格变更审批（待审批 {{ sorted.filter(c => c.status === 'pending').length }} 单）</h3>
      <PvHelpTip>
        为什么变更必须审批：价格直接决定渠道利润与结算金额，绕过审批改价等于绕过定价依据；通过才回写价盘并升版本，驳回保持原状，每一步留人、留时间、留意见。
      </PvHelpTip>
    </div>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="sorted"
      :row-key="(c: PriceChange) => c.id"
      :pagination="pagination"
      :scroll-x="1140"
    />

    <NModal
      :show="reviewShow"
      preset="card"
      :title="approveMode ? '通过价格变更' : '驳回价格变更'"
      :style="modalStyle"
      @update:show="(v: boolean) => (reviewShow = v)"
    >
      <template v-if="reviewing">
        <p class="review-line">{{ skuOf(reviewing.priceId) }} ｜ {{ priceLine(reviewing) }}</p>
        <p v-if="reviewPeriods" class="review-line muted">
          促销期 {{ reviewPeriods.oldRange }} → {{ reviewPeriods.newRange }}
        </p>
        <p class="review-line muted">申请原因：{{ reviewing.reason }}</p>
        <NInput
          :value="opinion"
          type="textarea"
          :rows="3"
          placeholder="审批意见（必填，留痕用）"
          @update:value="(v: string) => (opinion = v)"
        />
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="reviewShow = false">取消</NButton>
          <NButton :type="approveMode ? 'success' : 'error'" @click="submitReview">
            {{ approveMode ? '确认通过并回写' : '确认驳回' }}
          </NButton>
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
.review-line {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--pv-text);
}
.muted {
  color: var(--pv-muted);
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.delta) {
  line-height: 1.5;
}
:deep(.ops) {
  display: flex;
  gap: 2px;
}
</style>

<script setup lang="ts">
// 20261114-chenweihua：门户产品目录与询价——目录复用价盘生效行，提货价=促销期内促销价否则渠道价；询价实时预检，接受报价即生成订单闭环。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { PriceItem } from '../demo/pricebook';
import {
  type PortalInquiry,
  acceptQuote,
  catalogCategories,
  catalogItems,
  checkInquiry,
  createInquiry,
  inquiriesOf,
  inquiryStatusLabel,
  inquiryStatusTagType,
  isPromoActive,
  isQuoteExpired,
  portalPriceOf,
  ptdb
} from '../demo/portal';
import { useFitPageSize } from './useFitPageSize';
import PvHelpTip from './PvHelpTip.vue';

const modalStyle = { width: '520px' };
const pid = computed(() => ptdb.partnerId);

// 产品目录
const keyword = ref('');
const categoryFilter = ref<string | null>(null);
const categoryOptions = computed(() => catalogCategories().map(c => ({ label: c, value: c })));
const filteredCatalog = computed(() =>
  catalogItems().filter(p => {
    if (categoryFilter.value && p.category !== categoryFilter.value) return false;
    const k = keyword.value.trim().toLowerCase();
    if (!k) return true;
    return p.sku.toLowerCase().includes(k) || p.product.toLowerCase().includes(k);
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableARaw, pagination: paginationA } = useFitPageSize({
  fallback: 8,
  count: () => filteredCatalog.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableA = (el: Element | ComponentPublicInstance | null): void => {
  setTableARaw(el as unknown as Parameters<typeof setTableARaw>[0]);
};

const catalogColumns: DataTableColumns<PriceItem> = [
  {
    title: '产品 / SKU',
    key: 'product',
    minWidth: 200,
    render: p =>
      h('div', { class: 'p-name' }, [h('div', p.product), h('div', { class: 'p-sub' }, `${p.sku} · ${p.category}`)])
  },
  { title: '标准价(元)', key: 'standardPrice', width: 100, render: p => h('span', { class: 'num' }, p.standardPrice) },
  { title: '渠道价(元)', key: 'channelPrice', width: 100, render: p => h('span', { class: 'num' }, p.channelPrice) },
  { title: '授权价(元)', key: 'authPrice', width: 100, render: p => h('span', { class: 'num' }, p.authPrice) },
  {
    title: '提货价(元)',
    key: 'pickup',
    width: 100,
    render: p => h('span', { class: 'num strong' }, portalPriceOf(p))
  },
  {
    title: '促销',
    key: 'promo',
    width: 150,
    render: p => {
      if (!isPromoActive(p)) return h('span', { class: 'muted' }, '—');
      return h('div', [
        h(NTag, { size: 'small', type: 'warning', bordered: false }, () => '促销中'),
        h('div', { class: 'p-sub' }, `${p.promoStart} ~ ${p.promoEnd}`)
      ]);
    }
  },
  {
    title: '操作',
    key: 'op',
    width: 80,
    render: p =>
      h(
        NButton,
        { size: 'tiny', type: 'primary', quaternary: true, onClick: () => openInquiry(p.sku) },
        { default: () => '询价' }
      )
  }
];

// 我的询价
const inqFilter = ref<string | null>(null);
const inqOptions = [
  ...Object.entries(inquiryStatusLabel).map(([value, label]) => ({ label, value })),
  { label: '报价已过期', value: 'expired' }
];
const filteredInquiries = computed(() =>
  inquiriesOf(pid.value).filter(x => {
    if (inqFilter.value === 'expired') return isQuoteExpired(x);
    if (inqFilter.value === 'quoted') return x.status === 'quoted' && !isQuoteExpired(x);
    if (inqFilter.value && x.status !== inqFilter.value) return false;
    return true;
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableBRaw, pagination: paginationB } = useFitPageSize({
  fallback: 8,
  count: () => filteredInquiries.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableB = (el: Element | ComponentPublicInstance | null): void => {
  setTableBRaw(el as unknown as Parameters<typeof setTableBRaw>[0]);
};

function inqStatusCell(x: PortalInquiry) {
  if (isQuoteExpired(x)) return h(NTag, { size: 'small', type: 'error', bordered: false }, () => '报价已过期');
  return h(
    NTag,
    { size: 'small', type: inquiryStatusTagType[x.status], bordered: false },
    () => inquiryStatusLabel[x.status]
  );
}
function inqActions(x: PortalInquiry) {
  if (x.status === 'quoted' && !isQuoteExpired(x)) {
    return h(
      NButton,
      { size: 'tiny', type: 'primary', quaternary: true, onClick: () => acceptQuote(x.id) },
      { default: () => '接受报价' }
    );
  }
  if (isQuoteExpired(x)) {
    return h(
      NButton,
      { size: 'tiny', type: 'warning', quaternary: true, onClick: () => openInquiry(x.sku) },
      { default: () => '重新询价' }
    );
  }
  return h('span', { class: 'muted' }, x.status === 'closed' ? '已闭环' : '等待报价');
}

const inquiryColumns: DataTableColumns<PortalInquiry> = [
  {
    title: '询价单',
    key: 'inqNo',
    minWidth: 150,
    render: x => h('div', { class: 'p-name' }, [h('div', x.inqNo), h('div', { class: 'p-sub' }, x.createdAt)])
  },
  {
    title: '产品',
    key: 'product',
    minWidth: 170,
    render: x => h('div', { class: 'p-name' }, [h('div', x.product), h('div', { class: 'p-sub' }, x.sku)])
  },
  { title: '数量', key: 'qty', width: 70, render: x => h('span', { class: 'num' }, x.qty) },
  { title: '目标价(元)', key: 'targetPrice', width: 95, render: x => h('span', { class: 'num' }, x.targetPrice) },
  { title: '状态', key: 'status', width: 100, render: x => inqStatusCell(x) },
  { title: '报价(元)', key: 'quotedPrice', width: 90, render: x => h('span', { class: 'num' }, x.quotedPrice ?? '—') },
  {
    title: '报价有效期至',
    key: 'quoteValidTo',
    width: 115,
    render: x => {
      if (!x.quoteValidTo) return h('span', { class: 'muted' }, '—');
      const cls = isQuoteExpired(x) ? 'num danger' : 'num';
      return h('span', { class: cls }, x.quoteValidTo);
    }
  },
  { title: '操作', key: 'op', width: 95, render: x => inqActions(x) }
];

// 询价弹窗（实时预检）
const inquiryShow = ref(false);
const form = reactive({ sku: '', qty: 100 as number | null, targetPrice: null as number | null, note: '' });
const skuOptions = computed(() => catalogItems().map(p => ({ label: `${p.sku} · ${p.product}`, value: p.sku })));
const selectedItem = computed(() => catalogItems().find(p => p.sku === form.sku) ?? null);
const issues = computed(() => checkInquiry({ sku: form.sku, qty: form.qty ?? 0, targetPrice: form.targetPrice ?? 0 }));
function openInquiry(sku?: string): void {
  inquiryShow.value = true;
  Object.assign(form, { sku: sku ?? '', qty: 100, targetPrice: null, note: '' });
}
async function submitInquiry(): Promise<void> {
  const ok = await createInquiry({
    sku: form.sku,
    qty: form.qty ?? 0,
    targetPrice: form.targetPrice ?? 0,
    note: form.note
  });
  if (ok) inquiryShow.value = false;
}
function showExpiredQuotes(): void {
  inqFilter.value = 'expired';
}
defineExpose({ openInquiry, showExpiredQuotes });
</script>

<template>
  <div class="portal-catalog">
    <section class="panel">
      <!-- 20261226-chenweihua：口径说明收进标题后的问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h3 class="p-title">产品目录（{{ filteredCatalog.length }} / {{ catalogItems().length }} 个生效 SKU）</h3>
        <PvHelpTip>
          目录与价盘同源，仅展示生效中的价格行；提货价 = 促销期内取促销价，否则取渠道价，标准价 / 授权价仅作展示参考。
          对目录价有异议可发起询价，平台报价后在下方接受。
        </PvHelpTip>
      </div>
      <div class="toolbar">
        <NInput
          :value="keyword"
          placeholder="搜索产品 / SKU"
          clearable
          class="kw"
          @update:value="(v: string) => (keyword = v)"
        />
        <NSelect
          :value="categoryFilter"
          :options="categoryOptions"
          placeholder="品类"
          clearable
          class="sel"
          @update:value="(v: string | null) => (categoryFilter = v)"
        />
        <NButton size="small" type="primary" @click="openInquiry()">＋ 发起询价</NButton>
      </div>
      <NDataTable
        :ref="setTableA"
        size="small"
        :bordered="false"
        striped
        :columns="catalogColumns"
        :data="filteredCatalog"
        :row-key="(p: PriceItem) => p.id"
        :pagination="paginationA"
        :scroll-x="820"
        :max-height="380"
      />
    </section>

    <section id="portal-inquiries" class="panel">
      <!-- 20261226-chenweihua：口径说明收进标题后的问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h3 class="p-title">我的询价（{{ filteredInquiries.length }} / {{ inquiriesOf(pid).length }} 单）</h3>
        <PvHelpTip>
          接受报价即按报价生成「待确认」订单并关闭询价，形成闭环；报价过有效期不可接受，需重新询价。
        </PvHelpTip>
      </div>
      <div class="toolbar">
        <NSelect
          :value="inqFilter"
          :options="inqOptions"
          placeholder="状态"
          clearable
          class="sel"
          @update:value="(v: string | null) => (inqFilter = v)"
        />
        <NButton size="small" quaternary type="warning" @click="showExpiredQuotes">只看报价过期</NButton>
      </div>
      <NDataTable
        :ref="setTableB"
        size="small"
        :bordered="false"
        striped
        :columns="inquiryColumns"
        :data="filteredInquiries"
        :row-key="(x: PortalInquiry) => x.id"
        :pagination="paginationB"
        :scroll-x="890"
        :max-height="380"
      />
    </section>

    <NModal
      :show="inquiryShow"
      preset="card"
      title="发起询价"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) inquiryShow = false;
        }
      "
    >
      <p class="modal-info">
        仅目录内生效中的 SKU 可询价；数量与目标价必须大于 0。
        <template v-if="selectedItem">当前提货价 {{ portalPriceOf(selectedItem) }} 元/件，可作为目标价参考。</template>
      </p>
      <NForm label-placement="left" label-width="92" size="small">
        <NFormItem label="产品">
          <NSelect
            :value="form.sku || null"
            :options="skuOptions"
            placeholder="选择目录内生效产品"
            filterable
            @update:value="(v: string | null) => (form.sku = v ?? '')"
          />
        </NFormItem>
        <NFormItem label="数量">
          <NInputNumber
            :value="form.qty"
            :min="1"
            class="num-input"
            @update:value="(v: number | null) => (form.qty = v)"
          />
        </NFormItem>
        <NFormItem label="目标价(元)">
          <NInputNumber
            :value="form.targetPrice"
            :min="0"
            class="num-input"
            placeholder="期望单价"
            @update:value="(v: number | null) => (form.targetPrice = v)"
          />
        </NFormItem>
        <NFormItem label="备注">
          <NInput
            :value="form.note"
            type="textarea"
            :rows="2"
            placeholder="选填，如交期 / 运费诉求"
            @update:value="(v: string) => (form.note = v)"
          />
        </NFormItem>
      </NForm>
      <NAlert v-if="issues.length" type="warning" title="询价实时预检" class="issue-alert">
        {{ issues.join('；') }}
      </NAlert>
      <NAlert v-else type="success" title="预检通过" class="issue-alert">可提交，等待平台报价。</NAlert>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="inquiryShow = false">取消</NButton>
          <NButton type="primary" @click="submitInquiry">提交询价</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.portal-catalog {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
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
  align-items: center;
  margin-bottom: 10px;
}
.kw {
  width: 240px;
}
.sel {
  width: 150px;
}
.modal-info {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
.num-input {
  width: 100%;
}
.issue-alert {
  margin-top: 4px;
}
:deep(.p-name) {
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.p-sub) {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.strong) {
  font-weight: 600;
  color: var(--pv-primary);
}
:deep(.danger) {
  color: var(--pv-error);
  font-weight: 600;
}
:deep(.muted) {
  color: var(--pv-faint);
}
</style>

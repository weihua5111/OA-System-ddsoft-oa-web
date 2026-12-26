<script setup lang="ts">
// 20261114-chenweihua：渠道订单面板——订单台账 + 越权标记 + 结清释放额度 + 新建订单入口（越权预检 + 入口拦截）。
// 依赖：demo/authorization（adb / checkOrder / orderViolations / placeChannelOrder / settleOrder / 字典）、demo/store（db）。
// 被依赖：authorization.vue。
// 约束：越权判定一律走 checkOrder / orderViolations；历史越权订单留痕不删除，新单在入口一律拦截。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  type ChannelOrder,
  PRODUCT_LINES,
  REGIONS,
  adb,
  authOf,
  checkOrder,
  orderViolations,
  partnerName,
  placeChannelOrder,
  settleOrder,
  settleStatusLabel
} from '../demo/authorization';
import { db } from '../demo/store';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

const filter = ref<'all' | 'violation' | 'open'>('all');

const filtered = computed(() =>
  adb.orders.filter(o => {
    if (filter.value === 'violation') return orderViolations(o).length > 0;
    if (filter.value === 'open') return o.settleStatus === 'open';
    return true;
  })
);
const violationCount = computed(() => adb.orders.filter(o => orderViolations(o).length > 0).length);

// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const columns: DataTableColumns<ChannelOrder> = [
  {
    title: '订单号 / 日期',
    key: 'orderNo',
    minWidth: 130,
    render: o => h('div', { class: 'p-name' }, [h('div', o.orderNo), h('div', { class: 'p-sub' }, o.orderDate)])
  },
  { title: '伙伴', key: 'partnerId', width: 110, render: o => partnerName(o.partnerId) },
  { title: '依据授权', key: 'authId', width: 150, render: o => authOf(o.authId)?.authNo ?? '无授权' },
  { title: '区域', key: 'region', width: 70 },
  { title: '产品线', key: 'line', width: 80 },
  { title: '金额(万)', key: 'amount', width: 95, render: o => h('span', { class: 'num' }, o.amount) },
  {
    title: '结清',
    key: 'settleStatus',
    width: 85,
    render: o =>
      h(
        NTag,
        { size: 'small', type: o.settleStatus === 'open' ? 'warning' : 'success', bordered: false },
        () => settleStatusLabel[o.settleStatus]
      )
  },
  {
    title: '越权校验',
    key: 'issues',
    minWidth: 230,
    render: o => {
      const issues = orderViolations(o);
      if (!issues.length) return h(NTag, { size: 'small', type: 'success', bordered: false }, () => '通过');
      return h(
        'div',
        { class: 'v-tags' },
        issues.map(t => h(NTag, { size: 'small', type: 'error', bordered: false }, () => t))
      );
    }
  },
  {
    title: '操作',
    key: 'op',
    width: 80,
    render: o =>
      o.settleStatus === 'open'
        ? h(
            NButton,
            { size: 'tiny', quaternary: true, type: 'primary', onClick: () => settleOrder(o.id) },
            () => '结清'
          )
        : h('span', { class: 'muted' }, '—')
  }
];

// 新建订单（入口预检）
const show = ref(false);
const form = ref({
  partnerId: null as string | null,
  region: null as string | null,
  line: null as string | null,
  amount: 0
});

const partnerOptions = computed(() => db.partners.map(p => ({ label: p.shortName, value: p.id })));
const regionOptions = REGIONS.map(r => ({ label: r, value: r }));
const lineOptions = PRODUCT_LINES.map(l => ({ label: l, value: l }));

/** 提交前实时预检：与入口拦截同一口径，让下单人先看到会被拦的原因 */
const preview = computed(() => {
  const f = form.value;
  if (!f.partnerId || !f.region || !f.line || f.amount <= 0) return null;
  return checkOrder({ partnerId: f.partnerId, region: f.region, line: f.line, amount: f.amount, mode: 'new' });
});

function openCreate(): void {
  form.value = { partnerId: null, region: null, line: null, amount: 0 };
  show.value = true;
}

async function submit(): Promise<void> {
  const f = form.value;
  const ok = await placeChannelOrder({
    partnerId: f.partnerId ?? '',
    region: f.region ?? '',
    line: f.line ?? '',
    amount: f.amount
  });
  if (ok) show.value = false;
}

const modalStyle = { width: '560px' };
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：渠道单口径由标题下的说明文字收成问号悬停提示，不再占版面 -->
    <div class="head-row">
      <div class="title-row">
        <h3 class="p-title">渠道订单（{{ adb.orders.length }} 单 / 越权 {{ violationCount }} 单）</h3>
        <PvHelpTip>
          每笔渠道单都必须落在「生效授权的区域 × 产品线 × 有效期 × 额度」之内；越区、越线、过期、暂停、超额一律拦截。
          历史越权订单保留留痕供整改追溯，结清即释放对应额度。
        </PvHelpTip>
      </div>
      <NButton type="primary" size="small" @click="openCreate">＋ 新建渠道订单</NButton>
    </div>
    <div class="filter-row">
      <NButton size="small" :type="filter === 'all' ? 'primary' : 'default'" @click="filter = 'all'">
        全部 {{ adb.orders.length }}
      </NButton>
      <NButton size="small" :type="filter === 'violation' ? 'primary' : 'default'" @click="filter = 'violation'">
        仅越权 {{ violationCount }}
      </NButton>
      <NButton size="small" :type="filter === 'open' ? 'primary' : 'default'" @click="filter = 'open'">
        仅未结清
      </NButton>
    </div>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="filtered"
      :row-key="(o: ChannelOrder) => o.id"
      :pagination="pagination"
      :scroll-x="1080"
      :max-height="420"
    />

    <NModal
      :show="show"
      preset="card"
      title="新建渠道订单"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => (show = v)"
    >
      <NForm label-placement="left" label-width="92" size="small">
        <NFormItem label="下单伙伴">
          <NSelect
            :value="form.partnerId"
            :options="partnerOptions"
            filterable
            clearable
            placeholder="选择下单伙伴"
            @update:value="(v: string | null) => (form.partnerId = v)"
          />
        </NFormItem>
        <NFormItem label="下单区域">
          <NSelect
            :value="form.region"
            :options="regionOptions"
            clearable
            placeholder="选择区域"
            @update:value="(v: string | null) => (form.region = v)"
          />
        </NFormItem>
        <NFormItem label="产品线">
          <NSelect
            :value="form.line"
            :options="lineOptions"
            clearable
            placeholder="选择产品线"
            @update:value="(v: string | null) => (form.line = v)"
          />
        </NFormItem>
        <NFormItem label="金额(万元)">
          <NInputNumber
            :value="form.amount"
            :min="0"
            class="pv-num"
            @update:value="(v: number | null) => (form.amount = v ?? 0)"
          />
        </NFormItem>
      </NForm>
      <div v-if="preview" class="preview" :class="preview.issues.length ? 'bad' : 'good'">
        <template v-if="preview.issues.length">
          <div v-for="t in preview.issues" :key="t">{{ t }}</div>
        </template>
        <template v-else>预检通过：下单后将占用 {{ form.amount }} 万元额度</template>
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="show = false">取消</NButton>
          <NButton type="primary" @click="submit">提交订单</NButton>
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
.head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  /* 20261226-chenweihua：原说明文字下边距移到标题行，保持与筛选条的间距 */
  margin-bottom: 12px;
}
/* 20261226-chenweihua：标题与问号提示同一行，替代原整块说明文字 */
.title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.filter-row {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}
.preview {
  margin-top: 4px;
  padding: 8px 12px;
  border-radius: var(--pv-radius);
  font-size: 12px;
  line-height: 1.7;
}
.preview.bad {
  color: var(--pv-error);
  background: color-mix(in srgb, var(--pv-error) 10%, transparent);
}
.preview.good {
  color: var(--pv-success);
  background: color-mix(in srgb, var(--pv-success) 10%, transparent);
}
.pv-num {
  width: 100%;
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
:deep(.muted) {
  color: var(--pv-faint);
}
:deep(.v-tags) {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
</style>

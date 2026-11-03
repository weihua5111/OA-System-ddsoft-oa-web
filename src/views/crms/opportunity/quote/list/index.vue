<script setup lang="ts">
/**
 * 商机产品报价（只读）
 *
 * 20261029-chenweihua：原型《产品报价》是一张只读的产品记录表：
 * 顶部一行统计（产品记录数量 / 产品总数量 / 产品总金额 / 整单折扣 / 报价总金额），
 * 下面 11 列（产品名称 / 产品编号 / 标准单价 / 实际售价 / 数量 / 折扣 / 总价 /
 * 产品规格 / 礼品 / 备注 / 操作），底部只有分页器（没有全选 / 反选 / 更多操作）。
 *
 * <p>数据源 = 当前商机的 products（jsonb）。后端没有产品主数据表，
 * 报价行里缺的产品编号 / 规格 / 礼品 / 备注显示「—」，不编数据。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmOpportunityApi } from '@/service/api/crms';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import {
  formatCrmAmount,
  formatCrmMoney,
  formatCrmNumber,
  formatCrmPercent,
  formatCrmText
} from '@/views/crms/utils/format';
import type { CrmOpportunity, CrmQuoteLine } from '@/types/api/crms';
import { calcOrderDiscount, calcQuoteSummary, lineAmount, toQuoteLines } from '../quote';

defineOptions({ name: 'CrmOpportunityQuoteList' });

const route = useRoute();
const message = useMessage();

const opportunity = ref<CrmOpportunity | null>(null);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);

/** 商机 id：列表页跳转过来时带 id */
const opportunityId = computed(() => String(route.query.id ?? route.query.oppId ?? ''));

const lines = computed(() => toQuoteLines(opportunity.value?.products));

/** 整单折扣由「商机金额 ÷ 产品总金额」反推 */
const orderDiscount = computed(() =>
  calcOrderDiscount(calcQuoteSummary(lines.value, 0).amount, opportunity.value?.amount ?? null)
);

const summary = computed(() => calcQuoteSummary(lines.value, orderDiscount.value));

/** 当前页数据（原型是分页表格，分页在前端做） */
const pageLines = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return lines.value.slice(start, start + pageSize.value);
});

const columns: DataTableColumns<CrmQuoteLine> = [
  { title: '产品名称', key: 'productName', minWidth: 160 },
  { title: '产品编号', key: 'productNo', width: 120, render: row => formatCrmText(row.productNo) },
  {
    title: '标准单价',
    key: 'standardPrice',
    width: 120,
    align: 'right',
    render: row => formatCrmMoney(row.standardPrice)
  },
  { title: '实际售价', key: 'price', width: 120, align: 'right', render: row => formatCrmMoney(row.price) },
  { title: '数量', key: 'quantity', width: 90, align: 'right', render: row => formatCrmNumber(row.quantity) },
  {
    title: '折扣',
    key: 'discount',
    width: 90,
    align: 'right',
    render: row => `${row.discount}%`
  },
  { title: '总价', key: 'amount', width: 120, align: 'right', render: row => formatCrmMoney(lineAmount(row)) },
  { title: '产品规格', key: 'spec', width: 110, render: row => formatCrmText(row.spec) },
  { title: '礼品', key: 'gift', width: 100, render: row => formatCrmText(row.gift) },
  { title: '备注', key: 'remark', width: 110, render: row => formatCrmText(row.remark) },
  // 20261029-chenweihua：原型这一列整列都是「-」，没有行内动作
  { title: '操作', key: 'actions', width: 90, fixed: 'right', render: () => '—' }
];

async function loadDetail(): Promise<void> {
  if (!opportunityId.value) {
    message.warning('缺少商机参数，无法加载产品报价');
    return;
  }
  loading.value = true;
  try {
    opportunity.value = await crmOpportunityApi.detail(opportunityId.value);
  } catch {
    // 20261029-chenweihua：请求层已冒泡，页面保持空态不塞假数据。
  } finally {
    loading.value = false;
  }
}

function handlePage(value: number): void {
  page.value = value;
}

function handlePageSize(value: number): void {
  pageSize.value = value;
  page.value = 1;
}

onMounted(() => {
  loadDetail().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="产品记录" :description="opportunity?.oppName">
    <template #extra>
      <NSpace :size="16" align="center">
        <NText depth="2">
          产品记录数量：
          <NText type="primary">{{ summary.count }}条</NText>
        </NText>
        <NText depth="2">
          产品总数量：
          <NText type="primary">{{ summary.quantity }}个</NText>
        </NText>
        <NText depth="2">
          产品总金额：
          <NText type="primary">¥ {{ formatCrmAmount(summary.amount) }}</NText>
        </NText>
        <NText depth="2">
          整单折扣：
          <NText type="primary">{{ formatCrmPercent(summary.discount, 1) }}</NText>
        </NText>
        <NText depth="2">
          报价总金额：
          <NText type="primary">¥ {{ formatCrmAmount(summary.total) }}</NText>
        </NText>
      </NSpace>
    </template>

    <NSpin :show="loading">
      <NDataTable
        size="small"
        :bordered="false"
        :columns="columns"
        :data="pageLines"
        :pagination="false"
        :row-key="row => `${row.productNo}-${row.productName}-${row.quantity}`"
      />

      <CrmListFooter
        :page="page"
        :page-size="pageSize"
        :item-count="lines.length"
        :show-select="false"
        @update:page="handlePage"
        @update:page-size="handlePageSize"
      />
    </NSpin>
  </CrmPageShell>
</template>

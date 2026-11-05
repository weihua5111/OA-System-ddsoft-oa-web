<script setup lang="ts">
/**
 * 确认报价（编辑报价表）
 *
 * 20261029-chenweihua：原型《确认报价》的结构逐项照抄：
 * - 顶部「确认报价」标题 + 「编辑报价表」小标题；
 * - 表格 12 列：勾选 / 产品名称 / 产品编号 / 标准单价 / 销售单价(元) / 数量 /
 *   折扣(%) / 总价(元) / 产品规格 / 礼品 / 备注 / 操作(删除)；
 *   可编辑的是销售单价、数量、折扣、礼品、备注（原型第一行画的就是输入框），
 *   总价是算出来的（销售单价 × 数量），不让用户手填 —— 手填必然与单价数量对不上；
 * - 表格下方底栏：全选 / 反选 / 更多操作⌄（置顶记录 / 删除记录）+ 分页器；
 * - 再下面一行汇总：产品报价记录 / 产品总数量 / 产品总金额 / 整单折扣(%) 输入 / 报价总金额(元)；
 * - 最底部操作条：「◀ 重新添加」（跳《选择产品》）与「✓ 提交报价」。
 *
 * <p>提交报价的三件事：
 * 1. 报价行写回商机的 products（jsonb，后端透传，扩展字段直接落）；
 * 2. 折后金额写回商机金额 ⇒ 刷新后仍能反推出同一个整单折扣；
 * 3. 销售阶段推进到「产品报价」（功能清单规则：添加产品报价后销售阶段自动转为产品报价）。
 *
 * <p>编辑缓冲放在 store（crms-quote）：本页与《选择产品》之间要来回跳，
 * 没提交的报价行必须活得比路由长。
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NInput, NInputNumber, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmOpportunityApi } from '@/service/api/crms';
import { useCrmQuoteStore } from '@/store/modules/crms-quote';
import { useCrmTop } from '@/views/crms/utils/top';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { formatCrmAmount } from '@/views/crms/utils/format';
import type { CrmOpportunity, CrmQuoteLine } from '@/types/api/crms';
import { calcOrderDiscount, calcQuoteSummary, lineAmount, toProductItems, toQuoteLines } from '../quote';

defineOptions({ name: 'CrmOpportunityQuoteConfirm' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const quoteStore = useCrmQuoteStore();

const opportunity = ref<CrmOpportunity | null>(null);
const loading = ref(false);
const submitting = ref(false);
const page = ref(1);
const pageSize = ref(10);
/** 勾选的行（表格勾选列 + 底栏全选 / 反选共用） */
const checkedKeys = ref<string[]>([]);
/** 整单折扣（%） */
const orderDiscount = ref<number>(0);

const opportunityId = computed(() => String(route.query.id ?? route.query.oppId ?? ''));

/**
 * 置顶动作（BP-14）。
 *
 * 20261105-chenweihua：报价没有独立表（挂在商机的 products jsonb 上），
 * 所以「置顶记录」走商机域 —— 把这条报价所属的商机置顶。
 */
const topActions = useCrmTop({
  domain: 'opportunity',
  label: '商机',
  onWrite: () => loadDetail().catch(() => undefined)
});

/** 报价行：编辑缓冲在 store 里（提交前不落库） */
const lines = computed<CrmQuoteLine[]>(() => (quoteStore.belongsTo(opportunityId.value) ? quoteStore.lines : []));

const summary = computed(() => calcQuoteSummary(lines.value, orderDiscount.value));

const pageLines = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return lines.value.slice(start, start + pageSize.value);
});

/** 行 key = 该行在报价表里的绝对下标（跨页唯一，删行后重算） */
function rowKey(row: CrmQuoteLine): string {
  return String(lines.value.indexOf(row));
}

const columns: DataTableColumns<CrmQuoteLine> = [
  { type: 'selection', width: 40 },
  { title: '产品名称', key: 'productName', width: 140 },
  { title: '产品编号', key: 'productNo', width: 110, render: row => row.productNo || '—' },
  {
    title: '标准单价',
    key: 'standardPrice',
    width: 110,
    align: 'right',
    render: row => `¥ ${row.standardPrice.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`
  },
  {
    title: '销售单价(元)',
    key: 'price',
    width: 130,
    render: row =>
      h(NInputNumber, {
        value: row.price,
        min: 0,
        precision: 2,
        showButton: false,
        size: 'small',
        'onUpdate:value': (value: number | null) => updateLine(row, 'price', value ?? 0)
      })
  },
  {
    title: '数量',
    key: 'quantity',
    width: 100,
    render: row =>
      h(NInputNumber, {
        value: row.quantity,
        min: 0,
        precision: 0,
        showButton: false,
        size: 'small',
        'onUpdate:value': (value: number | null) => updateLine(row, 'quantity', value ?? 0)
      })
  },
  {
    title: '折扣(%)',
    key: 'discount',
    width: 100,
    render: row =>
      h(NInputNumber, {
        value: row.discount,
        min: 0,
        max: 100,
        precision: 1,
        showButton: false,
        size: 'small',
        'onUpdate:value': (value: number | null) => updateLine(row, 'discount', value ?? 0)
      })
  },
  {
    title: '总价(元)',
    key: 'amount',
    width: 120,
    align: 'right',
    render: row => lineAmount(row).toLocaleString('zh-CN', { minimumFractionDigits: 2 })
  },
  { title: '产品规格', key: 'spec', width: 100, render: row => row.spec || '—' },
  {
    title: '礼品',
    key: 'gift',
    width: 110,
    render: row =>
      h(NInput, {
        value: row.gift,
        size: 'small',
        'onUpdate:value': (value: string) => updateLine(row, 'gift', value)
      })
  },
  {
    title: '备注',
    key: 'remark',
    width: 120,
    render: row =>
      h(NInput, {
        value: row.remark,
        size: 'small',
        'onUpdate:value': (value: string) => updateLine(row, 'remark', value)
      })
  },
  {
    title: '操作',
    key: 'actions',
    width: 90,
    fixed: 'right',
    render: row =>
      h(
        NButton,
        { quaternary: true, size: 'small', type: 'error', onClick: () => removeLine(row) },
        { default: () => '删除' }
      )
  }
];

/** 修改某一行 */
function updateLine(
  row: CrmQuoteLine,
  field: 'price' | 'quantity' | 'discount' | 'gift' | 'remark',
  value: number | string
): void {
  const target = quoteStore.lines.find(item => item === row);
  if (!target) return;
  if (field === 'gift' || field === 'remark') target[field] = String(value);
  else target[field] = Number(value);
}

/** 删除一行 */
function removeLine(row: CrmQuoteLine): void {
  const index = lines.value.indexOf(row);
  if (index < 0) return;
  quoteStore.removeAt(index);
  checkedKeys.value = checkedKeys.value.filter(key => key !== String(index));
}

/** 表格勾选变化 */
function handleCheckedChange(keys: Array<string | number>): void {
  checkedKeys.value = keys.map(key => String(key));
}

/** 全选当前页 */
function selectAll(): void {
  checkedKeys.value = pageLines.value.map(row => rowKey(row));
}

/** 反选当前页 */
function invert(): void {
  const current = pageLines.value.map(row => rowKey(row));
  checkedKeys.value = checkedKeys.value.filter(key => !current.includes(key));
}

/** 删除勾选行 */
function removeChecked(): void {
  if (!checkedKeys.value.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  const indexes = checkedKeys.value
    .map(key => Number(key))
    .filter(index => Number.isFinite(index))
    .sort((a, b) => b - a);
  indexes.forEach(index => quoteStore.removeAt(index));
  checkedKeys.value = [];
}

/** 更多操作 */
function handleMoreAction(key: string): void {
  if (key === 'remove') {
    removeChecked();
    return;
  }
  // 20261105-chenweihua（BP-14）：报价没有独立表（挂在商机的 products jsonb 上），
  // 所以「置顶记录」走商机域 —— 把这条报价所属的商机置顶。
  topActions.topSelected(opportunityId.value ? [opportunityId.value] : []);
}

/** 整单折扣变更 */
function handleDiscountChange(value: number | null): void {
  orderDiscount.value = Math.min(100, Math.max(0, value ?? 0));
  quoteStore.orderDiscount = orderDiscount.value;
}

/** 重新添加 → 跳《选择产品》 */
function goSelect(): void {
  router.push({ path: '/crms/opportunity/quote/select', query: { id: opportunityId.value } });
}

/** 提交报价 */
async function handleSubmit(): Promise<void> {
  if (!opportunityId.value) {
    message.warning('缺少商机参数，无法提交报价');
    return;
  }
  if (!lines.value.length) {
    message.warning('请先添加报价产品');
    return;
  }
  submitting.value = true;
  try {
    await crmOpportunityApi.update({
      id: opportunityId.value,
      products: toProductItems(lines.value),
      amount: summary.value.total,
      stage: 'quote'
    });
    message.success('报价已提交');
    quoteStore.reset();
    router.push({ path: '/crms/opportunity/detail', query: { id: opportunityId.value } });
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

async function loadDetail(): Promise<void> {
  if (!opportunityId.value) {
    message.warning('缺少商机参数，无法加载报价');
    return;
  }
  loading.value = true;
  try {
    opportunity.value = await crmOpportunityApi.detail(opportunityId.value);
    // 20261029-chenweihua：草稿还在（从《选择产品》跳回来）就不覆盖，
    // 否则会把刚加的产品冲掉。
    if (!quoteStore.belongsTo(opportunityId.value)) {
      const serverLines = toQuoteLines(opportunity.value.products);
      const discount = calcOrderDiscount(calcQuoteSummary(serverLines, 0).amount, opportunity.value.amount ?? null);
      quoteStore.start(opportunityId.value, serverLines, discount);
      orderDiscount.value = discount;
    } else {
      orderDiscount.value = quoteStore.orderDiscount;
    }
  } catch {
    // 20261029-chenweihua：请求层已冒泡，页面保持空态不塞假数据。
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadDetail().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="确认报价" :description="opportunity?.oppName">
    <template #extra>
      <NSpace :size="12" align="center">
        <NButton @click="goSelect">
          <template #icon>
            <span>◀</span>
          </template>
          重新添加
        </NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">
          <template #icon>
            <span>✓</span>
          </template>
          提交报价
        </NButton>
      </NSpace>
    </template>

    <NSpin :show="loading">
      <div class="crm-quote-confirm__label">编辑报价表</div>

      <NDataTable
        size="small"
        :bordered="false"
        :columns="columns"
        :data="pageLines"
        :pagination="false"
        :row-key="rowKey"
        :checked-row-keys="checkedKeys"
        @update:checked-row-keys="handleCheckedChange"
      />

      <CrmListFooter
        :page="page"
        :page-size="pageSize"
        :item-count="lines.length"
        :selected-count="checkedKeys.length"
        @update:page="v => (page = v)"
        @update:page-size="v => ((pageSize = v), (page = 1))"
        @select-all="selectAll"
        @invert="invert"
      >
        <template #actions>
          <NDropdown
            trigger="click"
            :options="[
              { label: '置顶记录', key: 'top' },
              { label: '删除记录', key: 'remove' }
            ]"
            @select="handleMoreAction"
          >
            <NButton size="small">更多操作 ▾</NButton>
          </NDropdown>
        </template>
      </CrmListFooter>

      <div class="crm-quote-confirm__summary">
        <NText depth="2">产品报价记录：{{ summary.count }}条</NText>
        <NText depth="2">产品总数量：{{ summary.quantity }}个</NText>
        <NText depth="2">产品总金额：¥ {{ formatCrmAmount(summary.amount) }}</NText>
        <NSpace :size="8" align="center">
          <NText depth="2">整单折扣(%)</NText>
          <NInputNumber
            :value="orderDiscount"
            :min="0"
            :max="100"
            :precision="1"
            :show-button="false"
            class="crm-quote-confirm__discount"
            @update:value="handleDiscountChange"
          />
        </NSpace>
        <NSpace :size="8" align="center">
          <NText depth="2">报价总金额(元):</NText>
          <NInput :value="summary.total.toFixed(2)" readonly class="crm-quote-confirm__total" />
        </NSpace>
      </div>
    </NSpin>
  </CrmPageShell>
</template>

<style scoped>
.crm-quote-confirm__label {
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 500;
}

.crm-quote-confirm__summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid rgba(128, 128, 128, 0.2);
}

.crm-quote-confirm__discount {
  width: 120px;
}

.crm-quote-confirm__total {
  width: 160px;
}
</style>

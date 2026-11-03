<script setup lang="ts">
/**
 * 商机详情 · 通用页签面板（标题行 + 汇总行 + 表格 + 底栏）
 *
 * 20261029-chenweihua：原型里每个页签都是同一套骨架 ——
 * 「📋 标题 + 右侧工具栏按钮」在上，表格在中，「全选 / 反选 + 分页器」在下。
 * 九个页签各写一遍骨架，漏一个按钮的位置就会在页面之间对不上，
 * 所以把骨架收进这一个组件，页签只提供列与数据。
 *
 * 20261029-chenweihua：补上原型里「产品报价」页签标题右侧的汇总行
 * （报价记录数量 / 产品总数量 / 产品总金额 / 整单折扣 / 报价总金额）。
 *
 * 20261029-chenweihua：底栏改成可关 —— 原型《商机详情》的「关联订单」页签
 * 只有一张表，底下没有分页条；硬塞一条分页器会让两个页签看起来不是一套东西。
 *
 * 20261029-chenweihua：分页在前端做 —— 关联数据一次最多取 50 条，
 * 后端各关联表的过滤位也不全（任务表就没有 bizId），
 * 拆成服务端分页反而会出现「第二页查不到」的假空态。
 */
import { computed, ref, watch } from 'vue';
import { NDataTable } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';

/** 页签标题右侧的汇总项（原型《商机详情》「产品报价」页签那一行） */
interface SummaryItem {
  label: string;
  value: string;
}

interface Props {
  /** 页签小标题（原型每张表左上都有一行标题） */
  title: string;
  /** 表格列 */
  columns: DataTableColumns<any>;
  /** 表格数据 */
  data: any[];
  /** 加载中 */
  loading?: boolean;
  /** 底栏是否给「全选 / 反选」（原型有的页签有，有的没有） */
  showSelect?: boolean;
  /** 是否给底栏（原型「关联订单」页签没有底栏） */
  showFooter?: boolean;
  /** 标题右侧的汇总项 */
  summary?: SummaryItem[];
  /** 行主键（默认取 id；产品行没有 id，退回 productId / productName） */
  rowKey?: (row: any) => string | number;
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  showSelect: true,
  showFooter: true,
  summary: () => [],
  rowKey: (row: any) => String(row?.id ?? row?.productId ?? row?.productName ?? '')
});

const emit = defineEmits<{
  /** 勾选状态变化（页面拿它做批量删除） */
  'update:selectedRows': [rows: any[]];
}>();

/** 每页条数（原型底栏默认 10 条/页） */
const PAGE_SIZE = 10;

const page = ref(1);
const size = ref(PAGE_SIZE);
const checkedKeys = ref<Array<string | number>>([]);

/** 行主键 */
function keyOf(row: any): string {
  return String(props.rowKey(row));
}

/** 原型有勾选列的页签，表格第一列是复选框 */
const tableColumns = computed<DataTableColumns<any>>(() => {
  if (!props.showSelect) return props.columns;
  return [{ type: 'selection' }, ...props.columns];
});

/** 当前页的行 */
const pageRows = computed(() => {
  const start = (page.value - 1) * size.value;
  return props.data.slice(start, start + size.value);
});

function syncSelection(keys: Array<string | number>): void {
  checkedKeys.value = keys;
  emit(
    'update:selectedRows',
    props.data.filter(row => keys.includes(keyOf(row)))
  );
}

/** 底栏「全选」：勾上当前页的全部行 */
function handleSelectAll(): void {
  syncSelection(pageRows.value.map(keyOf));
}

/** 底栏「反选」：当前页里勾中的取消、没勾的勾上 */
function handleInvert(): void {
  const current = new Set(checkedKeys.value);
  syncSelection(pageRows.value.map(keyOf).filter(key => !current.has(key)));
}

/** 数据换了一批就把页码拨回第一页，否则会停在空白页上 */
watch(
  () => props.data,
  () => {
    page.value = 1;
    syncSelection([]);
  }
);
</script>

<template>
  <div class="crm-opp-table-panel">
    <div class="crm-opp-table-panel__bar">
      <span class="crm-opp-table-panel__title">
        <span class="crm-opp-table-panel__flag" />
        {{ props.title }}
      </span>
      <NSpace :size="8" align="center" :wrap="true">
        <slot name="actions" />
      </NSpace>
    </div>

    <!-- 原型：标题右侧的汇总行（报价记录数量 / 产品总数量 / …） -->
    <div v-if="props.summary?.length" class="crm-opp-table-panel__summary">
      <span v-for="item in props.summary" :key="item.label" class="crm-opp-table-panel__summary-item">
        {{ item.label }}
        <strong>{{ item.value }}</strong>
      </span>
    </div>

    <NDataTable
      size="small"
      :bordered="false"
      :columns="tableColumns"
      :data="pageRows"
      :loading="props.loading"
      :pagination="false"
      :row-key="props.rowKey"
      :checked-row-keys="checkedKeys"
      @update:checked-row-keys="v => syncSelection(v)"
    />

    <CrmListFooter
      v-if="props.showFooter"
      :page="page"
      :page-size="size"
      :item-count="props.data.length"
      :selected-count="checkedKeys.length"
      :show-select="props.showSelect"
      @select-all="handleSelectAll"
      @invert="handleInvert"
      @update:page="v => (page = v)"
      @update:page-size="v => (size = v)"
    >
      <template #actions>
        <slot name="footer-actions" />
      </template>
    </CrmListFooter>
  </div>
</template>

<style scoped>
.crm-opp-table-panel__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.crm-opp-table-panel__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
}

.crm-opp-table-panel__flag {
  display: inline-block;
  width: 10px;
  height: 12px;
  background: rgb(var(--n-text-color-3));
}

.crm-opp-table-panel__summary {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 8px;
  font-size: 13px;
  color: rgb(var(--n-text-color-2));
}

.crm-opp-table-panel__summary-item strong {
  color: rgb(var(--n-text-color-1));
}
</style>

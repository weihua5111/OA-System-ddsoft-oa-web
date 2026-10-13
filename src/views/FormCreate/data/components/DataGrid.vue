<script setup lang="ts">
/**
 * 20261013-chenweihua: 表单数据表格（清单 B8 / FE8.2）
 *
 * 列来源：后端 F7.2 的裁剪结果（已剔除 RETIRED 字段）。
 * 🔴 列必须**从返回行的 key 动态推导**，不能由前端维护一份字段清单：
 *   一份表的列随表单 schema 变，前端清单永远追不上；
 *   且 F7.2 明确「裁剪是服务端的数据契约，不是前端的责任」——
 *   前端自己再裁一遍就等于把契约责任接到自己身上。
 *
 * 排序：走服务端（`onUpdate:sorter` → 抛给父组件 → 父组件带 orderBy 重新查）。
 * 🔴 不做本地排序：当前页只有 pageSize 行，本地排序会让用户看到
 *   「只有这 20 行排过序」的假象，比不排更误导。
 *
 * 虚拟滚动：NDataTable 默认开启虚拟滚动，后端分页做好后万行不卡。
 */
import { computed } from 'vue';
import { NDataTable, NEmpty, NSpin } from 'naive-ui';
import type { DataTableColumns, DataTableSortState } from 'naive-ui';
// 🔴 行类型放在 @/types 里而不是本文件 export：
//   <script setup> 里出现 ES 导出是编译期错误（"cannot contain ES module exports"）。
import type { FormDataRow } from '@/types/api/formdata';

/** 物理表的一行（列随 schema 变，无法静态描述） */
type DataRow = FormDataRow;

const props = defineProps<{
  /** 当前页数据 */
  rows: DataRow[];
  /** 总行数；null = 后端未返回（这时不渲染分页，避免显示「第 1 页 / 共 0 条」） */
  total: number | null;
  /** 当前页码（从 1 开始） */
  page: number;
  /** 每页行数 */
  pageSize: number;
  loading?: boolean;
  /** 排序状态（受控，由父组件持有） */
  sorter?: DataTableSortState | null;
  /** 是否为部分结果（某版本查询超时/失败被跳过） */
  partial?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:page', value: number): void;
  (e: 'update:sorter', value: DataTableSortState | null): void;
}>();

/**
 * 🔴 不展示的列
 *
 * - `id`：物理表主键，用户不关心，但混在列里会让人以为是业务数据
 * - 审计列（create_by / create_time / update_by / update_time / del_flag / tenant_id）：
 *   有价值但字段太多会挤掉业务列，且大部分场景不需要看
 *
 * 其余列（f_xxx 业务列 + form_key / form_version / biz_key / data_status 等系统列）
 * 全部展示：数据管理页的第一用途就是排查「这条数据到底是什么」。
 */
const HIDDEN_COLUMNS = new Set(['id', 'create_by', 'create_time', 'update_by', 'update_time', 'del_flag', 'tenant_id']);

/**
 * 从行数据推导列
 *
 * 🔴 用所有行的 key 并集而不是只看第一行：后端按 lifecycle 裁剪后，
 *   不同版本/不同表单的列数可能不同，只看第一行会漏列。
 *   并集保证「只要有一行有这个字段就显示出来」。
 */
const columnKeys = computed<string[]>(() => {
  const keys: string[] = [];
  const seen = new Set<string>();
  props.rows.forEach(row => {
    Object.keys(row).forEach(k => {
      if (HIDDEN_COLUMNS.has(k) || seen.has(k)) return;
      seen.add(k);
      keys.push(k);
    });
  });
  return keys;
});

/** 列宽：长文本列给固定宽度并截断，避免一行撑爆表格 */
function columnWidth(key: string): number {
  if (key === 'biz_key' || key === 'inst_id' || key === 'proc_id') return 220;
  if (key.startsWith('f_')) return 200;
  return 140;
}

const columns = computed<DataTableColumns<DataRow>>(() =>
  columnKeys.value.map(key => ({
    title: key,
    key,
    width: columnWidth(key),
    // 🔴 ellipsis 而不是默认的换行：换行会让行高随内容暴涨，
    //   虚拟滚动的行高估算随之失准，滚动会跳。
    ellipsis: { tooltip: true },
    sorter: (a: DataRow, b: DataRow) => {
      const av = a[key];
      const bv = b[key];
      if (av === bv) return 0;
      if (av === null || av === undefined) return -1;
      if (bv === null || bv === undefined) return 1;
      return String(av).localeCompare(String(bv), 'zh-CN', { numeric: true });
    }
  }))
);

/** 分页配置；total 为 null 时不渲染（避免显示「共 0 条」的假空态） */
const pagination = computed(() => {
  if (props.total === null) return false;
  return {
    page: props.page,
    pageSize: props.pageSize,
    itemCount: props.total,
    showSizePicker: true,
    pageSizes: [20, 50, 100, 200],
    // 后端 MAX_PAGE_SIZE=500，超出会被静默截断 —— 不给用户 500 以上的选项
    prefix: ({ itemCount }: { itemCount: number }) => `共 ${itemCount} 条`
  };
});

const isEmpty = computed(() => !props.loading && props.rows.length === 0);

function handlePageChange(value: number) {
  emit('update:page', value);
}

function handleSorterChange(value: DataTableSortState | null) {
  emit('update:sorter', value);
}
</script>

<template>
  <div class="data-grid">
    <!--
      🔴 partial=true 必须显式提示：此时 total 偏小、部分列可能缺失。
         不提示的话用户会把「少查了某个版本」误当成「数据就这么少」。
    -->
    <div v-if="partial" class="data-grid__partial" role="alert">
      ⚠ 部分版本查询超时或失败，本次结果不完整，总数与列数可能偏少
    </div>

    <NDataTable
      :columns="columns"
      :data="rows"
      :loading="loading === true"
      :pagination="pagination"
      :sorter="sorter ?? null"
      :row-key="(row: DataRow) => String(row.id ?? JSON.stringify(row).slice(0, 64))"
      :bordered="false"
      size="small"
      remote
      virtual-scroll
      @update:page="handlePageChange"
      @update:sorter="handleSorterChange"
    >
      <template #empty>
        <NEmpty description="暂无数据" size="small" />
      </template>
    </NDataTable>

    <!-- 加载中的空态：NSpin 覆盖，避免"正在查"被看成"没数据" -->
    <div v-if="isEmpty && loading" class="data-grid__loading">
      <NSpin size="small" />
    </div>
  </div>
</template>

<style scoped>
.data-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
}

.data-grid__partial {
  padding: 6px 10px;
  border: 1px solid rgb(255 152 0 / 35%);
  border-radius: 4px;
  background-color: rgb(255 152 0 / 10%);
  color: rgb(200 120 0);
  font-size: 12px;
}

.data-grid__loading {
  display: flex;
  justify-content: center;
  padding: 12px;
}
</style>

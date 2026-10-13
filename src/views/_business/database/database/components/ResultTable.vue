<script setup lang="ts">
/**
 * SQL查询结果表格组件
 *
 * 20261013-chenweihua（FE4.3）：
 * 1. 虚拟滚动：B0 的分页接口能返回 5 万行，直接渲染 5 万个 DOM 节点会卡死浏览器。
 *    这里用 naive-ui NDataTable 自带的 `virtual-scroll`（不引入第二个虚拟列表库，
 *    避免违反《规范》§4.5「不引入第四个 UI 体系」）。
 * 2. `total === -1` 时禁用分页器的总页数计算 —— 后端触及硬上限时把 total 置 -1
 *    表示「未知」，此时 `Math.ceil(-1 / 50)` 会得到 0 或负数，分页器直接崩掉。
 * 3. 列宽按列名长度估算，避免每列都挤成 120px 导致横向滚动条长到没法用。
 */
import { computed, h, ref } from 'vue';
import { NButton, NCard, NDataTable, NEmpty, NInput, NPagination, NSpace, NSpin, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { SqlResultData } from '../types';
import { analyzePage, resolvePageCount } from '../utils/resultPaging';

const props = withDefaults(defineProps<Props>(), {
  data: null,
  loading: false,
  total: 0,
  page: 1,
  pageSize: 50,
  /** 后端是否已截断结果 —— 截断时 total 不可信，分页器不能按它算总页数 */
  truncated: false
});

const emit = defineEmits<{
  (e: 'page-change', page: number): void;
  (e: 'page-size-change', pageSize: number): void;
  (e: 'export'): void;
}>();

defineOptions({
  name: 'ResultTable'
});

interface Props {
  data: SqlResultData | null;
  loading?: boolean;
  total?: number;
  page?: number;
  pageSize?: number;
  truncated?: boolean;
}

/** 搜索关键字 */
const searchKeyword = ref('');

/** 单个单元格在 DOM 里的最大渲染长度 —— 超出部分截断并交给 tooltip 展示全文 */
const MAX_CELL_RENDER = 200;

/** 总行数是否可信（后端给了明确数字、且没被截断） */
const totalKnown = computed(() => {
  if (props.truncated) return false;
  return Number.isFinite(props.total) && props.total >= 0;
});

/** 已展示的行数 */
const shownCount = computed(() => props.data?.rows?.length || 0);

/** 过滤后的列 */
const filteredColumns = computed(() => {
  if (!props.data?.columns) return [];
  if (!searchKeyword.value) return props.data.columns;

  const keyword = searchKeyword.value.toLowerCase();
  return props.data.columns.filter(
    col => col.name?.toLowerCase().includes(keyword) || col.comment?.toLowerCase().includes(keyword)
  );
});

/** 显示的列名列表 */
const displayColumnNames = computed(() => {
  return filteredColumns.value.map(col => col.name);
});

/** 过滤后的行数据 */
const filteredRows = computed(() => {
  if (!props.data?.rows) return [];
  if (!searchKeyword.value) return props.data.rows;

  const keyword = searchKeyword.value.toLowerCase();
  return props.data.rows.filter(row => {
    return displayColumnNames.value.some(colName => {
      const value = row[colName];
      return value !== null && value !== undefined && String(value).toLowerCase().includes(keyword);
    });
  });
});

/**
 * 估算列宽
 *
 * <p>🔴 虚拟滚动对列宽敏感：naive-ui 只有在列宽稳定时才能正确复用行容器，
 * 宽度随内容跳动会导致滚动抖动。固定宽度 + resizable 是这里的关键。</p>
 */
function estimateWidth(col: { name?: string; comment?: string }): number {
  const len = Math.max(col.name?.length || 0, (col.comment?.length || 0) * 1.2);
  return Math.min(360, Math.max(120, Math.round(len * 9) + 40));
}

/** 把单元格值转成可显示文本（超长截断） */
function toDisplayText(value: unknown): { text: string; truncated: boolean } {
  if (value === null || value === undefined) return { text: 'NULL', truncated: false };

  let text: string;
  if (typeof value === 'object') {
    text = JSON.stringify(value);
  } else {
    text = String(value);
  }

  if (text.length > MAX_CELL_RENDER) {
    return { text: `${text.slice(0, MAX_CELL_RENDER)}…`, truncated: true };
  }
  return { text, truncated: false };
}

/** 表格列定义 */
const columns = computed<DataTableColumns<Record<string, any>>>(() => {
  if (!filteredColumns.value.length) return [];

  return filteredColumns.value.map(col => ({
    key: col.name!,
    title: col.comment || col.name,
    // 🔴 省略号 + tooltip：长字段（JSONB 等）不撑破表格，又能 hover 看全文
    ellipsis: { tooltip: true },
    minWidth: estimateWidth(col),
    width: estimateWidth(col),
    resizable: true,
    render: (row: Record<string, any>) => {
      const value = row[col.name!];
      if (value === null || value === undefined) {
        return h('span', { class: 'text-gray-400' }, 'NULL');
      }
      if (typeof value === 'boolean') {
        return h(NTag, { size: 'tiny', type: value ? 'success' : 'default' }, () => (value ? 'true' : 'false'));
      }
      if (typeof value === 'number') {
        return h('span', { class: 'text-blue-500 font-mono' }, String(value));
      }
      if (typeof value === 'object') {
        const { text } = toDisplayText(value);
        return h('span', { class: 'text-orange-500' }, text);
      }
      const { text } = toDisplayText(value);
      return h('span', {}, text);
    }
  }));
});

/**
 * 分页器是否渲染
 *
 * <p>🔴 20261013-chenweihua（FE4.3 阻断缺陷修复）：
 * 原条件是 {@code pageRows.length > pagination.pageSize}，而 {@code pageRows}
 * 在服务端分页下就是本页的 pageSize 行、在前端分页下是切片后的 &lt;= pageSize 行，
 * <b>该表达式恒为假</b> → 分页器永不渲染 → 万行查询只看得到第 1 页。
 * 现改为委托 {@link analyzePage}，判据是「本页有没有读满」。</p>
 *
 * <p>不能改成 {@code total > pageSize}：后端 total 的语义是「读到本页为止的累计」，
 * 在两个方向都不可信（详见 {@code utils/resultPaging.ts} 文件头注释）。</p>
 */
const pageAnalysis = computed(() =>
  analyzePage({
    pageSize: props.pageSize,
    // 服务端分页时 data.rows 就是后端返回的这一页；前端分页时是全部已加载行。
    // 两种模式都由 analyzePage 按 clientSide 选用不同判据。
    rowCount: shownCount.value,
    clientSide: !totalKnown.value
  })
);

/**
 * 分页配置
 *
 * <p>🔴 截断时（{@code total} 不可信）不能把 {@code total} 塞进 {@code itemCount}：
 * naive-ui 会拿它算总页数，{@code -1} 算出来是 0，页码输入框与「共 x 页」会全错。
 * 这时改成前端分页（只对当前页切片），保证交互仍然自洽。</p>
 *
 * <p>🔴 服务端分页下也不能直接用 {@code itemCount = total}（后端 total 不可信），
 * 改传 {@code pageCount}（见 {@link resolvePageCount}）。</p>
 */
const pagination = computed(() => {
  const pageSize = props.pageSize;

  if (!totalKnown.value) {
    // 前端分页模式：只对已加载的行做切片
    return {
      page: props.page,
      pageSize,
      pageSizes: [10, 20, 50, 100, 200],
      showSizePicker: true,
      showQuickJumper: true,
      itemCount: shownCount.value,
      prefix: ({ itemCount }) => `已加载 ${itemCount} 行`,
      onUpdatePage: (page: number) => emit('page-change', page),
      onUpdatePageSize: (size: number) => emit('page-size-change', size)
    };
  }

  return {
    page: props.page,
    pageSize,
    pageSizes: [10, 20, 50, 100, 200],
    showSizePicker: true,
    showQuickJumper: true,
    // 🔴 用 pageCount 而非 itemCount：后端 total 在两个方向都不可信，
    //    详见 utils/resultPaging.ts 文件头注释。
    pageCount: resolvePageCount({
      page: props.page,
      pageSize,
      confirmedTotal: totalKnown.value ? props.total : null
    }),
    onUpdatePage: (page: number) => emit('page-change', page),
    onUpdatePageSize: (size: number) => emit('page-size-change', size)
  };
});

/** 当前页实际参与渲染的行（截断时做前端切片） */
const pageRows = computed(() => {
  if (totalKnown.value) return filteredRows.value;
  const start = (props.page - 1) * props.pageSize;
  return filteredRows.value.slice(start, start + props.pageSize);
});

/** 横向滚动宽度：按列宽求和，最小 800 */
const scrollX = computed(() => {
  const sum = filteredColumns.value.reduce((acc, c) => acc + estimateWidth(c), 0);
  return Math.max(800, sum);
});

/** 空状态描述 */
const emptyDescription = computed(() => {
  if (props.loading) return '加载中...';
  if (!props.data) return '请执行SQL查询';
  return '暂无数据';
});

/**
 * 表头行数标签
 *
 * <p>🔴 20261013-chenweihua（FE4.3）：原写法 {@code totalKnown ? (data.total ?? shownCount) : shownCount}
 * 直接展示后端 {@code total}，而它是「读到本页为止的累计」——
 * 真实 10000 行的结果集翻到第 3 页会显示成「250 行」，翻页一路膨胀。</p>
 *
 * <p>改为：{@code props.total > 0} 说明前端已自证出精确总数，直接显示；
 * 否则只陈述当前页确实持有的行数，不猜总数。</p>
 */
const rowCountLabel = computed(() => {
  if (props.total > 0) return `${props.total} 行`;
  return `本页 ${shownCount.value} 行`;
});
</script>

<template>
  <NCard :bordered="false" size="small" class="result-card">
    <template #header>
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-12px">
          <span class="font-medium">查询结果</span>
          <!--
            🔴 20261013-chenweihua（FE4.3）：这里原来用 data.total（后端「读到本页为止的累计」），
               翻页时会一路膨胀（1000 行变成 3000 行），比不显示更误导。
               改为优先用前端自证的精确总数 props.total，未确认时只说「本页 N 行」。
          -->
          <NTag v-if="data" size="small" type="info">{{ rowCountLabel }}</NTag>
          <NTag v-if="data?.columns" size="small" type="success">{{ data.columns.length }} 列</NTag>
          <NTag v-if="truncated" size="small" type="warning">结果已截断</NTag>
        </div>
        <div v-if="data?.columns?.length" class="flex items-center gap-8px">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索列名或数据..."
            clearable
            size="small"
            style="width: 200px"
          >
            <template #prefix>
              <icon-material-symbols-search />
            </template>
          </NInput>
          <NButton size="small" :disabled="!data?.columns?.length" @click="emit('export')">导出</NButton>
        </div>
      </div>
    </template>

    <NSpin :show="loading">
      <div v-if="!data && !loading" class="h-200px flex-center">
        <NEmpty :description="emptyDescription" />
      </div>

      <div v-else-if="data?.columns?.length" class="table-wrapper">
        <NDataTable
          :columns="columns"
          :data="pageRows"
          :pagination="false"
          :scroll-x="scrollX"
          :row-key="(row: Record<string, any>, index: number) => index"
          size="small"
          striped
          virtual-scroll
          :max-height="500"
        />

        <!-- 分页器独立渲染：虚拟滚动表格内部放分页器会被吸顶样式盖住 -->
        <!-- 🔴 20261013-chenweihua：条件由 pageRows.length > pageSize（恒假）改为 analyzePage 判定 -->
        <div v-if="pageAnalysis.showPagination" class="pagination-wrap">
          <NPagination v-bind="pagination" />
        </div>
      </div>

      <div v-else class="h-200px flex-center">
        <NEmpty :description="emptyDescription" />
      </div>
    </NSpin>
  </NCard>
</template>

<style scoped>
.result-card {
  height: 100%;
}

.table-wrapper {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.pagination-wrap {
  display: flex;
  justify-content: flex-end;
  padding-top: 10px;
  border-top: 1px solid var(--border-color);
  margin-top: 8px;
}

.font-mono {
  font-family: 'Monaco', 'Menlo', 'Courier New', monospace;
}

.flex-center {
  display: flex;
  align-items: center;
  justify-content: center;
}

.gap-12px {
  gap: 12px;
}

.gap-8px {
  gap: 8px;
}

.h-200px {
  height: 200px;
}
</style>

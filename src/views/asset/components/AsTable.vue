<script setup lang="ts">
// 20261219-chenweihua：资产模块通用列表工作区（关键词检索 + 下拉筛选 + 卡片化数据表 + 分页 + 行操作）。
// 依赖：naive-ui NInput/NSelect/NDataTable/NButton/NPagination/NEmpty、SvgIcon、AsPanel 标题行挂载点。
// 被依赖：资产模块各列表页。
// 约束：表格必须卡片化、size=small、不加 striped（UI 规范 §9.3）；分页默认 20 条，前端切片仅为演示层行为。
//   筛选遇到 3 个以上条件时按 docs/20261108-可折叠搜索筛选条实现指南.md 默认收起。
import { computed, h, inject, ref, useSlots, watch } from 'vue';
import { type DataTableColumns, NButton } from 'naive-ui';
import SvgIcon from '@/components/custom/svg-icon.vue';
import { AS_PANEL_HEAD_KEY } from './panel-head';

export interface AsFilter {
  key: string;
  label: string;
  options: { label: string; value: string }[];
}

const props = withDefaults(
  defineProps<{
    rows: any[];
    columns: DataTableColumns<any>;
    rowKey?: string;
    searchKeys?: string[];
    searchPlaceholder?: string;
    filters?: AsFilter[];
    createLabel?: string;
    pageSize?: number;
    actions?: ('view' | 'edit')[];
    /** 行动作语义与默认「查看/编辑」不同时，由页面显式改名（默认行为不变） */
    actionLabels?: Partial<Record<'view' | 'edit', string>>;
    /** 按行决定行动作是否可见（如已关闭记录不显示「升级」）；缺省全部可见 */
    actionVisible?: (row: any, action: 'view' | 'edit') => boolean;
    /** 表格最小横向滚动宽度，默认 960；半宽面板内可显式调小，避免本可容纳的列被强制横向滚动 */
    scrollX?: number;
    emptyText?: string;
    /** 外部传入的检索关键字（如顶栏全局搜索 / 路由 query），变化时同步到检索框 */
    keyword?: string;
  }>(),
  {
    rowKey: 'id',
    searchKeys: () => [],
    searchPlaceholder: '搜索编码 / 名称…',
    filters: () => [],
    createLabel: '',
    pageSize: 10,
    actions: () => ['view'],
    actionLabels: () => ({}),
    actionVisible: undefined,
    scrollX: 960,
    emptyText: '暂无数据',
    keyword: ''
  }
);

const emit = defineEmits<{
  (e: 'create'): void;
  (e: 'view', row: any): void;
  (e: 'edit', row: any): void;
}>();

const slots = useSlots();

/**
 * 20261220-chenweihua：工具栏放到面板标题行（与标题同一行）。
 * AsPanel 注入挂载点，这里用 Teleport 把工具栏搬过去，页面模板无需逐页改动；
 * 不在面板内（如弹窗里的表格）时 disabled 回退为原地渲染，行为与改造前一致。
 */
const panelHead = inject(AS_PANEL_HEAD_KEY, null);
const hasPanel = panelHead !== null;
const headTarget = computed(() => panelHead?.value ?? null);
/** 没有检索条件也没有自定义按钮时不渲染工具栏，避免标题行里留一个空盒子 */
const toolbarVisible = computed(
  () => props.searchKeys.length > 0 || props.filters.length > 0 || Boolean(props.createLabel) || Boolean(slots.toolbar)
);

/** 筛选区是否展开，默认收起（仅露关键词 + 展开按钮） */
const filtersOpen = ref(false);
const kw = ref('');
const filterValues = ref<Record<string, string | null>>({});
/** 收起态下是否仍有条件生效：给展开按钮画主色提示点 */
const filtersActive = computed(() =>
  props.filters.some(f => {
    const v = filterValues.value[f.key];
    return v !== null && v !== undefined && v !== '';
  })
);

// 20261219-chenweihua：顶栏全局搜索 / 路由 query 带进来的关键字同步到检索框（台账页用）
watch(
  () => props.keyword,
  v => {
    kw.value = v ?? '';
  },
  { immediate: true }
);
const page = ref(1);

/** 单行是否命中当前关键词与筛选条件 */
function rowMatch(row: any): boolean {
  const key = kw.value.trim().toLowerCase();
  if (key && props.searchKeys.length) {
    const hit = props.searchKeys.some(k =>
      String(row[k] ?? '')
        .toLowerCase()
        .includes(key)
    );
    if (!hit) return false;
  }
  return props.filters.every(f => {
    const v = filterValues.value[f.key];
    if (v === null || v === undefined || v === '') return true;
    return String(row[f.key] ?? '') === v;
  });
}

/**
 * 过滤行数据：树形数据（行带 children）递归过滤——
 * 节点自身命中保留整棵子树；仅子节点命中时保留父节点链与命中的子树。
 * 扁平数据退化为逐行过滤，与原行为一致。
 */
function filterRows(rows: any[]): any[] {
  const out: any[] = [];
  for (const row of rows) {
    if (rowMatch(row)) {
      out.push(row);
    } else if (Array.isArray(row.children) && row.children.length) {
      const kept = filterRows(row.children);
      if (kept.length) out.push({ ...row, children: kept });
    }
  }
  return out;
}

/** 统计过滤后的行数：树形数据含所有层级子节点 */
function countRows(rows: any[]): number {
  return rows.reduce((sum, row) => sum + 1 + (Array.isArray(row.children) ? countRows(row.children) : 0), 0);
}

const filtered = computed(() => filterRows(props.rows));
const totalCount = computed(() => countRows(filtered.value));

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / props.pageSize)));
const paged = computed(() => filtered.value.slice((page.value - 1) * props.pageSize, page.value * props.pageSize));

// 检索或筛选变化后回到第一页，否则停在空页上会让人以为没数据
watch([kw, filterValues], () => {
  page.value = 1;
});

const tableColumns = computed<DataTableColumns<any>>(() => {
  if (!props.actions.length) return props.columns;
  const actionCol: any = {
    title: '操作',
    key: '__actions',
    width: props.actions.length > 1 ? 132 : 76,
    fixed: 'right',
    render: (row: any) =>
      h(
        'div',
        { class: 'as-row-actions' },
        props.actions
          .filter(a => !props.actionVisible || props.actionVisible(row, a))
          .map(a =>
            h(
              NButton,
              {
                size: 'tiny',
                text: true,
                type: 'primary',
                onClick: () => {
                  if (a === 'view') emit('view', row);
                  else emit('edit', row);
                }
              },
              { default: () => props.actionLabels[a] ?? (a === 'view' ? '查看' : '编辑') }
            )
          )
      )
  };
  return [...props.columns, actionCol];
});
</script>

<template>
  <div class="as-table">
    <!-- 检索条：面板内时 Teleport 到标题行（与标题同一行），面板外原地渲染 -->
    <Teleport :to="headTarget || 'body'" :disabled="!headTarget">
      <div v-if="toolbarVisible && (!hasPanel || headTarget)" class="as-toolbar">
        <NInput
          v-if="searchKeys.length"
          v-model:value="kw"
          class="as-search"
          size="small"
          clearable
          :placeholder="searchPlaceholder"
        >
          <template #prefix>
            <SvgIcon icon="mdi:magnify" class="as-icon" />
          </template>
        </NInput>
        <!-- 展开 / 收起筛选：默认收起，条件收起后仍生效时按钮上出现提示点 -->
        <button
          v-if="filters.length"
          type="button"
          class="as-toggle"
          :class="{ 'is-open': filtersOpen, 'is-active': !filtersOpen && filtersActive }"
          :aria-expanded="filtersOpen"
          :aria-label="filtersOpen ? '收起筛选' : '展开筛选'"
          :title="filtersOpen ? '收起筛选' : '展开筛选'"
          @click="filtersOpen = !filtersOpen"
        >
          <SvgIcon icon="mdi:filter-variant" class="as-icon" />
          <SvgIcon icon="mdi:chevron-down" class="as-icon as-toggle-arrow" />
        </button>
        <!-- 折叠区：默认不渲染，展开后已选值照常显示 -->
        <template v-if="filtersOpen">
          <NSelect
            v-for="f in filters"
            :key="f.key"
            v-model:value="filterValues[f.key]"
            class="as-filter"
            size="small"
            clearable
            :placeholder="f.label"
            :options="f.options"
          />
        </template>
        <div class="as-toolbar-right">
          <slot name="toolbar" />
          <NButton v-if="createLabel" size="small" type="primary" @click="emit('create')">{{ createLabel }}</NButton>
        </div>
      </div>
    </Teleport>

    <NDataTable
      :columns="tableColumns"
      :data="paged"
      :row-key="(r: any) => r[rowKey]"
      :bordered="false"
      size="small"
      :max-height="560"
      :scroll-x="scrollX"
    >
      <template #empty>
        <NEmpty :description="emptyText" size="small" />
      </template>
    </NDataTable>

    <div class="as-footer">
      <span class="as-total">共 {{ totalCount }} 条</span>
      <NPagination v-model:page="page" size="small" :page-count="pageCount" />
    </div>
  </div>
</template>

<style scoped>
.as-table {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.as-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.as-search {
  flex: 0 1 240px;
  width: 240px;
  min-width: 148px;
}

.as-filter {
  flex: 0 0 160px;
  width: 160px;
}

/*
 * 展开/收起筛选按钮：与 size=small 的输入框同规格（28px 高 / 6px 圆角），看着是一组。
 * hover 只变图标色与描边、不给底色，避免收起后指针不重算 :hover 留下常驻底色。
 */
.as-toggle {
  display: flex;
  flex: 0 0 auto;
  gap: 2px;
  align-items: center;
  height: 28px;
  padding: 0 8px;
  color: inherit;
  cursor: pointer;
  background-color: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color);
  border-radius: 6px;
  box-sizing: border-box;
}

.as-toggle:hover {
  color: rgb(var(--primary-color, 0 122 255));
  border-color: rgb(var(--primary-color, 0 122 255) / 0.35);
}

.as-toggle:focus-visible {
  outline: 1px solid rgb(var(--primary-color, 0 122 255));
  outline-offset: -1px;
}

.as-toggle.is-open {
  color: rgb(var(--primary-color, 0 122 255));
}

/* 收起后仍有条件生效的提示点 */
.as-toggle.is-active::after {
  width: 5px;
  height: 5px;
  content: '';
  background-color: rgb(var(--primary-color, 0 122 255));
  border-radius: 50%;
}

/* SvgIcon 的根 <svg> 挂的是它自己的 scope，必须走 :deep() 才匹配得到 */
:deep(.as-icon) {
  font-size: 16px;
}

.as-toggle :deep(.as-toggle-arrow) {
  transition: transform 0.15s ease;
}

.as-toggle.is-open :deep(.as-toggle-arrow) {
  transform: rotate(180deg);
}

.as-toolbar-right {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}

.as-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.as-total {
  font-size: 12px;
  color: var(--text-3);
}

/* 表格卡片化：表面色 + 细边 + 圆角（UI 规范 §9.3） */
:deep(.n-data-table) {
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

:deep(.n-data-table .n-data-table-th) {
  font-size: 12px;
  color: var(--text-2);
}

:deep(.n-data-table .n-data-table-td) {
  font-size: 13px;
  color: var(--text-1);
  /* 单元格内容一律单行不折行，过宽由列宽与横向滚动承担（含树表展开箭头所在的首列） */
  white-space: nowrap;
}

:deep(.as-row-actions) {
  display: flex;
  gap: 8px;
}

/* cell.ts 渲染出的单元格样式：主副两行都截断，不折成四行（UI 规范 §9.3） */
:deep(.cell-money),
:deep(.cell-num) {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

/*
 * inline-flex 而非 block：树表首列的缩进与展开箭头是 inline-block，
 * 若这里是块级 flex 会被挤到箭头下一行；inline-flex + 垂直居中让箭头与文本同行。
 */
:deep(.cell-two) {
  display: inline-flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  max-width: 100%;
  vertical-align: middle;
}

:deep(.cell-main) {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}

:deep(.cell-sub) {
  overflow: hidden;
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>

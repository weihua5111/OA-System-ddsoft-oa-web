<!--
  2026-10-08 chenweihua
  ArticleListConfigBlock — 文章列表组件设置块
  对齐 design/editor ArticleListConfig.vue 布局（config-row 行式 + label 70px 右对齐），
  控件全部替换为 naive-ui（NSelect/NInputNumber/NColorPicker/NSwitch/NButton）。
  保留 script 逻辑、emit commit 契约与 filters 空态自动补行行为。
-->
<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { NButton, NColorPicker, NInputNumber, NSelect, NSwitch } from 'naive-ui';
import type { BusinessComponentConfig } from '../../../types/business';
import { deepToRaw, toRawRows } from '../../../utils/biz/safeClone';

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

/** 栏目与类型选项（与 design mock 一致） */
const COLUMN_LIST = [
  { id: '1', name: '公司新闻' },
  { id: '2', name: '行业动态' },
  { id: '3', name: '产品资讯' },
  { id: '4', name: '技术分享' },
  { id: '5', name: '员工风采' }
] as const;

const TYPE_LIST = [
  { id: '1', name: '图文' },
  { id: '2', name: '视频' },
  { id: '3', name: '公告' },
  { id: '4', name: '通知' },
  { id: '5', name: '活动' }
] as const;

const DIVIDER_STYLES = [
  { value: 'solid', label: '实线' },
  { value: 'dashed', label: '虚线' },
  { value: 'dotted', label: '点线' }
] as const;

type FilterRow = { id: string; columnId?: string; typeId?: string };

type ArticleListLike = {
  filters?: FilterRow[];
  showDivider?: boolean;
  dividerStyle?: string;
  dividerColor?: string;
  dividerWidth?: number;
  pageSize?: number;
};

const cfg = () => props.config as unknown as ArticleListLike;

/**
 * 2026-10-10 chenweihua
 * 统一读入：config 可能为 undefined（业务容器切类型时子桶为空），
 * 必须做防御，否则渲染期 `filters.length` 会抛 undefined。
 */
function readFilters(raw: unknown): FilterRow[] {
  return Array.isArray(raw) ? (deepToRaw(raw) as FilterRow[]) : [];
}

const filters = ref<FilterRow[]>(readFilters(cfg()?.filters));
const showDivider = ref(cfg()?.showDivider ?? true);
const dividerStyle = ref(cfg()?.dividerStyle ?? 'dashed');
const dividerColor = ref(cfg()?.dividerColor ?? '#f0f0f0');
const dividerWidth = ref(cfg()?.dividerWidth ?? 1);
const pageSize = ref(cfg()?.pageSize ?? 10);

/**
 * 2026-10-10 chenweihua：写回 store 前的安全克隆。
 *
 * ⚠️ 绝不可直接 `structuredClone(filters.value)`：
 *   `ref([]).value` 是 reactive 代理（Proxy），而 structuredClone 只认
 *   「结构化克隆算法」支持的原生对象，遇到 Proxy 一律抛
 *   `DataCloneError: [object Object] could not be cloned`
 *   （已用最小脚本复现：clone 纯字面量数组 OK、clone 同一数组的 .value 必失败）。
 *   报错阶段是 mounted hook —— 罪魁就是下面 onMounted 里的空态自动补行。
 *
 * 实现走共享工具 `utils/biz/safeClone`（同一个坑在 6 个兄弟块里也存在，见该文件头注释）。
 * FilterRow 是一维扁平行，故用轻量的 toRawRows。
 * 注意：本函数必须定义在 `filters` 之后（引用它需要已完成初始化）。
 */
function toRawRefs(): FilterRow[] {
  return toRawRows(filters.value);
}

/**
 * 初始化无筛选时自动补一行（与 design 一致）。
 *
 * ⚠️ 必须在 onMounted 里做，不能在 setup 顶层 emit：
 * 本块被「业务容器」复用时，setup 期间 emit('commit') 会同步写回 store
 * （BizSpecificPanel → setNodeProps）→ 触发父级重渲染 → 子块在自身渲染未完成时
 * 被再次渲染，读到尚未初始化的 filters，报
 * `Cannot read properties of undefined (reading 'length')`（2026-10-10 线上截图）。
 */
onMounted(() => {
  if (filters.value.length === 0) {
    filters.value.push({ id: genId() });
    commit({ filters: toRawRefs() });
  }
});

watch(cfg, val => {
  filters.value = readFilters(val?.filters);
  showDivider.value = val?.showDivider ?? true;
  dividerStyle.value = val?.dividerStyle ?? 'dashed';
  dividerColor.value = val?.dividerColor ?? '#f0f0f0';
  dividerWidth.value = val?.dividerWidth ?? 1;
  pageSize.value = val?.pageSize ?? 10;
  if (filters.value.length === 0) {
    filters.value.push({ id: genId() });
    commit({ filters: toRawRefs() });
  }
});

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

function genId(): string {
  return `f_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function addFilter() {
  filters.value.push({ id: genId() });
  commit({ filters: toRawRefs() });
}

function removeFilter(index: number) {
  filters.value.splice(index, 1);
  commit({ filters: toRawRefs() });
}

function onFilterChange(index: number, key: 'columnId' | 'typeId', val: string | null) {
  const row = filters.value[index];
  if (!row) return;
  row[key] = val || undefined;
  commit({ filters: toRawRefs() });
}

function onShowDivider(checked: boolean) {
  showDivider.value = checked;
  commit({ showDivider: checked });
}

function onDividerStyle(val: string) {
  dividerStyle.value = val;
  commit({ dividerStyle: val });
}

function onDividerColor(val: string) {
  dividerColor.value = val;
  commit({ dividerColor: val });
}

function onDividerWidth(val: number | null) {
  const v = val ?? 1;
  dividerWidth.value = v;
  commit({ dividerWidth: v });
}

function onPageSize(val: number | null) {
  const v = val ?? 1;
  pageSize.value = v;
  commit({ pageSize: v });
}

const columnOptions = COLUMN_LIST.map(c => ({ label: c.name, value: c.id }));
const typeOptions = TYPE_LIST.map(t => ({ label: t.name, value: t.id }));
</script>

<template>
  <div class="article-list-config-block config-stack">
    <!-- 筛选条件 -->
    <div class="config-row">
      <span class="config-label">筛选条件：</span>
      <div class="flex-1">
        <!-- 空态兜底 -->
        <div v-if="!filters || filters.length === 0" class="filter-row">
          <NSelect placeholder="选择栏目" disabled class="filter-select" />
          <NSelect placeholder="选择类型" disabled class="filter-select" />
          <NButton type="primary" size="small" circle @click="addFilter">+</NButton>
        </div>
        <!-- 数据行 -->
        <div v-for="(f, i) in filters || []" :key="f.id" class="filter-row">
          <NSelect
            :value="f.columnId ?? null"
            :options="columnOptions"
            placeholder="选择栏目"
            size="small"
            clearable
            class="filter-select"
            @update:value="val => onFilterChange(i, 'columnId', val)"
          />
          <NSelect
            :value="f.typeId ?? null"
            :options="typeOptions"
            placeholder="选择类型"
            size="small"
            clearable
            class="filter-select"
            @update:value="val => onFilterChange(i, 'typeId', val)"
          />
          <NButton v-if="i === (filters?.length ?? 0) - 1" type="primary" size="small" circle @click="addFilter">
            +
          </NButton>
          <NButton v-else type="error" size="small" circle @click="removeFilter(i)">−</NButton>
        </div>
      </div>
    </div>

    <!-- 间隔线 -->
    <div class="config-row">
      <span class="config-label">间隔线：</span>
      <NSwitch :value="showDivider" @update:value="onShowDivider" />
    </div>

    <template v-if="showDivider">
      <div class="config-row indent">
        <span class="config-label">样式：</span>
        <NSelect
          :value="dividerStyle"
          :options="DIVIDER_STYLES"
          size="small"
          class="small-select"
          @update:value="onDividerStyle"
        />
        <NColorPicker :value="dividerColor" size="small" @update:value="onDividerColor" />
        <NInputNumber
          :value="dividerWidth"
          :min="1"
          :max="10"
          size="small"
          style="width: 80px"
          @update:value="onDividerWidth"
        />
        <span class="unit">px</span>
      </div>
    </template>

    <!-- 每页条数 -->
    <div class="config-row">
      <span class="config-label">每页显示：</span>
      <NInputNumber :value="pageSize" :min="1" :max="50" size="small" style="width: 100px" @update:value="onPageSize" />
      <span class="unit">条</span>
    </div>
  </div>
</template>

<style scoped>
.filter-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.filter-row:last-child {
  margin-bottom: 0;
}
.filter-select {
  width: 150px;
}
</style>

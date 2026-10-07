<!--
  2026-10-06 chenweihua
  ArticleListConfigBlock — 文章列表组件设置块
  对齐 design/editor ArticleListConfig.vue 全量配置项：
    筛选条件（栏目/类型，可增删）/ 间隔线（开关/样式/颜色/宽度）/ 每页条数
  用 studio 原生控件极简实现，字段平铺写入 config
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';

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

const filters = ref<FilterRow[]>(structuredClone(cfg().filters ?? []));
const showDivider = ref(cfg().showDivider ?? false);
const dividerStyle = ref(cfg().dividerStyle ?? 'solid');
const dividerColor = ref(cfg().dividerColor ?? '#e5e7eb');
const dividerWidth = ref(cfg().dividerWidth ?? 1);
const pageSize = ref(cfg().pageSize ?? 10);

watch(cfg, val => {
  filters.value = structuredClone(val.filters ?? []);
  showDivider.value = val.showDivider ?? false;
  dividerStyle.value = val.dividerStyle ?? 'solid';
  dividerColor.value = val.dividerColor ?? '#e5e7eb';
  dividerWidth.value = val.dividerWidth ?? 1;
  pageSize.value = val.pageSize ?? 10;
});

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

/** 生成行 ID（时间戳 + 随机后缀，保证唯一） */
function genId(): string {
  return `f_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function addFilter() {
  filters.value.push({ id: genId() });
  commit({ filters: structuredClone(filters.value) });
}

function removeFilter(index: number) {
  filters.value.splice(index, 1);
  commit({ filters: structuredClone(filters.value) });
}

function onFilterChange(index: number, key: 'columnId' | 'typeId', val: string) {
  const row = filters.value[index];
  if (!row) return;
  row[key] = val || undefined;
  commit({ filters: structuredClone(filters.value) });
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

function onDividerWidth(val: number) {
  dividerWidth.value = val;
  commit({ dividerWidth: val });
}

function onPageSize(val: number) {
  pageSize.value = val;
  commit({ pageSize: val });
}
</script>

<template>
  <div class="article-list-config-block">
    <!-- 筛选条件 -->
    <div class="bcfg-field">
      <label class="bcfg-label">筛选条件</label>
      <div v-if="filters.length === 0" class="bcfg-hint">暂无筛选条件</div>
      <div v-for="(f, i) in filters" :key="f.id" class="bcfg-list-item bcfg-row">
        <select
          class="bcfg-select"
          :value="f.columnId ?? ''"
          @change="onFilterChange(i, 'columnId', ($event.target as HTMLSelectElement).value)"
        >
          <option value="">选择栏目</option>
          <option v-for="c in COLUMN_LIST" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
        <select
          class="bcfg-select"
          :value="f.typeId ?? ''"
          @change="onFilterChange(i, 'typeId', ($event.target as HTMLSelectElement).value)"
        >
          <option value="">选择类型</option>
          <option v-for="t in TYPE_LIST" :key="t.id" :value="t.id">{{ t.name }}</option>
        </select>
        <button type="button" class="bcfg-list-action" @click="removeFilter(i)">删除</button>
      </div>
      <button type="button" class="bcfg-list-add" @click="addFilter">+ 添加筛选条件</button>
    </div>

    <!-- 间隔线 -->
    <div class="bcfg-field">
      <label class="bcfg-check">
        <input
          type="checkbox"
          :checked="showDivider"
          @change="onShowDivider(($event.target as HTMLInputElement).checked)"
        />
        <span>显示间隔线</span>
      </label>
      <template v-if="showDivider">
        <div class="bcfg-row u-mt8">
          <select
            class="bcfg-select"
            :value="dividerStyle"
            @change="onDividerStyle(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="d in DIVIDER_STYLES" :key="d.value" :value="d.value">{{ d.label }}</option>
          </select>
          <div class="bcfg-color">
            <input
              type="color"
              :value="dividerColor"
              @input="onDividerColor(($event.target as HTMLInputElement).value)"
            />
            <span class="bcfg-color-value">{{ dividerColor }}</span>
          </div>
        </div>
        <div class="bcfg-row u-mt8">
          <span class="bcfg-label u-m0 u-noshrink">宽度</span>
          <input
            type="number"
            class="bcfg-input"
            :value="dividerWidth"
            min="1"
            max="10"
            @input="onDividerWidth(Number(($event.target as HTMLInputElement).value) || 1)"
          />
          <span class="bcfg-hint u-m0">px</span>
        </div>
      </template>
    </div>

    <!-- 每页条数 -->
    <div class="bcfg-field">
      <label class="bcfg-label">每页显示</label>
      <div class="bcfg-row">
        <input
          type="number"
          class="bcfg-input"
          :value="pageSize"
          min="1"
          max="50"
          @input="onPageSize(Number(($event.target as HTMLInputElement).value) || 1)"
        />
        <span class="bcfg-hint u-m0">条</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.u-mt8 {
  margin-top: 8px;
}
.u-m0 {
  margin: 0;
}
.u-noshrink {
  flex-shrink: 0;
}
</style>

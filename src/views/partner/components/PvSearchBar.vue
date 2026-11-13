<script setup lang="ts">
// 20261113-chenweihua：伙伴域统一检索条（可折叠筛选条，规范见 docs/20261108-可折叠搜索筛选条实现指南.md）。
// 依赖：naive-ui、全局 SvgIcon（mdi）。被依赖：PvCrud 及各列表页。
// 约束：恒为单行；关键词与已选条件全部受控（值由父级持有），本组件只回写、不存副本，
//       否则「保存视图 / 统计卡片联动筛选」这类外部状态改动会同步不过来。
import { computed, ref, useSlots } from 'vue';

interface FilterDef {
  key: string;
  label: string;
  options: { label: string; value: string }[];
}

const props = withDefaults(
  defineProps<{
    placeholder?: string;
    keyword?: string;
    filters?: FilterDef[];
    values?: Record<string, string | null>;
    keywordWidth?: string;
  }>(),
  {
    placeholder: '搜索…',
    keyword: '',
    filters: () => [],
    values: () => ({}),
    keywordWidth: '200px'
  }
);

const emit = defineEmits<{
  (e: 'update:keyword', value: string): void;
  (e: 'filter', key: string, value: string | null): void;
  (e: 'search'): void;
  (e: 'reset'): void;
}>();

const slots = useSlots();

/** 折叠区是否展开，默认收起 */
const open = ref(false);

/** 已生效的下拉条件数，收起态用它给展开按钮画提示点、展开态显示计数 */
const activeCount = computed(() => props.filters.filter(f => props.values[f.key]).length);

function onKeyword(value: string): void {
  emit('update:keyword', value);
}
function onFilter(key: string, value: string | number | null): void {
  emit('filter', key, value === null || value === '' ? null : String(value));
}

/** 搜索：查询由父级响应（多数页面是实时过滤，按钮的作用是把折叠区收回去，回到单行） */
function onSearch(): void {
  open.value = false;
  emit('search');
}
</script>

<template>
  <div class="pv-search-bar">
    <NInput
      class="sb-keyword"
      :style="{ width: keywordWidth }"
      :value="keyword"
      :placeholder="placeholder"
      clearable
      @update:value="onKeyword"
      @keyup.enter="onSearch"
    >
      <template #prefix>
        <SvgIcon icon="mdi:magnify" class="sb-icon" />
      </template>
    </NInput>

    <!--
      展开 / 收起筛选：原生 button，Enter / Space 交给浏览器。
      没有下拉条件就不渲染，只剩关键词一个输入框，比凭空多一个点开空区域的按钮诚实。
    -->
    <button
      v-if="filters.length"
      type="button"
      class="sb-toggle"
      :class="{ 'is-open': open, 'is-active': !open && activeCount > 0 }"
      :aria-expanded="open"
      :aria-label="open ? '收起筛选' : '展开筛选'"
      :title="open ? '收起筛选' : '展开筛选'"
      @click="open = !open"
    >
      <SvgIcon icon="mdi:filter-variant" class="sb-icon" />
      <span v-if="activeCount" class="sb-count">{{ activeCount }}</span>
      <SvgIcon icon="mdi:chevron-down" class="sb-icon sb-toggle-arrow" />
    </button>

    <!-- 折叠区用 template 而不是 div：包一层会让它整体占一行，把后面的搜索按钮挤到次行行首 -->
    <template v-if="open">
      <NSelect
        v-for="f in filters"
        :key="f.key"
        class="sb-select"
        :value="values[f.key]"
        :options="f.options"
        :placeholder="f.label"
        clearable
        @update:value="(v: string | number | null) => onFilter(f.key, v)"
      />
      <NButton v-if="activeCount || keyword" @click="emit('reset')">重置</NButton>
    </template>

    <NButton type="primary" @click="onSearch">搜索</NButton>

    <!-- 主操作按钮（新建 / 导出…）钉在同一行的行尾，见指南第六节 -->
    <div v-if="slots.actions" class="sb-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.pv-search-bar {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: nowrap;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

/* 关键词可压缩但有下限，窄栏先压它 */
.sb-keyword {
  flex: 0 1 auto;
  min-width: 120px;
}

.sb-select {
  flex: 0 0 auto;
  width: 130px;
}

/*
展开/收起按钮：与同排输入框同规格（30px 高 / 6px 圆角），看着是一组。
高度跟 partner-shell 里覆盖的控件高度令牌一致（20261113-chenweihua 整域统一 30px），
本按钮是原生 button、不吃 naive 主题，只能同步改这里的常量。
hover 只变图标色与描边、不给底色 —— 收起时右侧条件整体消失会让本按钮移位，
指针静止不重算 :hover，底色会残留成「常驻按下」。
*/
.sb-toggle {
  display: flex;
  flex-shrink: 0;
  gap: 2px;
  align-items: center;
  height: 30px;
  padding: 0 8px;
  color: inherit;
  cursor: pointer;
  background-color: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 6px;
  box-sizing: border-box;
}

.sb-toggle:hover {
  color: rgb(var(--primary-color, 0 122 255));
  border-color: rgb(var(--primary-color, 0 122 255) / 0.35);
}

.sb-toggle:focus-visible {
  outline: 1px solid rgb(var(--primary-color, 0 122 255));
  outline-offset: -1px;
}

.sb-toggle.is-open {
  color: rgb(var(--primary-color, 0 122 255));
}

.sb-toggle.is-active::after {
  width: 5px;
  height: 5px;
  content: '';
  background-color: rgb(var(--primary-color, 0 122 255));
  border-radius: 50%;
}

.sb-toggle :deep(.sb-toggle-arrow) {
  transition: transform 0.15s ease;
}

.sb-toggle.is-open :deep(.sb-toggle-arrow) {
  transform: rotate(180deg);
}

.sb-count {
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

/* SvgIcon 自带空的 scoped style，根 <svg> 不挂本组件的 scope 属性，必须 :deep() 才命中 */
:deep(.sb-icon) {
  font-size: 16px;
}

.sb-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}
</style>

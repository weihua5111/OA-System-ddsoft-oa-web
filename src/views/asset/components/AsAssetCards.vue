<script setup lang="ts">
// 20261219-chenweihua：资产卡片网格（台账「卡片视图」：一物一卡，扫读状态/价值/维保）。
// 依赖：naive-ui NInput/NSelect/NPagination/NEmpty/NTag、SvgIcon、demo/index（状态与关键度中文映射）。
// 被依赖：ledger.vue（与 AsTable 表格视图二选一）。
// 约束：检索/筛选/分页口径与 AsTable 完全一致（同一批 props 语义），避免表格与卡片两套口径；
//   工具栏同样 Teleport 到面板标题行，筛选默认收起（见 docs/20261108-可折叠搜索筛选条实现指南.md）；
//   状态值必须映射中文；价值字段受 showValue 控制（演示层模拟 asset:ledger:view-value 权限）。
import { computed, inject, ref, useSlots, watch } from 'vue';
import SvgIcon from '@/components/custom/svg-icon.vue';
import { assetStatusLabel, assetStatusTone, criticalityLabel, criticalityTone, fmtMoney } from '../demo';
import type { Asset } from '../demo/types';
import { AS_PANEL_HEAD_KEY } from './panel-head';
import type { AsFilter } from './AsTable.vue';

const props = withDefaults(
  defineProps<{
    rows: Asset[];
    searchKeys?: string[];
    searchPlaceholder?: string;
    filters?: AsFilter[];
    pageSize?: number;
    showValue?: boolean;
    keyword?: string;
    emptyText?: string;
  }>(),
  {
    searchKeys: () => [],
    searchPlaceholder: '搜索编码 / 名称 / 序列号 / 型号',
    filters: () => [],
    pageSize: 12,
    showValue: true,
    keyword: '',
    emptyText: '没有符合条件的资产'
  }
);

const emit = defineEmits<{ (e: 'view', row: Asset): void }>();

const slots = useSlots();

/** 工具栏 Teleport 到面板标题行（与 AsTable 同一套契约），面板外原地渲染 */
const panelHead = inject(AS_PANEL_HEAD_KEY, null);
const hasPanel = panelHead !== null;
const headTarget = computed(() => panelHead?.value ?? null);
/** 没有检索条件也没有工具栏插槽时不渲染工具栏 */
const toolbarVisible = computed(
  () => props.searchKeys.length > 0 || props.filters.length > 0 || Boolean(slots.toolbar)
);

/** 筛选区是否展开，默认收起 */
const filtersOpen = ref(false);
const kw = ref('');
const filterValues = ref<Record<string, string | null>>({});
/** 收起态下是否仍有条件生效 */
const filtersActive = computed(() =>
  props.filters.some(f => {
    const v = filterValues.value[f.key];
    return v !== null && v !== undefined && v !== '';
  })
);

const page = ref(1);

watch(
  () => props.keyword,
  v => {
    kw.value = v ?? '';
  },
  { immediate: true }
);

const filtered = computed(() => {
  const key = kw.value.trim().toLowerCase();
  return props.rows.filter(row => {
    if (key && props.searchKeys.length) {
      const hit = props.searchKeys.some(k =>
        String((row as any)[k] ?? '')
          .toLowerCase()
          .includes(key)
      );
      if (!hit) return false;
    }
    return props.filters.every(f => {
      const v = filterValues.value[f.key];
      if (v === null || v === undefined || v === '') return true;
      return String((row as any)[f.key] ?? '') === v;
    });
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / props.pageSize)));
const paged = computed(() => filtered.value.slice((page.value - 1) * props.pageSize, page.value * props.pageSize));

watch([kw, filterValues], () => {
  page.value = 1;
});

/** 净值率：净值 / 原值；原值为 0（暂估未确认）时返回 0 */
function netRate(row: Asset): number {
  return row.originalValue > 0 ? Math.round((row.netValue / row.originalValue) * 100) : 0;
}
</script>

<template>
  <div class="as-cards">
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
        <slot name="toolbar" />
      </div>
    </Teleport>

    <div v-if="paged.length" class="card-grid">
      <article
        v-for="row in paged"
        :key="row.id"
        class="asset-card"
        role="button"
        tabindex="0"
        @click="emit('view', row)"
        @keydown.enter="emit('view', row)"
      >
        <header class="card-head">
          <div class="card-title">
            <strong>{{ row.name }}</strong>
            <span class="card-no">{{ row.assetNo }}</span>
          </div>
          <div class="card-tags">
            <NTag size="small" :bordered="false" :type="assetStatusTone[row.status]">
              {{ assetStatusLabel[row.status] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="criticalityTone[row.criticality]">
              {{ criticalityLabel[row.criticality] }}
            </NTag>
          </div>
        </header>

        <dl class="card-meta">
          <div class="meta-row">
            <dt>分类</dt>
            <dd>{{ row.categoryPath }}</dd>
          </div>
          <div class="meta-row">
            <dt>归属</dt>
            <dd>{{ row.dept }} · 使用 {{ row.user ?? '—' }} · 保管 {{ row.keeper }}</dd>
          </div>
          <div class="meta-row">
            <dt>位置</dt>
            <dd>{{ row.locationPath }}</dd>
          </div>
        </dl>

        <div v-if="showValue" class="card-value">
          <div class="value-item">
            <span class="value-label">原值</span>
            <span class="value-num">{{ row.valueConfirmed ? fmtMoney(row.originalValue) : '待确认' }}</span>
          </div>
          <div class="value-item">
            <span class="value-label">净值</span>
            <span class="value-num">{{ fmtMoney(row.netValue) }}</span>
          </div>
          <div class="value-rate">
            <span class="value-label">净值率 {{ netRate(row) }}%</span>
            <span class="rate-track"><span class="rate-fill" :style="{ width: `${netRate(row)}%` }" /></span>
          </div>
        </div>

        <footer class="card-foot">
          <span class="foot-item">下次维保 {{ row.nextMaintDate ?? '—' }}</span>
          <span class="foot-item">维修 {{ row.repairCount }} 次 · 停机 {{ row.downtimeHours }} 小时</span>
          <span class="foot-link">查看履历</span>
        </footer>
      </article>
    </div>

    <NEmpty v-else :description="emptyText" size="small" />

    <div class="as-footer">
      <span class="as-total">共 {{ filtered.length }} 条</span>
      <NPagination v-model:page="page" size="small" :page-count="pageCount" />
    </div>
  </div>
</template>

<style scoped>
.as-cards {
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

/* 展开/收起筛选按钮：与 size=small 输入框同规格；hover 只换色不铺底色 */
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

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 12px;
}

.asset-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  cursor: pointer;
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}

.asset-card:hover {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 2px 10px rgb(var(--primary-color) / 0.1);
}

.card-head {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  justify-content: space-between;
}

.card-title {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.card-title strong {
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.card-no {
  font-size: 12px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.card-tags {
  display: flex;
  flex: 0 0 auto;
  gap: 4px;
}

.card-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
}

.meta-row {
  display: flex;
  gap: 8px;
  font-size: 12px;
  line-height: 18px;
}

.meta-row dt {
  flex: 0 0 auto;
  color: var(--text-3);
}

.meta-row dd {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--text-2);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.card-value {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 12px;
  padding: 10px 12px;
  background: var(--fill-2);
  border-radius: 6px;
}

.value-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.value-label {
  font-size: 11px;
  color: var(--text-3);
}

.value-num {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}

.value-rate {
  display: flex;
  grid-column: 1 / -1;
  flex-direction: column;
  gap: 4px;
}

.rate-track {
  display: block;
  height: 4px;
  overflow: hidden;
  background: var(--line-color);
  border-radius: 2px;
}

.rate-fill {
  display: block;
  height: 100%;
  background: rgb(var(--primary-color));
  border-radius: 2px;
}

.card-foot {
  display: flex;
  gap: 12px;
  align-items: center;
  padding-top: 10px;
  font-size: 12px;
  color: var(--text-3);
  border-top: 1px solid var(--line-color);
}

.foot-item {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.foot-link {
  flex: 0 0 auto;
  margin-left: auto;
  color: rgb(var(--primary-color));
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
</style>

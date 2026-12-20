<script setup lang="ts">
// 20261219-chenweihua：资产卡片网格（台账「卡片视图」：一物一卡，扫读状态/价值/维保）。
// 依赖：naive-ui NInput/NSelect/NPagination/NEmpty/NTag、demo/index（状态与关键度中文映射）。
// 被依赖：ledger.vue（与 AsTable 表格视图二选一）。
// 约束：检索/筛选/分页口径与 AsTable 完全一致（同一批 props 语义），避免表格与卡片两套口径；
//   状态值必须映射中文；价值字段受 showValue 控制（演示层模拟 asset:ledger:view-value 权限）。
import { computed, ref, watch } from 'vue';
import { assetStatusLabel, assetStatusTone, criticalityLabel, criticalityTone, fmtMoney } from '../demo';
import type { Asset } from '../demo/types';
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
    /** 页面把检索条搬到面板头时关闭内置工具栏（默认 false，既有页面不受影响） */
    hideToolbar?: boolean;
  }>(),
  {
    searchKeys: () => [],
    searchPlaceholder: '搜索编码 / 名称 / 序列号 / 型号',
    filters: () => [],
    pageSize: 12,
    showValue: true,
    keyword: '',
    emptyText: '没有符合条件的资产',
    hideToolbar: false
  }
);

const emit = defineEmits<{ (e: 'view', row: Asset): void }>();

const kw = ref('');
const filterValues = ref<Record<string, string | null>>({});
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

// 检索条上移到面板头后由外部筛行：行数变少可能把当前页顶出范围，越界时收到末页
watch(pageCount, count => {
  if (page.value > count) page.value = count;
});

/** 净值率：净值 / 原值；原值为 0（暂估未确认）时返回 0 */
function netRate(row: Asset): number {
  return row.originalValue > 0 ? Math.round((row.netValue / row.originalValue) * 100) : 0;
}
</script>

<template>
  <div class="as-cards">
    <div v-if="!hideToolbar" class="as-toolbar">
      <NInput
        v-if="searchKeys.length"
        v-model:value="kw"
        class="as-search"
        size="small"
        clearable
        :placeholder="searchPlaceholder"
      />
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
    </div>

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
  width: 240px;
}

.as-filter {
  width: 160px;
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

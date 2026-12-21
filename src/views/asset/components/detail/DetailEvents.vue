<script setup lang="ts">
// 20261220-chenweihua：资产详情「事件时间轴」（分页 20 + 按事件类型过滤 + 时间倒序）。
// 依赖：asset-detail 事件分页接口、use-asset-detail 事件类型映射。被依赖：ledger-detail.vue。
// 约束：事件类型枚举来自 02 册 §2.6.2；切换页签后不重复请求由 NTabPane show:lazy 保证。
import { onBeforeUnmount, ref, watch } from 'vue';
import { getAssetDetailEvents } from '@/service/api/asset-detail';
import type { AssetEventVO } from '@/types/api/asset-detail';
import { demoEvents } from '../../demo/detail';
import { isBackendMode } from '../../demo/source';
import { EVENT_TYPE_OPTIONS, errorText, eventTypeLabel, textOrDash } from '../../composables/use-asset-detail';

const props = defineProps<{ assetId: string }>();

const rows = ref<AssetEventVO[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = 20;
const eventType = ref<string | null>(null);
const loading = ref(false);
const error = ref('');
let seq = 0;

async function load(): Promise<void> {
  if (!isBackendMode()) {
    // 演示态读演示种子（不发请求）；演示事件的 type 是中文名，按下拉项的 label 匹配
    seq += 1;
    const all = demoEvents(props.assetId);
    const picked = eventType.value
      ? (EVENT_TYPE_OPTIONS.find(item => item.value === eventType.value)?.label ?? eventType.value)
      : '';
    const filtered = picked ? all.filter(item => item.eventType === picked) : all;
    total.value = filtered.length;
    rows.value = filtered.slice((pageNum.value - 1) * pageSize, pageNum.value * pageSize);
    loading.value = false;
    error.value = '';
    return;
  }
  const id = props.assetId;
  if (!id) {
    rows.value = [];
    total.value = 0;
    error.value = '缺少资产 ID';
    return;
  }
  seq += 1;
  const current = seq;
  loading.value = true;
  error.value = '';
  try {
    const page = await getAssetDetailEvents(id, {
      pageNum: pageNum.value,
      pageSize,
      eventType: eventType.value || undefined
    });
    if (current !== seq) return;
    const list = Array.isArray(page?.rows) ? page.rows : [];
    rows.value = [...list].sort((a, b) => String(b.eventTime ?? '').localeCompare(String(a.eventTime ?? '')));
    total.value = Number(page?.total ?? list.length) || list.length;
  } catch (e) {
    if (current !== seq) return;
    rows.value = [];
    total.value = 0;
    error.value = errorText(e);
  } finally {
    if (current === seq) loading.value = false;
  }
}

watch(
  [() => props.assetId, () => isBackendMode()],
  () => {
    pageNum.value = 1;
    eventType.value = null;
    load();
  },
  { immediate: true }
);

function onFilterChange(value?: string | null): void {
  eventType.value = value ?? null;
  pageNum.value = 1;
  load();
}

function onPageChange(page: number): void {
  pageNum.value = page;
  load();
}

onBeforeUnmount(() => {
  seq += 1;
});

function changeText(item: AssetEventVO): { before: string; after: string } {
  return {
    before: item.fromValue ?? item.beforeJson ?? '',
    after: item.toValue ?? item.afterJson ?? ''
  };
}
</script>

<template>
  <div class="events-panel">
    <div class="events-toolbar">
      <NSelect
        v-model:value="eventType"
        class="type-select"
        size="small"
        clearable
        placeholder="按事件类型过滤"
        :options="EVENT_TYPE_OPTIONS"
        @update:value="onFilterChange"
      />
      <span class="events-count">共 {{ total }} 条 · 按事件时间倒序</span>
    </div>

    <div v-if="loading" class="events-state">
      <NSpin size="small" />
      <span>正在加载事件流水…</span>
    </div>

    <div v-else-if="error" class="events-state">
      <NAlert type="error" :bordered="false">{{ error || '请求失败，请稍后重试' }}</NAlert>
      <NButton size="small" type="primary" @click="load">重试</NButton>
    </div>

    <template v-else-if="rows.length">
      <div class="timeline">
        <div v-for="item in rows" :key="item.id" class="tl-row">
          <span class="tl-dot" />
          <div class="tl-main">
            <div class="tl-head">
              <strong>{{ eventTypeLabel(item.eventType) }}</strong>
              <span class="tl-meta">
                {{ textOrDash(item.eventTime) }} · {{ textOrDash(item.operatorName ?? item.operator) }}
              </span>
            </div>
            <div v-if="changeText(item).before || changeText(item).after" class="tl-change">
              <span class="tl-before">{{ changeText(item).before || '—' }}</span>
              <span class="tl-arrow">→</span>
              <span class="tl-after">{{ changeText(item).after || '—' }}</span>
            </div>
            <div v-if="item.remark" class="tl-note">{{ item.remark }}</div>
            <div v-if="item.billId" class="tl-bill">关联单据：{{ item.billId }}</div>
          </div>
        </div>
      </div>

      <div class="events-pager">
        <NPagination
          :page="pageNum"
          :page-size="pageSize"
          :item-count="total"
          size="small"
          @update:page="onPageChange"
        />
      </div>
    </template>

    <NEmpty v-else description="暂无事件记录" size="small" />
  </div>
</template>

<style scoped>
.events-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.events-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}

.type-select {
  width: 220px;
}

.events-count {
  font-size: 12px;
  color: var(--text-3);
}

.events-state {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
  padding: 12px 0;
  font-size: 13px;
  color: var(--text-2);
}

.timeline {
  display: flex;
  flex-direction: column;
}

.tl-row {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 10px 6px;
  border-bottom: 1px solid var(--line-color);
}

.tl-row:last-of-type {
  border-bottom: 0;
}

.tl-dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  margin-top: 6px;
  background: rgb(var(--primary-color));
  border-radius: 50%;
}

.tl-main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.tl-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
}

.tl-head strong {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.tl-meta {
  font-size: 12px;
  color: var(--text-3);
}

.tl-change {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  font-size: 12px;
}

.tl-before {
  color: var(--text-3);
}

.tl-arrow {
  color: var(--text-4);
}

.tl-after {
  color: var(--text-2);
}

.tl-note {
  font-size: 12px;
  color: var(--text-2);
}

.tl-bill {
  font-size: 12px;
  color: rgb(var(--primary-color));
}

.events-pager {
  display: flex;
  justify-content: flex-end;
}
</style>

<script setup lang="ts">
/**
 * Studio 生成历史列表（20261228 STUDIO-FE-07）：HistoryList v2 白名单组件。
 * 行数据来自投影（items），列字段由契约 fields 白名单决定；
 * 状态/耗时/token/失败原因纯展示，重试动作只接受契约 actions 白名单内的已注册 Action。
 */
import { computed } from 'vue';
import { safeCell } from '../moduleEntry';

interface HistoryRow {
  key: string;
  cells: Array<{ field: string; value: string }>;
  retryAction: string;
  raw: Record<string, unknown>;
}

const props = withDefaults(
  defineProps<{
    fields?: string[];
    data?: Record<string, unknown> | null;
    actions?: string[];
    source?: string;
    title?: string;
  }>(),
  { fields: () => [], data: null, actions: () => [], source: '', title: '生成历史' }
);

const emit = defineEmits<{
  invoke: [action: string, row: Record<string, unknown>];
}>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function formatValue(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '—';
  return safeCell(raw);
}

const displayFields = computed(() => props.fields.filter(field => field !== 'items' && field !== 'retryAction'));

const rows = computed<HistoryRow[]>(() => {
  const raw = props.data?.items;
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((item, index) => {
    const retryRaw = typeof item.retryAction === 'string' ? item.retryAction : '';
    return {
      key: String(index),
      cells: displayFields.value.map(field => ({ field, value: formatValue(item[field]) })),
      retryAction: retryRaw && props.actions.includes(retryRaw) ? retryRaw : '',
      raw: item
    };
  });
});

function triggerRetry(row: HistoryRow): void {
  if (row.retryAction) emit('invoke', row.retryAction, row.raw);
}
</script>

<template>
  <NCard size="small" class="sh-history" :data-source="source">
    <template #header>
      <span class="sh-history-title">{{ title }}</span>
    </template>
    <div v-if="!fields.length" class="sh-history-empty" role="status">契约未声明 HistoryList 字段。</div>
    <div v-else-if="!rows.length" class="sh-history-empty" role="status">暂无生成历史，查询草稿列表后展示。</div>
    <div v-else class="sh-rows" role="table" aria-label="生成历史">
      <div v-for="row in rows" :key="row.key" class="sh-row" data-history-row role="row">
        <div class="sh-cells">
          <span v-for="cell in row.cells" :key="cell.field" class="sh-cell" :data-field="cell.field">
            <span class="sh-cell-label">{{ cell.field }}</span>
            <span class="sh-cell-value">{{ cell.value }}</span>
          </span>
        </div>
        <NButton
          v-if="row.retryAction"
          size="tiny"
          data-role="history-retry"
          :data-action="row.retryAction"
          @click="triggerRetry(row)"
        >
          重试
        </NButton>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.sh-history-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.sh-history-empty {
  color: var(--text-2);
  font-size: 12px;
}
.sh-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.sh-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 8px;
  border: 1px solid var(--line-color);
  border-radius: 5px;
  background: var(--fill-2);
}
.sh-cells {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  min-width: 0;
}
.sh-cell {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  font-size: 12px;
}
.sh-cell-label {
  color: var(--text-2);
}
.sh-cell-value {
  color: var(--text-1);
  word-break: break-word;
}
</style>

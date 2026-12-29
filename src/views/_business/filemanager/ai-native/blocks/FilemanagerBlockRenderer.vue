<script setup lang="ts">
/**
 * 文件域受控块统一渲染器（20261228-chenweihua）。
 * 安全红线：显式 v-if/v-else-if 白名单分发，无 v-html / 动态组件 / 动态 import；未知块走安全兜底。
 */
import { computed } from 'vue';
import FilemanagerApprovalCard from './FilemanagerApprovalCard.vue';
import {
  type DraftSection,
  FILE_BLOCK_TYPES,
  type FileApprovalCardData,
  type FileBlockAction,
  type FilemanagerBlock,
  type KpiGridItem,
  type NextActionItem,
  type TableColumn,
  type TableRow,
  type TimelineItem
} from './types';

const props = withDefaults(
  defineProps<{ block: FilemanagerBlock; busy?: boolean; interactive?: boolean }>(),
  { busy: false, interactive: true }
);

const emit = defineEmits<{
  (e: 'blockAction', payload: { blockId: string; action: FileBlockAction }): void;
  (e: 'ask', payload: { blockId: string; prompt: string }): void;
  (e: 'approvalAction', payload: { proposalAction: 'confirm' | 'approve' | 'reject' | 'cancel' | 'route'; route?: string }): void;
}>();

defineOptions({ name: 'FilemanagerBlockRenderer' });

const TYPE_LABELS: Record<string, string> = {
  kpiGrid: '指标概览',
  dataTable: '数据表格',
  objectCards: '对象卡片',
  approvalCard: '写操作审批',
  timeline: '操作轨迹',
  notice: '提示',
  nextActions: '下一步建议',
  draftDocument: '元数据摘要'
};

const known = computed(() => FILE_BLOCK_TYPES.includes(props.block.type));
const typeLabel = computed(() => TYPE_LABELS[props.block.type] || '未知内容块');
const displayTitle = computed(() => props.block.title || typeLabel.value);
const sourceRefs = computed(() => props.block.sourceRefs ?? []);
const chromeActions = computed<FileBlockAction[]>(() => props.block.actions ?? []);
const fallbackRoute = computed(() => {
  const route = props.block.fallbackRoute || '';
  return route.startsWith('/') && !route.startsWith('//') ? route : '';
});
const dataReady = computed(() => props.block.dataReady !== false);
const chromeNotice = computed(() => {
  if (props.block.notice) return props.block.notice;
  if (!dataReady.value) return '数据未就绪，可前往传统视图查看完整内容。';
  return '';
});
const dataRecord = computed<Record<string, unknown>>(() => props.block.data ?? {});
const kpiItems = computed<KpiGridItem[]>(() =>
  Array.isArray(dataRecord.value.items) ? (dataRecord.value.items as KpiGridItem[]) : []
);
const tableColumns = computed<TableColumn[]>(() =>
  Array.isArray(dataRecord.value.columns) ? (dataRecord.value.columns as TableColumn[]) : []
);
const tableRows = computed<TableRow[]>(() =>
  Array.isArray(dataRecord.value.rows) ? (dataRecord.value.rows as TableRow[]) : []
);
const rowActions = computed<Array<{ id: string; label: string; askPrefix: string; field: string }>>(() =>
  Array.isArray(dataRecord.value.rowActions)
    ? (dataRecord.value.rowActions as Array<{ id: string; label: string; askPrefix: string; field: string }>)
    : []
);
const nextActionItems = computed<NextActionItem[]>(() =>
  Array.isArray(dataRecord.value.items) ? (dataRecord.value.items as NextActionItem[]) : []
);
const draftSections = computed<DraftSection[]>(() =>
  Array.isArray(dataRecord.value.sections) ? (dataRecord.value.sections as DraftSection[]) : []
);
const timelineItems = computed<TimelineItem[]>(() =>
  Array.isArray(dataRecord.value.items) ? (dataRecord.value.items as TimelineItem[]) : []
);
const noticeData = computed(() => {
  const level = dataRecord.value.level;
  return {
    level: level === 'warn' || level === 'error' || level === 'success' ? level : 'info',
    text: typeof dataRecord.value.text === 'string' ? dataRecord.value.text : props.block.notice || ''
  };
});
const approvalData = computed<FileApprovalCardData>(() => dataRecord.value as unknown as FileApprovalCardData);
const unknownSummary = computed(() => {
  try {
    const text = JSON.stringify(props.block.data ?? {});
    return text.length > 200 ? `${text.slice(0, 200)}…` : text;
  } catch {
    return '（无法序列化的块数据）';
  }
});

function canRoute(route: unknown): route is string {
  return typeof route === 'string' && route.startsWith('/') && !route.startsWith('//');
}

function emitRoute(route?: string, label = '打开传统视图'): void {
  if (!props.interactive || !canRoute(route)) return;
  emit('blockAction', {
    blockId: props.block.id,
    action: { id: `${props.block.id}-route`, label, kind: 'ROUTE', route }
  });
}

function onChromeAction(action: FileBlockAction): void {
  if (!props.interactive) return;
  if (action.kind === 'ROUTE') emitRoute(action.route, action.label);
  else if (action.kind === 'CAPABILITY' && action.capabilityId) {
    emit('ask', { blockId: props.block.id, prompt: action.capabilityId });
  } else if (action.kind === 'ASK' && action.prompt) {
    emit('ask', { blockId: props.block.id, prompt: action.prompt });
  }
}

function onRowAction(row: TableRow, action: { askPrefix: string; field: string }): void {
  const value = row[action.field];
  if (value === null || value === undefined || value === '') return;
  emit('ask', { blockId: props.block.id, prompt: `${action.askPrefix}${value}` });
}

function onNextAction(item: NextActionItem): void {
  if (!props.interactive) return;
  if (item.kind === 'ROUTE') emitRoute(item.route, item.label);
  else if (item.kind === 'CAPABILITY' && item.capabilityId) {
    emit('ask', { blockId: props.block.id, prompt: item.capabilityId });
  } else if (item.kind === 'ASK' && item.prompt) {
    emit('ask', { blockId: props.block.id, prompt: item.prompt });
  }
}

function onApprovalAction(payload: { proposalAction: 'confirm' | 'approve' | 'reject' | 'cancel' | 'route'; route?: string }): void {
  if (payload.proposalAction === 'route') emitRoute(payload.route, '打开传统视图');
  else emit('approvalAction', payload);
}
</script>

<template>
  <section
    class="fm-block"
    :class="{ 'is-not-ready': !dataReady }"
    :data-block-type="block.type"
    :data-block-id="block.id"
  >
    <header class="fm-block-head">
      <div class="fm-block-title-wrap">
        <span class="fm-block-type">{{ typeLabel }}</span>
        <h4 v-if="displayTitle" class="fm-block-title">{{ displayTitle }}</h4>
      </div>
      <div class="fm-block-actions">
        <button
          v-for="action in chromeActions"
          :key="action.id"
          type="button"
          class="fm-block-link"
          @click="onChromeAction(action)"
        >
          {{ action.label }}
        </button>
      </div>
    </header>

    <p v-if="chromeNotice" class="fm-block-notice">{{ chromeNotice }}</p>

    <template v-if="!known">
      <div class="fm-unknown">
        <p>当前版本不支持该块（{{ block.type }}），仅显示安全摘要。</p>
        <pre>{{ unknownSummary }}</pre>
        <button v-if="fallbackRoute && interactive" type="button" class="fm-block-link" @click="emitRoute()">
          打开传统视图
        </button>
      </div>
    </template>

    <template v-else-if="block.type === 'approvalCard'">
      <FilemanagerApprovalCard :data="approvalData" :busy="busy" :interactive="interactive" @action="onApprovalAction" />
    </template>

    <template v-else-if="block.type === 'kpiGrid'">
      <div class="fm-kpi-grid">
        <div v-for="item in kpiItems" :key="item.key" class="fm-kpi-item">
          <span class="fm-kpi-label">{{ item.label }}</span>
          <strong class="fm-kpi-value">{{ item.value }}<small v-if="item.unit"> {{ item.unit }}</small></strong>
        </div>
      </div>
    </template>

    <template v-else-if="block.type === 'dataTable'">
      <div class="fm-table-wrap">
        <table class="fm-table">
          <thead>
            <tr>
              <th v-for="col in tableColumns" :key="col.key">{{ col.label }}</th>
              <th v-if="rowActions.length && interactive">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!tableRows.length">
              <td :colspan="tableColumns.length + (rowActions.length ? 1 : 0)" class="fm-table-empty">
                暂无数据，可前往传统视图办理。
              </td>
            </tr>
            <tr v-for="(row, idx) in tableRows" :key="String(row.fileId ?? idx)">
              <td v-for="col in tableColumns" :key="col.key">{{ row[col.key] ?? '—' }}</td>
              <td v-if="rowActions.length && interactive">
                <button
                  v-for="action in rowActions"
                  :key="action.id"
                  type="button"
                  class="fm-block-link"
                  @click="onRowAction(row, action)"
                >
                  {{ action.label }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template v-else-if="block.type === 'notice'">
      <p class="fm-notice" :class="`notice-${noticeData.level}`">{{ noticeData.text }}</p>
    </template>

    <template v-else-if="block.type === 'nextActions'">
      <div class="fm-next-actions">
        <button
          v-for="(item, idx) in nextActionItems"
          :key="`${item.label}-${idx}`"
          type="button"
          class="fm-next-btn"
          @click="onNextAction(item)"
        >
          {{ item.label }}
        </button>
      </div>
    </template>

    <template v-else-if="block.type === 'draftDocument'">
      <div class="fm-draft">
        <div v-for="section in draftSections" :key="section.heading" class="fm-draft-section">
          <strong>{{ section.heading }}</strong>
          <p v-for="(point, idx) in section.points" :key="idx">{{ point }}</p>
        </div>
      </div>
    </template>

    <template v-else-if="block.type === 'timeline'">
      <ol class="fm-timeline">
        <li v-for="(item, idx) in timelineItems" :key="idx">
          <span class="fm-timeline-at">{{ item.at }}</span>
          <strong>{{ item.action }}</strong>
          <span>{{ item.actor }}</span>
          <p>{{ item.detail }}</p>
        </li>
      </ol>
    </template>

    <template v-else-if="block.type === 'objectCards'">
      <p class="fm-block-notice">当前块仅支持只读摘要；完整操作请前往传统视图。</p>
    </template>

    <footer class="fm-block-foot">
      <span v-if="sourceRefs.length" class="fm-block-refs">
        来源：{{ sourceRefs.slice(0, 3).map(ref => ref.title || ref.id).join('、') }}
        <template v-if="sourceRefs.length > 3"> 等 {{ sourceRefs.length }} 项</template>
      </span>
      <span v-else class="fm-block-refs">无来源引用</span>
      <button v-if="fallbackRoute && interactive" type="button" class="fm-block-link" @click="emitRoute()">
        传统视图兜底
      </button>
    </footer>
  </section>
</template>

<style src="./filemanager-block.css"></style>

<script setup lang="ts">
/**
 * 流程域受控块统一渲染器（白名单块 + UnknownBlockFallback）。
 * 安全红线：
 * 1) 禁止 v-html / innerHTML / 动态 <component :is> / 动态 import，全部使用 {{ }} 插值；
 * 2) 按 block.type 用显式 v-if / v-else-if 分发到白名单结构，未知类型走安全兜底摘要；
 * 3) 块内不 import 业务 store、不直接 router.push，交互统一 emits 上报工作台/runtime。
 */
import { computed } from 'vue';
import WorkflowApprovalCard from './WorkflowApprovalCard.vue';
import {
  type DraftSection,
  type KpiGridItem,
  type NextActionItem,
  type NoticeData,
  type ObjectCardItem,
  type RowActionDef,
  type TableColumn,
  type TableRow,
  type TimelineItem,
  type WorkflowApprovalActionPayload,
  type WorkflowBlock,
  type WorkflowBlockAction,
  isWorkflowBlockType
} from './types';

const props = withDefaults(
  defineProps<{
    block: WorkflowBlock;
    interactive?: boolean;
    approvalState?: string;
  }>(),
  { interactive: true, approvalState: '' }
);

const emit = defineEmits<{
  (e: 'blockAction', payload: { blockId: string; action: WorkflowBlockAction }): void;
  (e: 'ask', payload: { blockId: string; prompt: string }): void;
  (e: 'approvalAction', payload: WorkflowApprovalActionPayload): void;
}>();

defineOptions({ name: 'WorkflowBlockRenderer' });

const TYPE_LABELS: Record<string, string> = {
  kpiGrid: '指标概览',
  dataTable: '数据表格',
  objectCards: '对象卡片',
  approvalCard: '写操作审批',
  timeline: '操作轨迹',
  notice: '提示',
  nextActions: '下一步建议',
  draftDocument: '草稿文档'
};

const known = computed(() => isWorkflowBlockType(props.block.type));
const typeLabel = computed(() => TYPE_LABELS[props.block.type] || '未知内容块');
const displayTitle = computed(() => props.block.title || typeLabel.value);
const sourceRefs = computed(() => props.block.sourceRefs ?? []);
const chromeActions = computed<WorkflowBlockAction[]>(() => props.block.actions ?? []);
const fallbackRoute = computed(() => {
  const route = props.block.fallbackRoute || '';
  return route.startsWith('/') && !route.startsWith('//') ? route : '';
});
const dataReady = computed(() => props.block.dataReady !== false);
const chromeNotice = computed(() => {
  if (props.block.notice) return props.block.notice;
  if (!dataReady.value) return '数据未就绪，可前往经典页面查看完整内容。';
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
const rowActions = computed<RowActionDef[]>(() =>
  Array.isArray(dataRecord.value.rowActions) ? (dataRecord.value.rowActions as RowActionDef[]) : []
);
const pagination = computed(() => {
  const raw = dataRecord.value.pagination as { page?: number; pageSize?: number; total?: number } | undefined;
  if (!raw || typeof raw.total !== 'number') return null;
  return { page: raw.page ?? 1, pageSize: raw.pageSize ?? 10, total: raw.total };
});
const objectItems = computed<ObjectCardItem[]>(() =>
  Array.isArray(dataRecord.value.items) ? (dataRecord.value.items as ObjectCardItem[]) : []
);
const timelineItems = computed<TimelineItem[]>(() =>
  Array.isArray(dataRecord.value.items) ? (dataRecord.value.items as TimelineItem[]) : []
);
const nextActionItems = computed<NextActionItem[]>(() =>
  Array.isArray(dataRecord.value.items) ? (dataRecord.value.items as NextActionItem[]) : []
);
const draftSections = computed<DraftSection[]>(() =>
  Array.isArray(dataRecord.value.sections) ? (dataRecord.value.sections as DraftSection[]) : []
);
const draftFormats = computed<string[]>(() =>
  Array.isArray(dataRecord.value.exportFormats) ? (dataRecord.value.exportFormats as string[]) : []
);
const noticeData = computed<NoticeData>(() => {
  const level = dataRecord.value.level;
  return {
    level: level === 'warn' || level === 'error' || level === 'success' ? level : 'info',
    text: typeof dataRecord.value.text === 'string' ? dataRecord.value.text : props.block.notice || ''
  };
});
const unknownSummary = computed(() => {
  try {
    const text = JSON.stringify(props.block.data ?? {});
    return text.length > 200 ? `${text.slice(0, 200)}…` : text;
  } catch {
    return '（无法序列化的块数据）';
  }
});

/* ---------------- 交互上报 ---------------- */
function canRoute(route: unknown): route is string {
  return typeof route === 'string' && route.startsWith('/') && !route.startsWith('//');
}

function emitRoute(route: string, id?: string, label?: string): void {
  if (!props.interactive || !canRoute(route)) return;
  emit('blockAction', {
    blockId: props.block.id,
    action: { id: id || `${props.block.id}-route`, label: label || '打开页面', kind: 'ROUTE', route }
  });
}

function onChromeAction(action: WorkflowBlockAction): void {
  if (!props.interactive) return;
  if (action.kind === 'ROUTE') {
    emitRoute(action.route || '', action.id, action.label);
    return;
  }
  if (action.kind === 'ASK' && action.prompt) {
    emit('ask', { blockId: props.block.id, prompt: action.prompt });
    return;
  }
  emit('blockAction', { blockId: props.block.id, action });
}

function onFallbackRoute(): void {
  if (fallbackRoute.value) emitRoute(fallbackRoute.value, `${props.block.id}-fallback`, '打开经典页面');
}

function onSourceRefRoute(ref: { route?: string; title?: string; id: string }): void {
  if (!ref.route) return;
  emitRoute(ref.route, `${props.block.id}-source-${ref.id}`, `查看 ${ref.title || ref.id}`);
}

function onObjectRoute(item: ObjectCardItem): void {
  if (item.route) emitRoute(item.route, `${props.block.id}-card-${item.id}`, `查看 ${item.title}`);
}

function hasRowActionValue(row: TableRow, def: RowActionDef): boolean {
  const value = row[def.field];
  return value !== null && value !== undefined && String(value).trim() !== '';
}

function onRowAction(row: TableRow, def: RowActionDef): void {
  if (!props.interactive) return;
  const value = row[def.field];
  if (value === null || value === undefined || String(value).trim() === '') return;
  emit('ask', { blockId: props.block.id, prompt: `${def.askPrefix}${String(value).trim()}` });
}

function onNextAction(item: NextActionItem, index: number): void {
  if (!props.interactive) return;
  if (item.kind === 'ROUTE' && canRoute(item.route)) {
    emitRoute(item.route, `${props.block.id}-next-${index}`, item.label);
    return;
  }
  if (item.kind === 'CAPABILITY' && item.capabilityId) {
    emit('blockAction', {
      blockId: props.block.id,
      action: {
        id: `${props.block.id}-next-${index}`,
        label: item.label,
        kind: 'CAPABILITY',
        capabilityId: item.capabilityId,
        requiresApproval: item.requiresApproval
      }
    });
    return;
  }
  if (item.kind === 'ASK' && item.prompt) {
    emit('ask', { blockId: props.block.id, prompt: item.prompt });
  }
}

function onApprovalAction(payload: WorkflowApprovalActionPayload): void {
  emit('approvalAction', payload);
}

function onChildBlockAction(payload: { blockId: string; action: WorkflowBlockAction }): void {
  emit('blockAction', payload);
}

function cellText(value: string | number | boolean | null): string {
  if (value === null || value === undefined) return '—';
  return String(value);
}

function kpiSourceText(item: KpiGridItem): string {
  if (!item.sourceRef) return '';
  return `来源：${item.sourceRef.type}/${item.sourceRef.id}${item.sourceRef.metricKey ? ` · ${item.sourceRef.metricKey}` : ''}`;
}
</script>

<template>
  <article
    class="wf-block"
    :class="[`wf-block-${known ? block.type : 'unknown'}`, { 'is-not-ready': !dataReady }]"
    :data-block-type="block.type"
    :data-block-id="block.id"
    :data-block-ready="dataReady ? 'true' : 'false'"
  >
    <header class="wf-block-head">
      <div class="wf-block-title-wrap">
        <span class="wf-block-type">{{ typeLabel }}</span>
        <h4 class="wf-block-title">{{ displayTitle }}</h4>
      </div>
      <div v-if="fallbackRoute" class="wf-block-head-actions">
        <button
          type="button"
          class="wf-btn wf-btn-ghost wf-btn-xs"
          :disabled="!interactive"
          :aria-label="`在经典页面打开：${displayTitle}`"
          @click="onFallbackRoute"
        >
          经典页面
        </button>
      </div>
    </header>

    <p v-if="chromeNotice" class="wf-block-notice" role="status">{{ chromeNotice }}</p>

    <!-- kpiGrid -->
    <template v-if="block.type === 'kpiGrid'">
      <div v-if="kpiItems.length" class="wf-kpi-grid">
        <div v-for="item in kpiItems" :key="item.key" class="wf-kpi-item" :data-kpi-key="item.key">
          <span class="wf-kpi-label">{{ item.label }}</span>
          <span class="wf-kpi-value" :class="`tone-${item.tone || 'default'}`">
            {{ item.value }}
            <small v-if="item.unit" class="wf-kpi-unit">{{ item.unit }}</small>
          </span>
          <span v-if="item.sourceRef" class="wf-kpi-source">{{ kpiSourceText(item) }}</span>
        </div>
      </div>
      <p v-else class="wf-empty">暂无可展示指标，可前往经典页面查看。</p>
    </template>

    <!-- dataTable -->
    <template v-else-if="block.type === 'dataTable'">
      <div v-if="tableRows.length" class="wf-table-wrap">
        <table class="wf-table">
          <thead>
            <tr>
              <th v-for="col in tableColumns" :key="col.key">{{ col.label }}</th>
              <th v-if="rowActions.length" class="wf-th-action">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, rowIndex) in tableRows" :key="rowIndex">
              <td v-for="col in tableColumns" :key="col.key">{{ cellText(row[col.key]) }}</td>
              <td v-if="rowActions.length" class="wf-td-action">
                <button
                  v-for="def in rowActions"
                  :key="def.id"
                  type="button"
                  class="wf-btn wf-btn-link wf-btn-xs"
                  :disabled="!interactive || !hasRowActionValue(row, def)"
                  :aria-label="`${def.label}：${cellText(row[def.field])}`"
                  @click="onRowAction(row, def)"
                >
                  {{ def.label }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="wf-empty">{{ block.notice || '暂无数据，可前往经典页面查看更多。' }}</p>
      <div v-if="pagination" class="wf-table-foot">
        共 {{ pagination.total }} 条 · 第 {{ pagination.page }} 页 · 每页 {{ pagination.pageSize }} 条
      </div>
    </template>

    <!-- objectCards -->
    <template v-else-if="block.type === 'objectCards'">
      <div v-if="objectItems.length" class="wf-cards">
        <div v-for="item in objectItems" :key="`${item.type}-${item.id}`" class="wf-card">
          <div class="wf-card-head">
            <strong>{{ item.title }}</strong>
            <span v-if="item.status" class="wf-chip">{{ item.status }}</span>
          </div>
          <div class="wf-card-meta">
            <span>{{ item.type }} / {{ item.id }}</span>
          </div>
          <dl v-if="item.metrics?.length" class="wf-card-metrics">
            <div v-for="metric in item.metrics" :key="metric.label" class="wf-card-metric">
              <dt>{{ metric.label }}</dt>
              <dd>{{ metric.value }}</dd>
            </div>
          </dl>
          <button
            v-if="canRoute(item.route)"
            type="button"
            class="wf-btn wf-btn-ghost wf-btn-xs"
            :disabled="!interactive"
            :aria-label="`查看 ${item.title}`"
            @click="onObjectRoute(item)"
          >
            查看详情
          </button>
        </div>
      </div>
      <p v-else class="wf-empty">暂无对象卡片，可前往经典页面查看。</p>
    </template>

    <!-- approvalCard -->
    <template v-else-if="block.type === 'approvalCard'">
      <WorkflowApprovalCard
        :block="block"
        :interactive="interactive"
        :approval-state="approvalState"
        @approval-action="onApprovalAction"
        @block-action="onChildBlockAction"
      />
    </template>

    <!-- timeline -->
    <template v-else-if="block.type === 'timeline'">
      <ol v-if="timelineItems.length" class="wf-timeline">
        <li v-for="(item, index) in timelineItems" :key="`${item.at}-${index}`" class="wf-timeline-item">
          <span class="wf-timeline-dot" aria-hidden="true"></span>
          <div class="wf-timeline-body">
            <div class="wf-timeline-head">
              <strong>{{ item.action }}</strong>
              <span class="wf-timeline-actor">{{ item.actor }}</span>
              <time class="wf-timeline-at">{{ item.at }}</time>
            </div>
            <p class="wf-timeline-detail">{{ item.detail }}</p>
          </div>
        </li>
      </ol>
      <p v-else class="wf-empty">{{ block.notice || '暂无步骤或审批记录。' }}</p>
    </template>

    <!-- notice -->
    <template v-else-if="block.type === 'notice'">
      <div class="wf-notice" :class="`level-${noticeData.level}`" role="status">
        {{ noticeData.text || block.notice || '暂无提示' }}
      </div>
    </template>

    <!-- nextActions -->
    <template v-else-if="block.type === 'nextActions'">
      <div v-if="nextActionItems.length" class="wf-next-actions">
        <button
          v-for="(item, index) in nextActionItems"
          :key="`${item.label}-${index}`"
          type="button"
          class="wf-btn wf-btn-ghost"
          :disabled="!interactive"
          :aria-label="item.label"
          @click="onNextAction(item, index)"
        >
          {{ item.label }}
          <span v-if="item.requiresApproval" class="wf-chip wf-chip-warn">需审批</span>
        </button>
      </div>
      <p v-else class="wf-empty">暂无下一步建议。</p>
    </template>

    <!-- draftDocument -->
    <template v-else-if="block.type === 'draftDocument'">
      <div class="wf-draft">
        <p v-if="typeof dataRecord.title === 'string' && dataRecord.title" class="wf-draft-title">
          {{ dataRecord.title }}
        </p>
        <section
          v-for="(section, index) in draftSections"
          :key="`${section.heading}-${index}`"
          class="wf-draft-section"
        >
          <h5>{{ section.heading }}</h5>
          <ul>
            <li v-for="(point, pointIndex) in section.points" :key="pointIndex">{{ point }}</li>
          </ul>
        </section>
        <p v-if="!draftSections.length" class="wf-empty">草稿暂无内容。</p>
        <div v-if="draftFormats.length" class="wf-draft-foot">
          支持导出格式：{{ draftFormats.join(' / ') }}（导出与打印请前往经典页面）
        </div>
      </div>
    </template>

    <!-- UnknownBlockFallback -->
    <template v-else>
      <div class="wf-unknown" role="status">
        <strong>当前版本不支持该块</strong>
        <p>类型：{{ block.type || '未知' }}；已展示安全摘要，可前往经典页面查看完整内容。</p>
        <code class="wf-unknown-summary">{{ unknownSummary }}</code>
        <button
          v-if="fallbackRoute"
          type="button"
          class="wf-btn wf-btn-ghost wf-btn-xs"
          :disabled="!interactive"
          aria-label="在经典页面打开"
          @click="onFallbackRoute"
        >
          打开经典页面
        </button>
      </div>
    </template>

    <footer v-if="chromeActions.length || sourceRefs.length" class="wf-block-foot">
      <div v-if="chromeActions.length" class="wf-block-actions">
        <button
          v-for="action in chromeActions"
          :key="action.id"
          type="button"
          class="wf-btn wf-btn-ghost wf-btn-xs"
          :disabled="!interactive"
          :aria-label="action.label"
          @click="onChromeAction(action)"
        >
          {{ action.label }}
        </button>
      </div>
      <div v-if="sourceRefs.length" class="wf-source-refs">
        <span class="wf-source-label">来源</span>
        <button
          v-for="sourceRef in sourceRefs"
          :key="`${sourceRef.type}-${sourceRef.id}`"
          type="button"
          class="wf-source-ref"
          :disabled="!interactive || !sourceRef.route"
          :title="sourceRef.route ? `打开 ${sourceRef.title || sourceRef.id}` : `${sourceRef.type}/${sourceRef.id}`"
          @click="onSourceRefRoute(sourceRef)"
        >
          {{ sourceRef.title || `${sourceRef.type}/${sourceRef.id}` }}
        </button>
      </div>
    </footer>
  </article>
</template>

<style src="./workflow-block.css"></style>

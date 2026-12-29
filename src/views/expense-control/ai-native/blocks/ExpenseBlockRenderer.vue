<script setup lang="ts">
// 20261229-chenweihua：费控受控块统一渲染器（白名单 8 类）。
// 安全红线：显式 v-if/v-else-if 白名单分发，不做 HTML 直出 / 动态组件 / 动态 import；未知块只显示安全摘要。
import { computed } from 'vue';
import ExpenseApprovalCard from './ExpenseApprovalCard.vue';
import ExpenseChartBlock from './ExpenseChartBlock.vue';
import {
  type AlertListItem,
  type DraftSection,
  EXPENSE_BLOCK_TYPES,
  type ExpenseApprovalCardData,
  type ExpenseBlock,
  type ExpenseBlockAction,
  type ExpenseChartData,
  type KpiGridItem,
  type NextActionItem,
  type TableColumn,
  type TableRow,
  type TableRowAction
} from './types';
import { EXPENSE_BLOCK_META } from './registry';

const props = withDefaults(defineProps<{ block: ExpenseBlock; busy?: boolean; interactive?: boolean }>(), {
  busy: false,
  interactive: true
});

const emit = defineEmits<{
  blockAction: [payload: { blockId: string; action: ExpenseBlockAction }];
  ask: [payload: { blockId: string; prompt: string }];
  approvalAction: [
    payload: { blockId: string; proposalAction: 'confirm' | 'approve' | 'reject' | 'cancel' | 'route'; route?: string }
  ];
  draftExport: [payload: { blockId: string; title: string; sections: DraftSection[] }];
  chartClick: [payload: { blockId: string; label: string; index: number }];
}>();

defineOptions({ name: 'ExpenseBlockRenderer' });

const known = computed(() => (EXPENSE_BLOCK_TYPES as readonly string[]).includes(props.block.type));
const typeLabel = computed(() => {
  if (!known.value) return '未知内容块';
  return EXPENSE_BLOCK_META[props.block.type]?.label ?? props.block.type;
});
const displayTitle = computed(() => props.block.title || typeLabel.value);
const sourceRefs = computed(() => props.block.sourceRefs ?? []);
const chromeActions = computed<ExpenseBlockAction[]>(() => props.block.actions ?? []);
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
const chartData = computed<ExpenseChartData>(() => ({
  chartType: (dataRecord.value.chartType as ExpenseChartData['chartType']) || 'bar',
  unit: dataRecord.value.unit as ExpenseChartData['unit'],
  categories: Array.isArray(dataRecord.value.categories) ? (dataRecord.value.categories as string[]) : [],
  series: Array.isArray(dataRecord.value.series) ? (dataRecord.value.series as ExpenseChartData['series']) : [],
  items: Array.isArray(dataRecord.value.items) ? (dataRecord.value.items as ExpenseChartData['items']) : [],
  clickHint: typeof dataRecord.value.clickHint === 'string' ? dataRecord.value.clickHint : undefined
}));
const tableColumns = computed<TableColumn[]>(() =>
  Array.isArray(dataRecord.value.columns) ? (dataRecord.value.columns as TableColumn[]) : []
);
const allTableRows = computed<TableRow[]>(() =>
  Array.isArray(dataRecord.value.rows) ? (dataRecord.value.rows as TableRow[]) : []
);
const tableRows = computed<TableRow[]>(() => allTableRows.value.slice(0, 50));
const rowActions = computed<TableRowAction[]>(() =>
  Array.isArray(dataRecord.value.rowActions) ? (dataRecord.value.rowActions as TableRowAction[]) : []
);
const emptyText = computed(() =>
  typeof dataRecord.value.emptyText === 'string' ? dataRecord.value.emptyText : '暂无数据，可前往传统视图办理。'
);
const alertItems = computed<AlertListItem[]>(() =>
  Array.isArray(dataRecord.value.items) ? (dataRecord.value.items as AlertListItem[]) : []
);
const nextActionItems = computed<NextActionItem[]>(() =>
  Array.isArray(dataRecord.value.items) ? (dataRecord.value.items as NextActionItem[]) : []
);
const draftSections = computed<DraftSection[]>(() =>
  Array.isArray(dataRecord.value.sections) ? (dataRecord.value.sections as DraftSection[]) : []
);
const draftExportable = computed(() => dataRecord.value.exportable !== false);
const noticeData = computed(() => {
  const level = dataRecord.value.level;
  return {
    level: level === 'warn' || level === 'error' || level === 'success' ? level : 'info',
    text: typeof dataRecord.value.text === 'string' ? dataRecord.value.text : props.block.notice || ''
  };
});
const approvalData = computed<ExpenseApprovalCardData>(() => dataRecord.value as unknown as ExpenseApprovalCardData);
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

function onChromeAction(action: ExpenseBlockAction): void {
  if (!props.interactive) return;
  if (action.kind === 'ROUTE') emitRoute(action.route, action.label);
  else if (action.kind === 'CAPABILITY' && action.capabilityId)
    emit('ask', { blockId: props.block.id, prompt: action.capabilityId });
  else if (action.kind === 'ASK' && action.prompt) emit('ask', { blockId: props.block.id, prompt: action.prompt });
}

function onNextAction(item: NextActionItem): void {
  if (!props.interactive) return;
  if (item.kind === 'ROUTE') emitRoute(item.route, item.label);
  else if (item.kind === 'CAPABILITY' && item.capabilityId)
    emit('ask', { blockId: props.block.id, prompt: item.capabilityId });
  else if (item.kind === 'ASK' && item.prompt) emit('ask', { blockId: props.block.id, prompt: item.prompt });
  else if (item.kind === 'PROPOSAL' && item.capabilityId)
    emit('ask', { blockId: props.block.id, prompt: item.capabilityId });
}

function onRowAction(row: TableRow, action: TableRowAction): void {
  if (!props.interactive) return;
  const value = row[action.field];
  if (value === null || value === undefined || value === '') return;
  emit('ask', { blockId: props.block.id, prompt: `${action.askPrefix}${value}` });
}

function onApprovalAction(payload: {
  proposalAction: 'confirm' | 'approve' | 'reject' | 'cancel' | 'route';
  route?: string;
}): void {
  if (payload.proposalAction === 'route') emitRoute(payload.route, '打开传统视图');
  else emit('approvalAction', { blockId: props.block.id, ...payload });
}

function onChartClick(label: string, index: number): void {
  if (!props.interactive) return;
  emit('chartClick', { blockId: props.block.id, label, index });
}

function onDraftExport(): void {
  if (!props.interactive) return;
  emit('draftExport', { blockId: props.block.id, title: displayTitle.value, sections: draftSections.value });
}

function onNoticeAction(route?: string): void {
  emitRoute(route ?? fallbackRoute.value, '打开传统视图');
}
</script>

<template>
  <section
    class="ec-block"
    :class="{ 'is-not-ready': !dataReady }"
    :data-block-type="block.type"
    :data-block-id="block.id"
    :aria-label="displayTitle"
  >
    <header class="ec-block-head">
      <div class="ec-block-title-wrap">
        <span class="ec-block-type">{{ typeLabel }}</span>
        <h4 v-if="displayTitle" class="ec-block-title">{{ displayTitle }}</h4>
      </div>
      <div class="ec-block-actions">
        <button
          v-for="action in chromeActions"
          :key="action.id"
          type="button"
          class="ec-block-link"
          @click="onChromeAction(action)"
        >
          {{ action.label }}
        </button>
      </div>
    </header>

    <p v-if="chromeNotice" class="ec-block-notice" :class="{ 'is-muted': dataReady }">{{ chromeNotice }}</p>

    <template v-if="!known">
      <div class="ec-unknown">
        <p>当前版本不支持该块（{{ block.type }}），仅显示安全摘要。</p>
        <pre>{{ unknownSummary }}</pre>
        <button v-if="fallbackRoute && interactive" type="button" class="ec-block-link" @click="emitRoute()">
          打开传统视图
        </button>
      </div>
    </template>

    <template v-else-if="block.type === 'approvalCard'">
      <ExpenseApprovalCard :data="approvalData" :busy="busy" :interactive="interactive" @action="onApprovalAction" />
    </template>

    <template v-else-if="block.type === 'kpiGrid'">
      <div class="ec-kpi-grid">
        <button
          v-for="item in kpiItems"
          :key="item.key"
          type="button"
          class="ec-kpi-item"
          :class="[`tone-${item.tone || 'default'}`, { 'is-static': !item.route || !interactive }]"
          :disabled="!item.route || !interactive"
          @click="item.route && emitRoute(item.route, item.label)"
        >
          <span class="ec-kpi-label">{{ item.label }}</span>
          <strong class="ec-kpi-value">
            {{ item.value }}
            <small v-if="item.unit">{{ item.unit }}</small>
          </strong>
          <small v-if="item.notice" class="ec-kpi-notice">{{ item.notice }}</small>
        </button>
      </div>
    </template>

    <template v-else-if="block.type === 'chart'">
      <ExpenseChartBlock
        :data="chartData"
        :interactive="interactive"
        @slice-click="onChartClick"
        @bar-click="onChartClick"
      />
      <button v-if="fallbackRoute && interactive" type="button" class="ec-block-link" @click="emitRoute()">
        查看对应报表
      </button>
    </template>

    <template v-else-if="block.type === 'dataTable'">
      <div class="ec-table-wrap">
        <table class="ec-table">
          <thead>
            <tr>
              <th v-for="col in tableColumns" :key="col.key" :class="col.align ? `align-${col.align}` : ''">
                {{ col.label }}
              </th>
              <th v-if="rowActions.length && interactive">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!tableRows.length">
              <td :colspan="tableColumns.length + (rowActions.length ? 1 : 0)" class="ec-table-empty">
                {{ emptyText }}
              </td>
            </tr>
            <tr v-for="(row, idx) in tableRows" :key="idx">
              <td v-for="col in tableColumns" :key="col.key" :class="col.align ? `align-${col.align}` : ''">
                {{ row[col.key] ?? '—' }}
              </td>
              <td v-if="rowActions.length && interactive">
                <button
                  v-for="action in rowActions"
                  :key="action.id"
                  type="button"
                  class="ec-block-link"
                  @click="onRowAction(row, action)"
                >
                  {{ action.label }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="allTableRows.length > tableRows.length" class="ec-table-more">
        共 {{ allTableRows.length }} 行，仅显示前 {{ tableRows.length }} 行；完整数据请前往传统视图导出。
      </p>
    </template>

    <template v-else-if="block.type === 'alertList'">
      <ul v-if="alertItems.length" class="ec-alert-list">
        <li
          v-for="item in alertItems"
          :key="item.id"
          class="ec-alert-item"
          :class="`level-${item.level.toLowerCase()}`"
        >
          <span class="ec-alert-badge">
            {{ item.level === 'OVER' ? '超限' : item.level === 'WARN' ? '预警' : '提示' }}
          </span>
          <div class="ec-alert-body">
            <strong>{{ item.title }}</strong>
            <p>{{ item.detail }}</p>
          </div>
          <span v-if="item.status" class="ec-alert-status">{{ item.status === 'ACKED' ? '已处理' : '待处理' }}</span>
          <button
            v-if="item.route && interactive"
            type="button"
            class="ec-block-link"
            @click="emitRoute(item.route, '查看对应预算行')"
          >
            查看
          </button>
        </li>
      </ul>
    </template>

    <template v-else-if="block.type === 'nextActions'">
      <div class="ec-next-actions">
        <button
          v-for="(item, idx) in nextActionItems"
          :key="`${item.label}-${idx}`"
          type="button"
          class="ec-next-btn"
          :class="{ 'is-primary': item.kind === 'PROPOSAL' || item.requiresApproval }"
          :disabled="!interactive"
          @click="onNextAction(item)"
        >
          {{ item.label }}
        </button>
      </div>
    </template>

    <template v-else-if="block.type === 'draftDocument'">
      <div class="ec-draft">
        <section v-for="section in draftSections" :key="section.heading" class="ec-draft-section">
          <strong>{{ section.heading }}</strong>
          <p v-for="(point, idx) in section.points" :key="idx">{{ point }}</p>
        </section>
        <div v-if="draftExportable && draftSections.length && interactive" class="ec-draft-actions">
          <button type="button" class="ec-next-btn" @click="onDraftExport">导出草稿文本</button>
        </div>
      </div>
    </template>

    <template v-else-if="block.type === 'notice'">
      <div class="ec-notice" :class="`notice-${noticeData.level}`" role="status">
        <p>{{ noticeData.text }}</p>
        <button v-if="fallbackRoute && interactive" type="button" class="ec-block-link" @click="onNoticeAction()">
          前往传统视图办理
        </button>
      </div>
    </template>

    <footer class="ec-block-foot">
      <span v-if="sourceRefs.length" class="ec-block-refs">
        来源：{{
          sourceRefs
            .slice(0, 3)
            .map(ref => ref.title || ref.id)
            .join('、')
        }}
        <template v-if="sourceRefs.length > 3">等 {{ sourceRefs.length }} 项</template>
      </span>
      <span v-else class="ec-block-refs">无来源引用</span>
      <button v-if="fallbackRoute && interactive" type="button" class="ec-block-link" @click="emitRoute()">
        传统视图兜底
      </button>
    </footer>
  </section>
</template>

<style src="./expense-blocks.css"></style>

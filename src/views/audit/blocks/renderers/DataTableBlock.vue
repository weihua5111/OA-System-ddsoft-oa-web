<script setup lang="ts">
// 20261227-chenweihua：W4 dataTable 块 —— 台账/列表。
// 本地分页与关键字筛选仅作展示投影，同时通过 page-change / filter-change 上报 workspace/runtime；
// 行操作与 drillRoute 一律 emit block-action，块内不直接改 store、不自行 router.push。
import { computed, ref, watch } from 'vue';
import type {
  AuditBlockAction,
  BlockEmitPayload,
  DataTableBlock,
  DataTableColumn,
  DataTableRow
} from '../types';
import { type BlockLocale, formatBlockMessage, getBlockMessages } from '../i18n';
import { formatTableCell } from '../block-utils';
import { preserveFocusAfterAction } from '../focus-utils';

const props = withDefaults(
  defineProps<{
    block: DataTableBlock;
    locale?: BlockLocale;
    interactive?: boolean;
  }>(),
  { locale: 'zh-CN', interactive: true }
);

const emit = defineEmits<{
  (e: 'block-action', payload: BlockEmitPayload): void;
  (e: 'page-change', payload: { blockId: string; page: number; pageSize: number }): void;
  (e: 'filter-change', payload: { blockId: string; filter: Record<string, string> }): void;
}>();

const messages = computed(() => getBlockMessages(props.locale));
const rootRef = ref<HTMLElement | null>(null);

const columns = computed<DataTableColumn[]>(() => props.block.data?.columns ?? []);
const rows = computed<DataTableRow[]>(() => props.block.data?.rows ?? []);
const rowActions = computed<AuditBlockAction[]>(() => props.block.data?.rowActions ?? []);
const drillRoute = computed(() => props.block.data?.drillRoute || '');
const emptyText = computed(() => props.block.data?.emptyText || messages.value.block.emptyTable);

const initialPagination = props.block.data?.pagination;
const page = ref<number>(initialPagination?.page && initialPagination.page > 0 ? initialPagination.page : 1);
const pageSize = ref<number>(
  initialPagination?.pageSize && initialPagination.pageSize > 0 ? initialPagination.pageSize : 10
);
const keyword = ref('');

// runtime 流式更新 pagination（服务端分页）时同步本地控件状态
watch(
  () => props.block.data?.pagination,
  pagination => {
    if (!pagination) return;
    if (pagination.page && pagination.page > 0) page.value = pagination.page;
    if (pagination.pageSize && pagination.pageSize > 0) pageSize.value = pagination.pageSize;
  },
  { deep: true }
);

const filteredRows = computed<DataTableRow[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return rows.value;
  return rows.value.filter(row =>
    columns.value.some(col => String(row[col.key] ?? '').toLowerCase().includes(kw))
  );
});

const total = computed<number>(() => {
  const serverTotal = props.block.data?.pagination?.total;
  return typeof serverTotal === 'number' && serverTotal >= 0 ? serverTotal : filteredRows.value.length;
});

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)));

/** runtime 数据收缩（筛选/刷新）后页码可能越界，展示与切片统一钳制到合法页，避免空表误显。 */
const safePage = computed(() => Math.min(page.value, totalPages.value));

/** 服务端已分页时 rows 即当前页（通常 <= pageSize），直接展示；全量行时本地切片。 */
const pagedRows = computed<DataTableRow[]>(() => {
  const source = filteredRows.value;
  if (source.length <= pageSize.value) return source;
  const start = (safePage.value - 1) * pageSize.value;
  return source.slice(start, start + pageSize.value);
});

function cellText(row: DataTableRow, col: DataTableColumn): { text: string; raw: string } {
  return formatTableCell(row[col.key], col.format, props.locale);
}

function statusTone(code: string): string {
  if (['CLOSED', 'EFFECTIVE', 'DONE', 'READY', 'APPROVED', 'EXECUTED', 'VERIFIED', 'ISSUED', 'ACTIVE', 'SUBMITTED'].includes(code)) {
    return 'success';
  }
  if (['EXCEPTION', 'REJECTED', 'MISSING', 'OVERDUE', 'FAILED', 'CANCELLED'].includes(code)) return 'danger';
  if (['PENDING', 'OPEN', 'PARTIAL', 'IN_PROGRESS', 'ONGOING', 'ASSESSING', 'MITIGATING', 'REVIEWING', 'RECTIFYING', 'PLANNED'].includes(code)) {
    return 'warning';
  }
  return 'default';
}

function emitPageChange(): void {
  emit('page-change', { blockId: props.block.id, page: page.value, pageSize: pageSize.value });
}

async function goPage(next: number, event?: MouseEvent): Promise<void> {
  const target = Math.min(totalPages.value, Math.max(1, next));
  if (target === page.value) return;
  const trigger = (event?.currentTarget as HTMLElement | null) ?? null;
  page.value = target;
  emitPageChange();
  await preserveFocusAfterAction(trigger, rootRef.value, '.ab-pagination');
}

function onPageSizeChange(event: Event): void {
  const value = Number((event.target as HTMLSelectElement).value);
  if (!Number.isFinite(value) || value <= 0) return;
  pageSize.value = value;
  page.value = 1;
  emitPageChange();
}

function onFilterInput(): void {
  page.value = 1;
  emit('filter-change', { blockId: props.block.id, filter: { keyword: keyword.value } });
}

async function onRowAction(action: AuditBlockAction, row: DataTableRow, event: MouseEvent): Promise<void> {
  if (!props.interactive) return;
  const trigger = event.currentTarget as HTMLElement | null;
  emit('block-action', { blockId: props.block.id, action, row });
  await preserveFocusAfterAction(trigger, rootRef.value);
}

async function onDrill(event: MouseEvent): Promise<void> {
  if (!drillRoute.value || !props.interactive) return;
  const trigger = event.currentTarget as HTMLElement | null;
  const action: AuditBlockAction = {
    id: `${props.block.id}-drill`,
    label: messages.value.block.drill,
    kind: 'ROUTE',
    route: drillRoute.value
  };
  emit('block-action', { blockId: props.block.id, action });
  await preserveFocusAfterAction(trigger, rootRef.value);
}
</script>

<template>
  <div ref="rootRef" class="ab-block-body ab-table-block">
    <div class="ab-table-toolbar">
      <input
        v-model="keyword"
        type="search"
        class="ab-search-input"
        :placeholder="messages.block.searchPlaceholder"
        :aria-label="messages.block.search"
        :disabled="!interactive"
        @input="onFilterInput"
      />
      <button
        v-if="drillRoute && interactive"
        type="button"
        class="ab-btn ab-btn-sm"
        :aria-label="`${messages.block.drill}：${block.title || ''}`"
        @click="onDrill($event)"
      >
        {{ messages.block.drill }}
      </button>
    </div>

    <div class="ab-table-scroll">
      <table class="ab-table" :aria-label="block.title || messages.block.emptyTable">
        <caption class="ab-sr-only">{{ block.title || messages.block.emptyTable }}</caption>
        <thead>
          <tr>
            <th
              v-for="col in columns"
              :key="col.key"
              :class="col.align === 'right' ? 'ab-num' : col.align === 'center' ? 'ab-center' : ''"
              :style="col.width ? { width: col.width } : undefined"
              scope="col"
            >
              {{ col.label }}
            </th>
            <th v-if="rowActions.length" class="ab-center" scope="col">{{ messages.block.rowActions }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, rowIndex) in pagedRows" :key="`${rowIndex}-${columns.map(c => row[c.key]).join('_')}`">
            <td
              v-for="col in columns"
              :key="col.key"
              :class="col.align === 'right' ? 'ab-num' : col.align === 'center' ? 'ab-center' : ''"
            >
              <span
                v-if="col.format === 'status'"
                class="ab-badge"
                :class="`is-${statusTone(cellText(row, col).raw)}`"
                :data-status="cellText(row, col).raw"
              >
                {{ cellText(row, col).text }}
              </span>
              <template v-else>{{ cellText(row, col).text }}</template>
            </td>
            <td v-if="rowActions.length" class="ab-center">
              <div class="ab-row-actions">
                <button
                  v-for="action in rowActions"
                  :key="action.id"
                  type="button"
                  class="ab-btn ab-btn-sm"
                  :disabled="!interactive"
                  :aria-label="action.label"
                  @click="onRowAction(action, row, $event)"
                >
                  {{ action.label }}
                </button>
              </div>
            </td>
          </tr>
          <tr v-if="!pagedRows.length" class="ab-table-empty">
            <td :colspan="Math.max(1, columns.length + (rowActions.length ? 1 : 0))">{{ emptyText }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="total > 0" class="ab-pagination">
      <span class="ab-pagination-total">{{ formatBlockMessage(messages.block.total, { total }) }}</span>
      <div class="ab-pagination-controls">
        <label class="ab-page-size-label">
          {{ messages.block.pageSize }}
          <select class="ab-page-size-select" :value="pageSize" :disabled="!interactive" @change="onPageSizeChange">
            <option v-for="size in [10, 20, 50, 100]" :key="size" :value="size">{{ size }}</option>
          </select>
        </label>
        <button
          type="button"
          class="ab-btn ab-btn-sm"
          :disabled="!interactive || safePage <= 1"
          :aria-label="messages.block.prevPage"
          @click="goPage(safePage - 1, $event)"
        >
          {{ messages.block.prevPage }}
        </button>
        <span class="ab-page-indicator" aria-live="polite">
          {{ formatBlockMessage(messages.block.pageOf, { page: safePage, total: totalPages }) }}
        </span>
        <button
          type="button"
          class="ab-btn ab-btn-sm"
          :disabled="!interactive || safePage >= totalPages"
          :aria-label="messages.block.nextPage"
          @click="goPage(safePage + 1, $event)"
        >
          {{ messages.block.nextPage }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ab-table-block {
  min-width: 0;
}
.ab-page-size-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}
</style>

<script setup lang="ts">
// 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W4 受控生成式界面统一渲染器（W5 workspace 依赖的稳定契约）。
// 安全红线：
// 1) 禁止 v-html 渲染模型/能力文本（本文件与全部 renderer 均使用 {{ }} 插值）；
// 2) 禁止 <component :is> / 动态 import / defineAsyncComponent / innerHTML；
// 3) 按 block.type 用显式 v-if / v-else-if 分发到白名单 renderer，未知 type 走 UnknownBlockFallback；
// 4) 块内不 import 业务 store、不直接 router.push；所有交互通过 emits 上报 workspace/runtime。
import { computed } from 'vue';
import './audit-blocks.css';
import type {
  ApprovalCardBlock,
  AuditBlock,
  AuditBlockAction,
  AuditBlockLike,
  AuditBlockType,
  BlockEmitPayload,
  ChartBlock,
  DataTableBlock,
  DraftDocumentBlock,
  EvidenceChecklistBlock,
  KpiGridBlock,
  NextActionsBlock,
  NoticeBlock,
  ObjectCardsBlock,
  RiskListBlock,
  TimelineBlock,
  UnknownAuditBlock
} from './types';
import { isKnownAuditBlockType } from './types';
import type {
  ApprovalActionPayload,
  AskPayload,
  DraftExportPayload,
  FilterChangePayload,
  PageChangePayload
} from './contracts';
import { type BlockLocale, getBlockMessages } from './i18n';
import { BLOCK_META } from './registry';
import { sourceRefCaliber, sourceRefText } from './block-utils';
import KpiGridBlockRenderer from './renderers/KpiGridBlock.vue';
import DataTableBlockRenderer from './renderers/DataTableBlock.vue';
import ChartBlockRenderer from './renderers/ChartBlock.vue';
import ObjectCardsBlockRenderer from './renderers/ObjectCardsBlock.vue';
import RiskListBlockRenderer from './renderers/RiskListBlock.vue';
import EvidenceChecklistBlockRenderer from './renderers/EvidenceChecklistBlock.vue';
import DraftDocumentBlockRenderer from './renderers/DraftDocumentBlock.vue';
import ApprovalCardBlockRenderer from './renderers/ApprovalCardBlock.vue';
import TimelineBlockRenderer from './renderers/TimelineBlock.vue';
import NoticeBlockRenderer from './renderers/NoticeBlock.vue';
import NextActionsBlockRenderer from './renderers/NextActionsBlock.vue';
import UnknownBlockFallback from './renderers/UnknownBlockFallback.vue';

const props = withDefaults(
  defineProps<{
    /** 可能为未知 type 的宽松块形态，渲染器必须保证不崩溃 */
    block: AuditBlockLike;
    locale?: BlockLocale;
    /** approvalCard 状态（pending/confirmed/approved/rejected/cancelled/executed/failed），优先于 data.state */
    approvalState?: string;
    /** false 时禁用块内全部交互控件（只读预览/打印态） */
    interactive?: boolean;
  }>(),
  { locale: 'zh-CN', approvalState: '', interactive: true }
);

const emit = defineEmits<{
  (e: 'block-action', payload: BlockEmitPayload): void;
  (e: 'approval-action', payload: ApprovalActionPayload): void;
  (e: 'draft-export', payload: DraftExportPayload): void;
  (e: 'ask', payload: AskPayload): void;
  (e: 'page-change', payload: PageChangePayload): void;
  (e: 'filter-change', payload: FilterChangePayload): void;
}>();

const messages = computed(() => getBlockMessages(props.locale));
const known = computed(() => isKnownAuditBlockType(props.block.type));

/** 类型收窄计算属性：模板中仍使用显式 v-if 分发，不使用动态组件。 */
function pick<T extends AuditBlock>(type: AuditBlockType) {
  return computed<T | null>(() => (props.block.type === type ? (props.block as T) : null));
}

const kpiBlock = pick<KpiGridBlock>('kpiGrid');
const dataTableBlock = pick<DataTableBlock>('dataTable');
const chartBlock = pick<ChartBlock>('chart');
const objectCardsBlock = pick<ObjectCardsBlock>('objectCards');
const riskListBlock = pick<RiskListBlock>('riskList');
const evidenceBlock = pick<EvidenceChecklistBlock>('evidenceChecklist');
const draftBlock = pick<DraftDocumentBlock>('draftDocument');
const approvalBlock = pick<ApprovalCardBlock>('approvalCard');
const timelineBlock = pick<TimelineBlock>('timeline');
const noticeBlock = pick<NoticeBlock>('notice');
const nextActionsBlock = pick<NextActionsBlock>('nextActions');
const unknownBlock = computed<UnknownAuditBlock | null>(() =>
  known.value ? null : (props.block as UnknownAuditBlock)
);

const meta = computed(() => (known.value ? BLOCK_META[props.block.type as AuditBlockType] : undefined));
/** 块类型的用户可见名称：11 类走 BLOCK_META 中英映射，未知类型走“未知内容块”；禁止回退渲染原始协议枚举。 */
const typeLabel = computed(() => {
  if (!known.value) return messages.value.block.unknownBlockName;
  return props.locale === 'en-US' ? meta.value?.titleEn ?? '' : meta.value?.title ?? '';
});
const displayTitle = computed(() => props.block.title || typeLabel.value);
const sourceRefs = computed(() => props.block.sourceRefs ?? []);
const chromeActions = computed<AuditBlockAction[]>(() => props.block.actions ?? []);
const fallbackRoute = computed(() => props.block.fallbackRoute || '');

const chromeNotice = computed(() => {
  if (props.block.notice) return props.block.notice;
  if (props.block.dataReady === false) return messages.value.block.dataNotReady;
  return '';
});

/* ---------- 事件统一归一化 blockId 后上抛 ---------- */
function forwardBlockAction(payload: BlockEmitPayload): void {
  emit('block-action', { ...payload, blockId: props.block.id });
}
function forwardApprovalAction(payload: ApprovalActionPayload): void {
  emit('approval-action', { ...payload, blockId: props.block.id });
}
function forwardDraftExport(payload: DraftExportPayload): void {
  emit('draft-export', { ...payload, blockId: props.block.id });
}
function forwardAsk(payload: AskPayload): void {
  emit('ask', { ...payload, blockId: props.block.id });
}
function forwardPageChange(payload: PageChangePayload): void {
  emit('page-change', { ...payload, blockId: props.block.id });
}
function forwardFilterChange(payload: FilterChangePayload): void {
  emit('filter-change', { ...payload, blockId: props.block.id });
}

function onChromeAction(action: AuditBlockAction): void {
  emit('block-action', { blockId: props.block.id, action });
}

function onFallbackRoute(): void {
  if (!fallbackRoute.value || !props.interactive) return;
  const action: AuditBlockAction = {
    id: `${props.block.id}-fallback-route`,
    label: messages.value.block.fallbackRoute,
    kind: 'ROUTE',
    route: fallbackRoute.value
  };
  emit('block-action', { blockId: props.block.id, action });
}

function onSourceRefRoute(ref: (typeof sourceRefs.value)[number]): void {
  if (!ref.route || !props.interactive) return;
  const action: AuditBlockAction = {
    id: `${props.block.id}-source-${ref.type}-${ref.id}`,
    label: messages.value.block.drill,
    kind: 'ROUTE',
    route: ref.route
  };
  emit('block-action', { blockId: props.block.id, action });
}
</script>

<template>
  <!-- 未知块：独立兜底卡片（含安全摘要 + fallbackRoute） -->
  <UnknownBlockFallback
    v-if="unknownBlock"
    :block="unknownBlock as UnknownAuditBlock"
    :locale="locale"
    :interactive="interactive"
    @block-action="forwardBlockAction"
  />

  <!-- 白名单块：统一 chrome（标题 / 提示 / 来源 / 块级动作 / 传统视图兜底）+ 显式分发 -->
  <section
    v-else
    class="ab-renderer"
    :data-block-type="block.type"
    :data-block-id="block.id"
    :data-data-ready="String(block.dataReady)"
    :aria-label="displayTitle"
  >
    <header class="ab-head">
      <div class="ab-head-row">
        <h3 class="ab-title">{{ displayTitle }}</h3>
        <!-- 无自定义 title 时 h3 已显示本地化类型名，标签不再重复；协议值保留在根元素 data-block-type -->
        <span v-if="typeLabel !== displayTitle" class="ab-type-tag" :data-block-type="block.type">{{ typeLabel }}</span>
      </div>

      <div
        v-if="chromeNotice"
        class="ab-notice-banner is-warn"
        role="status"
        data-block-notice="true"
        :data-data-ready="String(block.dataReady)"
      >
        <span class="ab-notice-icon" aria-hidden="true">!</span>
        <span>{{ chromeNotice }}</span>
      </div>

      <div v-if="sourceRefs.length" class="ab-sources">
        <span class="ab-sources-label">{{ messages.block.sourceRefs }}：</span>
        <template v-for="(ref, index) in sourceRefs" :key="`src-${index}-${ref.type}-${ref.id}`">
          <button
            v-if="ref.route && interactive"
            type="button"
            class="ab-source-chip"
            :title="sourceRefCaliber(ref, locale)"
            :aria-label="`${messages.block.drill}：${sourceRefText(ref, locale)}`"
            @click="onSourceRefRoute(ref)"
          >
            {{ sourceRefText(ref, locale) }}
          </button>
          <span v-else class="ab-source-chip" :title="sourceRefCaliber(ref, locale)">
            {{ sourceRefText(ref, locale) }}
          </span>
        </template>
      </div>

      <div v-if="chromeActions.length || fallbackRoute" class="ab-head-actions">
        <button
          v-for="action in chromeActions"
          :key="action.id"
          type="button"
          class="ab-btn ab-btn-sm"
          :disabled="!interactive"
          :aria-label="action.label"
          @click="onChromeAction(action)"
        >
          {{ action.label }}
          <span v-if="action.requiresApproval" class="ab-approval-required">（{{ messages.common.requiresApproval }}）</span>
        </button>
        <button
          v-if="fallbackRoute"
          type="button"
          class="ab-btn ab-btn-sm"
          :disabled="!interactive"
          :aria-label="`${messages.block.fallbackRoute}：${fallbackRoute}`"
          @click="onFallbackRoute"
        >
          {{ messages.block.fallbackRoute }}
        </button>
      </div>
    </header>

    <div class="ab-block-body">
      <KpiGridBlockRenderer
        v-if="kpiBlock"
        :key="`${block.id}-kpiGrid`"
        :block="kpiBlock as KpiGridBlock"
        :locale="locale"
        :interactive="interactive"
        @block-action="forwardBlockAction"
      />
      <DataTableBlockRenderer
        v-else-if="dataTableBlock"
        :key="`${block.id}-dataTable`"
        :block="dataTableBlock as DataTableBlock"
        :locale="locale"
        :interactive="interactive"
        @block-action="forwardBlockAction"
        @page-change="forwardPageChange"
        @filter-change="forwardFilterChange"
      />
      <ChartBlockRenderer
        v-else-if="chartBlock"
        :key="`${block.id}-chart`"
        :block="chartBlock as ChartBlock"
        :locale="locale"
        :interactive="interactive"
      />
      <ObjectCardsBlockRenderer
        v-else-if="objectCardsBlock"
        :key="`${block.id}-objectCards`"
        :block="objectCardsBlock as ObjectCardsBlock"
        :locale="locale"
        :interactive="interactive"
        @block-action="forwardBlockAction"
      />
      <RiskListBlockRenderer
        v-else-if="riskListBlock"
        :key="`${block.id}-riskList`"
        :block="riskListBlock as RiskListBlock"
        :locale="locale"
        :interactive="interactive"
        @block-action="forwardBlockAction"
      />
      <EvidenceChecklistBlockRenderer
        v-else-if="evidenceBlock"
        :key="`${block.id}-evidenceChecklist`"
        :block="evidenceBlock as EvidenceChecklistBlock"
        :locale="locale"
        :interactive="interactive"
        @block-action="forwardBlockAction"
      />
      <DraftDocumentBlockRenderer
        v-else-if="draftBlock"
        :key="`${block.id}-draftDocument`"
        :block="draftBlock as DraftDocumentBlock"
        :locale="locale"
        :interactive="interactive"
        @draft-export="forwardDraftExport"
      />
      <ApprovalCardBlockRenderer
        v-else-if="approvalBlock"
        :key="`${block.id}-approvalCard`"
        :block="approvalBlock as ApprovalCardBlock"
        :locale="locale"
        :approval-state="approvalState"
        :interactive="interactive"
        @approval-action="forwardApprovalAction"
        @block-action="forwardBlockAction"
      />
      <TimelineBlockRenderer
        v-else-if="timelineBlock"
        :key="`${block.id}-timeline`"
        :block="timelineBlock as TimelineBlock"
        :locale="locale"
        :interactive="interactive"
      />
      <NoticeBlockRenderer
        v-else-if="noticeBlock"
        :key="`${block.id}-notice`"
        :block="noticeBlock as NoticeBlock"
        :locale="locale"
        :interactive="interactive"
        @block-action="forwardBlockAction"
      />
      <NextActionsBlockRenderer
        v-else-if="nextActionsBlock"
        :key="`${block.id}-nextActions`"
        :block="nextActionsBlock as NextActionsBlock"
        :locale="locale"
        :interactive="interactive"
        @block-action="forwardBlockAction"
        @ask="forwardAsk"
      />
      <!-- 理论上 unknown 已在顶部拦截；此处为防御性兜底，保证任何分支不白屏 -->
      <UnknownBlockFallback
        v-else
        :block="(block as UnknownAuditBlock)"
        :locale="locale"
        :interactive="interactive"
        @block-action="forwardBlockAction"
      />
    </div>
  </section>
</template>

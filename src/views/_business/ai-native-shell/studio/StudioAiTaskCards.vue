<script setup lang="ts">
/**
 * Studio AI 助手任务卡（20261227-chenweihua；20261228 STUDIO-FE-07 升级 v2）：
 * 按 spec/ui/studio-ai-assistant.json v2.0.0 的组件白名单渲染 TaskCard / PlanCard / ProgressCard /
 * DiffCard / DiffPreview / MetricCards / ActionBar / ConfirmCard / StatusChip / ErrorCard / HistoryList；
 * 动作一律经 useActionExecutor（/action/invoke）执行，确认与重放由 Action Gateway 的 PENDING_CONFIRMATION 确认单驱动；
 * 字段/动作由契约白名单决定，契约缺字段/白名单外组件/AI 不可用时走 fallback。
 */
import { computed, ref, watch } from 'vue';
import { useActionExecutor } from '../useActionExecutor';
import {
  STUDIO_AI_CARD_SCHEMA,
  STUDIO_AI_DEGRADED_HINT,
  type StudioComponentSpec,
  projectStudioCardSchema,
  resolveStudioFallbackRoute,
  studioActionLabel
} from '../modules/studio';
import ActionBar from './ActionBar.vue';
import ConfirmCard from './ConfirmCard.vue';
import DiffCard from './DiffCard.vue';
import DiffPreview from './DiffPreview.vue';
import ErrorCard from './ErrorCard.vue';
import HistoryList from './HistoryList.vue';
import MetricCards from './MetricCards.vue';
import PlanCard from './PlanCard.vue';
import ProgressCard from './ProgressCard.vue';
import StatusChip from './StatusChip.vue';
import TaskCard from './TaskCard.vue';

const props = withDefaults(
  defineProps<{
    projectId?: string;
    pageId?: string;
    draftId?: string;
    aiAvailable?: boolean;
    failureReason?: string;
    schema?: unknown;
  }>(),
  { projectId: '', pageId: '', draftId: '', aiAvailable: true, failureReason: '', schema: undefined }
);

const emit = defineEmits<{
  fallback: [route: string];
}>();

const { executing, pending, receipt, execute, approvePending, rejectPending } = useActionExecutor();

const pageIdInput = ref(props.pageId);
const draftIdInput = ref(props.draftId);
const revisionInput = ref('');
const detail = ref<Record<string, unknown> | null>(null);
const listResult = ref<Record<string, unknown> | null>(null);
const notice = ref('');
const localError = ref('');

watch(
  () => props.pageId,
  value => {
    if (value) pageIdInput.value = value;
  }
);
watch(
  () => props.draftId,
  value => {
    if (value) draftIdInput.value = value;
  }
);

const projection = computed(() => projectStudioCardSchema(props.schema ?? STUDIO_AI_CARD_SCHEMA));
const effectiveAiAvailable = computed(() => props.aiAvailable && projection.value.valid);
const degradedReason = computed(() => {
  if (!props.aiAvailable) return props.failureReason || 'AI 入口不可用，传统编辑器仍可完整办理业务。';
  if (!projection.value.valid) {
    return projection.value.errors[0] || 'Studio 任务卡契约缺字段或未通过白名单校验。';
  }
  return '';
});
const fallbackRoute = computed(() =>
  resolveStudioFallbackRoute(projection.value.fallbackRoute, { projectId: props.projectId })
);
const components = computed(() => projection.value.components);

function specOf(type: string): StudioComponentSpec | null {
  return components.value.find(component => component.type === type) ?? null;
}

const taskSpec = computed(() => specOf('TaskCard'));
const planSpec = computed(() => specOf('PlanCard'));
const progressSpec = computed(() => specOf('ProgressCard'));
const diffSpec = computed(() => specOf('DiffPreview'));
const diffCardSpec = computed(() => specOf('DiffCard'));
const metricSpec = computed(() => specOf('MetricCards'));
const actionSpec = computed(() => specOf('ActionBar'));
const confirmSpec = computed(() => specOf('ConfirmCard'));
const statusSpec = computed(() => specOf('StatusChip'));
const errorSpec = computed(() => specOf('ErrorCard'));
const historySpec = computed(() => specOf('HistoryList'));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 泛化字段映射：把草稿详情 result 展开到顶层，供按契约 fields 读取的卡片使用（不做业务计算）。 */
const detailData = computed<Record<string, unknown>>(() => {
  const source = detail.value ?? {};
  const nested = isRecord(source.result) ? source.result : {};
  return { ...source, ...nested };
});

/** 错误卡数据来自本地拒发/失败回执，手工路径由契约 fallback 路由解析，不补造业务错误码语义。 */
const errorData = computed<Record<string, unknown>>(() => {
  if (localError.value) {
    return { code: 'LOCAL_REJECTED', message: localError.value, retryable: false, manualPath: fallbackRoute.value };
  }
  if (receipt.value?.status === 'FAILED') {
    return { code: 'ACTION_FAILED', message: receipt.value.message, retryable: true, manualPath: fallbackRoute.value };
  }
  return {};
});

const actionItems = computed(() => {
  const spec = actionSpec.value;
  if (!spec?.actions?.length) return [];
  const allowed = new Set(projection.value.actions);
  return spec.actions
    .filter(action => allowed.has(action))
    .map(action => ({ action, label: studioActionLabel(action) }));
});

const metricItems = computed(() => {
  const spec = metricSpec.value;
  if (!spec?.bindings?.length) return [];
  const source = listResult.value ?? {};
  return spec.bindings.map((binding, index) => ({
    key: binding,
    label: binding,
    metric: spec.metrics?.[index] || '',
    value: source[binding]
  }));
});

const previewValue = computed(() => {
  const spec = diffSpec.value;
  const source = detail.value ?? {};
  if (!spec?.fields?.length) return undefined;
  for (const field of spec.fields) {
    if (field in source) return source[field];
  }
  return undefined;
});

const statusValue = computed(() => {
  const field = statusSpec.value?.field || 'status';
  return detail.value ? detail.value[field] : undefined;
});

const receiptTone = computed(() => {
  const status = receipt.value?.status;
  if (status === 'SUCCESS') return 'ok';
  if (status === 'PENDING_CONFIRMATION' || status === 'PENDING_REVIEW') return 'warn';
  return 'bad';
});

function textOf(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

/** 仅把当前上下文已有字段作为入参；必填与类型校验完全交给 Action Gateway。 */
function buildArgs(): Record<string, unknown> {
  const args: Record<string, unknown> = {};
  const source = detail.value ?? {};
  const pageId = textOf(pageIdInput.value) || textOf(props.pageId) || textOf(source.pageId);
  const draftId = textOf(draftIdInput.value) || textOf(props.draftId) || textOf(source.draftId);
  const revisionText = textOf(revisionInput.value);
  if (pageId) args.pageId = pageId;
  if (draftId) args.draftId = draftId;
  if (revisionText && /^-?\d+$/.test(revisionText)) args.revision = Number(revisionText);
  return args;
}

function applySuccess(action: string, result?: Record<string, unknown>): void {
  if (!result) return;
  if (action === 'studio.ai.draft.detail') {
    detail.value = result;
    return;
  }
  if (action === 'studio.ai.draft.list') {
    listResult.value = result;
    return;
  }
  if (action === 'studio.ai.draft.apply' || action === 'studio.ai.draft.rollback') {
    detail.value = { ...(detail.value ?? {}), ...result };
  }
}

async function invoke(action: string): Promise<void> {
  if (!effectiveAiAvailable.value) return;
  if (!projection.value.actions.includes(action)) {
    localError.value = `动作 ${action} 未绑定当前 Studio 契约`;
    return;
  }
  localError.value = '';
  notice.value = '';
  const outcome = await execute(action, buildArgs());
  if (outcome && outcome.status === 'SUCCESS') {
    applySuccess(action, outcome.result);
  }
}

async function onApprove(): Promise<void> {
  const action = pending.value?.action || '';
  const outcome = await approvePending();
  if (outcome && outcome.status === 'SUCCESS' && action) {
    applySuccess(action, outcome.result);
  } else if (outcome && outcome.status === 'PENDING_REVIEW') {
    notice.value = outcome.message;
  }
}

async function onReject(): Promise<void> {
  await rejectPending();
}

function goClassic(): void {
  emit('fallback', fallbackRoute.value);
}

function onCardFallback(route: string): void {
  emit('fallback', resolveStudioFallbackRoute(route || projection.value.fallbackRoute, { projectId: props.projectId }));
}
</script>

<template>
  <div class="st-root" :data-studio-ui-schema="STUDIO_AI_CARD_SCHEMA.uiSchemaId">
    <header class="st-head">
      <div class="st-head-main">
        <strong class="st-title">Studio AI 助手任务卡</strong>
        <span class="st-meta">契约 studio-ai-assistant v{{ STUDIO_AI_CARD_SCHEMA.version }}</span>
      </div>
      <NButton size="small" data-role="studio-classic" @click="goClassic">打开经典编辑器</NButton>
    </header>

    <div v-if="!effectiveAiAvailable" class="st-degraded" role="alert">
      <NAlert type="warning" :bordered="false" title="AI 入口不可用">
        <div class="st-degraded-body">
          <span>{{ degradedReason }}</span>
          <span>{{ STUDIO_AI_DEGRADED_HINT }}</span>
          <span class="st-manual-path" data-role="studio-manual-path">手工路径：{{ fallbackRoute }}</span>
          <NButton size="small" type="primary" data-role="studio-fallback" @click="goClassic">
            打开经典编辑器
          </NButton>
        </div>
      </NAlert>
    </div>

    <template v-else>
      <p v-if="projection.skipped.length" class="st-skipped" role="status">
        已忽略白名单外组件：{{ projection.skipped.join('、') }}
      </p>

      <div class="st-context">
        <label class="st-field">
          <span>页面 ID</span>
          <NInput v-model:value="pageIdInput" size="small" placeholder="设计页面 ID" data-role="page-id" />
        </label>
        <label class="st-field">
          <span>草稿 ID</span>
          <NInput v-model:value="draftIdInput" size="small" placeholder="草稿 ID" data-role="draft-id" />
        </label>
        <label class="st-field">
          <span>修订号</span>
          <NInput v-model:value="revisionInput" size="small" placeholder="可空，整数" data-role="revision" />
        </label>
      </div>

      <section v-if="taskSpec || statusSpec" class="st-status-row">
        <div v-if="statusSpec" class="st-slot" data-component="StatusChip">
          <StatusChip
            :status="statusValue"
            :values="statusSpec.values || []"
            :field="statusSpec.field || ''"
            :label="statusSpec.field || ''"
          />
        </div>
        <div v-if="taskSpec" class="st-slot st-slot-grow" data-component="TaskCard">
          <TaskCard
            :fields="taskSpec.fields || []"
            :detail="detail"
            :source="taskSpec.source || ''"
            title="任务卡 · AI 草稿"
          />
        </div>
      </section>

      <section v-if="planSpec" class="st-slot" data-component="PlanCard">
        <PlanCard
          :fields="planSpec.fields || []"
          :data="detailData"
          :source="planSpec.source || ''"
          title="计划卡"
        />
      </section>

      <section v-if="progressSpec" class="st-slot" data-component="ProgressCard">
        <ProgressCard
          :fields="progressSpec.fields || []"
          :data="detailData"
          :source="progressSpec.source || ''"
          title="生成进度"
        />
      </section>

      <section v-if="metricSpec" class="st-slot" data-component="MetricCards">
        <MetricCards :items="metricItems" :source="metricSpec.source || ''" title="指标卡" />
      </section>

      <section v-if="diffCardSpec" class="st-slot" data-component="DiffCard">
        <DiffCard
          :fields="diffCardSpec.fields || []"
          :data="detailData"
          :source="diffCardSpec.source || ''"
          title="差异卡"
        />
      </section>

      <section v-if="diffSpec" class="st-slot" data-component="DiffPreview">
        <DiffPreview :preview="previewValue" :fields="diffSpec.fields || []" title="差异预览" />
      </section>

      <section v-if="historySpec" class="st-slot" data-component="HistoryList">
        <HistoryList
          :fields="historySpec.fields || []"
          :data="listResult"
          :actions="historySpec.actions || []"
          :source="historySpec.source || ''"
          title="生成历史"
          @invoke="invoke"
        />
      </section>

      <section v-if="errorSpec" class="st-slot" data-component="ErrorCard">
        <ErrorCard
          :fields="errorSpec.fields || []"
          :data="errorData"
          :actions="errorSpec.actions || []"
          :source="errorSpec.source || ''"
          :fallback-route="errorSpec.fallbackRoute || fallbackRoute"
          @fallback="onCardFallback"
          @invoke="invoke"
        />
      </section>

      <section v-if="actionSpec" class="st-slot" data-component="ActionBar">
        <ActionBar :actions="actionItems" :executing="executing" @invoke="invoke" />
      </section>

      <section v-if="confirmSpec" class="st-slot" data-component="ConfirmCard">
        <ConfirmCard :pending="pending" :receipt="receipt" :executing="executing" @approve="onApprove" @reject="onReject" />
      </section>

      <p v-if="notice" class="st-notice" role="status">{{ notice }}</p>
      <p v-if="localError" class="st-error" role="alert">{{ localError }}</p>
      <div v-if="receipt && !pending" class="st-receipt" :class="`st-receipt-${receiptTone}`" role="status">
        <span>{{ receipt.message }}</span>
        <NButton v-if="receipt.status === 'FAILED'" size="tiny" @click="goClassic">打开经典编辑器</NButton>
      </div>
    </template>
  </div>
</template>

<style scoped>
.st-root {
  --st-line: var(--line-color);
  --st-surface: var(--surface-bg-color);
  --st-ink: var(--text-1);
  --st-muted: var(--text-2);
  --st-accent: rgb(var(--primary-color));
  display: flex;
  flex-direction: column;
  gap: 10px;
  color: var(--st-ink);
  font-size: 12.5px;
}
.st-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--st-line);
}
.st-head-main {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}
.st-title {
  font-size: 13px;
  font-weight: 600;
}
.st-meta {
  color: var(--st-muted);
  font-size: 11.5px;
}
.st-degraded-body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  font-size: 12px;
  line-height: 1.6;
}
.st-skipped,
.st-notice {
  margin: 0;
  color: var(--st-accent);
  font-size: 12px;
}
.st-manual-path {
  color: var(--st-muted);
  font-size: 11.5px;
  word-break: break-all;
}
.st-error {
  margin: 0;
  padding: 6px 10px;
  border-radius: 5px;
  background: var(--danger-soft, #fee);
  color: var(--danger-text, #d03050);
  font-size: 12px;
}
.st-context {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 8px;
}
.st-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--st-muted);
  font-size: 11.5px;
}
.st-status-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.st-slot-grow {
  flex: 1 1 auto;
  min-width: 0;
}
.st-slot {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.st-receipt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--st-line);
  border-radius: 5px;
  font-size: 12px;
  line-height: 1.5;
}
.st-receipt-ok {
  color: var(--success-color, #18a058);
}
.st-receipt-warn {
  color: var(--danger-text, #d03050);
}
.st-receipt-bad {
  color: var(--danger-text, #d03050);
  background: var(--danger-soft, #fee);
}
</style>

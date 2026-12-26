<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  type HandoffContext,
  type PolicyDecision,
  type RenderNode,
  buildRenderPlan,
  projectDualTrack,
  resolveHandoff,
  validateShellSchema
} from './contract';

/**
 * AI 原生操作投影渲染器：只消费白名单 Schema，模板内仅做文本插值。
 * 不承载业务规则与授权决策，Policy 结论由后端经 props 传入。
 */
const props = withDefaults(
  defineProps<{
    schema: unknown;
    aiAvailable?: boolean;
    failureReason?: string;
    policyDecisions?: Record<string, PolicyDecision>;
  }>(),
  { aiAvailable: true, failureReason: '', policyDecisions: () => ({}) }
);

const emit = defineEmits<{
  action: [payload: { action: string; node: RenderNode; formValues: Record<string, unknown> }];
  handoff: [context: HandoffContext];
  fallback: [classicRoute: string];
}>();

const validation = computed(() => validateShellSchema(props.schema));
const plan = computed(() => buildRenderPlan(props.schema, props.policyDecisions));
const projection = computed(() => projectDualTrack(props.schema));
const formValues = ref<Record<string, unknown>>({});
const pendingConfirm = ref<RenderNode | null>(null);

const degraded = computed(() => !props.aiAvailable || !validation.value.valid);
const reason = computed(() => {
  if (!props.aiAvailable) return props.failureReason || 'AI 服务不可用，已切换至传统工作台入口';
  return validation.value.errors[0] || 'UI Schema 未通过白名单校验';
});

watch(
  () => props.schema,
  () => {
    pendingConfirm.value = null;
    formValues.value = {};
  }
);

function takeOver() {
  emit('handoff', resolveHandoff(props.schema, reason.value, { ...formValues.value }));
}

function goClassic() {
  const route = validation.value.fallbackRoute ?? '/workbench';
  emit('fallback', route);
}

function invokeAction(node: RenderNode, skipConfirm = false) {
  if (!node.action || node.action === 'none') return;
  if (node.confirmRequired && !skipConfirm) {
    pendingConfirm.value = node;
    return;
  }
  emit('action', { action: node.action, node, formValues: { ...formValues.value } });
}

function confirmAction() {
  const node = pendingConfirm.value;
  pendingConfirm.value = null;
  // 确认门禁已由用户显式通过，跳过重复拦截，否则确认对话框会再次弹出
  if (node) invokeAction(node, true);
}

function cancelConfirm() {
  pendingConfirm.value = null;
}

function isContainer(component: string) {
  return (
    component === 'section' ||
    component === 'card' ||
    component === 'tabs' ||
    component === 'form' ||
    component === 'page'
  );
}
</script>

<template>
  <div class="ans-root">
    <header class="ans-bar">
      <div class="ans-bar-title">AI 原生工作台</div>
      <div class="ans-bar-meta">
        <span class="ans-tag" :class="degraded ? 'ans-tag-warn' : ''">{{ degraded ? '已降级' : 'AI 可用' }}</span>
        <span class="ans-sig">双轨投影 · {{ projection.actionCount }} 个动作</span>
        <button type="button" class="ans-btn ans-btn-quiet" @click="goClassic">返回传统工作台</button>
      </div>
    </header>

    <!-- 固定视口提示：降级与错误信息不随页面滚动消失 -->
    <div v-if="degraded" class="ans-alert" role="alert">
      <div class="ans-alert-body">
        <strong>当前无法使用 AI 投影</strong>
        <span>{{ reason }}</span>
      </div>
      <div class="ans-alert-actions">
        <button type="button" class="ans-btn ans-btn-primary" @click="takeOver">人工接手</button>
      </div>
    </div>

    <div v-if="pendingConfirm" class="ans-confirm" role="alertdialog">
      <div>
        <strong>高风险操作需要人工确认</strong>
        <span>动作 {{ pendingConfirm.action }} 由 Policy 要求确认后执行；取消不会触发任何写入。</span>
      </div>
      <div class="ans-alert-actions">
        <button type="button" class="ans-btn ans-btn-quiet" @click="cancelConfirm">取消</button>
        <button type="button" class="ans-btn ans-btn-primary" @click="confirmAction">确认执行</button>
      </div>
    </div>

    <div v-if="!degraded" class="ans-canvas">
      <template v-for="node in plan.nodes" :key="node.id">
        <div v-if="isContainer(node.component)" class="ans-group">
          <div v-if="node.title" class="ans-group-title">{{ node.title }}</div>
        </div>
        <div v-else-if="node.component === 'stat'" class="ans-stat">
          <span class="ans-stat-label">{{ node.label }}</span>
          <span class="ans-stat-value">{{ node.value }}</span>
        </div>
        <p v-else-if="node.component === 'text'" class="ans-text">{{ node.text }}</p>
        <div v-else-if="node.component === 'table'" class="ans-table-wrap">
          <table class="ans-table">
            <thead>
              <tr>
                <th v-for="col in node.columns || []" :key="col">{{ col }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, index) in node.rows || []" :key="index">
                <td v-for="col in node.columns || []" :key="col">{{ row[col] }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <label v-else-if="node.component === 'input'" class="ans-field">
          <span>{{ node.label || node.name }}</span>
          <input
            v-if="node.name"
            v-model="formValues[node.name]"
            type="text"
            class="ans-input"
            :placeholder="node.placeholder"
          />
          <input v-else type="text" class="ans-input" :placeholder="node.placeholder" />
        </label>
        <label v-else-if="node.component === 'select'" class="ans-field">
          <span>{{ node.label || node.name }}</span>
          <select v-if="node.name" v-model="formValues[node.name]" class="ans-input">
            <option v-for="opt in node.options || []" :key="String(opt.value)" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <select v-else class="ans-input">
            <option v-for="opt in node.options || []" :key="String(opt.value)" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </label>
        <div v-else-if="node.component === 'button'" class="ans-action">
          <button type="button" class="ans-btn ans-btn-primary" :data-action="node.action" @click="invokeAction(node)">
            {{ node.label || '执行' }}
          </button>
          <span v-if="node.confirmRequired" class="ans-risk">需确认</span>
        </div>
        <div v-else-if="node.component === 'chart'" class="ans-chart">
          <span>{{ node.title || '指标视图' }}</span>
          <span class="ans-stat-value">{{ node.value }}</span>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.ans-root {
  /* 全部继承主项目主题令牌，深浅色自动切换，不写死任何色值 */
  --ans-bg: var(--fill-2);
  --ans-surface: var(--mix-base);
  --ans-ink: var(--text-1);
  --ans-muted: var(--text-2);
  --ans-line: var(--line-color);
  --ans-accent: rgb(var(--primary-color));
  --ans-warn: var(--danger-text);
  --ans-warn-soft: var(--danger-soft);
  --ans-hover: var(--hover-strong);
  --ans-table-head: var(--rich-table-header-bg);
  min-height: 320px;
  background: var(--ans-bg);
  color: var(--ans-ink);
  border: 1px solid var(--ans-line);
  border-radius: 8px;
  font:
    13px/1.6 -apple-system,
    'Segoe UI',
    'Microsoft YaHei',
    sans-serif;
  font-variant-numeric: tabular-nums;
}
.ans-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  background: var(--ans-surface);
  border-bottom: 1px solid var(--ans-line);
}
.ans-bar-title {
  font-size: 14px;
  font-weight: 600;
}
.ans-bar-meta {
  display: flex;
  align-items: center;
  gap: 10px;
}
.ans-tag {
  padding: 1px 7px;
  border: 1px solid var(--ans-line);
  border-radius: 4px;
  color: var(--ans-muted);
  font-size: 12px;
}
.ans-tag-warn {
  color: var(--ans-warn);
  border-color: var(--ans-warn);
}
.ans-sig {
  color: var(--ans-muted);
  font-size: 12px;
}
.ans-alert,
.ans-confirm {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  background: var(--ans-warn-soft);
  border-bottom: 1px solid var(--ans-warn);
  color: var(--ans-ink);
}
.ans-alert-body,
.ans-confirm > div:first-child {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ans-alert-body span,
.ans-confirm > div:first-child span {
  color: var(--ans-muted);
  font-size: 12px;
}
.ans-alert-actions {
  display: flex;
  gap: 8px;
  flex: 0 0 auto;
}
.ans-btn {
  height: 28px;
  padding: 0 12px;
  border-radius: 5px;
  border: 1px solid transparent;
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
  transition:
    background-color 150ms cubic-bezier(0.4, 0, 0.2, 1),
    color 150ms cubic-bezier(0.4, 0, 0.2, 1);
}
.ans-btn:focus-visible {
  outline: 2px solid var(--ans-accent);
  outline-offset: 2px;
}
.ans-btn-primary {
  background: var(--ans-accent);
  color: #fff;
}
.ans-btn-primary:hover {
  background: color-mix(in srgb, var(--ans-accent) 88%, var(--mix-base));
}
.ans-btn-quiet {
  background: var(--ans-surface);
  color: var(--ans-ink);
  border-color: var(--ans-line);
}
.ans-btn-quiet:hover {
  background: var(--ans-hover);
}
.ans-canvas {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ans-group {
  border-bottom: 1px solid var(--ans-line);
  padding-bottom: 6px;
}
.ans-group-title {
  font-size: 13px;
  font-weight: 600;
}
.ans-stat,
.ans-chart {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  background: var(--ans-surface);
  border: 1px solid var(--ans-line);
  border-radius: 6px;
}
.ans-stat-label {
  color: var(--ans-muted);
}
.ans-stat-value {
  font-size: 18px;
  font-weight: 600;
}
.ans-text {
  margin: 0;
  color: var(--ans-ink);
}
.ans-table-wrap {
  overflow-x: auto;
  background: var(--ans-surface);
  border: 1px solid var(--ans-line);
  border-radius: 6px;
}
.ans-table {
  width: 100%;
  border-collapse: collapse;
}
.ans-table th,
.ans-table td {
  padding: 7px 12px;
  border-bottom: 1px solid var(--ans-line);
  text-align: left;
}
.ans-table th {
  color: var(--ans-muted);
  font-weight: 500;
  background: var(--ans-table-head);
}
.ans-field {
  display: flex;
  align-items: center;
  gap: 10px;
}
.ans-field > span {
  flex: 0 0 120px;
  color: var(--ans-muted);
}
.ans-input {
  flex: 1 1 auto;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--ans-line);
  border-radius: 5px;
  background: var(--ans-surface);
  font: inherit;
  color: var(--ans-ink);
}
.ans-action {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ans-risk {
  color: var(--ans-warn);
  font-size: 12px;
}
@media (prefers-reduced-motion: reduce) {
  .ans-btn {
    transition: none;
  }
}
</style>

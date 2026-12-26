<script setup lang="ts">
/**
 * Studio 右侧属性面板：工作流设置、节点配置/测试/运行记录、连线详情。20261223-chenweihua
 */
import { computed, ref, watch } from 'vue';
import { NButton, NIcon, NInput, NSelect, NTag } from 'naive-ui';
import { ChevronBackOutline, ChevronForwardOutline, CloseOutline, PlayOutline, TrashOutline } from '@vicons/ionicons5';
import type { AiWorkflowStep, AiWorkflowTestResult } from '@/types/api/ai';
import WorkflowNodeEditor from '../WorkflowNodeEditor.vue';
import { nodeMeta } from '../registry';
import type { EditorNode } from '../types';
import { isBranchType } from '../types';

export interface CanvasEdgeSelection {
  id: string;
  source: string;
  handle: string;
  target: string;
}

const props = defineProps<{
  collapsed: boolean;
  node: EditorNode | null;
  nodes: EditorNode[];
  edge: CanvasEdgeSelection | null;
  tab: 'config' | 'test' | 'trace';
  canEdit: boolean;
  issues: { id: string; level: string; message: string; nodeId?: string }[];
  modelOptions: { label: string; value: string }[];
  toolOptions: { label: string; value: string }[];
  kbOptions: { label: string; value: string }[];
  workflowName: string;
  workflowDescription: string;
  workflowModelId: string | null;
  lastTest?: AiWorkflowTestResult;
  testing: boolean;
  debugSteps: AiWorkflowStep[];
}>();

const emit = defineEmits<{
  'update:node': [value: EditorNode];
  'update:workflow': [patch: { name?: string; description?: string; modelId?: string | null }];
  'update:tab': [value: 'config' | 'test' | 'trace'];
  'toggle-collapse': [];
  close: [];
  'delete-edge': [edge: CanvasEdgeSelection];
  'test-node': [nodeId: string, input: string];
}>();

const testInput = ref('');
const meta = computed(() => (props.node ? nodeMeta(props.node.type) : null));
const edgeSource = computed(() => props.nodes.find(n => n.id === props.edge?.source) || null);
const edgeTarget = computed(() => props.nodes.find(n => n.id === props.edge?.target) || null);
const edgeLabel = computed(() => {
  if (!props.edge) return '';
  const source = edgeSource.value;
  if (source && isBranchType(source.type)) {
    const branch = source.config.branches.find(b => b.id === props.edge?.handle && b.target === props.edge?.target);
    if (branch)
      return branch.isDefault ? '默认分支（以上条件均不满足）' : `条件：${branch.condition.trim() || '未设置表达式'}`;
  }
  if (source?.config.nexts.length && source.config.nexts.length > 1) return '并行分支';
  return '顺序连线';
});
const nodeIssues = computed(() => props.issues.filter(item => item.nodeId === props.node?.id));
const relatedSteps = computed(() => {
  if (!props.node) return [];
  return props.debugSteps.filter(step => step.name === props.node?.name || step.stepType === props.node?.type);
});
const title = computed(() => {
  if (props.node) return '节点配置';
  if (props.edge) return '连线详情';
  return '工作流设置';
});

watch(
  () => props.node?.id,
  () => {
    testInput.value = '';
  }
);

function runNodeTest(): void {
  if (!props.node) return;
  emit('test-node', props.node.id, testInput.value || '测试输入');
}

function statusType(status: string): 'success' | 'error' | 'warning' | 'info' {
  if (status === 'SUCCESS') return 'success';
  if (status === 'FAILED') return 'error';
  if (status === 'WAITING_APPROVAL' || status === 'PAUSED') return 'warning';
  return 'info';
}

function statusLabel(status: string): string {
  const map: Record<string, string> = {
    SUCCESS: '成功',
    FAILED: '失败',
    WAITING_APPROVAL: '等待审批',
    PAUSED: '已暂停',
    RUNNING: '运行中'
  };
  return map[status] || status;
}
</script>

<template>
  <aside class="wf-inspector" :class="{ 'is-collapsed': collapsed }">
    <template v-if="collapsed">
      <button type="button" class="wf-inspector-expand" title="展开属性面板" @click="emit('toggle-collapse')">
        <NIcon :size="16"><ChevronBackOutline /></NIcon>
        <span>属性</span>
      </button>
    </template>
    <template v-else>
      <div class="wf-inspector-head">
        <div class="wf-inspector-title">
          <span v-if="meta" class="wf-inspector-icon" :class="`tone-${meta.tone}`">
            <NIcon :size="16"><component :is="meta.icon" /></NIcon>
          </span>
          <div class="wf-inspector-titles">
            <strong>{{ title }}</strong>
            <span v-if="node" :title="node.name">{{ node.name }}</span>
            <span v-else-if="edge">连线</span>
            <span v-else>全局参数</span>
          </div>
        </div>
        <div class="wf-inspector-head-btns">
          <button type="button" class="wf-icon-btn" title="收起面板" @click="emit('toggle-collapse')">
            <NIcon :size="15"><ChevronForwardOutline /></NIcon>
          </button>
          <button v-if="node || edge" type="button" class="wf-icon-btn" title="取消选中" @click="emit('close')">
            <NIcon :size="15"><CloseOutline /></NIcon>
          </button>
        </div>
      </div>

      <div v-if="node" class="wf-inspector-tabs">
        <button type="button" :class="{ 'is-active': tab === 'config' }" @click="emit('update:tab', 'config')">
          配置
        </button>
        <button type="button" :class="{ 'is-active': tab === 'test' }" @click="emit('update:tab', 'test')">测试</button>
        <button type="button" :class="{ 'is-active': tab === 'trace' }" @click="emit('update:tab', 'trace')">
          运行记录
          <em v-if="relatedSteps.length">{{ relatedSteps.length }}</em>
        </button>
      </div>

      <div class="wf-inspector-body">
        <template v-if="node">
          <div v-if="nodeIssues.length && tab === 'config'" class="wf-node-issues">
            <div v-for="issue in nodeIssues" :key="issue.id" :class="`is-${issue.level}`">{{ issue.message }}</div>
          </div>

          <WorkflowNodeEditor
            v-if="tab === 'config'"
            :node="node"
            :nodes="nodes"
            :can-edit="canEdit"
            :model-options="modelOptions"
            :tool-options="toolOptions"
            :kb-options="kbOptions"
            @update:node="emit('update:node', $event)"
          />

          <div v-else-if="tab === 'test'" class="wf-test-pane">
            <div class="wf-field">
              <label class="wf-label">测试输入</label>
              <NInput
                v-model:value="testInput"
                type="textarea"
                size="small"
                :autosize="{ minRows: 3, maxRows: 6 }"
                placeholder="输入模拟的用户消息，留空默认使用“测试输入”"
              />
            </div>
            <NButton type="primary" size="small" block :loading="testing" :disabled="!canEdit" @click="runNodeTest">
              <template #icon>
                <NIcon :size="15"><PlayOutline /></NIcon>
              </template>
              只测试此节点
            </NButton>
            <div v-if="lastTest" class="wf-result-card">
              <div class="wf-result-head">
                <NTag size="tiny" :type="statusType(lastTest.status)" :bordered="false">
                  {{ statusLabel(lastTest.status) }}
                </NTag>
                <span class="wf-result-meta">单节点调试</span>
              </div>
              <div v-if="lastTest.error" class="wf-result-error">{{ lastTest.error }}</div>
              <div v-else class="wf-result-output">{{ lastTest.output || '（节点执行成功，无文本输出）' }}</div>
            </div>
            <div v-else class="wf-empty-tip">只测试此节点时，将使用空白上下文运行当前节点，不会执行前置节点。</div>
          </div>

          <div v-else class="wf-trace-pane">
            <div v-if="relatedSteps.length" class="wf-trace-list">
              <div v-for="step in relatedSteps" :key="`${step.seq}-${step.name}`" class="wf-trace-item">
                <div class="wf-trace-head">
                  <span>#{{ step.seq }} {{ step.name }}</span>
                  <NTag size="tiny" :type="statusType(step.status)" :bordered="false">
                    {{ statusLabel(step.status) }}
                  </NTag>
                </div>
                <div v-if="step.output" class="wf-trace-block">
                  <em>输出</em>
                  <pre>{{ step.output }}</pre>
                </div>
                <div v-if="step.error" class="wf-trace-block is-error">
                  <em>错误</em>
                  <pre>{{ step.error }}</pre>
                </div>
                <div class="wf-trace-meta">耗时 {{ step.durationMs }} ms</div>
              </div>
            </div>
            <div v-else class="wf-empty-tip">
              暂无运行记录。打开右上角「调试」运行工作流后，这里会显示当前节点的执行输出。
            </div>
          </div>
        </template>

        <template v-else-if="edge">
          <div class="wf-edge-card">
            <div class="wf-edge-row">
              <span>起点</span>
              <strong>{{ edgeSource?.name || edge.source }}</strong>
            </div>
            <div class="wf-edge-arrow">↓ {{ edgeLabel }}</div>
            <div class="wf-edge-row">
              <span>终点</span>
              <strong>{{ edgeTarget?.name || edge.target }}</strong>
            </div>
          </div>
          <div class="wf-hint-box">
            条件节点的分支表达式在选中起点节点后在右侧配置；普通节点连接多个下游时会并行执行，并自动在公共汇合节点合并。也可以直接删除这条连线后重新拖拽连接。
          </div>
          <NButton size="small" secondary type="error" block :disabled="!canEdit" @click="emit('delete-edge', edge)">
            <template #icon>
              <NIcon :size="14"><TrashOutline /></NIcon>
            </template>
            删除连线
          </NButton>
        </template>

        <template v-else>
          <div class="wf-field">
            <label class="wf-label">工作流名称</label>
            <NInput
              :value="workflowName"
              size="small"
              :disabled="!canEdit"
              maxlength="60"
              @update:value="emit('update:workflow', { name: $event })"
            />
          </div>
          <div class="wf-field">
            <label class="wf-label">说明</label>
            <NInput
              :value="workflowDescription"
              type="textarea"
              size="small"
              :disabled="!canEdit"
              :autosize="{ minRows: 2, maxRows: 5 }"
              placeholder="说明这个工作流适用的业务场景"
              @update:value="emit('update:workflow', { description: $event })"
            />
          </div>
          <div class="wf-field">
            <label class="wf-label">默认模型</label>
            <NSelect
              :value="workflowModelId"
              size="small"
              clearable
              :disabled="!canEdit"
              :options="modelOptions"
              placeholder="使用系统默认模型"
              @update:value="emit('update:workflow', { modelId: $event || null })"
            />
          </div>
          <div class="wf-hint-box">
            在画布空白处点击可查看全局设置；单击节点编辑参数，拖动节点右侧圆点连线，点击空白处或按 Esc 取消选中。
          </div>
        </template>
      </div>
    </template>
  </aside>
</template>

<style scoped>
.wf-inspector {
  width: 348px;
  flex: none;
  display: flex;
  flex-direction: column;
  border-left: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--container-bg-color) / 96%);
  backdrop-filter: blur(10px);
  z-index: 8;
}
.wf-inspector.is-collapsed {
  width: 42px;
  align-items: center;
  padding-top: 10px;
}
.wf-inspector-expand {
  width: 32px;
  padding: 8px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  border-radius: 9px;
  background: rgb(var(--container-bg-color));
  color: rgb(var(--base-text-color) / 62%);
  font-size: 10px;
  cursor: pointer;
}
.wf-inspector-expand:hover {
  color: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
}
.wf-inspector-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid rgb(var(--base-text-color) / 8%);
}
.wf-inspector-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.wf-inspector-icon {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 11%);
}
.wf-inspector-icon.tone-success {
  color: rgb(var(--success-color));
  background: rgb(var(--success-color) / 11%);
}
.wf-inspector-icon.tone-info {
  color: rgb(var(--info-color));
  background: rgb(var(--info-color) / 11%);
}
.wf-inspector-icon.tone-warning {
  color: rgb(var(--warning-color));
  background: rgb(var(--warning-color) / 13%);
}
.wf-inspector-icon.tone-neutral {
  color: rgb(var(--base-text-color) / 65%);
  background: rgb(var(--base-text-color) / 7%);
}
.wf-inspector-titles {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.wf-inspector-titles strong {
  font-size: 12px;
  line-height: 16px;
}
.wf-inspector-titles span {
  font-size: 11px;
  color: rgb(var(--base-text-color) / 50%);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.wf-inspector-head-btns {
  display: flex;
  align-items: center;
  gap: 2px;
}
.wf-icon-btn {
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background: transparent;
  color: rgb(var(--base-text-color) / 58%);
}
.wf-icon-btn:hover {
  background: rgb(var(--base-text-color) / 7%);
  color: rgb(var(--base-text-color));
}
.wf-inspector-tabs {
  display: flex;
  gap: 4px;
  padding: 8px 12px 0;
  border-bottom: 1px solid rgb(var(--base-text-color) / 8%);
}
.wf-inspector-tabs button {
  position: relative;
  height: 30px;
  padding: 0 10px;
  border: 0;
  background: transparent;
  color: rgb(var(--base-text-color) / 55%);
  font-size: 12px;
  cursor: pointer;
}
.wf-inspector-tabs button.is-active {
  color: rgb(var(--primary-color));
  font-weight: 600;
}
.wf-inspector-tabs button.is-active::after {
  content: '';
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: -1px;
  height: 2px;
  border-radius: 2px;
  background: rgb(var(--primary-color));
}
.wf-inspector-tabs em {
  font-style: normal;
  font-size: 9px;
  padding: 0 4px;
  margin-left: 2px;
  border-radius: 6px;
  background: rgb(var(--base-text-color) / 8%);
}
.wf-inspector-body {
  flex: 1;
  overflow: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.wf-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.wf-label {
  font-size: 12px;
  font-weight: 500;
  color: rgb(var(--base-text-color) / 78%);
}
.wf-node-issues {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 11px;
  line-height: 16px;
}
.wf-node-issues .is-error {
  color: rgb(var(--error-color));
}
.wf-node-issues .is-warning {
  color: rgb(var(--warning-color));
}
.wf-test-pane,
.wf-trace-pane {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.wf-result-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px;
  border-radius: 9px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--base-text-color) / 2%);
}
.wf-result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.wf-result-meta {
  font-size: 10px;
  color: rgb(var(--base-text-color) / 45%);
}
.wf-result-output {
  font-size: 12px;
  line-height: 18px;
  white-space: pre-wrap;
  word-break: break-word;
}
.wf-result-error {
  font-size: 12px;
  line-height: 18px;
  color: rgb(var(--error-color));
  white-space: pre-wrap;
}
.wf-empty-tip {
  padding: 14px 10px;
  text-align: center;
  border-radius: 9px;
  border: 1px dashed rgb(var(--base-text-color) / 12%);
  font-size: 11px;
  line-height: 18px;
  color: rgb(var(--base-text-color) / 48%);
}
.wf-trace-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.wf-trace-item {
  padding: 9px 10px;
  border-radius: 9px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--base-text-color) / 2%);
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.wf-trace-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
}
.wf-trace-block {
  font-size: 11px;
}
.wf-trace-block em {
  font-style: normal;
  color: rgb(var(--base-text-color) / 45%);
}
.wf-trace-block pre {
  margin: 3px 0 0;
  max-height: 88px;
  overflow: auto;
  padding: 6px 7px;
  border-radius: 6px;
  background: rgb(var(--base-text-color) / 5%);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10px;
  line-height: 15px;
  white-space: pre-wrap;
  word-break: break-word;
}
.wf-trace-block.is-error pre {
  color: rgb(var(--error-color));
}
.wf-trace-meta {
  font-size: 10px;
  color: rgb(var(--base-text-color) / 42%);
}
.wf-edge-card {
  padding: 12px;
  border-radius: 10px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--base-text-color) / 2%);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.wf-edge-row {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}
.wf-edge-row span {
  color: rgb(var(--base-text-color) / 50%);
}
.wf-edge-arrow {
  text-align: center;
  font-size: 11px;
  color: rgb(var(--primary-color));
}
.wf-hint-box {
  padding: 9px 10px;
  border-radius: 8px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--base-text-color) / 3%);
  font-size: 11px;
  line-height: 17px;
  color: rgb(var(--base-text-color) / 58%);
}
</style>

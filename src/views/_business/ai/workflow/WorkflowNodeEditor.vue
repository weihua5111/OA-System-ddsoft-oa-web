<script setup lang="ts">
/**
 * Studio 节点配置面板：通用 schema 驱动全量属性，保留提示词库、分支编辑、连线目标与变量插入。20261229-chenweihua
 */
import { computed, onMounted, ref } from 'vue';
import { NInput } from 'naive-ui';
import { fetchSkills, fetchWorkflows } from '@/service/api/ai';
import { listVariables } from './validation';
import type { EditorNode, EditorNodeConfig } from './types';
import type { DynamicOptions, SchemaOption } from './schema';
import WorkflowBranchEditor from './WorkflowBranchEditor.vue';
import WorkflowNextTargets from './WorkflowNextTargets.vue';
import WorkflowPromptPicker from './WorkflowPromptPicker.vue';
import WorkflowSchemaFields from './WorkflowSchemaFields.vue';

const props = defineProps<{
  node: EditorNode;
  nodes: EditorNode[];
  canEdit: boolean;
  modelOptions: { label: string; value: string }[];
  toolOptions: { label: string; value: string }[];
  kbOptions: { label: string; value: string }[];
}>();

const emit = defineEmits<{ 'update:node': [value: EditorNode] }>();
defineOptions({ name: 'AiWorkflowNodeEditor' });

const skillOptions = ref<SchemaOption[]>([]);
const workflowOptions = ref<SchemaOption[]>([]);
const tokenInput = '{{input}}';

onMounted(async () => {
  try {
    const [skills, workflows] = await Promise.all([fetchSkills(), fetchWorkflows()]);
    skillOptions.value = skills.map(s => ({ label: `${s.name}（${s.id}）`, value: s.id }));
    workflowOptions.value = workflows.map(w => ({ label: `${w.name}（${w.id}）`, value: w.id }));
  } catch {
    skillOptions.value = [];
    workflowOptions.value = [];
  }
});

const nextOptions = computed(() =>
  props.nodes.filter(n => n.id !== props.node.id).map(n => ({ label: `${n.name}（${n.id}）`, value: n.id }))
);

const dynamicOptions = computed<Record<DynamicOptions, SchemaOption[]>>(() => ({
  models: props.modelOptions,
  tools: props.toolOptions,
  kb: props.kbOptions,
  workflows: workflowOptions.value,
  nodes: nextOptions.value,
  skills: skillOptions.value
}));

const variables = computed(() => listVariables(props.nodes).slice(1, 10));

const targetField = computed<keyof EditorNodeConfig | null>(() => {
  const map: Record<string, keyof EditorNodeConfig> = {
    LLM: 'prompt',
    KNOWLEDGE: 'query',
    ASSIGN: 'assignValue',
    APPROVAL: 'approvalSummary',
    ANSWER: 'template',
    TEMPLATE_TRANSFORM: 'template',
    INTERACTION: 'template',
    CODE: 'code',
    PAGE_ACTION: 'pageActionPayload',
    USER_INPUT: 'fieldsText',
    HTTP_REQUEST: 'httpBody',
    SUB_WORKFLOW: 'inputsText',
    KNOWLEDGE_WRITE: 'writeContent',
    INTENT: 'sourceExpr',
    VARIABLE_AGGREGATE: 'aggregateValues',
    LIST_PROCESS: 'listExpr',
    FILE_INPUT: 'fileInputExpr',
    FILE_OUTPUT: 'fileOutputContent',
    DOCUMENT_EXTRACT: 'sourceExpr',
    PARAM_EXTRACT: 'sourceExpr',
    SKILL: 'inputsText',
    LOOP: 'loopItems'
  };
  return map[props.node.type] || null;
});

const isBranchNode = computed(() => props.node.type === 'CONDITION' || props.node.type === 'INTENT');
const showNextTargets = computed(() => !isBranchNode.value && props.node.type !== 'END' && props.node.type !== 'START');
const showSchema = computed(() => props.node.type !== 'START');

function patch(partial: Partial<EditorNode>): void {
  if (!props.canEdit) return;
  emit('update:node', { ...props.node, ...partial });
}

function patchConfig(partial: Partial<EditorNodeConfig>): void {
  patch({ config: { ...props.node.config, ...partial } });
}

function replaceNode(value: EditorNode): void {
  if (!props.canEdit) return;
  emit('update:node', value);
}

function insertVar(token: string): void {
  if (!props.canEdit) return;
  const field = targetField.value;
  if (!field) return;
  const current = String(props.node.config[field] ?? '');
  patchConfig({ [field]: `${current}${current ? ' ' : ''}${token}` });
}

function onPromptSelect(payload: { promptId: string; promptVersion: number; prompt: string }): void {
  patchConfig({ prompt: payload.prompt, promptId: payload.promptId, promptVersion: payload.promptVersion });
}

function onPromptClear(): void {
  patchConfig({ promptId: '', promptVersion: 0 });
}
</script>

<template>
  <div class="wf-form">
    <div class="wf-field">
      <label class="wf-label">节点名称</label>
      <NInput
        :value="node.name"
        size="small"
        :disabled="!canEdit"
        maxlength="40"
        placeholder="输入节点名称"
        @update:value="patch({ name: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">
        节点说明
        <em>可选</em>
      </label>
      <NInput
        :value="node.config.description"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 1, maxRows: 3 }"
        placeholder="补充这个节点做什么，便于团队协作阅读"
        @update:value="patchConfig({ description: $event })"
      />
    </div>

    <div v-if="node.type === 'START'" class="wf-hint-box">
      流程入口节点。用户输入会作为变量
      <code>{{ tokenInput }}</code>
      传入后续节点。
    </div>

    <WorkflowPromptPicker
      v-if="node.type === 'LLM' && node.config.promptMode === 'simple'"
      :prompt-id="node.config.promptId"
      :prompt-version="node.config.promptVersion"
      :disabled="!canEdit"
      @select="onPromptSelect"
      @clear="onPromptClear"
    />

    <WorkflowSchemaFields
      v-if="showSchema"
      :node="node"
      :can-edit="canEdit"
      :options="dynamicOptions"
      @update:node="replaceNode"
    />

    <WorkflowBranchEditor
      v-if="isBranchNode"
      :node="node"
      :nodes="nodes"
      :can-edit="canEdit"
      @update:node="replaceNode"
    />

    <WorkflowNextTargets
      v-if="node.type === 'START'"
      :model-value="node.config.nexts"
      :options="nextOptions"
      :disabled="!canEdit"
      @update:model-value="patchConfig({ nexts: $event })"
    />
    <WorkflowNextTargets
      v-else-if="showNextTargets"
      :model-value="node.config.nexts"
      :options="nextOptions"
      :disabled="!canEdit"
      :placeholder="node.type === 'ANSWER' || node.type === 'APPROVAL' ? '不连接则到此结束' : ''"
      @update:model-value="patchConfig({ nexts: $event })"
    />

    <div v-if="variables.length" class="wf-var-box">
      <div class="wf-var-title">
        可用变量
        <span v-if="targetField">· 点击插入</span>
      </div>
      <div class="wf-var-list">
        <button
          v-for="item in variables"
          :key="item.token"
          type="button"
          class="wf-var-chip"
          :disabled="!canEdit || !targetField"
          :title="`${item.label} · ${item.source}`"
          @click="insertVar(item.token)"
        >
          {{ item.token }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped src="./workflow-form.css"></style>

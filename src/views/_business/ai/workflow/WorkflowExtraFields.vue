<script setup lang="ts">
/**
 * 工作流扩展节点配置字段：覆盖 19 类新增节点的属性表单与连线目标。
 * 20261228-chenweihua
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NInput, NInputNumber, NSelect } from 'naive-ui';
import { fetchSkills, fetchWorkflows } from '@/service/api/ai';
import { parseJsonObject, prettyJson } from '../shared';
import type { EditorNode, EditorNodeConfig } from './types';
import WorkflowExtraDataFields from './WorkflowExtraDataFields.vue';
import WorkflowExtraFlowFields from './WorkflowExtraFlowFields.vue';
import WorkflowNextTargets from './WorkflowNextTargets.vue';

const props = defineProps<{
  node: EditorNode;
  nodes: EditorNode[];
  canEdit: boolean;
  modelOptions: { label: string; value: string }[];
  kbOptions: { label: string; value: string }[];
  nextOptions: { label: string; value: string }[];
}>();
const emit = defineEmits<{ 'update:node': [value: EditorNode] }>();
defineOptions({ name: 'AiWorkflowExtraFields' });

const skillOptions = ref<{ label: string; value: string }[]>([]);
const workflowOptions = ref<{ label: string; value: string }[]>([]);
const mcpArgsText = ref('{}');
const mcpArgsError = ref('');

const methodOptions = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map(v => ({ label: v, value: v }));
const interactionModes = [
  { label: '展示提示（present）', value: 'present' },
  { label: '收集信息（collect）', value: 'collect' },
  { label: '人工确认（confirm）', value: 'confirm' },
  { label: '单选（choice）', value: 'choice' }
];
const FLOW_TYPES = ['KNOWLEDGE_WRITE', 'INTENT', 'LOOP', 'PARALLEL'];
const DATA_TYPES = [
  'VARIABLE_AGGREGATE',
  'LIST_PROCESS',
  'CODE',
  'FILE_INPUT',
  'FILE_OUTPUT',
  'DOCUMENT_EXTRACT',
  'PARAM_EXTRACT',
  'TEMPLATE_TRANSFORM'
];
const isFlowNode = computed(() => FLOW_TYPES.includes(props.node.type));
const isDataNode = computed(() => DATA_TYPES.includes(props.node.type));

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

watch(
  () => [props.node.id, props.node.config.mcpArgs],
  () => {
    mcpArgsText.value = prettyJson(props.node.config.mcpArgs || {});
    mcpArgsError.value = '';
  },
  { immediate: true, deep: true }
);

function patchConfig(partial: Partial<EditorNodeConfig>): void {
  if (!props.canEdit) return;
  emit('update:node', { ...props.node, config: { ...props.node.config, ...partial } });
}

function replaceNode(value: EditorNode): void {
  if (!props.canEdit) return;
  emit('update:node', value);
}

function onMcpArgsInput(value: string): void {
  mcpArgsText.value = value;
  const parsed = parseJsonObject(value);
  if (parsed === null) {
    mcpArgsError.value = 'JSON 格式不正确，尚未生效';
    return;
  }
  mcpArgsError.value = '';
  patchConfig({ mcpArgs: parsed });
}

const nextLabel = (text = '下一节点'): string => text;
</script>

<template>
  <template v-if="node.type === 'SKILL'">
    <div class="wf-field">
      <label class="wf-label">选择技能</label>
      <NSelect
        :value="node.config.skillId || null"
        size="small"
        filterable
        :disabled="!canEdit"
        :options="skillOptions"
        placeholder="选择平台技能"
        @update:value="patchConfig({ skillId: $event || '' })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">技能输入</label>
      <NInput
        :value="node.config.inputsText"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 3, maxRows: 8 }"
        placeholder="{{input}}"
        @update:value="patchConfig({ inputsText: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">
        指定模型
        <em>可选</em>
      </label>
      <NSelect
        :value="node.config.modelId || null"
        size="small"
        clearable
        :disabled="!canEdit"
        :options="modelOptions"
        placeholder="跟随工作流默认模型"
        @update:value="patchConfig({ modelId: $event || '' })"
      />
    </div>
    <div class="wf-grid-2">
      <div class="wf-field">
        <label class="wf-label">温度</label>
        <NInputNumber
          :value="node.config.temperature"
          size="small"
          :disabled="!canEdit"
          :min="0"
          :max="2"
          :step="0.1"
          @update:value="patchConfig({ temperature: $event ?? 0.4 })"
        />
      </div>
      <div class="wf-field">
        <label class="wf-label">最大 Token</label>
        <NInputNumber
          :value="node.config.maxTokens"
          size="small"
          :disabled="!canEdit"
          :min="1"
          :max="32768"
          :step="100"
          @update:value="patchConfig({ maxTokens: $event ?? 2048 })"
        />
      </div>
    </div>
  </template>

  <template v-else-if="node.type === 'USER_INPUT'">
    <div class="wf-field">
      <label class="wf-label">
        输入字段
        <em>每行 key=默认值</em>
      </label>
      <NInput
        :value="node.config.fieldsText"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 3, maxRows: 8 }"
        placeholder="例如：&#10;keyword={{input}}&#10;limit=10"
        @update:value="patchConfig({ fieldsText: $event })"
      />
      <div class="wf-help">优先使用输入 JSON 或 params 中的同名字段，缺省时使用此处默认值。</div>
    </div>
    <div class="wf-field">
      <label class="wf-label">
        输出变量名
        <em>可选</em>
      </label>
      <NInput
        :value="node.config.outputName"
        size="small"
        :disabled="!canEdit"
        placeholder="不填则仅写入节点输出"
        @update:value="patchConfig({ outputName: $event.replace(/\s+/g, '_') })"
      />
    </div>
  </template>

  <template v-else-if="node.type === 'INTERACTION'">
    <div class="wf-field">
      <label class="wf-label">交互模式</label>
      <NSelect
        :value="node.config.interactionMode"
        size="small"
        :disabled="!canEdit"
        :options="interactionModes"
        @update:value="patchConfig({ interactionMode: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">提示内容模板</label>
      <NInput
        :value="node.config.template"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 3, maxRows: 8 }"
        placeholder="{{last}}"
        @update:value="patchConfig({ template: $event })"
      />
    </div>
    <div v-if="node.config.interactionMode === 'choice'" class="wf-field">
      <label class="wf-label">
        可选项
        <em>每行一个</em>
      </label>
      <NInput
        :value="node.config.optionsText"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 2, maxRows: 6 }"
        placeholder="选项一&#10;选项二"
        @update:value="patchConfig({ optionsText: $event })"
      />
    </div>
    <div v-if="node.config.interactionMode === 'collect'" class="wf-field">
      <label class="wf-label">
        收集字段
        <em>每行 key=默认值</em>
      </label>
      <NInput
        :value="node.config.fieldsText"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 2, maxRows: 6 }"
        @update:value="patchConfig({ fieldsText: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">
        输出变量名
        <em>可选</em>
      </label>
      <NInput
        :value="node.config.outputName"
        size="small"
        :disabled="!canEdit"
        @update:value="patchConfig({ outputName: $event.replace(/\s+/g, '_') })"
      />
    </div>
  </template>

  <template v-else-if="node.type === 'PAGE_ACTION'">
    <div class="wf-field">
      <label class="wf-label">动作名称</label>
      <NInput
        :value="node.config.pageAction"
        size="small"
        :disabled="!canEdit"
        placeholder="例如 navigate / openModal / refresh"
        @update:value="patchConfig({ pageAction: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">动作载荷 JSON</label>
      <NInput
        :value="node.config.pageActionPayload"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 3, maxRows: 8 }"
        placeholder="{}"
        @update:value="patchConfig({ pageActionPayload: $event })"
      />
    </div>
  </template>

  <template v-else-if="node.type === 'SUB_WORKFLOW'">
    <div class="wf-field">
      <label class="wf-label">选择子流程</label>
      <NSelect
        :value="node.config.subWorkflowId || null"
        size="small"
        filterable
        :disabled="!canEdit"
        :options="workflowOptions"
        placeholder="选择要调用的工作流"
        @update:value="patchConfig({ subWorkflowId: $event || '' })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">子流程输入</label>
      <NInput
        :value="node.config.inputsText"
        size="small"
        :disabled="!canEdit"
        placeholder="{{input}}"
        @update:value="patchConfig({ inputsText: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">
        输出变量名
        <em>可选</em>
      </label>
      <NInput
        :value="node.config.outputName"
        size="small"
        :disabled="!canEdit"
        @update:value="patchConfig({ outputName: $event.replace(/\s+/g, '_') })"
      />
    </div>
  </template>

  <template v-else-if="node.type === 'HTTP_REQUEST'">
    <div class="wf-field">
      <label class="wf-label">请求地址</label>
      <NInput
        :value="node.config.httpUrl"
        size="small"
        :disabled="!canEdit"
        placeholder="https://api.example.com/path"
        @update:value="patchConfig({ httpUrl: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">请求方法</label>
      <NSelect
        :value="node.config.httpMethod"
        size="small"
        :disabled="!canEdit"
        :options="methodOptions"
        @update:value="patchConfig({ httpMethod: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">
        请求头
        <em>每行 Key: Value 或 JSON</em>
      </label>
      <NInput
        :value="node.config.httpHeaders"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 2, maxRows: 6 }"
        placeholder="Authorization: Bearer {{token}}"
        @update:value="patchConfig({ httpHeaders: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">
        请求体
        <em>GET 时作为查询串</em>
      </label>
      <NInput
        :value="node.config.httpBody"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 3, maxRows: 8 }"
        placeholder="支持 {{变量}} 模板"
        @update:value="patchConfig({ httpBody: $event })"
      />
      <div class="wf-help">仅允许公网 http/https 地址，内网、回环与元数据地址会被拒绝。</div>
    </div>
  </template>

  <template v-else-if="node.type === 'MCP_CALL'">
    <div class="wf-field">
      <label class="wf-label">MCP 服务地址</label>
      <NInput
        :value="node.config.mcpUrl"
        size="small"
        :disabled="!canEdit"
        placeholder="https://mcp.example.com/mcp"
        @update:value="patchConfig({ mcpUrl: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">工具名称</label>
      <NInput
        :value="node.config.mcpTool"
        size="small"
        :disabled="!canEdit"
        placeholder="tools/call 的 name"
        @update:value="patchConfig({ mcpTool: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">调用参数 JSON</label>
      <NInput
        :value="mcpArgsText"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :status="mcpArgsError ? 'error' : undefined"
        :autosize="{ minRows: 3, maxRows: 8 }"
        @update:value="onMcpArgsInput"
      />
      <div v-if="mcpArgsError" class="wf-help is-error">{{ mcpArgsError }}</div>
    </div>
    <div class="wf-field">
      <label class="wf-label">
        附加请求头
        <em>可选</em>
      </label>
      <NInput
        :value="node.config.httpHeaders"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 2, maxRows: 5 }"
        placeholder="Authorization: Bearer {{token}}"
        @update:value="patchConfig({ httpHeaders: $event })"
      />
    </div>
  </template>

  <template v-else-if="isFlowNode">
    <WorkflowExtraFlowFields
      :node="node"
      :nodes="nodes"
      :can-edit="canEdit"
      :model-options="modelOptions"
      :kb-options="kbOptions"
      :workflow-options="workflowOptions"
      @update:node="replaceNode"
    />
  </template>

  <template v-else-if="isDataNode">
    <WorkflowExtraDataFields :node="node" :can-edit="canEdit" @update:node="replaceNode" />
  </template>
  <WorkflowNextTargets
    v-if="node.type !== 'INTENT'"
    :label="nextLabel()"
    :model-value="node.config.nexts"
    :options="nextOptions"
    :disabled="!canEdit"
    @update:model-value="patchConfig({ nexts: $event })"
  />
</template>

<style scoped src="./workflow-form.css"></style>

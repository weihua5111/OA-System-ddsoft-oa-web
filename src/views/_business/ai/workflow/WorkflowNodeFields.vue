<script setup lang="ts">
/**
 * 工作流 LLM / 工具节点字段。20261228-chenweihua：从节点配置面板抽离，支持提示词库版本引用与工具入参 JSON 校验。
 */
import { computed, ref, watch } from 'vue';
import { NInput, NInputNumber, NSelect } from 'naive-ui';
import { parseJsonObject, prettyJson } from '../shared';
import type { EditorNode, EditorNodeConfig } from './types';
import WorkflowNextTargets from './WorkflowNextTargets.vue';
import WorkflowPromptPicker from './WorkflowPromptPicker.vue';

const props = defineProps<{
  node: EditorNode;
  canEdit: boolean;
  modelOptions: { label: string; value: string }[];
  toolOptions: { label: string; value: string }[];
  nextOptions: { label: string; value: string }[];
}>();
const emit = defineEmits<{ (e: 'update:node', value: EditorNode): void }>();
defineOptions({ name: 'AiWorkflowNodeFields' });

const argsText = ref('{}');
const argsError = ref('');

const argsPlaceholder = computed(() =>
  props.node.config.code ? '值支持模板变量，如 {"keyword":"{{input}}"}' : '请先选择工具'
);

watch(
  () => [props.node.id, props.node.config.code],
  () => {
    argsText.value = prettyJson(props.node.config.args || {});
    argsError.value = '';
  },
  { immediate: true }
);

function patchConfig(partial: Partial<EditorNodeConfig>): void {
  if (!props.canEdit) return;
  emit('update:node', { ...props.node, config: { ...props.node.config, ...partial } });
}

function onArgsInput(value: string): void {
  if (!props.canEdit) return;
  argsText.value = value;
  const parsed = parseJsonObject(value);
  if (parsed === null) {
    argsError.value = 'JSON 格式不正确，尚未生效';
    return;
  }
  argsError.value = '';
  patchConfig({ args: parsed });
}

function onPromptSelect(payload: { promptId: string; promptVersion: number; prompt: string }): void {
  patchConfig({ prompt: payload.prompt, promptId: payload.promptId, promptVersion: payload.promptVersion });
}

function onPromptClear(): void {
  patchConfig({ promptId: '', promptVersion: 0 });
}

function onPromptInput(value: string): void {
  patchConfig({ prompt: value, promptId: '', promptVersion: 0 });
}
</script>

<template>
  <template v-if="node.type === 'LLM'">
    <div class="wf-field">
      <label class="wf-label">提示词</label>
      <NInput
        :value="node.config.prompt"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 5, maxRows: 12 }"
        placeholder="输入提示词，支持 {{input}}、{{last}} 等变量"
        @update:value="onPromptInput"
      />
      <div class="wf-help">
        支持模板变量，如
        <code v-text="'{{input}}'"></code>
        、
        <code v-text="'{{last}}'"></code>
        、
        <code v-text="'{{节点ID}}'"></code>
      </div>
    </div>
    <WorkflowPromptPicker
      :prompt-id="node.config.promptId"
      :prompt-version="node.config.promptVersion"
      :disabled="!canEdit"
      @select="onPromptSelect"
      @clear="onPromptClear"
    />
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
          @update:value="patchConfig({ temperature: $event ?? 0.7 })"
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
          @update:value="patchConfig({ maxTokens: $event ?? 1500 })"
        />
      </div>
    </div>
    <WorkflowNextTargets
      :model-value="node.config.nexts"
      :options="nextOptions"
      :disabled="!canEdit"
      @update:model-value="patchConfig({ nexts: $event })"
    />
  </template>

  <template v-else-if="node.type === 'TOOL'">
    <div class="wf-field">
      <label class="wf-label">选择工具</label>
      <NSelect
        :value="node.config.code || null"
        size="small"
        filterable
        :disabled="!canEdit"
        :options="toolOptions"
        placeholder="搜索并选择平台工具"
        @update:value="patchConfig({ code: $event || '' })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">入参 JSON</label>
      <NInput
        :value="argsText"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 4, maxRows: 10 }"
        :status="argsError ? 'error' : undefined"
        :placeholder="argsPlaceholder"
        @update:value="onArgsInput"
      />
      <div v-if="argsError" class="wf-help is-error">{{ argsError }}</div>
      <div v-else class="wf-help">参数值支持模板变量；写工具或高危工具会在运行时自动生成审批单。</div>
    </div>
    <WorkflowNextTargets
      :model-value="node.config.nexts"
      :options="nextOptions"
      :disabled="!canEdit"
      @update:model-value="patchConfig({ nexts: $event })"
    />
  </template>
</template>

<style scoped src="./workflow-form.css"></style>

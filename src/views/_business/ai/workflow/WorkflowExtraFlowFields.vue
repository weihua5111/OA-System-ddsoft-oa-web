<script setup lang="ts">
/**
 * 工作流知识、意图、循环与并行节点配置字段。
 * 20261228-chenweihua
 */
import { NInput, NInputNumber, NSelect } from 'naive-ui';
import type { EditorNode, EditorNodeConfig } from './types';
import WorkflowBranchEditor from './WorkflowBranchEditor.vue';

const props = defineProps<{
  node: EditorNode;
  nodes: EditorNode[];
  canEdit: boolean;
  modelOptions: { label: string; value: string }[];
  kbOptions: { label: string; value: string }[];
  workflowOptions: { label: string; value: string }[];
}>();
const emit = defineEmits<{ 'update:node': [value: EditorNode] }>();
defineOptions({ name: 'AiWorkflowExtraFlowFields' });

function patchConfig(partial: Partial<EditorNodeConfig>): void {
  if (!props.canEdit) return;
  emit('update:node', { ...props.node, config: { ...props.node.config, ...partial } });
}
function replaceNode(value: EditorNode): void {
  if (!props.canEdit) return;
  emit('update:node', value);
}
</script>

<template>
  <template v-if="node.type === 'KNOWLEDGE_WRITE'">
    <div class="wf-field">
      <label class="wf-label">目标知识库</label>
      <NSelect
        :value="node.config.writeKbId || null"
        size="small"
        filterable
        :disabled="!canEdit"
        :options="kbOptions"
        placeholder="选择要写入的知识库"
        @update:value="patchConfig({ writeKbId: $event || '' })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">文档标题</label>
      <NInput
        :value="node.config.writeTitle"
        size="small"
        :disabled="!canEdit"
        @update:value="patchConfig({ writeTitle: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">写入内容</label>
      <NInput
        :value="node.config.writeContent"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 4, maxRows: 10 }"
        placeholder="{{last}}"
        @update:value="patchConfig({ writeContent: $event })"
      />
    </div>
  </template>

  <template v-else-if="node.type === 'INTENT'">
    <div class="wf-field">
      <label class="wf-label">分类输入</label>
      <NInput
        :value="node.config.sourceExpr"
        size="small"
        :disabled="!canEdit"
        placeholder="{{input}}"
        @update:value="patchConfig({ sourceExpr: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">
        指定模型
        <em>未配置时按关键词匹配</em>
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
    <WorkflowBranchEditor :node="node" :nodes="nodes" :can-edit="canEdit" @update:node="replaceNode" />
  </template>

  <template v-else-if="node.type === 'LOOP'">
    <div class="wf-field">
      <label class="wf-label">列表表达式</label>
      <NInput
        :value="node.config.loopItems"
        size="small"
        :disabled="!canEdit"
        placeholder="{{last}} 或 items"
        @update:value="patchConfig({ loopItems: $event })"
      />
    </div>
    <div class="wf-grid-2">
      <div class="wf-field">
        <label class="wf-label">最多迭代次数</label>
        <NInputNumber
          :value="node.config.loopMax"
          size="small"
          :disabled="!canEdit"
          :min="1"
          :max="50"
          @update:value="patchConfig({ loopMax: $event ?? 20 })"
        />
      </div>
      <div class="wf-field">
        <label class="wf-label">
          循环子流程
          <em>可选</em>
        </label>
        <NSelect
          :value="node.config.subWorkflowId || null"
          size="small"
          clearable
          :disabled="!canEdit"
          :options="workflowOptions"
          placeholder="不选则仅输出列表"
          @update:value="patchConfig({ subWorkflowId: $event || '' })"
        />
      </div>
    </div>
    <div class="wf-help">选择子流程后，每项会作为 item 与 input 传入该子流程，结果汇总为列表。</div>
  </template>

  <template v-else-if="node.type === 'PARALLEL'">
    <div class="wf-hint-box">并行分支节点：连接多条出边后会同时执行各分支，并在下游公共汇合点合并输出与变量。</div>
  </template>
</template>

<style scoped src="./workflow-form.css"></style>

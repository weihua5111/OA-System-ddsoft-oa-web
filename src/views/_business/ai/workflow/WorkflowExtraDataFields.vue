<script setup lang="ts">
/**
 * 工作流数据与变量节点配置字段（聚合/列表/代码/文件/抽取/模板）。
 * 20261228-chenweihua
 */
import { NInput, NInputNumber, NSelect } from 'naive-ui';
import type { EditorNode, EditorNodeConfig } from './types';

const props = defineProps<{ node: EditorNode; canEdit: boolean }>();
const emit = defineEmits<{ 'update:node': [value: EditorNode] }>();
defineOptions({ name: 'AiWorkflowExtraDataFields' });

const aggregateModes = [
  { label: '列表（list）', value: 'list' },
  { label: '拼接（join）', value: 'join' },
  { label: '求和（sum）', value: 'sum' },
  { label: '首值（first）', value: 'first' },
  { label: '末值（last）', value: 'last' }
];
const extractModes = [
  { label: '自动（auto）', value: 'auto' },
  { label: 'JSON', value: 'json' },
  { label: '键值对（kv）', value: 'kv' },
  { label: '正则（regex）', value: 'regex' }
];
const formatOptions = ['txt', 'json', 'csv', 'md'].map(v => ({ label: v, value: v }));

function patchConfig(partial: Partial<EditorNodeConfig>): void {
  if (!props.canEdit) return;
  emit('update:node', { ...props.node, config: { ...props.node.config, ...partial } });
}
</script>

<template>
  <template v-if="node.type === 'VARIABLE_AGGREGATE'">
    <div class="wf-field">
      <label class="wf-label">聚合后变量名</label>
      <NInput
        :value="node.config.aggregateName"
        size="small"
        :disabled="!canEdit"
        @update:value="patchConfig({ aggregateName: $event.replace(/\s+/g, '_') })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">聚合方式</label>
      <NSelect
        :value="node.config.aggregateMode"
        size="small"
        :disabled="!canEdit"
        :options="aggregateModes"
        @update:value="patchConfig({ aggregateMode: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">
        待聚合值
        <em>每行一个表达式</em>
      </label>
      <NInput
        :value="node.config.aggregateValues"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 2, maxRows: 6 }"
        placeholder="{{last}}"
        @update:value="patchConfig({ aggregateValues: $event })"
      />
    </div>
    <div v-if="node.config.aggregateMode === 'join'" class="wf-field">
      <label class="wf-label">拼接分隔符</label>
      <NInput
        :value="node.config.aggregateSeparator"
        size="small"
        :disabled="!canEdit"
        placeholder="\\n"
        @update:value="patchConfig({ aggregateSeparator: $event })"
      />
    </div>
  </template>

  <template v-else-if="node.type === 'LIST_PROCESS'">
    <div class="wf-field">
      <label class="wf-label">列表表达式</label>
      <NInput
        :value="node.config.listExpr"
        size="small"
        :disabled="!canEdit"
        placeholder="{{last}}"
        @update:value="patchConfig({ listExpr: $event })"
      />
    </div>
    <div class="wf-grid-2">
      <div class="wf-field">
        <label class="wf-label">
          包含过滤
          <em>可选</em>
        </label>
        <NInput
          :value="node.config.listFilter"
          size="small"
          :disabled="!canEdit"
          @update:value="patchConfig({ listFilter: $event })"
        />
      </div>
      <div class="wf-field">
        <label class="wf-label">
          排序字段
          <em>前缀 - 倒序</em>
        </label>
        <NInput
          :value="node.config.listSort"
          size="small"
          :disabled="!canEdit"
          placeholder="例如 -score"
          @update:value="patchConfig({ listSort: $event })"
        />
      </div>
      <div class="wf-field">
        <label class="wf-label">
          截断条数
          <em>0 不限制</em>
        </label>
        <NInputNumber
          :value="node.config.listLimit"
          size="small"
          :disabled="!canEdit"
          :min="0"
          :max="200"
          @update:value="patchConfig({ listLimit: $event ?? 0 })"
        />
      </div>
      <div class="wf-field">
        <label class="wf-label">
          选取字段
          <em>可选</em>
        </label>
        <NInput
          :value="node.config.listSelect"
          size="small"
          :disabled="!canEdit"
          placeholder="例如 name"
          @update:value="patchConfig({ listSelect: $event })"
        />
      </div>
    </div>
  </template>

  <template v-else-if="node.type === 'CODE'">
    <div class="wf-field">
      <label class="wf-label">代码表达式</label>
      <NInput
        :value="node.config.code"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 4, maxRows: 10 }"
        placeholder="例如：return '共 ' + count + ' 条';"
        @update:value="patchConfig({ code: $event })"
      />
      <div class="wf-help">
        受控表达式环境：支持变量名、模板 &#123;&#123;var&#125;&#125;、字符串拼接与四则运算，不执行任意脚本。
      </div>
    </div>
  </template>

  <template v-else-if="node.type === 'FILE_INPUT'">
    <div class="wf-field">
      <label class="wf-label">文件内容表达式</label>
      <NInput
        :value="node.config.fileInputExpr"
        size="small"
        :disabled="!canEdit"
        placeholder="{{input}}（支持文本或 data URL）"
        @update:value="patchConfig({ fileInputExpr: $event })"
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

  <template v-else-if="node.type === 'FILE_OUTPUT'">
    <div class="wf-grid-2">
      <div class="wf-field">
        <label class="wf-label">文件名</label>
        <NInput
          :value="node.config.fileOutputName"
          size="small"
          :disabled="!canEdit"
          @update:value="patchConfig({ fileOutputName: $event })"
        />
      </div>
      <div class="wf-field">
        <label class="wf-label">文件格式</label>
        <NSelect
          :value="node.config.fileOutputFormat"
          size="small"
          :disabled="!canEdit"
          :options="formatOptions"
          @update:value="patchConfig({ fileOutputFormat: $event })"
        />
      </div>
    </div>
    <div class="wf-field">
      <label class="wf-label">文件内容表达式</label>
      <NInput
        :value="node.config.fileOutputContent"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 3, maxRows: 8 }"
        placeholder="{{last}}"
        @update:value="patchConfig({ fileOutputContent: $event })"
      />
    </div>
  </template>

  <template v-else-if="node.type === 'DOCUMENT_EXTRACT' || node.type === 'PARAM_EXTRACT'">
    <div class="wf-field">
      <label class="wf-label">抽取源文本</label>
      <NInput
        :value="node.config.sourceExpr"
        size="small"
        :disabled="!canEdit"
        placeholder="{{input}}"
        @update:value="patchConfig({ sourceExpr: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">抽取模式</label>
      <NSelect
        :value="node.config.extractMode"
        size="small"
        :disabled="!canEdit"
        :options="extractModes"
        @update:value="patchConfig({ extractMode: $event })"
      />
    </div>
    <div class="wf-field">
      <label class="wf-label">
        字段规则
        <em>每行 name=正则，可空</em>
      </label>
      <NInput
        :value="node.config.fieldsText"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 3, maxRows: 8 }"
        placeholder="例如：&#10;phone=1[3-9]\\d{9}&#10;amount=\\d+(?:\\.\\d+)?"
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

  <template v-else-if="node.type === 'TEMPLATE_TRANSFORM'">
    <div class="wf-field">
      <label class="wf-label">转换模板</label>
      <NInput
        :value="node.config.template"
        type="textarea"
        size="small"
        :disabled="!canEdit"
        :autosize="{ minRows: 4, maxRows: 10 }"
        placeholder="{{last}}"
        @update:value="patchConfig({ template: $event })"
      />
    </div>
  </template>
</template>

<style scoped src="./workflow-form.css"></style>

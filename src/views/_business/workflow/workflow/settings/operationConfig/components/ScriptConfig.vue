/**
 * ScriptConfig - 脚本配置组件
 * @description 配置脚本任务的执行方式、脚本内容、输入输出变量
 */
<script setup lang="ts">
import { ref, watch, computed } from 'vue';
import {
  NSpace,
  NFormItem,
  NInput,
  NSelect,
  NSwitch,
  NButton,
  NIcon,
  NText,
  NCollapse,
  NCollapseItem,
  NGrid,
  NGi,
  NCode,
  useMessage
} from 'naive-ui';
import Icon from '@/components/Icon';
import { fetchTestScript } from '@/service/api/workflow';

defineOptions({ name: 'ScriptConfig' });

// ==================== Props & Emits ====================

interface ScriptVariable {
  /** 变量名 */
  name: string;
  /** 变量类型 */
  type: string;
  /** 默认值 */
  defaultValue?: string;
  /** 描述 */
  description?: string;
}

interface ScriptConfig {
  /** 是否启用脚本 */
  enabled?: boolean;
  /** 脚本类型 */
  scriptType?: 'javascript' | 'groovy' | 'java';
  /** 脚本内容 */
  scriptContent?: string;
  /** 输入变量 */
  inputs?: ScriptVariable[];
  /** 输出变量 */
  outputs?: ScriptVariable[];
  /** 执行时机 */
  executeAt?: 'beforeTask' | 'afterTaskStart' | 'beforeTaskComplete' | 'afterTaskComplete';
  /** 启用错误处理 */
  errorHandling?: boolean;
  /** 错误时继续执行 */
  continueOnError?: boolean;
  /** 超时时间(秒) */
  timeout?: number;
}

const props = defineProps<{
  modelValue?: ScriptConfig;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: ScriptConfig): void;
}>();

const message = useMessage();

// ==================== 常量 ====================

/** 脚本类型选项 */
const scriptTypeOptions = [
  { label: 'JavaScript', value: 'javascript', icon: 'material-symbols:javascript' },
  { label: 'Groovy', value: 'groovy', icon: 'material-symbols:integration-instructions' },
  { label: 'Java', value: 'java', icon: 'material-symbols:data-object' }
];

/** 执行时机选项 */
const executeAtOptions = [
  { label: '任务开始前', value: 'beforeTask' },
  { label: '任务开始后', value: 'afterTaskStart' },
  { label: '任务完成前', value: 'beforeTaskComplete' },
  { label: '任务完成后', value: 'afterTaskComplete' }
];

/** 变量类型选项 */
const variableTypeOptions = [
  { label: '字符串', value: 'string' },
  { label: '数字', value: 'number' },
  { label: '布尔值', value: 'boolean' },
  { label: '对象', value: 'object' },
  { label: '数组', value: 'array' }
];

// ==================== 状态 ====================

/** 当前配置 */
const config = ref<ScriptConfig>({
  enabled: true,
  scriptType: 'javascript',
  inputs: [],
  outputs: [],
  executeAt: 'afterTaskComplete',
  errorHandling: true,
  continueOnError: false,
  timeout: 30
});

/** 当前编辑的变量 */
const editingVariable = ref<'input' | 'output' | null>(null);
const editingIndex = ref(-1);

// ==================== 计算属性 ====================

/** 获取当前编辑的变量列表 */
const currentVariableList = computed(() => {
  if (editingVariable.value === 'input') {
    return config.value.inputs || [];
  } else if (editingVariable.value === 'output') {
    return config.value.outputs || [];
  }
  return [];
});

// ==================== 方法 ====================

/** 添加输入变量 */
function addInput() {
  if (!config.value.inputs) {
    config.value.inputs = [];
  }
  config.value.inputs.push({
    name: '',
    type: 'string',
    defaultValue: ''
  });
}

/** 添加输出变量 */
function addOutput() {
  if (!config.value.outputs) {
    config.value.outputs = [];
  }
  config.value.outputs.push({
    name: '',
    type: 'string'
  });
}

/** 删除输入变量 */
function removeInput(index: number) {
  config.value.inputs?.splice(index, 1);
}

/** 删除输出变量 */
function removeOutput(index: number) {
  config.value.outputs?.splice(index, 1);
}

/** 更新输入变量 */
function updateInput(index: number, field: keyof ScriptVariable, value: any) {
  if (config.value.inputs && config.value.inputs[index]) {
    config.value.inputs[index][field] = value;
  }
}

/** 更新输出变量 */
function updateOutput(index: number, field: keyof ScriptVariable, value: any) {
  if (config.value.outputs && config.value.outputs[index]) {
    config.value.outputs[index][field] = value;
  }
}

/** 生成示例脚本 */
function generateSampleScript() {
  const samples = {
    javascript: `// JavaScript 示例脚本
// 获取流程变量
var amount = execution.getVariable('amount');
var userId = execution.getVariable('userId');

// 执行逻辑
var result = amount * 1.1;
var message = '计算完成';

// 设置输出变量
execution.setVariable('calculatedAmount', result);
execution.setVariable('message', message);

// 返回结果
result;`,
    groovy: `// Groovy 示例脚本
// 获取流程变量
def amount = execution.getVariable('amount')
def userId = execution.getVariable('userId')

// 执行逻辑
def result = amount * 1.1
def message = "计算完成"

// 设置输出变量
execution.setVariable('calculatedAmount', result)
execution.setVariable('message', message)

// 返回结果
result`,
    java: `// Java 示例脚本
// 获取流程变量
Object amount = execution.getVariable("amount");
Object userId = execution.getVariable("userId");

// 执行逻辑
double result = ((Number)amount).doubleValue() * 1.1;
String message = "计算完成";

// 设置输出变量
execution.setVariable("calculatedAmount", result);
execution.setVariable("message", message);

// 返回结果
return result;`
  };

  config.value.scriptContent = samples[config.value.scriptType || 'javascript'];
}

/** 测试脚本 */
async function testScript() {
  if (!config.value.scriptContent) {
    message.warning('请先输入脚本内容');
    return;
  }

  try {
    // 调用后端API测试脚本
    const result = await fetchTestScript({
      scriptType: config.value.scriptType || 'javascript',
      scriptContent: config.value.scriptContent,
      inputs: config.value.inputs?.reduce((acc, item) => {
        if (item.name) {
          acc[item.name] = item.defaultValue || '';
        }
        return acc;
      }, {} as Record<string, any>)
    });

    if (result.success) {
      message.success('脚本测试成功');
    } else {
      message.error('脚本测试失败: ' + (result.error || '未知错误'));
    }
  } catch (error) {
    message.error('脚本测试失败: ' + (error as Error).message);
  }
}

/** 格式化脚本 */
function formatScript() {
  if (config.value.scriptType === 'javascript') {
    try {
      // 简单的格式化处理
      let content = config.value.scriptContent || '';
      // 移除多余空白
      content = content.replace(/\\s+/g, ' ').trim();
      config.value.scriptContent = content;
      message.success('脚本已格式化');
    } catch {
      message.warning('格式化失败，请检查脚本语法');
    }
  }
}

/** 更新配置 */
function updateConfig() {
  emit('update:modelValue', { ...config.value });
}

// ==================== 监听 ====================

/** 监听props变化 */
watch(() => props.modelValue, (val) => {
  if (val) {
    config.value = { ...config.value, ...val };
  }
}, { immediate: true });

/** 监听配置变化 */
watch(config, () => {
  updateConfig();
}, { deep: true });
</script>

<template>
  <div class="script-config">
    <NSpace vertical :size="12">
      <!-- 基础配置 -->
      <NCollapse :default-expanded-keys="['basic']">
        <NCollapseItem title="基础配置" name="basic">
          <NSpace vertical :size="12">
            <NFormItem label="启用脚本">
              <NSwitch v-model="config.enabled" />
              <NText depth="3" style="margin-left: 12px;">
                {{ config.enabled ? '脚本将被执行' : '脚本将被跳过' }}
              </NText>
            </NFormItem>

            <template v-if="config.enabled">
              <!-- 脚本类型 -->
              <NFormItem label="脚本类型">
                <NSelect
                  v-model:value="config.scriptType"
                  :options="scriptTypeOptions.map(o => ({ label: o.label, value: o.value }))"
                  style="width: 200px;"
                />
              </NFormItem>

              <!-- 执行时机 -->
              <NFormItem label="执行时机">
                <NSelect
                  v-model:value="config.executeAt"
                  :options="executeAtOptions"
                  style="width: 200px;"
                />
              </NFormItem>
            </template>
          </NSpace>
        </NCollapseItem>
      </NCollapse>

      <template v-if="config.enabled">
        <!-- 脚本内容 -->
        <NCollapse :default-expanded-keys="['script']">
          <NCollapseItem title="脚本内容" name="script">
            <NSpace vertical :size="12">
              <NFormItem label="脚本代码">
                <div class="script-editor">
                  <NInput
                    v-model:value="config.scriptContent"
                    type="textarea"
                    :rows="12"
                    placeholder="输入脚本代码..."
                    style="width: 100%; font-family: monospace;"
                  />
                  <NSpace style="margin-top: 8px;">
                    <NButton size="small" @click="generateSampleScript">
                      <template #icon>
                        <NIcon aria-hidden="true"><Icon icon="material-symbols:auto-awesome" aria-hidden="true" /></NIcon>
                      </template>
                      生成示例
                    </NButton>
                    <NButton size="small" @click="formatScript">
                      <template #icon>
                        <NIcon aria-hidden="true"><Icon icon="material-symbols:format-align-left" aria-hidden="true" /></NIcon>
                      </template>
                      格式化
                    </NButton>
                  </NSpace>
                </div>
              </NFormItem>

              <!-- 脚本语法提示 -->
              <NAlert type="info" :show-icon="false">
                <NSpace vertical :size="4">
                  <NText strong>语法提示：</NText>
                  <NText depth="3" v-if="config.scriptType === 'javascript'">
                    使用 <NCode>execution.getVariable('name')</NCode> 获取变量
                  </NText>
                  <NText depth="3" v-if="config.scriptType === 'javascript'">
                    使用 <NCode>execution.setVariable('name', value)</NCode> 设置变量
                  </NText>
                  <NText depth="3" v-if="config.scriptType === 'groovy'">
                    使用 <NCode>execution.getVariable('name')</NCode> 获取变量
                  </NText>
                  <NText depth="3" v-if="config.scriptType === 'groovy'">
                    使用 <NCode>execution.setVariable('name', value)</NCode> 设置变量
                  </NText>
                  <NText depth="3" v-if="config.scriptType === 'java'">
                    使用 <NCode>execution.getVariable("name")</NCode> 获取变量
                  </NText>
                  <NText depth="3" v-if="config.scriptType === 'java'">
                    使用 <NCode>execution.setVariable("name", value)</NCode> 设置变量
                  </NText>
                </NSpace>
              </NAlert>
            </NSpace>
          </NCollapseItem>
        </NCollapse>

        <!-- 输入变量 -->
        <NCollapse :default-expanded-keys="['inputs']">
          <NCollapseItem title="输入变量" name="inputs">
            <NSpace vertical :size="8">
              <NText depth="3" style="padding-left: 8px;">
                定义脚本执行时可读取的流程变量
              </NText>

              <NSpace vertical>
                <NButton size="small" @click="addInput">
                  <template #icon>
                    <NIcon aria-hidden="true"><Icon icon="material-symbols:add" aria-hidden="true" /></NIcon>
                  </template>
                  添加输入变量
                </NButton>

                <div v-if="config.inputs?.length" class="variable-list">
                  <NGrid :cols="4" :x-gap="12" :y-gap="8">
                    <NGi>
                      <NText strong>变量名</NText>
                    </NGi>
                    <NGi>
                      <NText strong>类型</NText>
                    </NGi>
                    <NGi>
                      <NText strong>默认值</NText>
                    </NGi>
                    <NGi>
                      <NText strong>操作</NText>
                    </NGi>
                  </NGrid>

                  <div
                    v-for="(input, index) in config.inputs"
                    :key="index"
                    class="variable-row"
                  >
                    <NGi>
                      <NInput
                        :value="input.name"
                        @update:value="(val) => updateInput(index, 'name', val)"
                        placeholder="变量名"
                        size="small"
                      />
                    </NGi>
                    <NGi>
                      <NSelect
                        :value="input.type"
                        @update:value="(val) => updateInput(index, 'type', val)"
                        :options="variableTypeOptions"
                        size="small"
                      />
                    </NGi>
                    <NGi>
                      <NInput
                        :value="input.defaultValue"
                        @update:value="(val) => updateInput(index, 'defaultValue', val)"
                        placeholder="默认值"
                        size="small"
                      />
                    </NGi>
                    <NGi>
                      <NButton
                        size="small"
                        type="error"
                        @click="removeInput(index)"
                      >
                        <template #icon>
                          <NIcon aria-hidden="true"><Icon icon="material-symbols:delete" aria-hidden="true" /></NIcon>
                        </template>
                      </NButton>
                    </NGi>
                  </div>
                </div>
              </NSpace>
            </NSpace>
          </NCollapseItem>
        </NCollapse>

        <!-- 输出变量 -->
        <NCollapse :default-expanded-keys="['outputs']">
          <NCollapseItem title="输出变量" name="outputs">
            <NSpace vertical :size="8">
              <NText depth="3" style="padding-left: 8px;">
                定义脚本执行后写入流程变量的值
              </NText>

              <NSpace vertical>
                <NButton size="small" @click="addOutput">
                  <template #icon>
                    <NIcon aria-hidden="true"><Icon icon="material-symbols:add" aria-hidden="true" /></NIcon>
                  </template>
                  添加输出变量
                </NButton>

                <div v-if="config.outputs?.length" class="variable-list">
                  <NGrid :cols="3" :x-gap="12" :y-gap="8">
                    <NGi>
                      <NText strong>变量名</NText>
                    </NGi>
                    <NGi>
                      <NText strong>类型</NText>
                    </NGi>
                    <NGi>
                      <NText strong>操作</NText>
                    </NGi>
                  </NGrid>

                  <div
                    v-for="(output, index) in config.outputs"
                    :key="index"
                    class="variable-row"
                  >
                    <NGi>
                      <NInput
                        :value="output.name"
                        @update:value="(val) => updateOutput(index, 'name', val)"
                        placeholder="变量名"
                        size="small"
                      />
                    </NGi>
                    <NGi>
                      <NSelect
                        :value="output.type"
                        @update:value="(val) => updateOutput(index, 'type', val)"
                        :options="variableTypeOptions"
                        size="small"
                      />
                    </NGi>
                    <NGi>
                      <NButton
                        size="small"
                        type="error"
                        @click="removeOutput(index)"
                      >
                        <template #icon>
                          <NIcon aria-hidden="true"><Icon icon="material-symbols:delete" aria-hidden="true" /></NIcon>
                        </template>
                      </NButton>
                    </NGi>
                  </div>
                </div>
              </NSpace>
            </NSpace>
          </NCollapseItem>
        </NCollapse>

        <!-- 高级配置 -->
        <NCollapse :default-expanded-keys="['advanced']">
          <NCollapseItem title="高级配置" name="advanced">
            <NSpace vertical :size="12">
              <!-- 错误处理 -->
              <NFormItem label="启用错误处理">
                <NSwitch v-model="config.errorHandling" />
              </NFormItem>

              <template v-if="config.errorHandling">
                <NFormItem label="错误时继续执行">
                  <NSwitch v-model="config.continueOnError" />
                  <NText depth="3" style="margin-left: 12px;">
                    启用后，即使脚本执行出错，工作流也将继续执行
                  </NText>
                </NFormItem>
              </template>

              <!-- 超时配置 -->
              <NFormItem label="超时时间(秒)">
                <NInput
                  :value="String(config.timeout || 30)"
                  @update:value="(val) => config.timeout = parseInt(val) || 30"
                  style="width: 120px;"
                />
                <NText depth="3" style="margin-left: 12px;">
                  脚本执行超过此时间将自动终止
                </NText>
              </NFormItem>
            </NSpace>
          </NCollapseItem>
        </NCollapse>

        <!-- 测试按钮 -->
        <NButton type="primary" @click="testScript" block>
          <template #icon>
            <NIcon aria-hidden="true"><Icon icon="material-symbols:play-arrow" aria-hidden="true" /></NIcon>
          </template>
          测试脚本
        </NButton>
      </template>
    </NSpace>
  </div>
</template>

<style scoped lang="scss">
.script-config {
  padding: 8px 0;

  .script-editor {
    width: 100%;
  }

  .variable-list {
    width: 100%;
    padding: 12px;
    background: var(--hover-bg-color);
    border-radius: 4px;
  }

  .variable-row {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin-top: 8px;

    &:not(:first-child) {
      margin-top: 8px;
      padding-top: 8px;
      border-top: 1px dashed #e0e0e0;
    }
  }
}
</style>

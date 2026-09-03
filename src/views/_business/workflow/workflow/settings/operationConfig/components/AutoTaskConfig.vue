/**
 * AutoTaskConfig - 自动任务配置组件
 * @description 配置自动任务的执行时机、方式、任务类型及HTTP请求参数
 */
<script setup lang="ts">
import { ref, watch, computed } from 'vue';
import {
  NSpace,
  NFormItem,
  NSelect,
  NInput,
  NInputNumber,
  NSwitch,
  NCollapse,
  NCollapseItem,
  NGrid,
  NGi,
  NButton,
  NIcon,
  NText
} from 'naive-ui';
import Icon from '@/components/Icon';

defineOptions({ name: 'AutoTaskConfig' });

// ==================== Props & Emits ====================

interface AutoTaskConfig {
  /** 执行时机 */
  trigger?: 'stepStart' | 'stepComplete' | 'stepTimeout' | 'processEnd';
  /** 执行方式 */
  executeType?: 'sync' | 'async';
  /** 任务类型 */
  taskType?: 'http' | 'message' | 'updateData' | 'service';
  /** 请求URL */
  url?: string;
  /** 请求方法 */
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** 请求头 */
  headers?: string;
  /** 请求体 */
  body?: string;
  /** 启用重试 */
  retryEnabled?: boolean;
  /** 重试次数 */
  retryCount?: number;
  /** 重试间隔(秒) */
  retryInterval?: number;
}

const props = defineProps<{
  modelValue?: AutoTaskConfig;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: AutoTaskConfig): void;
}>();

// ==================== 常量 ====================

/** 执行时机选项 */
const triggerOptions = [
  { label: '步骤开始时', value: 'stepStart' },
  { label: '步骤完成时', value: 'stepComplete' },
  { label: '步骤超时时', value: 'stepTimeout' },
  { label: '流程结束时', value: 'processEnd' }
];

/** 执行方式选项 */
const executeTypeOptions = [
  { label: '同步执行', value: 'sync' },
  { label: '异步执行', value: 'async' }
];

/** 任务类型选项 */
const taskTypeOptions = [
  { label: 'HTTP请求', value: 'http' },
  { label: '发送消息', value: 'message' },
  { label: '更新数据', value: 'updateData' },
  { label: '调用服务', value: 'service' }
];

/** HTTP方法选项 */
const methodOptions = [
  { label: 'GET', value: 'GET' },
  { label: 'POST', value: 'POST' },
  { label: 'PUT', value: 'PUT' },
  { label: 'DELETE', value: 'DELETE' }
];

// ==================== 状态 ====================

/** 当前配置 */
const config = ref<AutoTaskConfig>({
  trigger: 'stepComplete',
  executeType: 'sync',
  taskType: 'http',
  method: 'POST',
  retryEnabled: false,
  retryCount: 3,
  retryInterval: 60
});

// ==================== 计算属性 ====================

/** 是否显示HTTP配置 */
const showHttpConfig = computed(() => config.value.taskType === 'http');

// ==================== 方法 ====================

/** 更新配置 */
function updateConfig() {
  emit('update:modelValue', { ...config.value });
}

/** 添加请求头 */
function addHeader() {
  if (config.value.headers) {
    try {
      const headers = JSON.parse(config.value.headers);
      headers.push({ key: '', value: '' });
      config.value.headers = JSON.stringify(headers, null, 2);
    } catch {
      config.value.headers = JSON.stringify([{ key: '', value: '' }], null, 2);
    }
  } else {
    config.value.headers = JSON.stringify([{ key: '', value: '' }], null, 2);
  }
  updateConfig();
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
  <div class="auto-task-config">
    <NSpace vertical :size="12">
      <!-- 基础配置 -->
      <NGrid :cols="2" :x-gap="16" :y-gap="12">
        <!-- 执行时机 -->
        <NGi>
          <NFormItem label="执行时机" label-placement="left">
            <NSelect
              v-model:value="config.trigger"
              :options="triggerOptions"
              placeholder="选择执行时机"
            />
          </NFormItem>
        </NGi>

        <!-- 执行方式 -->
        <NGi>
          <NFormItem label="执行方式" label-placement="left">
            <NSelect
              v-model:value="config.executeType"
              :options="executeTypeOptions"
              placeholder="选择执行方式"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 任务类型 -->
      <NFormItem label="任务类型">
        <NSelect
          v-model:value="config.taskType"
          :options="taskTypeOptions"
          placeholder="选择任务类型"
          style="width: 200px;"
        />
      </NFormItem>

      <!-- HTTP请求配置 -->
      <template v-if="showHttpConfig">
        <NCollapse :default-expanded-keys="['http']">
          <NCollapseItem title="HTTP请求配置" name="http">
            <NSpace vertical :size="12">
              <!-- 请求URL -->
              <NFormItem label="请求URL">
                <NInput
                  v-model:value="config.url"
                  placeholder="https://api.example.com/webhook"
                  style="width: 100%;"
                >
                  <template #prefix>
                    <NIcon aria-hidden="true"><Icon icon="material-symbols:link" aria-hidden="true" /></NIcon>
                  </template>
                </NInput>
              </NFormItem>

              <!-- 请求方法 -->
              <NFormItem label="请求方法">
                <NSelect
                  v-model:value="config.method"
                  :options="methodOptions"
                  style="width: 120px;"
                />
              </NFormItem>

              <!-- 请求头 -->
              <NFormItem label="请求头">
                <div class="headers-editor">
                  <NInput
                    v-model:value="config.headers"
                    type="textarea"
                    :rows="3"
                    placeholder='{"Content-Type": "application/json", "Authorization": "Bearer xxx"}'
                    style="width: 100%;"
                  />
                  <NButton size="small" @click="addHeader" style="margin-top: 8px;">
                    <template #icon>
                      <NIcon aria-hidden="true"><Icon icon="material-symbols:add" aria-hidden="true" /></NIcon>
                    </template>
                    格式化JSON
                  </NButton>
                </div>
              </NFormItem>

              <!-- 请求体 -->
              <NFormItem label="请求体">
                <NInput
                  v-model:value="config.body"
                  type="textarea"
                  :rows="5"
                  placeholder='{"key": "${variable}", "data": "${formField}"}'
                  style="width: 100%;"
                />
                <NText depth="3" style="display: block; margin-top: 4px;">
                  支持变量替换：${variableName} 或 ${formField}
                </NText>
              </NFormItem>
            </NSpace>
          </NCollapseItem>
        </NCollapse>
      </template>

      <!-- 非HTTP任务提示 -->
      <template v-else>
        <div class="task-type-hint">
          <NIcon :size="20" aria-hidden="true"><Icon icon="material-symbols:info" aria-hidden="true" /></NIcon>
          <span>
            {{ config.taskType === 'message' ? '发送消息功能配置' :
               config.taskType === 'updateData' ? '更新数据功能配置' : '调用服务功能配置' }}开发中...
          </span>
        </div>
      </template>

      <!-- 重试配置 -->
      <NCollapse :default-expanded-keys="config.retryEnabled ? ['retry'] : []">
        <NCollapseItem title="重试配置" name="retry">
          <NSpace vertical :size="12">
            <NFormItem label="启用重试">
              <NSwitch v-model="config.retryEnabled" />
            </NFormItem>

            <template v-if="config.retryEnabled">
              <NGrid :cols="2" :x-gap="16">
                <NGi>
                  <NFormItem label="重试次数" label-placement="left">
                    <NInputNumber
                      v-model:value="config.retryCount"
                      :min="1"
                      :max="10"
                      style="width: 100%;"
                    />
                  </NFormItem>
                </NGi>

                <NGi>
                  <NFormItem label="重试间隔(秒)" label-placement="left">
                    <NInputNumber
                      v-model:value="config.retryInterval"
                      :min="1"
                      :max="3600"
                      style="width: 100%;"
                    />
                  </NFormItem>
                </NGi>
              </NGrid>

              <NText depth="3" style="padding-left: 8px;">
                任务失败后将自动重试，最多 {{ config.retryCount }} 次，每次间隔 {{ config.retryInterval }} 秒
              </NText>
            </template>
          </NSpace>
        </NCollapseItem>
      </NCollapse>
    </NSpace>
  </div>
</template>

<style scoped lang="scss">
.auto-task-config {
  padding: 8px 0;

  .headers-editor {
    width: 100%;
  }

  .task-type-hint {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 16px;
    background: var(--surface-bg-color);
    border-radius: 6px;
    color: #666;
    font-size: 14px;
  }
}
</style>

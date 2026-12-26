/** * AutomationConfig - 自动化配置组件 * @description
工作流自动化配置主组件，支持自动任务、Webhook、消息通知、脚本等类型 */
<script setup lang="ts">
import { ref, watch } from 'vue';
import { NButton, NCard, NCollapse, NCollapseItem, NFormItem, NIcon, NRadio, NRadioGroup, NSpace } from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import AutoTaskConfig from './components/AutoTaskConfig.vue';
import WebhookConfig from './components/WebhookConfig.vue';
import MessageConfig from './components/MessageConfig.vue';
import ScriptConfig from './components/ScriptConfig.vue';

const props = defineProps<{
  /** 自动化配置数据 */
  modelValue?: AutomationConfig;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: AutomationConfig): void;
}>();

defineOptions({ name: 'AutomationConfig' });

// Props & Emits

/** 子组件 modelValue 精确契约：直接从组件实例 props 派生，避免父子接口漂移 */
type AutoTaskModel = NonNullable<InstanceType<typeof AutoTaskConfig>['$props']['modelValue']>;
type WebhookModel = NonNullable<InstanceType<typeof WebhookConfig>['$props']['modelValue']>;
type MessageModel = NonNullable<InstanceType<typeof MessageConfig>['$props']['modelValue']>;
type ScriptModel = NonNullable<InstanceType<typeof ScriptConfig>['$props']['modelValue']>;

interface AutomationConfig {
  /** 自动化类型 */
  type?: 'autoTask' | 'webhook' | 'message' | 'script';
  /** 自动任务配置 */
  autoTask?: AutoTaskModel;
  /** Webhook配置 */
  webhook?: WebhookModel;
  /** 消息通知配置 */
  message?: MessageModel;
  /** 脚本配置 */
  script?: ScriptModel;
}

// 状态

/** 当前选中的自动化类型 */
const automationType = ref<'autoTask' | 'webhook' | 'message' | 'script'>('autoTask');

/** 自动任务配置 */
const autoTaskConfig = ref<AutoTaskModel>({
  trigger: 'stepComplete',
  executeType: 'sync',
  taskType: 'http',
  retryEnabled: false,
  retryCount: 3,
  retryInterval: 60
});

/** Webhook配置 */
const webhookConfig = ref<WebhookModel>({
  method: 'POST',
  authType: 'none',
  triggerEvents: ['taskComplete'],
  retryEnabled: false,
  retryCount: 3,
  retryInterval: 60
});

/** 消息通知配置 */
const messageConfig = ref<MessageModel>({
  enabled: true,
  types: ['internal'],
  triggers: ['taskAssigned'],
  receiverType: 'assignee'
});

/** 脚本配置 */
const scriptConfig = ref<ScriptModel>({
  enabled: true,
  scriptType: 'javascript',
  executeAt: 'afterTaskComplete',
  inputs: [],
  outputs: []
});

// 方法

/** 更新配置并通知父组件 */
function handleUpdate() {
  emit('update:modelValue', {
    type: automationType.value,
    autoTask: autoTaskConfig.value,
    webhook: webhookConfig.value,
    message: messageConfig.value,
    script: scriptConfig.value
  });
}

/** 自动任务配置变更 */
function handleAutoTaskUpdate(config: AutoTaskModel) {
  autoTaskConfig.value = config;
  handleUpdate();
}

/** Webhook配置变更 */
function handleWebhookUpdate(config: WebhookModel) {
  webhookConfig.value = config;
  handleUpdate();
}

/** 消息通知配置变更 */
function handleMessageUpdate(config: MessageModel) {
  messageConfig.value = config;
  handleUpdate();
}

/** 脚本配置变更 */
function handleScriptUpdate(config: ScriptModel) {
  scriptConfig.value = config;
  handleUpdate();
}

/** 监听props变化 */
watch(
  () => props.modelValue,
  val => {
    if (val) {
      automationType.value = val.type || 'autoTask';
      if (val.autoTask) {
        autoTaskConfig.value = { ...autoTaskConfig.value, ...val.autoTask };
      }
      if (val.webhook) {
        webhookConfig.value = { ...webhookConfig.value, ...val.webhook };
      }
      if (val.message) {
        messageConfig.value = val.message;
      }
      if (val.script) {
        scriptConfig.value = val.script;
      }
    }
  },
  { immediate: true }
);

/** 监听配置变化 */
watch(
  [automationType, autoTaskConfig, webhookConfig, messageConfig, scriptConfig],
  () => {
    handleUpdate();
  },
  { deep: true }
);
</script>

<template>
  <NCard title="自动化配置" :bordered="false" class="automation-config">
    <NSpace vertical :size="16">
      <!-- 自动化类型选择 -->
      <NFormItem label="自动化类型">
        <NRadioGroup v-model:value="automationType">
          <NRadio value="autoTask">
            <span class="radio-label">
              <NIcon aria-hidden="true"><Icon icon="material-symbols:bolt" aria-hidden="true" /></NIcon>
              自动任务
            </span>
          </NRadio>
          <NRadio value="webhook">
            <span class="radio-label">
              <NIcon aria-hidden="true"><Icon icon="material-symbols:webhook" aria-hidden="true" /></NIcon>
              Webhook
            </span>
          </NRadio>
          <NRadio value="message">
            <span class="radio-label">
              <NIcon aria-hidden="true"><Icon icon="material-symbols:notifications" aria-hidden="true" /></NIcon>
              消息通知
            </span>
          </NRadio>
          <NRadio value="script">
            <span class="radio-label">
              <NIcon aria-hidden="true"><Icon icon="material-symbols:code" aria-hidden="true" /></NIcon>
              脚本
            </span>
          </NRadio>
        </NRadioGroup>
      </NFormItem>

      <!-- 自动任务配置 -->
      <NCollapse v-if="automationType === 'autoTask'" :default-expanded-keys="['autoTask']">
        <NCollapseItem title="自动任务配置" name="autoTask">
          <AutoTaskConfig :model-value="autoTaskConfig" @update:model-value="handleAutoTaskUpdate" />
        </NCollapseItem>
      </NCollapse>

      <!-- Webhook配置 -->
      <NCollapse v-if="automationType === 'webhook'" :default-expanded-keys="['webhook']">
        <NCollapseItem title="Webhook配置" name="webhook">
          <WebhookConfig :model-value="webhookConfig" @update:model-value="handleWebhookUpdate" />
        </NCollapseItem>
      </NCollapse>

      <!-- 消息通知配置 -->
      <NCollapse v-if="automationType === 'message'" :default-expanded-keys="['message']">
        <NCollapseItem title="消息通知配置" name="message">
          <MessageConfig :model-value="messageConfig" @update:model-value="handleMessageUpdate" />
        </NCollapseItem>
      </NCollapse>

      <!-- 脚本配置 -->
      <NCollapse v-if="automationType === 'script'" :default-expanded-keys="['script']">
        <NCollapseItem title="脚本配置" name="script">
          <ScriptConfig :model-value="scriptConfig" @update:model-value="handleScriptUpdate" />
        </NCollapseItem>
      </NCollapse>
    </NSpace>
  </NCard>
</template>

<style scoped lang="scss">
.automation-config {
  margin-bottom: 16px;

  .radio-label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .coming-soon {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 40px;
    color: var(--text-3);
    text-align: center;

    p {
      margin-top: 16px;
      font-size: 14px;
    }
  }
}
</style>

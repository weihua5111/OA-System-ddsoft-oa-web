/** * MessageConfig - 消息通知配置组件 * @description 配置消息通知的发送方式、触发时机、接收人及消息模板 */
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NCollapse,
  NCollapseItem,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NSelect,
  NSpace,
  NSwitch,
  NText,
  useMessage
} from 'naive-ui';
import { fetchTestMessage } from '@/service/api/workflow';
import Icon from '@/components/Icon';

const props = defineProps<{
  modelValue?: MessageConfig;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: MessageConfig): void;
}>();

defineOptions({ name: 'MessageConfig' });

// ==================== Props & Emits ====================

interface MessageConfig {
  /** 是否启用消息通知 */
  enabled?: boolean;
  /** 通知方式 */
  types?: string[];
  /** 触发时机 */
  triggers?: string[];
  /** 接收人类型 */
  receiverType?: 'assignee' | 'initiator' | 'specific' | 'custom';
  /** 指定人员ID列表 */
  receiverIds?: number[];
  /** 自定义接收人表达式 */
  customExpression?: string;
  /** 短信模板 */
  smsTemplate?: string;
  /** 邮件标题 */
  emailTitle?: string;
  /** 邮件内容 */
  emailContent?: string;
  /** 站内消息模板 */
  internalTemplate?: string;
  /** 微信模板ID */
  wechatTemplateId?: string;
  /** 微信内容 */
  wechatContent?: string;
  /** 钉钉模板ID */
  dingtalkTemplateId?: string;
  /** 钉钉内容 */
  dingtalkContent?: string;
  /** 启用重试 */
  retryEnabled?: boolean;
  /** 重试次数 */
  retryCount?: number;
}

const message = useMessage();

// ==================== 常量 ====================

/** 通知方式选项 */
const notificationTypeOptions = [
  { label: '短信通知', value: 'sms', icon: 'material-symbols:sms' },
  { label: '邮件通知', value: 'email', icon: 'material-symbols:mail' },
  { label: '微信通知', value: 'wechat', icon: 'material-symbols:chat' },
  { label: '钉钉通知', value: 'dingtalk', icon: 'material-symbols:send' },
  { label: '站内消息', value: 'internal', icon: 'material-symbols:notifications' }
];

/** 触发时机选项 */
const triggerOptions = [
  { label: '任务分配', value: 'taskAssigned' },
  { label: '任务开始', value: 'taskStart' },
  { label: '任务完成', value: 'taskComplete' },
  { label: '任务转交', value: 'taskTransfer' },
  { label: '任务退回', value: 'taskReject' },
  { label: '任务超时', value: 'taskTimeout' },
  { label: '流程结束', value: 'processEnd' },
  { label: '流程取消', value: 'processCancel' }
];

/** 接收人类型选项 */
const receiverTypeOptions = [
  { label: '当前办理人', value: 'assignee' },
  { label: '流程发起人', value: 'initiator' },
  { label: '指定人员', value: 'specific' },
  { label: '自定义表达式', value: 'custom' }
];

// ==================== 状态 ====================

/** 当前配置 */
const config = ref<MessageConfig>({
  enabled: true,
  types: ['internal'],
  triggers: ['taskAssigned'],
  receiverType: 'assignee',
  retryEnabled: false,
  retryCount: 3
});

// ==================== 计算属性 ====================

/** 是否显示指定人员选择 */
const showSpecificReceivers = computed(() => config.value.receiverType === 'specific');

/** 是否显示自定义表达式 */
const showCustomExpression = computed(() => config.value.receiverType === 'custom');

/** 是否显示短信模板 */
const showSmsTemplate = computed(() => config.value.types?.includes('sms'));

/** 是否显示邮件模板 */
const showEmailTemplate = computed(() => config.value.types?.includes('email'));

/** 是否显示微信模板 */
const showWechatTemplate = computed(() => config.value.types?.includes('wechat'));

/** 是否显示钉钉模板 */
const showDingtalkTemplate = computed(() => config.value.types?.includes('dingtalk'));

/** 是否显示站内消息模板 */
const showInternalTemplate = computed(() => config.value.types?.includes('internal'));

// ==================== 方法 ====================

/** 测试消息发送 */
async function testMessage() {
  if (!config.value.enabled || !config.value.types?.length) {
    message.warning('请先启用消息通知并选择通知方式');
    return;
  }

  try {
    // 调用测试消息接口
    const result = await fetchTestMessage({
      types: config.value.types || [],
      receiverType: config.value.receiverType || 'assignee',
      receiverIds: config.value.receiverIds,
      template: {
        sms: config.value.smsTemplate,
        email:
          config.value.emailTitle && config.value.emailContent
            ? { title: config.value.emailTitle, content: config.value.emailContent }
            : undefined,
        internal: config.value.internalTemplate,
        wechat: config.value.wechatTemplate,
        dingtalk: config.value.dingtalkTemplate
      }
    });

    if (result.success) {
      message.success('消息测试成功');
    } else {
      message.error(`消息测试失败: ${result.message || '未知错误'}`);
    }
  } catch (error) {
    message.error(`消息测试失败: ${(error as Error).message}`);
  }
}

/** 生成默认模板 */
function generateTemplate(type: 'sms' | 'email' | 'internal' | 'wechat' | 'dingtalk') {
  const templates = {
    sms: '【工作流通知】您有一个新任务：${taskName}，请及时处理。流程：${processName}',
    email:
      '任务通知\n\n亲爱的用户：\n\n您有一个新任务需要处理。\n\n任务名称：${taskName}\n流程名称：${processName}\n发起人：${initiator}\n开始时间：${startTime}\n\n请登录系统查看详情。',
    internal: '您有一个新任务：${taskName}，请及时处理。',
    wechat: '您有一个新任务：${taskName}\n流程：${processName}\n发起人：${initiator}',
    dingtalk: '【任务通知】\n任务名称：${taskName}\n流程名称：${processName}\n发起人：${initiator}'
  };

  switch (type) {
    case 'sms':
      config.value.smsTemplate = templates.sms;
      break;
    case 'email':
      config.value.emailTitle = '【工作流】任务通知 - ${taskName}';
      config.value.emailContent = templates.email;
      break;
    case 'internal':
      config.value.internalTemplate = templates.internal;
      break;
    case 'wechat':
      config.value.wechatContent = templates.wechat;
      break;
    case 'dingtalk':
      config.value.dingtalkContent = templates.dingtalk;
      break;
  }
}

/** 更新配置 */
function updateConfig() {
  emit('update:modelValue', { ...config.value });
}

// ==================== 监听 ====================

/** 监听props变化 */
watch(
  () => props.modelValue,
  val => {
    if (val) {
      config.value = { ...config.value, ...val };
    }
  },
  { immediate: true }
);

/** 监听配置变化 */
watch(
  config,
  () => {
    updateConfig();
  },
  { deep: true }
);
</script>

<template>
  <div class="message-config">
    <NSpace vertical :size="12">
      <!-- 启用配置 -->
      <NCollapse :default-expanded-keys="['enable']">
        <NCollapseItem title="基础配置" name="enable">
          <NSpace vertical :size="12">
            <NFormItem label="启用消息通知">
              <NSwitch v-model="config.enabled" />
              <NText depth="3" style="margin-left: 12px">
                {{ config.enabled ? '已启用消息通知' : '未启用消息通知' }}
              </NText>
            </NFormItem>

            <template v-if="config.enabled">
              <!-- 通知方式 -->
              <NFormItem label="通知方式">
                <NCheckboxGroup v-model:value="config.types">
                  <NSpace vertical>
                    <NCheckbox v-for="type in notificationTypeOptions" :key="type.value" :value="type.value">
                      <span class="checkbox-label">
                        <NIcon aria-hidden="true"><Icon :icon="type.icon" aria-hidden="true" /></NIcon>
                        {{ type.label }}
                      </span>
                    </NCheckbox>
                  </NSpace>
                </NCheckboxGroup>
              </NFormItem>

              <!-- 触发时机 -->
              <NFormItem label="触发时机">
                <NCheckboxGroup v-model:value="config.triggers">
                  <NSpace vertical>
                    <NCheckbox
                      v-for="trigger in triggerOptions"
                      :key="trigger.value"
                      :value="trigger.value"
                      :label="trigger.label"
                    />
                  </NSpace>
                </NCheckboxGroup>
              </NFormItem>

              <NText depth="3" style="padding-left: 8px">选择触发消息发送的事件，至少选择一个</NText>
            </template>
          </NSpace>
        </NCollapseItem>
      </NCollapse>

      <template v-if="config.enabled">
        <!-- 接收人配置 -->
        <NCollapse :default-expanded-keys="['receiver']">
          <NCollapseItem title="接收人配置" name="receiver">
            <NSpace vertical :size="12">
              <NFormItem label="接收人类型">
                <NSelect v-model:value="config.receiverType" :options="receiverTypeOptions" style="width: 200px" />
              </NFormItem>

              <!-- 指定人员 -->
              <NFormItem v-if="showSpecificReceivers" label="选择人员">
                <div class="receiver-selector">
                  <NText depth="3">暂无人员选择器组件</NText>
                  <NText depth="3" style="display: block; margin-top: 4px">
                    实际项目中请使用 UserSelector 或部门选择组件
                  </NText>
                </div>
              </NFormItem>

              <!-- 自定义表达式 -->
              <NFormItem v-if="showCustomExpression" label="表达式">
                <NInput
                  v-model:value="config.customExpression"
                  type="textarea"
                  :rows="3"
                  placeholder="输入获取接收人的表达式，如：${approvers} 或 ${department.manager}"
                  style="width: 100%"
                />
                <NText depth="3" style="display: block; margin-top: 4px">
                  支持变量：\${taskAssignee}, \${initiator}, \${department.leader}
                </NText>
              </NFormItem>
            </NSpace>
          </NCollapseItem>
        </NCollapse>

        <!-- 消息模板配置 -->
        <NCollapse :default-expanded-keys="['template']">
          <NCollapseItem title="消息模板" name="template">
            <NSpace vertical :size="16">
              <!-- 短信模板 -->
              <template v-if="showSmsTemplate">
                <NGrid :cols="2" :x-gap="12">
                  <NGi :span="2">
                    <NFormItem label="短信模板" label-placement="left">
                      <NInput
                        v-model:value="config.smsTemplate"
                        type="textarea"
                        :rows="3"
                        placeholder="输入短信内容，支持变量替换"
                        style="width: 100%"
                      />
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NButton size="small" @click="generateTemplate('sms')">
                      <template #icon>
                        <NIcon aria-hidden="true">
                          <Icon icon="material-symbols:auto-awesome" aria-hidden="true" />
                        </NIcon>
                      </template>
                      生成示例
                    </NButton>
                  </NGi>
                </NGrid>
              </template>

              <!-- 邮件模板 -->
              <template v-if="showEmailTemplate">
                <NFormItem label="邮件标题">
                  <NInput v-model:value="config.emailTitle" placeholder="输入邮件标题" style="width: 100%" />
                </NFormItem>

                <NFormItem label="邮件内容">
                  <div class="template-editor">
                    <NInput
                      v-model:value="config.emailContent"
                      type="textarea"
                      :rows="6"
                      placeholder="输入邮件HTML内容"
                      style="width: 100%"
                    />
                    <NButton size="small" style="margin-top: 8px" @click="generateTemplate('email')">
                      <template #icon>
                        <NIcon aria-hidden="true">
                          <Icon icon="material-symbols:auto-awesome" aria-hidden="true" />
                        </NIcon>
                      </template>
                      生成示例
                    </NButton>
                  </div>
                </NFormItem>
              </template>

              <!-- 微信模板 -->
              <template v-if="showWechatTemplate">
                <NFormItem label="微信模板ID">
                  <NInput
                    v-model:value="config.wechatTemplateId"
                    placeholder="输入微信消息模板ID"
                    style="width: 100%"
                  />
                </NFormItem>

                <NFormItem label="微信内容">
                  <div class="template-editor">
                    <NInput
                      v-model:value="config.wechatContent"
                      type="textarea"
                      :rows="3"
                      placeholder="输入微信消息内容"
                      style="width: 100%"
                    />
                    <NButton size="small" style="margin-top: 8px" @click="generateTemplate('wechat')">
                      <template #icon>
                        <NIcon aria-hidden="true">
                          <Icon icon="material-symbols:auto-awesome" aria-hidden="true" />
                        </NIcon>
                      </template>
                      生成示例
                    </NButton>
                  </div>
                </NFormItem>
              </template>

              <!-- 钉钉模板 -->
              <template v-if="showDingtalkTemplate">
                <NFormItem label="钉钉模板ID">
                  <NInput
                    v-model:value="config.dingtalkTemplateId"
                    placeholder="输入钉钉消息模板ID"
                    style="width: 100%"
                  />
                </NFormItem>

                <NFormItem label="钉钉内容">
                  <div class="template-editor">
                    <NInput
                      v-model:value="config.dingtalkContent"
                      type="textarea"
                      :rows="3"
                      placeholder="输入钉钉消息内容"
                      style="width: 100%"
                    />
                    <NButton size="small" style="margin-top: 8px" @click="generateTemplate('dingtalk')">
                      <template #icon>
                        <NIcon aria-hidden="true">
                          <Icon icon="material-symbols:auto-awesome" aria-hidden="true" />
                        </NIcon>
                      </template>
                      生成示例
                    </NButton>
                  </div>
                </NFormItem>
              </template>

              <!-- 站内消息模板 -->
              <template v-if="showInternalTemplate">
                <NFormItem label="站内消息">
                  <div class="template-editor">
                    <NInput
                      v-model:value="config.internalTemplate"
                      type="textarea"
                      :rows="3"
                      placeholder="输入站内消息内容"
                      style="width: 100%"
                    />
                    <NButton size="small" style="margin-top: 8px" @click="generateTemplate('internal')">
                      <template #icon>
                        <NIcon aria-hidden="true">
                          <Icon icon="material-symbols:auto-awesome" aria-hidden="true" />
                        </NIcon>
                      </template>
                      生成示例
                    </NButton>
                  </div>
                </NFormItem>
              </template>
            </NSpace>
          </NCollapseItem>
        </NCollapse>

        <!-- 重试配置 -->
        <NCollapse :default-expanded-keys="config.retryEnabled ? ['retry'] : []">
          <NCollapseItem title="重试配置" name="retry">
            <NSpace vertical :size="12">
              <NFormItem label="启用重试">
                <NSwitch v-model="config.retryEnabled" />
              </NFormItem>

              <template v-if="config.retryEnabled">
                <NFormItem label="重试次数">
                  <NInput
                    :value="String(config.retryCount || 3)"
                    style="width: 120px"
                    @update:value="val => (config.retryCount = parseInt(val) || 3)"
                  />
                </NFormItem>

                <NText depth="3" style="padding-left: 8px">
                  当消息发送失败时，系统将自动重试，最多 {{ config.retryCount }} 次
                </NText>
              </template>
            </NSpace>
          </NCollapseItem>
        </NCollapse>

        <!-- 变量说明 -->
        <NAlert type="info" :show-icon="false">
          <NSpace vertical :size="4">
            <NText strong>可用变量：</NText>
            <NText depth="3">\${taskName} - 任务名称</NText>
            <NText depth="3">\${taskId} - 任务ID</NText>
            <NText depth="3">\${processName} - 流程名称</NText>
            <NText depth="3">\${processId} - 流程实例ID</NText>
            <NText depth="3">\${initiator} - 发起人</NText>
            <NText depth="3">\${assignee} - 当前办理人</NText>
            <NText depth="3">\${startTime} - 开始时间</NText>
            <NText depth="3">\${endTime} - 结束时间</NText>
          </NSpace>
        </NAlert>

        <!-- 测试按钮 -->
        <NButton type="primary" block @click="testMessage">
          <template #icon>
            <NIcon aria-hidden="true"><Icon icon="material-symbols:send" aria-hidden="true" /></NIcon>
          </template>
          测试消息发送
        </NButton>
      </template>
    </NSpace>
  </div>
</template>

<style scoped lang="scss">
.message-config {
  padding: 8px 0;

  .checkbox-label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .receiver-selector,
  .template-editor {
    width: 100%;
  }
}
</style>

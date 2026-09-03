/**
 * WebhookConfig - Webhook配置组件（增强版）
 * @description 配置Webhook的URL、认证方式、触发事件及重试策略
 * 
 * 新增功能:
 * 1. 表达式变量解析 - 支持\$\{processId\}等变量预览
 * 2. Webhook调用日志 - 记录每次调用历史
 * 3. 统计功能 - 成功率/失败率统计
 */
<script setup lang="ts">
import { ref, watch, computed, onMounted } from 'vue';
import {
  NSpace,
  NFormItem,
  NSelect,
  NInput,
  NInputNumber,
  NSwitch,
  NCheckbox,
  NCheckboxGroup,
  NCollapse,
  NCollapseItem,
  NGrid,
  NGi,
  NButton,
  NIcon,
  NText,
  NPopover,
  NDataTable,
  NTag,
  NTabs,
  NTabPane,
  NProgress,
  NStatistic,
  NCard,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import Icon from '@/components/Icon';
import {
  DocumentTextOutline,
  AlertCircleOutline,
  CheckmarkCircleOutline,
  TimeOutline
} from '@vicons/ionicons5';;;

defineOptions({ name: 'WebhookConfig' });

// ==================== 类型定义 ====================

interface WebhookConfig {
  /** Webhook URL */
  url?: string;
  /** 请求方法 */
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** 请求头 */
  headers?: string;
  /** 请求体 */
  body?: string;
  /** 认证类型 */
  authType?: 'none' | 'bearer' | 'basic' | 'apiKey';
  /** 密钥 */
  secretKey?: string;
  /** 用户名(basic认证) */
  username?: string;
  /** 密码(basic认证) */
  password?: string;
  /** API Key名称 */
  apiKeyName?: string;
  /** API Key值 */
  apiKeyValue?: string;
  /** API Key位置 */
  apiKeyLocation?: 'header' | 'query';
  /** 触发事件 */
  triggerEvents?: string[];
  /** 启用重试 */
  retryEnabled?: boolean;
  /** 重试次数 */
  retryCount?: number;
  /** 重试间隔(秒) */
  retryInterval?: number;
}

/** Webhook调用日志 */
interface WebhookLog {
  id: number;
  triggerTime: string;
  triggerEvent: string;
  status: 'success' | 'failed' | 'retrying';
  statusText: string;
  responseCode?: number;
  responseTime: number;
  errorMessage?: string;
  requestPayload?: string;
  responseData?: string;
}

/** Webhook统计 */
interface WebhookStats {
  totalCalls: number;
  successCount: number;
  failedCount: number;
  retryCount: number;
  successRate: number;
  avgResponseTime: number;
}

// ==================== Props & Emits ====================

const props = defineProps<{
  modelValue?: WebhookConfig;
  webhookId?: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: WebhookConfig): void;
  (e: 'test-webhook', config: WebhookConfig): Promise<{ success: boolean; message: string }>;
  (e: 'fetch-logs', webhookId: string, page: number, pageSize: number): Promise<{ list: WebhookLog[]; total: number }>;
  (e: 'fetch-stats', webhookId: string): Promise<WebhookStats>;
}>();

// ==================== 常量 ====================

/** HTTP方法选项 */
const methodOptions = [
  { label: 'GET', value: 'GET' },
  { label: 'POST', value: 'POST' },
  { label: 'PUT', value: 'PUT' },
  { label: 'DELETE', value: 'DELETE' }
];

/** 认证类型选项 */
const authTypeOptions = [
  { label: '无认证', value: 'none' },
  { label: 'Bearer Token', value: 'bearer' },
  { label: 'Basic Auth', value: 'basic' },
  { label: 'API Key', value: 'apiKey' }
];

/** API Key位置选项 */
const apiKeyLocationOptions = [
  { label: '请求头', value: 'header' },
  { label: 'URL参数', value: 'query' }
];

/** 触发事件选项 */
const triggerEventOptions = [
  { label: '任务开始', value: 'taskStart' },
  { label: '任务完成', value: 'taskComplete' },
  { label: '任务转交', value: 'taskTransfer' },
  { label: '任务退回', value: 'taskReject' },
  { label: '流程结束', value: 'processEnd' },
  { label: '流程取消', value: 'processCancel' }
];

/** 表达式变量列表 */
const expressionVariables = [
  { variable: '${processId}', description: '流程实例ID' },
  { variable: '${taskId}', description: '任务ID' },
  { variable: '${userId}', description: '当前用户ID' },
  { variable: '${userName}', description: '当前用户名称' },
  { variable: '${stepId}', description: '步骤ID' },
  { variable: '${stepName}', description: '步骤名称' },
  { variable: '${event}', description: '触发事件类型' },
  { variable: '${timestamp}', description: '触发时间戳' },
  { variable: '${formField:fieldName}', description: '表单字段值' },
  { variable: '${businessKey}', description: '业务键' },
  { variable: '${startUserId}', description: '发起人ID' },
  { variable: '${startUserName}', description: '发起人名称' }
];

// ==================== 状态 ====================

const message = useMessage();

/** 当前配置 */
const config = ref<WebhookConfig>({
  method: 'POST',
  authType: 'none',
  triggerEvents: ['taskComplete'],
  retryEnabled: false,
  retryCount: 3,
  retryInterval: 60
});

/** 日志相关状态 */
const currentTab = ref('config');
const logLoading = ref(false);
const statsLoading = ref(false);
const logs = ref<WebhookLog[]>([]);
const logTotal = ref(0);
const logPagination = ref({
  page: 1,
  pageSize: 10
});

/** 统计数据 */
const stats = ref<WebhookStats>({
  totalCalls: 0,
  successCount: 0,
  failedCount: 0,
  retryCount: 0,
  successRate: 0,
  avgResponseTime: 0
});

/** 测试状态 */
const testing = ref(false);

/** 变量预览对话框 */
const previewModalVisible = ref(false);
const previewResult = ref('');

// ==================== 计算属性 ====================

/** 是否显示Bearer Token配置 */
const showBearerConfig = computed(() => config.value.authType === 'bearer');

/** 是否显示Basic Auth配置 */
const showBasicConfig = computed(() => config.value.authType === 'basic');

/** 是否显示API Key配置 */
const showApiKeyConfig = computed(() => config.value.authType === 'apiKey');

/** 日志表格列定义 */
const logColumns = computed<DataTableColumns<WebhookLog>>(() => [
  {
    title: '触发时间',
    key: 'triggerTime',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '触发事件',
    key: 'triggerEvent',
    width: 120,
    render: (row) => {
      const eventMap: Record<string, string> = {
        taskStart: '任务开始',
        taskComplete: '任务完成',
        taskTransfer: '任务转交',
        taskReject: '任务退回',
        processEnd: '流程结束',
        processCancel: '流程取消'
      };
      return eventMap[row.triggerEvent] || row.triggerEvent;
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row) => {
      const typeMap: Record<string, 'success' | 'error' | 'warning'> = {
        success: 'success',
        failed: 'error',
        retrying: 'warning'
      };
      return h(NTag, { type: typeMap[row.status], size: 'small' }, { default: () => row.statusText });
    }
  },
  {
    title: '响应码',
    key: 'responseCode',
    width: 100,
    render: (row) => row.responseCode || '-'
  },
  {
    title: '响应时间(ms)',
    key: 'responseTime',
    width: 130,
    render: (row) => `${row.responseTime}ms`
  },
  {
    title: '错误信息',
    key: 'errorMessage',
    ellipsis: { tooltip: true },
    render: (row) => row.errorMessage || '-'
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render: (row) => h(NSpace, { size: 'small' }, {
      default: () => [
        h(NButton, {
          size: 'small',
          text: true,
          type: 'info',
          onClick: () => viewLogDetail(row)
        }, { default: () => '详情' })
      ]
    }))
  }
]);

// ==================== 方法 ====================

/** 测试Webhook连接 */
async function testWebhook() {
  if (!config.value.url) {
    message.warning('请先输入Webhook地址');
    return;
  }

  testing.value = true;
  try {
    const result = await emit('test-webhook', config.value);
    if (result.success) {
      message.success('Webhook测试成功！');
    } else {
      message.error(`测试失败: ${result.message}`);
    }
  } catch (error: any) {
    message.error(`测试异常: ${error.message || '未知错误'}`);
  } finally {
    testing.value = false;
  }
}

/** 生成示例配置 */
function generateSampleBody() {
  config.value.body = JSON.stringify({
    event: '${event}',
    processId: '${processId}',
    taskId: '${taskId}',
    userId: '${userId}',
    userName: '${userName}',
    stepId: '${stepId}',
    stepName: '${stepName}',
    timestamp: '${timestamp}',
    businessKey: '${businessKey}',
    startUserId: '${startUserId}',
    startUserName: '${startUserName}',
    data: {
      // 自定义数据字段
      // 使用 ${formField:fieldName} 格式引用表单字段
    }
  }, null, 2);
}

/** 更新配置 */
function updateConfig() {
  emit('update:modelValue', { ...config.value });
}

/** 格式化JSON */
function formatHeaders() {
  if (config.value.headers) {
    try {
      const headers = JSON.parse(config.value.headers);
      config.value.headers = JSON.stringify(headers, null, 2);
    } catch {
      message.error('JSON格式错误');
    }
  }
}

/** 预览表达式变量 */
function previewExpressions() {
  if (!config.value.body) {
    previewResult.value = '请求体为空';
    previewModalVisible.value = true;
    return;
  }

  let result = config.value.body;
  
  // 模拟替换变量（实际运行时由后端处理）
  expressionVariables.forEach(({ variable }) => {
    const placeholder = `[${variable.replace(/\$\{([^}]+)\}/g, '$1')}]`;
    result = result.replace(new RegExp(variable.replace('$', '\\$').replace('{', '\\{').replace('}', '\\}'), 'g'), placeholder);
  });

  previewResult.value = result;
  previewModalVisible.value = true;
}

/** 查看日志详情 */
function viewLogDetail(log: WebhookLog) {
  const details = `
触发时间: ${log.triggerTime}
触发事件: ${log.triggerEvent}
状态: ${log.statusText}
响应码: ${log.responseCode || 'N/A'}
响应时间: ${log.responseTime}ms
${log.errorMessage ? `错误信息: ${log.errorMessage}` : ''}

请求载荷:
${log.requestPayload || 'N/A'}

响应数据:
${log.responseData || 'N/A'}
  `.trim();
  
  message.info(details);
}

/** 加载调用日志 */
async function loadLogs() {
  if (!props.webhookId) return;

  logLoading.value = true;
  try {
    const result = await emit('fetch-logs', props.webhookId, logPagination.value.page, logPagination.value.pageSize);
    logs.value = result.list;
    logTotal.value = result.total;
  } catch (error) {
    console.error('加载日志失败', error);
  } finally {
    logLoading.value = false;
  }
}

/** 加载统计数据 */
async function loadStats() {
  if (!props.webhookId) return;

  statsLoading.value = true;
  try {
    const result = await emit('fetch-stats', props.webhookId);
    stats.value = result;
  } catch (error) {
    console.error('加载统计失败', error);
  } finally {
    statsLoading.value = false;
  }
}

/** 刷新日志和统计 */
function refreshLogsAndStats() {
  loadLogs();
  loadStats();
}

/** 处理日志分页变化 */
function handleLogPageChange(page: number) {
  logPagination.value.page = page;
  loadLogs();
}

/** 插入变量到光标位置 */
function insertVariable(variable: string) {
  if (config.value.body) {
    config.value.body += `\n"${variable.replace(/\$\{([^:}]+)(?::([^}]+))?\}/g, '$2' || '$1')}": "${variable}",`;
  } else {
    config.value.body = JSON.stringify({
      [variable.replace(/\$\{([^:}]+)(?::([^}]+))?\}/g, '$2' || '$1')]: variable
    }, null, 2);
  }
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

/** 监听Tab切换 */
watch(currentTab, (newTab) => {
  if (newTab === 'logs') {
    loadLogs();
  } else if (newTab === 'stats') {
    loadStats();
  }
});

// ==================== 生命周期 ====================

onMounted(() => {
  if (props.webhookId) {
    loadStats();
  }
});

const formatPercent = (value?: number) => {
  return value?.toFixed(2) || '0.00';
};

// 导入 h 函数用于渲染
import { h } from 'vue';
</script>

<template>
  <div class="webhook-config">
    <NTabs v-model:value="currentTab" type="line" animated>
      <!-- 配置Tab -->
      <NTabPane name="config" tab="Webhook配置">
        <NSpace vertical :size="12">
          <!-- Webhook URL配置 -->
          <NCollapse :default-expanded-keys="['url']">
            <NCollapseItem title="Webhook URL" name="url">
              <NSpace vertical :size="12">
                <!-- URL和测试按钮 -->
                <NGrid :cols="3" :x-gap="12">
                  <NGi :span="2">
                    <NFormItem label="Webhook地址" label-placement="left">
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
                  </NGi>

                  <NGi>
                    <NFormItem label=" " label-placement="left">
                      <NButton type="primary" :loading="testing" @click="testWebhook" :disabled="!config.url">
                        <template #icon>
                          <NIcon aria-hidden="true"><Icon icon="material-symbols:play-arrow" aria-hidden="true" /></NIcon>
                        </template>
                        测试
                      </NButton>
                    </NFormItem>
                  </NGi>
                </NGrid>

                <!-- HTTP方法 -->
                <NFormItem label="请求方法">
                  <NSelect
                    v-model:value="config.method"
                    :options="methodOptions"
                    style="width: 120px;"
                  />
                </NFormItem>
              </NSpace>
            </NCollapseItem>
          </NCollapse>

          <!-- 认证配置 -->
          <NCollapse :default-expanded-keys="['auth']">
            <NCollapseItem title="认证配置" name="auth">
              <NSpace vertical :size="12">
                <NFormItem label="认证方式">
                  <NSelect
                    v-model:value="config.authType"
                    :options="authTypeOptions"
                    style="width: 200px;"
                  />
                </NFormItem>

                <!-- Bearer Token -->
                <NFormItem v-if="showBearerConfig" label="Token">
                  <NInput
                    v-model:value="config.secretKey"
                    type="password"
                    placeholder="输入Bearer Token"
                    show-password-on="click"
                    style="width: 300px;"
                  />
                </NFormItem>

                <!-- Basic Auth -->
                <template v-if="showBasicConfig">
                  <NFormItem label="用户名">
                    <NInput
                      v-model:value="config.username"
                      placeholder="输入用户名"
                      style="width: 200px;"
                    />
                  </NFormItem>

                  <NFormItem label="密码">
                    <NInput
                      v-model:value="config.password"
                      type="password"
                      placeholder="输入密码"
                      show-password-on="click"
                      style="width: 200px;"
                    />
                  </NFormItem>
                </template>

                <!-- API Key -->
                <template v-if="showApiKeyConfig">
                  <NGrid :cols="2" :x-gap="12">
                    <NGi>
                      <NFormItem label="Key名称" label-placement="left">
                        <NInput
                          v-model:value="config.apiKeyName"
                          placeholder="如: X-API-Key"
                          style="width: 100%;"
                        />
                      </NFormItem>
                    </NGi>

                    <NGi>
                      <NFormItem label="Key值" label-placement="left">
                        <NInput
                          v-model:value="config.apiKeyValue"
                          type="password"
                          placeholder="API Key值"
                          show-password-on="click"
                          style="width: 100%;"
                        />
                      </NFormItem>
                    </NGi>
                  </NGrid>

                  <NFormItem label="传递位置">
                    <NSelect
                      v-model:value="config.apiKeyLocation"
                      :options="apiKeyLocationOptions"
                      style="width: 120px;"
                    />
                  </NFormItem>
                </template>

                <!-- 无认证提示 -->
                <NText v-if="config.authType === 'none'" depth="3" style="padding-left: 8px;">
                  当前为无认证模式，请确保Webhook服务不需要身份验证
                </NText>
              </NSpace>
            </NCollapseItem>
          </NCollapse>

          <!-- 请求配置（增强：表达式变量支持） -->
          <NCollapse :default-expanded-keys="['request']">
            <NCollapseItem title="请求配置" name="request">
              <NSpace vertical :size="12">
                <!-- 请求头 -->
                <NFormItem label="请求头">
                  <div class="headers-editor">
                    <NInput
                      v-model:value="config.headers"
                      type="textarea"
                      :rows="3"
                      placeholder='{"Content-Type": "application/json"}'
                      style="width: 100%;"
                    />
                    <NButton size="small" @click="formatHeaders" style="margin-top: 8px;">
                      格式化JSON
                    </NButton>
                  </div>
                </NFormItem>

                <!-- 请求体 -->
                <NFormItem label="请求体">
                  <div class="body-editor">
                    <NInput
                      v-model:value="config.body"
                      type="textarea"
                      :rows="8"
                      placeholder="JSON格式的请求体"
                      style="width: 100%;"
                    />
                    <NSpace style="margin-top: 8px;">
                      <NButton size="small" @click="generateSampleBody">
                        <template #icon>
                          <NIcon aria-hidden="true"><Icon icon="material-symbols:auto-awesome" aria-hidden="true" /></NIcon>
                        </template>
                        生成示例
                      </NButton>
                      <NButton size="small" @click="previewExpressions">
                        <template #icon>
                          <NIcon aria-hidden="true"><Icon icon="material-symbols:preview" aria-hidden="true" /></NIcon>
                        </template>
                        预览变量
                      </NButton>
                    </NSpace>
                  </div>
                </NFormItem>

                <!-- 表达式变量说明 -->
                <NCollapse>
                  <NCollapseItem title="支持的表达式变量" name="variables">
                    <div class="variable-list">
                      <div v-for="item in expressionVariables" :key="item.variable" class="variable-item">
                        <NTag size="small" type="info" style="font-family: monospace;">
                          {{ item.variable }}
                        </NTag>
                        <NText depth="3">{{ item.description }}</NText>
                        <NButton
                          size="tiny"
                          text
                          type="primary"
                          @click="insertVariable(item.variable)"
                        >
                          插入
                        </NButton>
                      </div>
                    </div>
                  </NCollapseItem>
                </NCollapse>
              </NSpace>
            </NCollapseItem>
          </NCollapse>

          <!-- 触发事件 -->
          <NCollapse :default-expanded-keys="['trigger']">
            <NCollapseItem title="触发事件" name="trigger">
              <NSpace vertical :size="8">
                <NCheckboxGroup v-model:value="config.triggerEvents">
                  <NSpace vertical>
                    <NCheckbox
                      v-for="event in triggerEventOptions"
                      :key="event.value"
                      :value="event.value"
                      :label="event.label"
                    />
                  </NSpace>
                </NCheckboxGroup>

                <NText depth="3" style="padding-left: 8px;">
                  选择触发Webhook调用的事件，至少选择一个
                </NText>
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
                    当Webhook调用失败时，系统将自动重试，最多 {{ config.retryCount }} 次
                  </NText>
                </template>
              </NSpace>
            </NCollapseItem>
          </NCollapse>
        </NSpace>
      </NTabPane>

      <!-- 调用日志Tab -->
      <NTabPane name="logs" tab="调用日志">
        <div class="logs-container">
          <div class="logs-header">
            <NText strong>Webhook调用历史记录</NText>
            <NButton size="small" @click="refreshLogsAndStats">
              <template #icon>
                <Icon icon="ion:-reload-outline" aria-hidden="true" />
              </template>
              刷新
            </NButton>
          </div>
          <NSpin :show="logLoading">
            <NDataTable
              :columns="logColumns"
              :data="logs"
              :pagination="{
                page: logPagination.page,
                pageSize: logPagination.pageSize,
                total: logTotal,
                onChange: handleLogPageChange
              }"
              :row-key="(row: WebhookLog) => row.id"
              size="small"
            />
          </NSpin>
          <NEmpty v-if="logs.length === 0 && !logLoading" description="暂无调用记录" />
        </div>
      </NTabPane>

      <!-- 统计Tab -->
      <NTabPane name="stats" tab="调用统计">
        <div class="stats-container">
          <NGrid :cols="4" :x-gap="16" :y-gap="16">
            <NGi>
              <NCard>
                <NStatistic label="总调用次数" :value="stats.totalCalls">
                  <template #prefix>
                    <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
                  </template>
                </NStatistic>
              </NCard>
            </NGi>
            <NGi>
              <NCard>
                <NStatistic label="成功次数" :value="stats.successCount">
                  <template #prefix>
                    <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
                  </template>
                </NStatistic>
              </NCard>
            </NGi>
            <NGi>
              <NCard>
                <NStatistic label="失败次数" :value="stats.failedCount">
                  <template #prefix>
                    <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
                  </template>
                </NStatistic>
              </NCard>
            </NGi>
            <NGi>
              <NCard>
                <NStatistic label="重试次数" :value="stats.retryCount">
                  <template #prefix>
                    <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                  </template>
                </NStatistic>
              </NCard>
            </NGi>
          </NGrid>

          <NCard title="成功率" style="margin-top: 16px;">
            <div class="success-rate-container">
              <NProgress
                type="line"
                :percentage="stats.successRate"
                :height="24"
                :border-radius="4"
                :fill-border-radius="4"
                :indicator-text-color="'#18a058'"
              />
              <NText strong style="margin-top: 8px;">
                成功率: {{ formatPercent(stats.successRate) }}%
              </NText>
            </div>
          </NCard>

          <NCard title="平均响应时间" style="margin-top: 16px;">
            <NStatistic :value="stats.avgResponseTime.toFixed(0)">
              <template #suffix>ms</template>
            </NStatistic>
          </NCard>
        </div>
      </NTabPane>
    </NTabs>

    <!-- 变量预览弹窗 -->
    <NModal
      v-model:show="previewModalVisible"
      preset="dialog"
      title="表达式变量预览"
      style="width: 600px;"
    >
      <pre class="preview-code">{{ previewResult }}</pre>
      <template #action>
        <NButton @click="previewModalVisible = false">关闭</NButton>
      </template>
    </NModal>
  </div>
</template>

<style scoped lang="scss">
.webhook-config {
  padding: 8px 0;

  .headers-editor,
  .body-editor {
    width: 100%;
  }
}

.logs-container {
  padding: 12px 0;
}

.logs-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.stats-container {
  padding: 12px 0;
}

.success-rate-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.variable-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.variable-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 0;
}

.preview-code {
  background: var(--hover-bg-color);
  padding: 16px;
  border-radius: 8px;
  font-family: 'Monaco', 'Menlo', monospace;
  font-size: 13px;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 400px;
  overflow-y: auto;
}
</style>

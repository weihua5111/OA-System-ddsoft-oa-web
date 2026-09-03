<script setup lang="ts">
/**
 * 告警管理面板 - Alert Management Panel
 *
 * 功能：
 * 1. 告警配置和开关
 * 2. 告警屏蔽和告警功能
 * 3. 基线重置和告警清除功能
 * 4. 自动清理和深度清理功能
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions, ref, computed } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NStatistic,
  NSwitch,
  NButton,
  NSpace,
  NTag,
  NDropdown,
  NModal,
  NDescriptions,
  NDescriptionsItem,
  NFormItem,
  NSelect,
  NInputNumber,
  NAlert,
  NTooltip,
  useMessage,
  useDialog,
  type DropdownOption
} from 'naive-ui';
import {
  RefreshOutline,
  TrashOutline,
  ChevronDownOutline,
  SettingsOutline,
  AlertCircleOutline
} from '@vicons/ionicons5';;;
import type { ProjectType } from '@/service/api/monitor';
import type { AlertConfig } from '@/service/api/monitor/alert';
import {
  fetchAlertConfig,
  setAutoCleanup,
  ignoreAlert,
  resetBaseline,
  clearAlerts
} from '@/service/api/monitor/alert';

defineOptions({ name: 'AlertPanel' });

const props = defineProps<{
  currentProject?: ProjectType;
}>();

const emit = defineEmits<{
  refresh: [];
  configChange: [config: AlertConfig];
}>();

const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const configLoading = ref(false);

// 告警配置
const alertConfig = ref<AlertConfig>({
  detectionInterval: '30秒',
  threadGrowthThreshold: 50,
  autoCleanupThreshold: 150,
  alertCooldownTime: '10分钟',
  autoCleanupEnabled: true,
  baselineThreadCount: 100,
  currentThreadCount: 0,
  threadGrowth: 0
});

// 告警屏蔽对话框
const ignoreAlertVisible = ref(false);
const ignoreAlertType = ref('线程增长告警');
const ignoreAlertDuration = ref(60);

// 告警配置详情
const alertConfigVisible = ref(false);

// 告警类型选项
const alertTypeOptions = [
  { label: '线程增长告警', value: '线程增长告警' },
  { label: '内存告警', value: '内存告警' },
  { label: '连接池告警', value: '连接池告警' }
];

// 线程增长警告
const threadGrowthWarning = computed(() => alertConfig.value.threadGrowth > alertConfig.value.threadGrowthThreshold);
const threadGrowthPercent = computed(() => {
  if (!alertConfig.value.threadGrowthThreshold) return 0;
  return Math.round((alertConfig.value.threadGrowth / alertConfig.value.threadGrowthThreshold) * 100);
});

// 告警菜单选项
const alertMenuOptions = computed<DropdownOption[]>(() => [
  {
    label: alertConfig.value.autoCleanupEnabled ? '禁用自动清理' : '启用自动清理',
    key: 'toggleAutoCleanup'
  },
  {
    type: 'divider' as const,
    key: 'd1'
  },
  {
    label: '屏蔽告警',
    key: 'ignoreAlert'
  },
  {
    label: '重置基线',
    key: 'resetBaseline'
  },
  {
    label: '清除告警',
    key: 'clearAlerts'
  },
  {
    type: 'divider' as const,
    key: 'd2'
  },
  {
    label: '查看告警配置',
    key: 'viewAlertConfig'
  }
]);

// 加载告警配置
async function loadAlertConfig() {
  configLoading.value = true;
  try {
    const res = await fetchAlertConfig(props.currentProject || 'srjeeping');
    if (res) {
      const data = (res as any).config || res;
      alertConfig.value = {
        detectionInterval: data.detectionInterval || '30秒',
        threadGrowthThreshold: data.threadGrowthThreshold || 50,
        autoCleanupThreshold: data.autoCleanupThreshold || 150,
        alertCooldownTime: data.alertCooldownTime || '10分钟',
        autoCleanupEnabled: data.autoCleanupEnabled ?? true,
        baselineThreadCount: data.baselineThreadCount || 100,
        currentThreadCount: data.currentThreadCount || 0,
        threadGrowth: data.threadGrowth || 0
      };
      emit('configChange', alertConfig.value);
    }
  } catch (error) {
    console.error('加载告警配置失败:', error);
  } finally {
    configLoading.value = false;
  }
}

// 处理告警菜单选择
function handleAlertMenuSelect(key: string) {
  switch (key) {
    case 'toggleAutoCleanup':
      handleToggleAutoCleanup();
      break;
    case 'ignoreAlert':
      handleIgnoreAlert();
      break;
    case 'resetBaseline':
      handleResetBaseline();
      break;
    case 'clearAlerts':
      handleClearAlerts();
      break;
    case 'viewAlertConfig':
      handleViewAlertConfig();
      break;
  }
}

// 切换自动清理
async function handleToggleAutoCleanup() {
  const newState = !alertConfig.value.autoCleanupEnabled;
  try {
    const res = await setAutoCleanup(props.currentProject || 'srjeeping', newState);
    if (res) {
      alertConfig.value.autoCleanupEnabled = newState;
      message.success(`自动清理已${newState ? '启用' : '禁用'}`);
      emit('configChange', alertConfig.value);
    }
  } catch {
    message.error('操作失败');
  }
}

// 屏蔽告警
function handleIgnoreAlert() {
  ignoreAlertVisible.value = true;
}

// 确认屏蔽告警
async function confirmIgnoreAlert() {
  try {
    const res = await ignoreAlert(
      props.currentProject || 'srjeeping',
      ignoreAlertType.value,
      ignoreAlertDuration.value
    );
    if (res) {
      message.success('屏蔽成功');
      ignoreAlertVisible.value = false;
    }
  } catch {
    message.error('操作失败');
  }
}

// 重置基线
function handleResetBaseline() {
  dialog.warning({
    title: '重置基线',
    content: '确定要重置线程基线吗？系统将重新学习正常线程数量范围，并在超过阈值时触发告警。',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await resetBaseline(props.currentProject || 'srjeeping');
        if (res) {
          message.success('基线重置成功');
          loadAlertConfig();
        }
      } catch {
        message.error('操作失败');
      }
    }
  });
}

// 清除告警
function handleClearAlerts() {
  dialog.warning({
    title: '清除告警',
    content: '确定要清除所有告警记录吗？此操作不会影响系统运行状态。',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await clearAlerts(props.currentProject || 'srjeeping');
        if (res) {
          message.success('告警清除成功');
          emit('refresh');
        }
      } catch {
        message.error('操作失败');
      }
    }
  });
}

// 查看告警配置
function handleViewAlertConfig() {
  alertConfigVisible.value = true;
}

// 获取自动清理类型
function getAutoCleanupType(): 'success' | 'error' {
  return alertConfig.value.autoCleanupEnabled ? 'success' : 'error';
}

// 获取线程增长类型
function getThreadGrowthType(): 'success' | 'warning' | 'error' {
  const percent = threadGrowthPercent.value;
  if (percent >= 100) return 'error';
  if (percent >= 70) return 'warning';
  return 'success';
}

defineExpose({
  loadAlertConfig
});
</script>

<template>
  <NCard title="告警管理面板" size="small">
    <template #header-extra>
      <NSpace>
        <NButton size="tiny" @click="loadAlertConfig" :loading="configLoading">
          <template #icon>
            <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
          </template>
          刷新配置
        </NButton>
        <NDropdown
          :options="alertMenuOptions"
          @select="handleAlertMenuSelect"
        >
          <NButton size="tiny">
            <template #icon>
              <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
            </template>
            告警操作
            <template #arrow>
              <NIcon aria-hidden="true"><ChevronDownOutline /></NIcon>
            </template>
          </NButton>
        </NDropdown>
      </NSpace>
    </template>

    <!-- 告警配置统计 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="检测间隔">
            {{ alertConfig.detectionInterval }}
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="线程增长阈值">
            {{ alertConfig.threadGrowthThreshold }}
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="线程增长数">
            <template #default>
              <span :style="{ color: threadGrowthWarning ? '#f5222d' : '#52c41a' }">
                {{ alertConfig.threadGrowth }}
              </span>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <template #header>
            <div class="flex items-center justify-between">
              <span>自动清理</span>
              <NSwitch
                :value="alertConfig.autoCleanupEnabled"
                size="small"
                @update:value="handleToggleAutoCleanup"
              />
            </div>
          </template>
          <NTag :type="getAutoCleanupType()" size="small">
            {{ alertConfig.autoCleanupEnabled ? '已启用' : '已禁用' }}
          </NTag>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 线程增长统计 -->
    <NCard title="线程增长统计" size="small" class="mb-4">
      <NGrid :cols="3" :x-gap="16" :y-gap="16">
        <NGi>
          <div class="stat-item">
            <div class="stat-label">基线线程数</div>
            <div class="stat-value">{{ alertConfig.baselineThreadCount }}</div>
          </div>
        </NGi>
        <NGi>
          <div class="stat-item">
            <div class="stat-label">当前线程数</div>
            <div class="stat-value">{{ alertConfig.currentThreadCount }}</div>
          </div>
        </NGi>
        <NGi>
          <div class="stat-item">
            <div class="stat-label">线程增长</div>
            <div
              class="stat-value"
              :style="{ color: threadGrowthWarning ? '#f5222d' : '#52c41a' }"
            >
              +{{ alertConfig.threadGrowth }}
              <NTag :type="getThreadGrowthType()" size="tiny" class="ml-2">
                {{ threadGrowthPercent }}%
              </NTag>
            </div>
          </div>
        </NGi>
      </NGrid>

      <!-- 线程增长告警 -->
      <NAlert
        v-if="threadGrowthWarning"
        type="error"
        class="mt-4"
        closable
      >
        <template #header>线程增长告警</template>
        当前线程增长数已达到基线的{{ threadGrowthPercent }}%，超过阈值{{ alertConfig.threadGrowthThreshold }}，建议执行清理操作。
      </NAlert>
    </NCard>

    <!-- 操作面板 -->
    <NCard title="操作面板" size="small">
      <NSpace vertical>
        <NSpace>
          <NButton
            size="small"
            @click="handleIgnoreAlert"
          >
            <template #icon>
              <Icon icon="ion:-stop-outline" aria-hidden="true" />
            </template>
            屏蔽告警
          </NButton>
          <NTooltip>
            <template #trigger>
              <NButton size="small">
                <template #icon>
                  <Icon icon="ion:-reload-outline" aria-hidden="true" />
                </template>
                重置基线
              </NButton>
            </template>
            将当前线程数设为新的基线
          </NTooltip>
          <NButton
            size="small"
            type="error"
            @click="handleClearAlerts"
          >
            <template #icon>
              <NIcon aria-hidden="true"><TrashOutline /></NIcon>
            </template>
            清除告警
          </NButton>
          <NButton
            size="small"
            @click="handleViewAlertConfig"
          >
            <template #icon>
              <NIcon aria-hidden="true"><SettingsOutline /></NIcon>
            </template>
            查看配置
          </NButton>
        </NSpace>
      </NSpace>
    </NCard>

    <!-- 屏蔽告警对话框 -->
    <NModal
      v-model:show="ignoreAlertVisible"
      preset="dialog"
      title="屏蔽告警"
      style="width: 400px"
    >
      <div class="ignore-form">
        <NFormItem label="告警类型">
          <NSelect
            v-model:value="ignoreAlertType"
            :options="alertTypeOptions"
            placeholder="请选择要屏蔽的告警类型"
          />
        </NFormItem>
        <NFormItem label="屏蔽时长（分钟）">
          <NInputNumber
            v-model:value="ignoreAlertDuration"
            :min="1"
            :max="1440"
            style="width: 100%"
          />
        </NFormItem>
      </div>
      <template #action>
        <NSpace justify="end">
          <NButton @click="ignoreAlertVisible = false">取消</NButton>
          <NButton type="primary" @click="confirmIgnoreAlert">确定</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 告警配置详情 -->
    <NModal
      v-model:show="alertConfigVisible"
      preset="dialog"
      title="告警配置详情"
      style="width: 600px"
    >
      <NDescriptions :column="1" bordered size="small">
        <NDescriptionsItem label="检测间隔">
          {{ alertConfig.detectionInterval }}
        </NDescriptionsItem>
        <NDescriptionsItem label="线程增长阈值">
          {{ alertConfig.threadGrowthThreshold }}
        </NDescriptionsItem>
        <NDescriptionsItem label="自动清理阈值">
          {{ alertConfig.autoCleanupThreshold }}
        </NDescriptionsItem>
        <NDescriptionsItem label="告警冷却时间">
          {{ alertConfig.alertCooldownTime }}
        </NDescriptionsItem>
        <NDescriptionsItem label="自动清理状态">
          <NTag :type="getAutoCleanupType()">
            {{ alertConfig.autoCleanupEnabled ? '已启用' : '已禁用' }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="基线线程数">
          {{ alertConfig.baselineThreadCount }}
        </NDescriptionsItem>
        <NDescriptionsItem label="当前线程数">
          {{ alertConfig.currentThreadCount }}
        </NDescriptionsItem>
        <NDescriptionsItem label="线程增长数">
          <span :style="{ color: threadGrowthWarning ? '#f5222d' : '#52c41a' }">
            {{ alertConfig.threadGrowth }}
          </span>
        </NDescriptionsItem>
      </NDescriptions>

      <NAlert type="info" class="mt-4">
        <template #header>配置说明</template>
        <ul class="config-info">
          <li><strong>检测间隔</strong>：系统定时检测线程数量的时间间隔</li>
          <li><strong>线程增长阈值</strong>：超过基线数量的百分比阈值</li>
          <li><strong>自动清理阈值</strong>：超过此阈值时自动执行清理</li>
          <li><strong>告警冷却时间</strong>：告警触发后的冷却时间，防止重复告警</li>
        </ul>
      </NAlert>

      <template #action>
        <NSpace justify="end">
          <NButton @click="alertConfigVisible = false">关闭</NButton>
        </NSpace>
      </template>
    </NModal>
  </NCard>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}

.mt-4 {
  margin-top: 16px;
}

.ml-2 {
  margin-left: 8px;
}

.flex {
  display: flex;
}

.items-center {
  align-items: center;
}

.justify-between {
  justify-content: space-between;
}

.stat-item {
  text-align: center;
}

.stat-label {
  font-size: 12px;
  color: #8c8c8c;
  margin-bottom: 4px;
}

.stat-value {
  font-size: 20px;
  font-weight: 600;
  color: #333;
}

.ignore-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.config-info {
  margin: 0;
  padding-left: 20px;
}

.config-info li {
  margin-bottom: 4px;
}
</style>

<script setup lang="ts">
/**
 * 告警监控中心 - Alert Monitor Center
 *
 * 功能：
 * 1. 告警配置管理
 * 2. WebSocket连接监控
 * 3. 连接池监控
 * 4. 泄漏记录查看
 * 5. 智能清理控制
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { computed, defineOptions, onMounted, onUnmounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NGi,
  NGrid,
  NSpace,
  NSpin,
  NStatistic,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  useMessage,
  useNotification
} from 'naive-ui';
import { AlertCircleOutline, CheckmarkCircleOutline, RefreshOutline, ServerOutline } from '@vicons/ionicons5';
import WebSocketMonitor from '../components/WebSocketMonitor.vue';
import ConnectionPoolMonitor from './components/ConnectionPoolMonitor.vue';

defineOptions({ name: 'AlertIndex' });

const message = useMessage();
const notification = useNotification();

/** 视图层项目联合：service ProjectType 当前仅声明 flowengine，本页切换器运行时支持 srjeeping/flowsvc */
type MonitorProject = 'srjeeping' | 'flowsvc' | 'flowengine';

/** 告警规则列表项（本页规则/演示形状，区别于 service alert.ts 的阈值配置 AlertConfig） */
interface AlertConfigItem {
  id: string;
  name: string;
  type: string;
  metric: string;
  threshold: number;
  operator?: string;
  enabled: boolean;
  notifyTypes?: string[];
  alertCount: number;
  lastAlertTime: number | null;
}

/** 告警统计（service 尚未导出 AlertStatistics，按页面展示字段在视图层声明） */
interface AlertStatistics {
  totalConfigs: number;
  enabledConfigs: number;
  disabledConfigs: number;
  alertCount: number;
  criticalCount: number;
  warningCount: number;
  infoCount: number;
}

/**
 * 告警规则列表/统计/启停接口在 service 层尚未提供（已列入 p08-service 协作项）。
 * 以类型化本地占位承接，保持既有「调用失败/无数据 → useMockData」与启停失败提示的运行时行为；
 * 待 service 导出正式 API 后替换为 request 封装。
 */
async function fetchAlertConfigs(_project: MonitorProject): Promise<null> {
  return null;
}
async function fetchAlertStatistics(_project: MonitorProject): Promise<null> {
  return null;
}
async function enableAlertConfig(_project: MonitorProject, _id: string): Promise<never> {
  throw new Error('告警规则启停接口尚未提供');
}
async function disableAlertConfig(_project: MonitorProject, _id: string): Promise<never> {
  throw new Error('告警规则启停接口尚未提供');
}

// 状态
const loading = ref(false);
const currentProject = ref<MonitorProject>('srjeeping');
const autoRefresh = ref(true);
let refreshTimer: number | null = null;

const statistics = ref<AlertStatistics>({
  totalConfigs: 0,
  enabledConfigs: 0,
  disabledConfigs: 0,
  alertCount: 0,
  criticalCount: 0,
  warningCount: 0,
  infoCount: 0
});

const alertConfigs = ref<AlertConfigItem[]>([]);

// 计算属性
const healthStatus = computed(() => {
  if (statistics.value.criticalCount > 0) return 'critical';
  if (statistics.value.warningCount > 0) return 'warning';
  return 'normal';
});

const healthStatusText = computed(() => {
  const statusMap = {
    critical: '严重',
    warning: '警告',
    normal: '正常'
  };
  return statusMap[healthStatus.value];
});

const healthStatusColor = computed(() => {
  const colorMap = {
    critical: '#f5222d',
    warning: '#faad14',
    normal: '#52c41a'
  };
  return colorMap[healthStatus.value];
});

const healthStatusType = computed(() => {
  const typeMap = {
    critical: 'error' as const,
    warning: 'warning' as const,
    normal: 'success' as const
  };
  return typeMap[healthStatus.value];
});

// 方法

/** 加载告警配置列表 */
async function loadAlertConfigs() {
  loading.value = true;
  try {
    const res = await fetchAlertConfigs(currentProject.value);
    if (res) {
      alertConfigs.value = Array.isArray(res) ? res : (res as any).data || [];
    } else {
      useMockData();
    }
  } catch (error) {
    console.error('加载告警配置失败:', error);
    useMockData();
  } finally {
    loading.value = false;
  }
}

/** 加载告警统计 */
async function loadAlertStatistics() {
  try {
    const res = await fetchAlertStatistics(currentProject.value);
    if (res) {
      statistics.value = res as AlertStatistics;
    }
  } catch (error) {
    console.error('加载告警统计失败:', error);
  }
}

/** 使用模拟数据 */
function useMockData() {
  alertConfigs.value = [
    {
      id: '1',
      name: 'WebSocket连接数告警',
      type: 'websocket',
      metric: 'totalCount',
      threshold: 100,
      operator: 'GT',
      enabled: true,
      notifyTypes: ['EMAIL', 'SMS'],
      alertCount: 5,
      lastAlertTime: Date.now() - 300000
    },
    {
      id: '2',
      name: '数据库连接池告警',
      type: 'database',
      metric: 'activeCount',
      threshold: 80,
      operator: 'GT',
      enabled: true,
      notifyTypes: ['EMAIL'],
      alertCount: 2,
      lastAlertTime: Date.now() - 600000
    },
    {
      id: '3',
      name: '内存使用率告警',
      type: 'memory',
      metric: 'usage',
      threshold: 85,
      operator: 'GT',
      enabled: false,
      notifyTypes: [],
      alertCount: 0,
      lastAlertTime: null
    }
  ];
}

/** 刷新数据 */
function handleRefresh() {
  loadAlertConfigs();
  loadAlertStatistics();
  message.success('刷新成功');
}

/** 切换项目 */
function handleProjectChange(project: MonitorProject) {
  currentProject.value = project;
  message.info(`切换到${project === 'flowsvc' ? '流程服务' : 'OA主系统'}`);
  loadAlertConfigs();
  loadAlertStatistics();
}

/** 切换告警开关 */
async function handleToggleAlert(config: AlertConfigItem) {
  const action = config.enabled ? disableAlertConfig : enableAlertConfig;
  try {
    await action(currentProject.value, config.id);
    config.enabled = !config.enabled;
    message.success(`${config.enabled ? '启用' : '禁用'}成功`);
  } catch {
    message.error('操作失败');
  }
}

/** 切换自动刷新 */
function handleAutoRefreshChange(checked: boolean) {
  autoRefresh.value = checked;
  if (checked) {
    startAutoRefresh();
  } else {
    stopAutoRefresh();
  }
}

/** 开始自动刷新 */
function startAutoRefresh() {
  if (autoRefresh.value && !refreshTimer) {
    refreshTimer = window.setInterval(() => {
      if (document.hidden) return;
      loadAlertStatistics();
    }, 30000);
  }
}

/** 停止自动刷新 */
function stopAutoRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

// 生命周期
onMounted(() => {
  loadAlertConfigs();
  loadAlertStatistics();
  startAutoRefresh();
});

onUnmounted(() => {
  stopAutoRefresh();
});
</script>

<template>
  <div class="alert-center">
    <!-- 页面头部 -->
    <NCard :bordered="false" class="mb-4">
      <template #header>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-4">
            <span class="text-lg font-medium">告警监控中心</span>
            <NSpace>
              <NButton
                :type="currentProject === 'srjeeping' ? 'primary' : 'default'"
                size="small"
                @click="handleProjectChange('srjeeping')"
              >
                OA主系统
              </NButton>
              <NButton
                :type="currentProject === 'flowsvc' ? 'primary' : 'default'"
                size="small"
                @click="handleProjectChange('flowsvc')"
              >
                流程服务
              </NButton>
            </NSpace>
          </div>
          <NSpace>
            <NButton
              :type="autoRefresh ? 'primary' : 'default'"
              size="small"
              @click="handleAutoRefreshChange(!autoRefresh)"
            >
              {{ autoRefresh ? '自动刷新中' : '已暂停' }}
            </NButton>
            <NButton size="small" type="primary" @click="handleRefresh">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
          </NSpace>
        </div>
      </template>

      <NSpin :show="loading">
        <!-- 健康状态提示 -->
        <NAlert :type="healthStatusType" class="mb-4" closable>
          <template #header>
            <div class="flex items-center gap-2">
              <NIcon size="18" aria-hidden="true">
                <CheckmarkCircleOutline v-if="healthStatus === 'normal'" />
                <AlertCircleOutline v-else />
              </NIcon>
              <span>系统健康状态: {{ healthStatusText }}</span>
            </div>
          </template>
          <span v-if="healthStatus === 'critical'">检测到 {{ statistics.criticalCount }} 个严重告警，请立即处理！</span>
          <span v-else-if="healthStatus === 'warning'">检测到 {{ statistics.warningCount }} 个警告，建议关注。</span>
          <span v-else>当前系统运行正常，所有指标均在正常范围内。</span>
        </NAlert>

        <!-- 统计卡片 -->
        <NGrid :cols="6" :x-gap="16" :y-gap="16" class="mb-4">
          <!-- 告警配置总数 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="告警配置" :value="statistics.totalConfigs">
                <template #prefix>
                  <NIcon aria-hidden="true"><ServerOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 启用配置 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="已启用" :value="statistics.enabledConfigs">
                <template #prefix>
                  <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 禁用配置 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="已禁用" :value="statistics.disabledConfigs">
                <template #prefix>
                  <NIcon aria-hidden="true"><ServerOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 总告警数 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="告警总数" :value="statistics.alertCount">
                <template #prefix>
                  <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 严重告警 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="严重告警" :value="statistics.criticalCount">
                <template #prefix>
                  <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
                </template>
                <template #label>
                  <span class="text-red-500">严重</span>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 警告告警 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="警告告警" :value="statistics.warningCount">
                <template #prefix>
                  <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>
        </NGrid>

        <!-- 标签页 -->
        <NCard :bordered="false">
          <NTabs type="line">
            <NTabPane name="websocket" tab="WebSocket监控">
              <WebSocketMonitor :current-project="currentProject" />
            </NTabPane>
            <NTabPane name="pool" tab="连接池监控">
              <ConnectionPoolMonitor :project="currentProject" />
            </NTabPane>
            <NTabPane name="configs" tab="告警配置">
              <div class="config-list">
                <div v-for="config in alertConfigs" :key="config.id" class="config-item">
                  <div class="config-info">
                    <div class="config-name">
                      <NTag :type="config.enabled ? 'success' : 'default'" size="small">
                        {{ config.enabled ? '启用' : '禁用' }}
                      </NTag>
                      <span>{{ config.name }}</span>
                    </div>
                    <div class="config-detail">
                      <span>类型: {{ config.type }}</span>
                      <span>指标: {{ config.metric }}</span>
                      <span>阈值: {{ config.threshold }}</span>
                      <span>告警次数: {{ config.alertCount }}</span>
                    </div>
                  </div>
                  <div class="config-actions">
                    <NSwitch :value="config.enabled" @update:value="handleToggleAlert(config)" />
                  </div>
                </div>
              </div>
            </NTabPane>
          </NTabs>
        </NCard>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.alert-center {
  padding: 16px;
  background: var(--hover-bg-color);
  min-height: calc(100vh - 120px);
}

.mb-4 {
  margin-bottom: 16px;
}

.text-lg {
  font-size: 16px;
}

.font-medium {
  font-weight: 500;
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

.gap-2 {
  gap: 8px;
}

.gap-4 {
  gap: 16px;
}

.text-red-500 {
  color: #f5222d;
}

.config-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.config-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  transition: background 0.3s;
}

.config-item:hover {
  background: var(--fill-3);
}

.config-info {
  flex: 1;
}

.config-name {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-weight: 500;
}

.config-detail {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--text-2);
}

.config-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>

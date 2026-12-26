<script setup lang="ts">
/**
 * WebSocket 监控页面
 *
 * 功能：
 * 1. WebSocket 连接概览（IM聊天、消息通知、代理连接）
 * 2. 连接趋势图
 * 3. 连接清理功能
 * 4. 限流配置（全局最大连接数、单用户最大连接数、单IP最大连接数、每分钟最大连接次数）
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { computed, defineOptions, h, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NGi,
  NGrid,
  NGrid as NGrid2,
  NGridItem,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSpace,
  NSpin,
  NStatistic,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  useDialog,
  useMessage,
  useNotification
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { ChatbubblesOutline, LinkOutline, RefreshOutline, RocketOutline, TrashOutline } from '@vicons/ionicons5';
import { cleanupWebSocketConnections, fetchWebSocketStats } from '@/service/api/monitor/alert';
import {
  type WebsocketConfig,
  fetchRefreshWebsocketConfigCache,
  fetchResetAllWebsocketConfig,
  fetchResetWebsocketConfig,
  fetchUpdateWebsocketConfig,
  fetchWebsocketConfigList
} from '@/service/api/monitor/websocket-config';
import { fetchForceLogout, fetchGetOnlineUserList } from '@/service/api/monitor/online';
import { type WebSocketLogItem, fetchWebSocketLogList } from '@/service/api/monitor/websocket-log';
import { type ECOption, useEcharts } from '@/hooks/common/echarts';
import { useAuth } from '@/hooks/business/auth';
import { getBrowserIcon, getOsIcon } from '@/utils/icon-tag-format';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import SvgIcon from '@/components/custom/svg-icon.vue';
import DictTag from '@/components/custom/dict-tag.vue';

defineOptions({ name: 'WebSocketIndex' });

const message = useMessage();
const dialog = useDialog();
const notification = useNotification();

// 连接监控部分

// 状态
const loading = ref(false);
const cleanupLoading = ref(false);
const autoRefresh = ref(true);
const chartLoaded = ref(false);
let refreshTimer: number | null = null;

// WebSocket统计
const wsStats = ref({
  imChatCount: 0,
  messageNotificationCount: 0,
  proxyCount: 0,
  totalCount: 0
});

// 限流配置当前使用量
const currentUsage = ref({
  globalConnections: 0,
  userConnections: 0,
  ipConnections: 0,
  connectionsPerMinute: 0
});

// 当前激活的Tab
const activeTab = ref('connection');

// 用户连接明细弹窗
const userDetailModalVisible = ref(false);
const userDetailLoading = ref(false);
const userDetailSearch = ref('');
const userDetailModalTitle = ref('用户连接明细');

const userDetailColumns: DataTableColumns<any> = [
  { key: 'index', title: '序号', align: 'center', width: 60, render: (_, index) => index + 1 },
  { key: 'userId', title: '用户ID', align: 'center', width: 80 },
  { key: 'userName', title: '用户账号', align: 'center', width: 120 },
  { key: 'ipAddress', title: 'IP地址', align: 'center', width: 140 },
  {
    key: 'deviceType',
    title: '设备类型',
    align: 'center',
    width: 100,
    render: row => h(DictTag, { size: 'small', value: row.deviceType, dictCode: 'sys_device_type' })
  },
  { key: 'browser', title: '浏览器', align: 'center', width: 100 },
  { key: 'os', title: '操作系统', align: 'center', width: 100, render: row => row.os?.split(' or ')[0] ?? '' },
  {
    key: 'connectTime',
    title: '连接时间',
    align: 'center',
    width: 160,
    render: row => (row.connectTime ? formatTime(new Date(row.connectTime).getTime()) : '-')
  },
  {
    key: 'actions',
    title: '操作',
    align: 'center',
    width: 100,
    render: row => {
      if (!hasAuth('monitor:online:forceLogout')) return null;
      return h(
        NPopconfirm,
        {
          onPositiveClick: () => handleKickoutSession(row.tokenId)
        },
        {
          trigger: () => h('button', { class: 'text-red-500 cursor-pointer' }, '下线'),
          default: () => '确认要强制下线该连接吗？'
        }
      );
    }
  }
];

function formatTime(timestamp: number): string {
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;
}

// 过滤后的用户明细数据
const filteredUserDetailData = computed(() => {
  if (!userDetailSearch.value) {
    return userDetailData.value;
  }
  const search = userDetailSearch.value.toLowerCase();
  return userDetailData.value.filter(
    (item: any) =>
      item.userName?.toLowerCase().includes(search) ||
      item.ipAddress?.includes(search) ||
      item.browser?.toLowerCase().includes(search)
  );
});

const userDetailData = ref<any[]>([]);

// 当前明细类型
const currentDetailType = ref<string>('');

function showUserDetailModal(title: string = '用户连接明细') {
  userDetailModalTitle.value = title;
  userDetailModalVisible.value = true;
  userDetailData.value = onlineData.value;
  currentDetailType.value = title;

  // 根据标题加载不同的数据
  if (title === '全局连接明细') {
    loadGlobalConnectionLogs();
  } else if (title === '单用户连接明细') {
    loadUserConnectionLogs();
  } else if (title === '单IP连接明细') {
    loadIpConnectionLogs();
  } else if (title === '每分钟连接明细') {
    loadMinuteConnectionLogs();
  } else {
    // 默认显示在线用户数据
    userDetailData.value = onlineData.value;
  }
}

// 加载全局连接明细（所有在线连接）
async function loadGlobalConnectionLogs() {
  userDetailLoading.value = true;
  try {
    const res = await fetchWebSocketLogList({
      pageNum: 1,
      pageSize: 500,
      // service 入参为 string?；axios 对 null/undefined 均跳过该查询参数，传 undefined 运行时等价
      userName: undefined,
      ipAddress: undefined
    });
    // flat 响应：列表数据位于 data.rows，兼容 data 直接为数组的情况
    const rawData: unknown = res?.data?.rows ?? res?.data ?? [];
    const dataArray = Array.isArray(rawData) ? rawData : [];
    // 过滤只显示在线的
    userDetailData.value = dataArray.filter((item: any) => item.status === 'ONLINE');
  } catch (error) {
    console.error('加载全局连接明细失败:', error);
    // 降级到在线用户数据
    userDetailData.value = onlineData.value;
  } finally {
    userDetailLoading.value = false;
  }
}

// 加载单用户连接明细（当前用户的历史+在线连接）
async function loadUserConnectionLogs() {
  userDetailLoading.value = true;
  try {
    const res = await fetchWebSocketLogList({
      pageNum: 1,
      pageSize: 100,
      // service 入参为 string?；axios 对 null/undefined 均跳过该查询参数，传 undefined 运行时等价
      userName: undefined,
      ipAddress: undefined
    });
    // flat 响应：列表数据位于 data.rows，兼容 data 直接为数组的情况
    const rawData: unknown = res?.data?.rows ?? res?.data ?? [];
    userDetailData.value = Array.isArray(rawData) ? rawData : [];
  } catch (error) {
    console.error('加载单用户连接明细失败:', error);
    userDetailData.value = onlineData.value;
  } finally {
    userDetailLoading.value = false;
  }
}

// 加载单IP连接明细
async function loadIpConnectionLogs() {
  userDetailLoading.value = true;
  try {
    const res = await fetchWebSocketLogList({
      pageNum: 1,
      pageSize: 100,
      // service 入参为 string?；axios 对 null/undefined 均跳过该查询参数，传 undefined 运行时等价
      userName: undefined,
      ipAddress: undefined
    });
    // flat 响应：列表数据位于 data.rows，兼容 data 直接为数组的情况
    const rawData: unknown = res?.data?.rows ?? res?.data ?? [];
    userDetailData.value = Array.isArray(rawData) ? rawData : [];
  } catch (error) {
    console.error('加载单IP连接明细失败:', error);
    userDetailData.value = onlineData.value;
  } finally {
    userDetailLoading.value = false;
  }
}

// 加载每分钟连接明细
async function loadMinuteConnectionLogs() {
  userDetailLoading.value = true;
  try {
    const res = await fetchWebSocketLogList({
      pageNum: 1,
      pageSize: 100,
      // service 入参为 string?；axios 对 null/undefined 均跳过该查询参数，传 undefined 运行时等价
      userName: undefined,
      ipAddress: undefined
    });
    // flat 响应：列表数据位于 data.rows，兼容 data 直接为数组的情况
    const rawData: unknown = res?.data?.rows ?? res?.data ?? [];
    userDetailData.value = Array.isArray(rawData) ? rawData : [];
  } catch (error) {
    console.error('加载每分钟连接明细失败:', error);
    userDetailData.value = onlineData.value;
  } finally {
    userDetailLoading.value = false;
  }
}

async function handleKickoutSession(tokenId: string) {
  try {
    await fetchForceLogout(tokenId);
    message.success('强制下线成功');
    loadOnlineUsers();
    userDetailData.value = onlineData.value;
  } catch (error) {
    message.error('强制下线失败');
  }
}

// 在线用户部分
const { hasAuth } = useAuth();
const onlineLoading = ref(false);
const onlineData = ref<any[]>([]);

const onlineColumns: DataTableColumns<any> = [
  { key: 'userId', title: '用户ID', align: 'center', width: 80 },
  { key: 'userName', title: '用户账号', align: 'center', width: 120 },
  {
    key: 'deviceType',
    title: '设备类型',
    align: 'center',
    width: 120,
    render: row => h(DictTag, { size: 'small', value: row.deviceType, dictCode: 'sys_device_type' })
  },
  { key: 'ipaddr', title: '登录IP地址', align: 'center', width: 140 },
  { key: 'loginLocation', title: '登录地点', align: 'center', width: 140 },
  {
    key: 'browser',
    title: '浏览器',
    align: 'center',
    width: 150,
    render: row =>
      h('div', { class: 'flex items-center justify-center gap-2' }, [
        h(SvgIcon, { icon: getBrowserIcon(row.browser) }),
        row.browser
      ])
  },
  {
    key: 'os',
    title: '操作系统',
    align: 'center',
    width: 150,
    render: row => {
      const osName = row.os?.split(' or ')[0] ?? '';
      return h('div', { class: 'flex items-center justify-center gap-2' }, [
        h(SvgIcon, { icon: getOsIcon(osName) }),
        osName
      ]);
    }
  },
  {
    key: 'loginTime',
    title: '登录时间',
    align: 'center',
    width: 180,
    // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
    render: row => formatCellTime(row.loginTime)
  },
  {
    key: 'operate',
    title: '操作',
    align: 'center',
    width: 100,
    render: row => {
      if (!hasAuth('monitor:online:forceLogout')) return null;
      return h(
        NPopconfirm,
        {
          onPositiveClick: () => handleForceLogout(row.tokenId)
        },
        {
          trigger: () => h('button', { class: 'text-red-500 cursor-pointer' }, '强制下线'),
          default: () => '确认要强制下线吗？'
        }
      );
    }
  }
];

async function loadOnlineUsers() {
  onlineLoading.value = true;
  try {
    const res = await fetchGetOnlineUserList({ userName: null, ipaddr: null, params: {} });
    const rawData: unknown = res?.data?.rows ?? res?.data ?? [];
    onlineData.value = Array.isArray(rawData) ? rawData : [];
  } catch (error) {
    console.error('加载在线用户失败:', error);
  } finally {
    onlineLoading.value = false;
  }
}

async function handleForceLogout(tokenId: string) {
  const res = await fetchForceLogout(tokenId);
  if (!res?.error) {
    message.success('强制下线成功');
    loadOnlineUsers();
  }
}

// 连接历史
const connectionHistory = ref<
  Array<{
    timestamp: number;
    imChat: number;
    notification: number;
    proxy: number;
    total: number;
  }>
>([]);

// ECharts 配置工厂
const chartOptionsFactory = (): ECOption => {
  const labels = connectionHistory.value.map(r => {
    const date = new Date(r.timestamp);
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  });

  const imChatData = connectionHistory.value.map(r => r.imChat);
  const notificationData = connectionHistory.value.map(r => r.notification);
  const proxyData = connectionHistory.value.map(r => r.proxy);

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross'
      }
    },
    legend: {
      data: ['IM聊天', '消息通知', '代理连接'],
      top: 0
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '20%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: labels,
      axisLabel: {
        interval: Math.max(0, Math.floor(labels.length / 6) - 1),
        fontSize: 10,
        rotate: 45
      }
    },
    yAxis: {
      type: 'value',
      name: '连接数',
      min: 0
    },
    series: [
      {
        name: 'IM聊天',
        type: 'line',
        smooth: true,
        data: imChatData,
        itemStyle: { color: '#1890ff' },
        areaStyle: { color: 'rgba(24, 144, 255, 0.1)' }
      },
      {
        name: '消息通知',
        type: 'line',
        smooth: true,
        data: notificationData,
        itemStyle: { color: '#52c41a' },
        areaStyle: { color: 'rgba(82, 196, 26, 0.1)' }
      },
      {
        name: '代理连接',
        type: 'line',
        smooth: true,
        data: proxyData,
        itemStyle: { color: '#722ed1' },
        areaStyle: { color: 'rgba(114, 46, 209, 0.1)' }
      }
    ]
  };
};

const { domRef, updateOptions } = useEcharts(chartOptionsFactory, {
  onRender: instance => {
    instance.showLoading({ text: '加载中...', color: '#1890ff' });
  },
  onUpdated: instance => {
    instance.hideLoading();
    chartLoaded.value = true;
  }
});

// 计算属性
const wsConnectionWarning = computed(() => wsStats.value.totalCount > 100);
const imChatWarning = computed(() => wsStats.value.imChatCount > 50);
const notificationWarning = computed(() => wsStats.value.messageNotificationCount > 50);
const proxyWarning = computed(() => wsStats.value.proxyCount > 50);

const connectionStatus = computed(() => {
  if (wsStats.value.totalCount === 0) return 'offline';
  if (wsStats.value.totalCount > 100) return 'critical';
  if (wsStats.value.totalCount > 50) return 'warning';
  return 'normal';
});

const connectionStatusText = computed(() => {
  const statusMap: Record<string, string> = {
    offline: '离线',
    normal: '正常',
    warning: '警告',
    critical: '严重'
  };
  return statusMap[connectionStatus.value];
});

const connectionStatusColor = computed(() => {
  const colorMap: Record<string, string> = {
    offline: '#8c8c8c',
    normal: '#52c41a',
    warning: '#faad14',
    critical: '#f5222d'
  };
  return colorMap[connectionStatus.value];
});

const connectionStatusType = computed((): 'success' | 'warning' | 'error' | 'default' => {
  const typeMap: Record<string, 'success' | 'warning' | 'error' | 'default'> = {
    offline: 'default',
    normal: 'success',
    warning: 'warning',
    critical: 'error'
  };
  return typeMap[connectionStatus.value];
});

async function loadWebSocketStats() {
  loading.value = true;
  try {
    const res = await fetchWebSocketStats();
    if (res) {
      const data = (res as any).data || res;
      // 适配后端 WebSocketStatsVO 格式
      wsStats.value = {
        imChatCount: data.activeConnections || 0,
        messageNotificationCount: data.idleConnections || 0,
        proxyCount: data.maxConnections > 0 ? data.maxConnections - data.activeConnections - data.idleConnections : 0,
        totalCount: data.activeConnections || 0
      };
      // 更新限流配置当前使用量
      currentUsage.value.globalConnections = data.activeConnections || 0;
      currentUsage.value.userConnections = data.currentUserConnections || 0;
      currentUsage.value.ipConnections = data.currentIpConnections || 0;
      currentUsage.value.connectionsPerMinute = data.connectionsPerMinute || 0;
      recordConnectionHistory();
      updateChartOptions();
    }
  } catch (error) {
    console.error('加载WebSocket统计失败:', error);
    useMockData();
  } finally {
    loading.value = false;
  }
}

function updateChartOptions() {
  updateOptions(() => chartOptionsFactory());
}

function useMockData() {
  wsStats.value = {
    imChatCount: Math.floor(Math.random() * 30) + 10,
    messageNotificationCount: Math.floor(Math.random() * 20) + 5,
    proxyCount: Math.floor(Math.random() * 15) + 3,
    totalCount: 0
  };
  wsStats.value.totalCount =
    wsStats.value.imChatCount + wsStats.value.messageNotificationCount + wsStats.value.proxyCount;
  recordConnectionHistory();
  updateChartOptions();
}

function recordConnectionHistory() {
  const record = {
    timestamp: Date.now(),
    imChat: wsStats.value.imChatCount,
    notification: wsStats.value.messageNotificationCount,
    proxy: wsStats.value.proxyCount,
    total: wsStats.value.totalCount
  };
  connectionHistory.value.push(record);

  const oneHourAgo = Date.now() - 60 * 60 * 1000;
  connectionHistory.value = connectionHistory.value.filter(r => r.timestamp > oneHourAgo);
}

async function handleRefresh() {
  await Promise.all([loadWebSocketStats(), loadConfigList()]);
  message.success('已刷新');
}

function handleCleanup() {
  dialog.warning({
    title: '确认清理WebSocket连接',
    content: '将关闭所有WebSocket连接（包括IM聊天、消息通知、代理连接等）。用户需要刷新页面重新连接。是否继续？',
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: async () => {
      cleanupLoading.value = true;
      try {
        const res = await cleanupWebSocketConnections();
        if (res) {
          notification.success({
            title: 'WebSocket连接清理成功',
            content: '所有连接已关闭'
          });
          loadWebSocketStats();
        }
      } catch {
        message.error('清理失败');
      } finally {
        cleanupLoading.value = false;
      }
    }
  });
}

function handleAutoRefreshChange(checked: boolean) {
  autoRefresh.value = checked;
  if (checked) {
    startAutoRefresh();
  } else {
    stopAutoRefresh();
  }
}

function startAutoRefresh() {
  if (!refreshTimer) {
    refreshTimer = window.setInterval(() => {
      loadWebSocketStats();
    }, 30000);
  }
}

function stopAutoRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

// 限流配置部分

// 限流配置状态
const configLoading = ref(false);
const saving = ref(false);
const resetting = ref(false);
const refreshing = ref(false);

// 配置列表
const configList = ref<WebsocketConfig[]>([]);

// 将配置列表转换为Map
const configMap = computed(() => {
  const map = new Map<string, WebsocketConfig>();
  configList.value.forEach(config => {
    map.set(config.configKey, config);
  });
  return map;
});

function getConfig(key: string): WebsocketConfig | undefined {
  return configMap.value.get(key);
}

const editingConfig = reactive<Record<string, boolean>>({});
const editValues = reactive<Record<string, number>>({});

async function loadConfigList() {
  configLoading.value = true;
  try {
    const res = await fetchWebsocketConfigList();
    if (res && (res as any).data) {
      configList.value = (res as any).data;
    } else if (Array.isArray(res)) {
      configList.value = res;
    } else {
      configList.value = [];
    }
  } catch (error) {
    console.error('加载配置失败:', error);
  } finally {
    configLoading.value = false;
  }
}

function startEdit(key: string) {
  const config = getConfig(key);
  if (config) {
    editValues[key] = config.configValue;
    editingConfig[key] = true;
  }
}

function cancelEdit(key: string) {
  editingConfig[key] = false;
  delete editValues[key];
}

async function saveConfig(key: string) {
  const config = getConfig(key);
  if (!config) return;

  const value = editValues[key];
  if (value < (config.minValue || 0) || value > (config.maxValue || 999999)) {
    message.warning(`配置值必须在 ${config.minValue} 到 ${config.maxValue} 之间`);
    return;
  }

  saving.value = true;
  try {
    await fetchUpdateWebsocketConfig({
      id: config.id,
      configKey: config.configKey,
      configValue: value
    });
    message.success('保存成功');
    editingConfig[key] = false;
    delete editValues[key];
    await loadConfigList();
  } catch (error) {
    console.error('保存失败:', error);
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function resetConfig(key: string) {
  const config = getConfig(key);
  if (!config) return;

  resetting.value = true;
  try {
    await fetchResetWebsocketConfig(config.id!);
    message.success('重置成功');
    await loadConfigList();
  } catch (error) {
    console.error('重置失败:', error);
    message.error('重置失败');
  } finally {
    resetting.value = false;
  }
}

function handleResetAll() {
  dialog.warning({
    title: '确认重置所有配置',
    content: '将把所有配置重置为默认值，是否继续？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      resetting.value = true;
      try {
        await fetchResetAllWebsocketConfig();
        message.success('全部重置成功');
        await loadConfigList();
      } catch (error) {
        console.error('重置失败:', error);
        message.error('重置失败');
      } finally {
        resetting.value = false;
      }
    }
  });
}

async function handleRefreshCache() {
  refreshing.value = true;
  try {
    await fetchRefreshWebsocketConfigCache();
    message.success('缓存刷新成功');
  } catch (error) {
    console.error('刷新失败:', error);
    message.error('刷新失败');
  } finally {
    refreshing.value = false;
  }
}

function isDefault(key: string): boolean {
  const config = getConfig(key);
  return config ? config.configValue === config.defaultValue : false;
}

function getEditValue(key: string): number {
  const config = getConfig(key);
  return editValues[key] ?? config?.configValue ?? 0;
}

// 生命周期

onMounted(() => {
  loadWebSocketStats();
  loadConfigList();
  loadOnlineUsers();
  startAutoRefresh();
});

onUnmounted(() => {
  stopAutoRefresh();
});
</script>

<template>
  <div class="websocket-page">
    <!-- Tab切换 -->
    <NTabs v-model:value="activeTab" type="line" animated class="mb-4">
      <!-- 连接监控Tab -->
      <NTabPane name="connection" tab="连接监控">
        <!-- 页面头部 -->
        <NCard class="page-header">
          <NGrid :cols="24" :x-gap="16">
            <NGi :span="12">
              <div class="header-left">
                <h2>WebSocket 连接监控</h2>
                <NSpace align="center" class="ml-6">
                  <span class="text-sm">自动刷新</span>
                  <NSwitch :value="autoRefresh" @update:value="handleAutoRefreshChange" />
                </NSpace>
              </div>
            </NGi>
            <NGi :span="12">
              <div class="header-actions">
                <NSpace>
                  <NButton :loading="loading" size="small" @click="handleRefresh">
                    <template #icon>
                      <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                    </template>
                    刷新
                  </NButton>
                  <NButton type="error" :loading="cleanupLoading" size="small" @click="handleCleanup">
                    <template #icon>
                      <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                    </template>
                    清理连接
                  </NButton>
                </NSpace>
              </div>
            </NGi>
          </NGrid>
        </NCard>

        <!-- 连接概览 -->
        <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="IM聊天连接" :value="wsStats.imChatCount">
                <template #default>
                  <span :style="{ color: imChatWarning ? '#f5222d' : '#3f8600' }">
                    {{ wsStats.imChatCount }}
                  </span>
                </template>
                <template #prefix>
                  <NIcon aria-hidden="true"><ChatbubblesOutline /></NIcon>
                </template>
                <template #suffix>
                  <NTag :type="imChatWarning ? 'error' : 'success'" size="small" class="ml-2">
                    {{ imChatWarning ? '过多' : '正常' }}
                  </NTag>
                </template>
              </NStatistic>
            </NCard>
          </NGi>
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="消息通知连接" :value="wsStats.messageNotificationCount">
                <template #default>
                  <span :style="{ color: notificationWarning ? '#f5222d' : '#3f8600' }">
                    {{ wsStats.messageNotificationCount }}
                  </span>
                </template>
                <template #prefix>
                  <Icon icon="ion:-notifications-outline" aria-hidden="true" />
                </template>
                <template #suffix>
                  <NTag :type="notificationWarning ? 'error' : 'success'" size="small" class="ml-2">
                    {{ notificationWarning ? '过多' : '正常' }}
                  </NTag>
                </template>
              </NStatistic>
            </NCard>
          </NGi>
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="代理连接" :value="wsStats.proxyCount">
                <template #default>
                  <span :style="{ color: proxyWarning ? '#f5222d' : '#3f8600' }">
                    {{ wsStats.proxyCount }}
                  </span>
                </template>
                <template #prefix>
                  <Icon icon="ion:-git-network-outline" aria-hidden="true" />
                </template>
                <template #suffix>
                  <NTag :type="proxyWarning ? 'error' : 'success'" size="small" class="ml-2">
                    {{ proxyWarning ? '过多' : '正常' }}
                  </NTag>
                </template>
              </NStatistic>
            </NCard>
          </NGi>
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="总连接数" :value="wsStats.totalCount">
                <template #default>
                  <span :style="{ color: connectionStatusColor }">
                    {{ wsStats.totalCount }}
                  </span>
                </template>
                <template #prefix>
                  <NIcon aria-hidden="true"><LinkOutline /></NIcon>
                </template>
                <template #suffix>
                  <NTag :type="connectionStatusType" size="small" class="ml-2">
                    {{ connectionStatusText }}
                  </NTag>
                </template>
              </NStatistic>
            </NCard>
          </NGi>
        </NGrid>

        <!-- 连接趋势图 -->
        <NCard title="连接趋势（最近一小时）" class="mb-4">
          <NSpin :show="loading">
            <div
              ref="domRef"
              class="h-350px"
              :class="[{ 'opacity-0': !chartLoaded }]"
              style="transition: opacity 0.3s"
            ></div>
          </NSpin>
        </NCard>

        <!-- 告警提示 -->
        <NAlert v-if="wsConnectionWarning" type="warning" closable class="mb-4">
          <template #header>连接数过多警告</template>
          WebSocket连接数已超过100个，建议立即清理以释放资源。
        </NAlert>
      </NTabPane>

      <!-- 在线用户Tab -->
      <NTabPane name="online" tab="在线用户">
        <NCard :bordered="false" size="small">
          <template #header-extra>
            <NButton size="small" :loading="onlineLoading" @click="loadOnlineUsers">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
          </template>
          <NDataTable
            :columns="onlineColumns"
            :data="onlineData"
            :loading="onlineLoading"
            :row-key="(row: any) => row.tokenId"
            size="small"
            :flex-height="true"
          />
        </NCard>
      </NTabPane>

      <!-- 限流配置Tab -->
      <NTabPane name="rateLimit" tab="限流配置">
        <!-- 限流配置头部 -->
        <NCard class="page-header">
          <NSpace justify="space-between" align="center">
            <div class="header-left">
              <h2>限流配置</h2>
              <p class="header-desc">控制 WebSocket 连接限流策略，修改后实时生效</p>
            </div>
            <NSpace>
              <NButton :loading="configLoading" secondary @click="loadConfigList">
                <template #icon>
                  <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                </template>
                刷新
              </NButton>
              <NButton :loading="refreshing" secondary type="info" @click="handleRefreshCache">
                <template #icon>
                  <Icon icon="ion:-refresh-circle-outline" aria-hidden="true" />
                </template>
                刷新缓存
              </NButton>
              <NButton type="warning" secondary :loading="resetting" @click="handleResetAll">
                <template #icon>
                  <NIcon aria-hidden="true"><RocketOutline /></NIcon>
                </template>
                重置全部
              </NButton>
            </NSpace>
          </NSpace>
        </NCard>

        <!-- 配置说明 -->
        <NAlert type="info" class="mb-4 mt-4">
          <template #header>配置说明</template>
          <ul style="margin: 8px 0 0 0; padding-left: 20px">
            <li>
              <b>全局最大连接数</b>
              ：系统允许的最大 WebSocket 连接总数
            </li>
            <li>
              <b>单用户最大连接数</b>
              ：同一用户最大允许的 WebSocket 连接数
            </li>
            <li>
              <b>单IP最大连接数</b>
              ：同一 IP 地址最大允许的 WebSocket 连接数
            </li>
            <li>
              <b>每分钟最大连接次数</b>
              ：同一用户每分钟最大连接次数（防止频繁重连攻击）
            </li>
          </ul>
        </NAlert>

        <!-- 配置卡片 -->
        <NSpace vertical :size="16" class="config-cards">
          <!-- 全局最大连接数 -->
          <NCard
            class="cursor-pointer transition-colors hover:border-blue-400"
            @click="showUserDetailModal('全局连接明细')"
          >
            <NGrid2 :cols="3" y-gap="16">
              <NGridItem>
                <div class="config-item">
                  <div class="config-label">
                    全局最大连接数
                    <NTag size="small" type="info">可点击查看明细</NTag>
                  </div>
                  <div class="config-code">websocket.max_global_connections</div>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="config-item">
                  <div class="config-label">当前值/默认值</div>
                  <div class="config-value">
                    <NInputNumber
                      v-if="editingConfig['websocket.max_global_connections']"
                      :value="getEditValue('websocket.max_global_connections')"
                      :min="getConfig('websocket.max_global_connections')?.minValue || 0"
                      :max="getConfig('websocket.max_global_connections')?.maxValue || 100000"
                      size="large"
                      style="width: 200px"
                      @update:value="val => (editValues['websocket.max_global_connections'] = val ?? 0)"
                      @click.stop
                    />
                    <span v-else class="value-display">
                      <span class="current-usage">{{ currentUsage.globalConnections }}</span>
                      <span class="usage-separator">/</span>
                      {{ getConfig('websocket.max_global_connections')?.configValue ?? '-' }}
                    </span>
                  </div>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="config-item">
                  <div class="config-label">有效范围 / 默认值</div>
                  <div class="config-range">
                    {{ getConfig('websocket.max_global_connections')?.minValue }} ~
                    {{ getConfig('websocket.max_global_connections')?.maxValue }}
                    <span v-if="isDefault('websocket.max_global_connections')" class="tag-default">默认</span>
                    <span class="default-value">
                      / {{ getConfig('websocket.max_global_connections')?.defaultValue }}
                    </span>
                  </div>
                </div>
              </NGridItem>
            </NGrid2>
            <NDivider />
            <NSpace>
              <template v-if="editingConfig['websocket.max_global_connections']">
                <NButton type="primary" :loading="saving" @click.stop="saveConfig('websocket.max_global_connections')">
                  保存
                </NButton>
                <NButton @click.stop="cancelEdit('websocket.max_global_connections')">取消</NButton>
              </template>
              <template v-else>
                <NButton
                  type="primary"
                  quaternary
                  size="small"
                  @click.stop="startEdit('websocket.max_global_connections')"
                >
                  编辑
                </NButton>
                <NButton
                  size="small"
                  :disabled="isDefault('websocket.max_global_connections')"
                  @click.stop="resetConfig('websocket.max_global_connections')"
                >
                  重置
                </NButton>
              </template>
            </NSpace>
          </NCard>

          <!-- 单用户最大连接数 -->
          <NCard
            class="cursor-pointer transition-colors hover:border-blue-400"
            @click="showUserDetailModal('单用户连接明细')"
          >
            <NGrid2 :cols="3" y-gap="16">
              <NGridItem>
                <div class="config-item">
                  <div class="config-label">
                    单用户最大连接数
                    <NTag size="small" type="info">可点击查看明细</NTag>
                  </div>
                  <div class="config-code">websocket.max_user_connections</div>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="config-item">
                  <div class="config-label">当前值/默认值</div>
                  <div class="config-value">
                    <NInputNumber
                      v-if="editingConfig['websocket.max_user_connections']"
                      :value="getEditValue('websocket.max_user_connections')"
                      :min="getConfig('websocket.max_user_connections')?.minValue || 0"
                      :max="getConfig('websocket.max_user_connections')?.maxValue || 100"
                      size="large"
                      style="width: 200px"
                      @update:value="val => (editValues['websocket.max_user_connections'] = val ?? 0)"
                      @click.stop
                    />
                    <span v-else class="value-display">
                      <span class="current-usage">{{ currentUsage.userConnections }}</span>
                      <span class="usage-separator">/</span>
                      {{ getConfig('websocket.max_user_connections')?.configValue ?? '-' }}
                    </span>
                  </div>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="config-item">
                  <div class="config-label">有效范围 / 默认值</div>
                  <div class="config-range">
                    {{ getConfig('websocket.max_user_connections')?.minValue }} ~
                    {{ getConfig('websocket.max_user_connections')?.maxValue }}
                    <span v-if="isDefault('websocket.max_user_connections')" class="tag-default">默认</span>
                    <span class="default-value">/ {{ getConfig('websocket.max_user_connections')?.defaultValue }}</span>
                  </div>
                </div>
              </NGridItem>
            </NGrid2>
            <NDivider />
            <NSpace>
              <template v-if="editingConfig['websocket.max_user_connections']">
                <NButton type="primary" :loading="saving" @click.stop="saveConfig('websocket.max_user_connections')">
                  保存
                </NButton>
                <NButton @click.stop="cancelEdit('websocket.max_user_connections')">取消</NButton>
              </template>
              <template v-else>
                <NButton
                  type="primary"
                  quaternary
                  size="small"
                  @click.stop="startEdit('websocket.max_user_connections')"
                >
                  编辑
                </NButton>
                <NButton
                  size="small"
                  :disabled="isDefault('websocket.max_user_connections')"
                  @click.stop="resetConfig('websocket.max_user_connections')"
                >
                  重置
                </NButton>
              </template>
            </NSpace>
          </NCard>

          <!-- 单IP最大连接数 -->
          <NCard
            class="cursor-pointer transition-colors hover:border-blue-400"
            @click="showUserDetailModal('单IP连接明细')"
          >
            <NGrid2 :cols="3" y-gap="16">
              <NGridItem>
                <div class="config-item">
                  <div class="config-label">
                    单IP最大连接数
                    <NTag size="small" type="info">可点击查看明细</NTag>
                  </div>
                  <div class="config-code">websocket.max_ip_connections</div>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="config-item">
                  <div class="config-label">当前值/默认值</div>
                  <div class="config-value">
                    <NInputNumber
                      v-if="editingConfig['websocket.max_ip_connections']"
                      :value="getEditValue('websocket.max_ip_connections')"
                      :min="getConfig('websocket.max_ip_connections')?.minValue || 0"
                      :max="getConfig('websocket.max_ip_connections')?.maxValue || 1000"
                      size="large"
                      style="width: 200px"
                      @update:value="val => (editValues['websocket.max_ip_connections'] = val ?? 0)"
                      @click.stop
                    />
                    <span v-else class="value-display">
                      <span class="current-usage">{{ currentUsage.ipConnections }}</span>
                      <span class="usage-separator">/</span>
                      {{ getConfig('websocket.max_ip_connections')?.configValue ?? '-' }}
                    </span>
                  </div>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="config-item">
                  <div class="config-label">有效范围 / 默认值</div>
                  <div class="config-range">
                    {{ getConfig('websocket.max_ip_connections')?.minValue }} ~
                    {{ getConfig('websocket.max_ip_connections')?.maxValue }}
                    <span v-if="isDefault('websocket.max_ip_connections')" class="tag-default">默认</span>
                    <span class="default-value">/ {{ getConfig('websocket.max_ip_connections')?.defaultValue }}</span>
                  </div>
                </div>
              </NGridItem>
            </NGrid2>
            <NDivider />
            <NSpace>
              <template v-if="editingConfig['websocket.max_ip_connections']">
                <NButton type="primary" :loading="saving" @click.stop="saveConfig('websocket.max_ip_connections')">
                  保存
                </NButton>
                <NButton @click.stop="cancelEdit('websocket.max_ip_connections')">取消</NButton>
              </template>
              <template v-else>
                <NButton type="primary" quaternary size="small" @click.stop="startEdit('websocket.max_ip_connections')">
                  编辑
                </NButton>
                <NButton
                  size="small"
                  :disabled="isDefault('websocket.max_ip_connections')"
                  @click.stop="resetConfig('websocket.max_ip_connections')"
                >
                  重置
                </NButton>
              </template>
            </NSpace>
          </NCard>

          <!-- 每分钟最大连接次数 -->
          <NCard
            class="cursor-pointer transition-colors hover:border-blue-400"
            @click="showUserDetailModal('每分钟连接明细')"
          >
            <NGrid2 :cols="3" y-gap="16">
              <NGridItem>
                <div class="config-item">
                  <div class="config-label">
                    每分钟最大连接次数
                    <NTag size="small" type="info">可点击查看明细</NTag>
                  </div>
                  <div class="config-code">websocket.max_connections_per_minute</div>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="config-item">
                  <div class="config-label">当前值/默认值</div>
                  <div class="config-value">
                    <NInputNumber
                      v-if="editingConfig['websocket.max_connections_per_minute']"
                      :value="getEditValue('websocket.max_connections_per_minute')"
                      :min="getConfig('websocket.max_connections_per_minute')?.minValue || 0"
                      :max="getConfig('websocket.max_connections_per_minute')?.maxValue || 1000"
                      size="large"
                      style="width: 200px"
                      @update:value="val => (editValues['websocket.max_connections_per_minute'] = val ?? 0)"
                      @click.stop
                    />
                    <span v-else class="value-display">
                      <span class="current-usage">{{ currentUsage.connectionsPerMinute }}</span>
                      <span class="usage-separator">/</span>
                      {{ getConfig('websocket.max_connections_per_minute')?.configValue ?? '-' }}
                    </span>
                  </div>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="config-item">
                  <div class="config-label">有效范围 / 默认值</div>
                  <div class="config-range">
                    {{ getConfig('websocket.max_connections_per_minute')?.minValue }} ~
                    {{ getConfig('websocket.max_connections_per_minute')?.maxValue }}
                    <span v-if="isDefault('websocket.max_connections_per_minute')" class="tag-default">默认</span>
                    <span class="default-value">
                      / {{ getConfig('websocket.max_connections_per_minute')?.defaultValue }}
                    </span>
                  </div>
                </div>
              </NGridItem>
            </NGrid2>
            <NDivider />
            <NSpace>
              <template v-if="editingConfig['websocket.max_connections_per_minute']">
                <NButton
                  type="primary"
                  :loading="saving"
                  @click.stop="saveConfig('websocket.max_connections_per_minute')"
                >
                  保存
                </NButton>
                <NButton @click.stop="cancelEdit('websocket.max_connections_per_minute')">取消</NButton>
              </template>
              <template v-else>
                <NButton
                  type="primary"
                  quaternary
                  size="small"
                  @click.stop="startEdit('websocket.max_connections_per_minute')"
                >
                  编辑
                </NButton>
                <NButton
                  size="small"
                  :disabled="isDefault('websocket.max_connections_per_minute')"
                  @click.stop="resetConfig('websocket.max_connections_per_minute')"
                >
                  重置
                </NButton>
              </template>
            </NSpace>
          </NCard>
        </NSpace>
      </NTabPane>
    </NTabs>

    <!-- 用户连接明细弹窗 -->
    <NModal
      v-model:show="userDetailModalVisible"
      preset="card"
      :title="userDetailModalTitle"
      style="width: 90%; max-width: 1200px"
      :max-height="700"
    >
      <div class="mb-4 flex items-center justify-between">
        <NInput
          v-model:value="userDetailSearch"
          placeholder="搜索账号、IP地址或浏览器"
          clearable
          style="width: 300px"
        />
        <div class="text-sm text-gray-500">共 {{ filteredUserDetailData.length }} 条连接记录</div>
      </div>
      <NDataTable
        :columns="userDetailColumns"
        :data="filteredUserDetailData"
        :loading="userDetailLoading"
        :pagination="{ pageSize: 20 }"
        :row-key="(row: any) => row.tokenId"
        bordered
        size="small"
        max-height="550"
        scroll-x="1000"
      />
    </NModal>
  </div>
</template>

<style scoped>
.websocket-page {
  padding: 16px;
}

.page-header {
  margin-bottom: 16px;
}

.header-left {
  display: flex;
  align-items: center;
}

.header-left h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.header-desc {
  margin: 4px 0 0 0;
  font-size: 13px;
  color: var(--text-2);
}

.header-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  height: 100%;
}

.mb-4 {
  margin-bottom: 16px;
}

.mt-4 {
  margin-top: 16px;
}

.mt-2 {
  margin-top: 8px;
}

.ml-6 {
  margin-left: 24px;
}

.text-sm {
  font-size: 13px;
}

.text-center {
  text-center: center;
}

/* 限流配置样式 */
.config-cards {
  width: 100%;
}

.config-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.cursor-pointer {
  cursor: pointer;
}

.hover\:border-blue-400:hover {
  border-color: var(--primary-color, #18a058);
}

.config-label {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.config-code {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-2);
  background: var(--hover-bg-color);
  padding: 2px 8px;
  border-radius: 4px;
}

.config-value {
  display: flex;
  align-items: center;
}

.value-display {
  font-size: 24px;
  font-weight: 600;
  color: #18a058;
  display: flex;
  align-items: center;
  gap: 2px;
}

.current-usage {
  color: rgb(var(--primary-color));
  font-weight: 700;
}

.usage-separator {
  color: var(--text-3);
  font-weight: 400;
  margin: 0 2px;
}

.config-range {
  font-size: 13px;
  color: var(--text-3);
  display: flex;
  align-items: center;
  gap: 8px;
}

.tag-default {
  background: #18a058;
  color: #fff;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 11px;
}

.default-value {
  color: var(--text-2);
}
</style>

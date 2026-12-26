<script setup lang="tsx">
/**
 * 用户活动监控页面
 *
 * 功能：
 * 1. Tab 切换：在线用户 / 登录日志 / WebSocket连接监控
 * 2. 在线用户列表：查看当前在线用户，支持强制下线
 * 3. 登录日志：查看用户登录历史，支持解锁、批量删除、清空、导出
 * 4. WebSocket连接监控：实时显示连接数、趋势图、限流配置
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { computed, h, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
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
  NSpin,
  NStatistic,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TabsProps } from 'naive-ui';
import { ChatbubblesOutline, LinkOutline, RefreshOutline, TrashOutline } from '@vicons/ionicons5';
import { fetchForceLogout, fetchGetOnlineUserList } from '@/service/api/monitor/online';
import {
  fetchBatchDeleteLoginInfor,
  fetchCleanLoginInfor,
  fetchGetLoginInforList,
  fetchUnlockLoginInfor
} from '@/service/api/monitor/login-infor';
import { cleanupWebSocketConnections, fetchWebSocketStats } from '@/service/api/monitor/alert';
import {
  type WebsocketConfig,
  fetchRefreshWebsocketConfigCache,
  fetchResetAllWebsocketConfig,
  fetchResetWebsocketConfig,
  fetchUpdateWebsocketConfig,
  fetchWebsocketConfigList
} from '@/service/api/monitor/websocket-config';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { useDownload } from '@/hooks/business/download';
import { type ECOption, useEcharts } from '@/hooks/common/echarts';
import { defaultTransform, useNaivePaginatedTable, useTableOperate } from '@/hooks/common/table';
import { useDict } from '@/hooks/business/dict';
import { getBrowserIcon, getOsIcon } from '@/utils/icon-tag-format';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import ButtonIcon from '@/components/custom/button-icon.vue';
import DictTag from '@/components/custom/dict-tag.vue';
import SvgIcon from '@/components/custom/svg-icon.vue';
import { $t } from '@/locales';
import OnlineSearch from './modules/online-search.vue';
import LoginInforSearch from './modules/login-infor-search.vue';
import LoginInforViewDrawer from './modules/login-infor-view-drawer.vue';

defineOptions({
  name: 'UserActivityPage'
});

const appStore = useAppStore();
const { download } = useDownload();
const { hasAuth } = useAuth();
const message = useMessage();

useDict('sys_common_status');
useDict('sys_device_type');

// Tab 切换
// 20261030-chenweihua-支持「登录日志」菜单直达本项目的第二个页签。
// 菜单管理里「登录日志」「在线用户」是两个独立菜单项，前端把它们做成了同一页面的两个页签，
// 因此用 query 区分落地页签：菜单「链接地址」填 /monitor/monitor/m/online?tab=login 即直达登录日志。
// query 由 router.push(字符串) 解析，不影响路由匹配（匹配的是 path）。
// 判据只认字面量 'login'：缺省、其它值、以及 ?tab=a&tab=b 这种数组形态一律回落到「在线用户」，
// 与改动前的默认行为完全一致。两个页签的表格由 useTable 的 immediate（默认 true）在 setup
// 阶段各自取数，落地哪个页签都已有数据，无需在此额外触发请求。
const route = useRoute();
const activeTab = ref<'online' | 'login'>(route.query.tab === 'login' ? 'login' : 'online');

const tabOptions: TabsProps['type'][] = ['line', 'card', 'bar', 'segment'];

const handleTabChange = (value: string) => {
  activeTab.value = value as 'online' | 'login';
  if (value === 'online') {
    onlineGetData();
  } else {
    loginGetData();
  }
};

// 在线用户部分
const onlineSearchParams = ref<Api.Monitor.OnlineUserSearchParams>({
  userName: null,
  ipaddr: null,
  params: {}
});

const {
  columns: onlineColumns,
  columnChecks: onlineColumnChecks,
  data: onlineData,
  getData: onlineGetData,
  loading: onlineLoading,
  scrollX: onlineScrollX
} = useNaivePaginatedTable({
  api: () => fetchGetOnlineUserList(onlineSearchParams.value),
  transform: response => defaultTransform(response),
  columns: () => [
    {
      key: 'userName',
      title: '用户账号',
      align: 'center',
      minWidth: 120
    },
    {
      key: 'deviceType',
      title: '设备类型',
      align: 'center',
      minWidth: 120,
      render: row => {
        return <DictTag size="small" value={row.deviceType} dict-code="sys_device_type" />;
      }
    },
    {
      key: 'ipaddr',
      title: '登录IP地址',
      align: 'center',
      minWidth: 120
    },
    {
      key: 'loginLocation',
      title: '登录地点',
      align: 'center',
      minWidth: 120
    },
    {
      key: 'browser',
      title: '浏览器',
      align: 'center',
      minWidth: 100,
      render: row => {
        return (
          <div class="flex items-center justify-center gap-2">
            <SvgIcon icon={getBrowserIcon(row.browser)} />
            {row.browser}
          </div>
        );
      }
    },
    {
      key: 'os',
      title: '操作系统',
      align: 'center',
      ellipsis: { tooltip: true },
      minWidth: 120,
      render: row => {
        const osName = row.os?.split(' or ')[0] ?? '';
        return (
          <div class="flex items-center justify-center gap-2">
            <SvgIcon icon={getOsIcon(osName)} />
            {osName}
          </div>
        );
      }
    },
    {
      key: 'loginTime',
      title: '登录时间',
      align: 'center',
      ellipsis: { tooltip: true },
      minWidth: 160,
      // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
      render: row => formatCellTime(row.loginTime)
    },
    {
      key: 'operate',
      title: $t('common.operate'),
      align: 'center',
      width: 100,
      render: row => {
        if (!hasAuth('monitor:online:forceLogout')) return null;
        return (
          <ButtonIcon
            text
            type="error"
            icon="material-symbols:delete-outline"
            class="text-20px"
            tooltipContent="强制下线"
            popconfirmContent="确认要强制下线吗？"
            onPositiveClick={() => handleForceLogout(row.tokenId)}
          />
        );
      }
    }
  ]
});

async function handleForceLogout(tokenId: string | undefined) {
  if (!tokenId) {
    message.warning('无效的会话ID');
    return;
  }
  const { error } = await fetchForceLogout(tokenId);
  if (error) return;
  onlineGetData();
}

// 登录日志部分
const loginError = ref<string | null>(null);
const loginSearchParams = ref<Api.Monitor.LoginInforSearchParams>({
  pageNum: 1,
  pageSize: 10,
  userName: null,
  ipaddr: null,
  status: null,
  params: {}
});

// defaultTransform 返回 PaginationData（data/pageNum/total），无 itemCount 字段
const loginPaginationRef = ref<ReturnType<typeof defaultTransform> | null>(null);

/**
 * 登录日志搜索子组件仅维护 userName/ipaddr/status/loginTime 四个表单字段（status 为字符串），
 * 与接口查询参数 Api.Monitor.LoginInforSearchParams（含分页、params、状态枚举）通过可写计算属性适配。
 */
const loginSearchFormModel = computed<{
  userName?: string;
  ipaddr?: string;
  status?: string;
  loginTime?: string;
}>({
  get: () => ({
    userName: loginSearchParams.value.userName ?? undefined,
    ipaddr: loginSearchParams.value.ipaddr ?? undefined,
    status: loginSearchParams.value.status ?? undefined,
    loginTime: (loginSearchParams.value as { loginTime?: string }).loginTime
  }),
  set: value => {
    loginSearchParams.value = {
      ...loginSearchParams.value,
      ...(value as unknown as Partial<Api.Monitor.LoginInforSearchParams>)
    };
  }
});

const {
  columns: loginColumns,
  columnChecks: loginColumnChecks,
  data: loginData,
  getData: loginGetData,
  getDataByPage: loginGetDataByPage,
  loading: loginLoading,
  mobilePagination: loginMobilePagination,
  scrollX: loginScrollX
} = useNaivePaginatedTable({
  api: async () => {
    const res = await fetchGetLoginInforList(loginSearchParams.value);
    if (res?.error) {
      loginError.value = String((res.error as any)?.message || '获取登录日志失败');
    } else {
      loginError.value = null;
    }
    return res;
  },
  transform: response => {
    const result = defaultTransform(response);
    loginPaginationRef.value = result;
    return result;
  },
  onPaginationParamsChange: params => {
    loginSearchParams.value.pageNum = params.page;
    loginSearchParams.value.pageSize = params.pageSize;
  },
  columns: () => [
    {
      type: 'selection',
      align: 'center',
      width: 48
    },
    {
      key: 'index',
      title: $t('common.index'),
      align: 'center',
      width: 64,
      render: (_, index) => index + 1
    },
    {
      key: 'userName',
      title: '用户账号',
      align: 'center',
      minWidth: 120
    },
    {
      key: 'deviceType',
      title: '设备类型',
      align: 'center',
      minWidth: 100,
      render: row => {
        return <DictTag size="small" value={row.deviceType} dict-code="sys_device_type" />;
      }
    },
    {
      key: 'ipaddr',
      title: '登录IP地址',
      align: 'center',
      minWidth: 120
    },
    {
      key: 'loginLocation',
      title: '登录地点',
      align: 'center',
      minWidth: 120
    },
    {
      key: 'browser',
      title: '浏览器',
      align: 'center',
      minWidth: 100,
      render: row => {
        return (
          <div class="flex items-center justify-center gap-2">
            <SvgIcon icon={getBrowserIcon(row.browser)} />
            {row.browser}
          </div>
        );
      }
    },
    {
      key: 'os',
      title: '操作系统',
      align: 'center',
      ellipsis: { tooltip: true },
      minWidth: 100,
      render: row => {
        const osName = row.os?.split(' or ')[0] ?? '';
        return (
          <div class="flex items-center justify-center gap-2">
            <SvgIcon icon={getOsIcon(osName)} />
            {osName}
          </div>
        );
      }
    },
    {
      key: 'status',
      title: '登录状态',
      align: 'center',
      minWidth: 100,
      render: row => {
        return <DictTag size="small" value={row.status} dictCode="sys_common_status" />;
      }
    },
    {
      key: 'loginTime',
      title: '访问时间',
      align: 'center',
      ellipsis: { tooltip: true },
      minWidth: 160,
      // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
      render: row => formatCellTime(row.loginTime)
    },
    {
      key: 'msg',
      title: '提示消息',
      align: 'center',
      ellipsis: { tooltip: true },
      minWidth: 150
    },
    {
      key: 'operate',
      title: $t('common.operate'),
      align: 'center',
      width: 130,
      render: row => {
        return (
          <div class="flex-center gap-8px">
            <ButtonIcon
              type="primary"
              text
              icon="material-symbols:visibility-outline"
              tooltipContent="详情"
              onClick={() => view(row.infoId!)}
            />
            <NDivider vertical />
            <ButtonIcon
              type="primary"
              text
              icon="material-symbols:lock-open-outline"
              tooltipContent="解锁"
              popconfirmContent={`确认解锁用户 ${row.userName} 吗？`}
              onPositiveClick={() => handleUnlockLoginInfor(row.userName!)}
            />
          </div>
        );
      }
    }
  ]
});

const { drawerVisible, editingData, handleEdit, checkedRowKeys, onBatchDeleted } = useTableOperate(
  loginData,
  'infoId',
  loginGetData
);

async function handleBatchDelete() {
  const { error } = await fetchBatchDeleteLoginInfor(checkedRowKeys.value);
  if (error) return;
  onBatchDeleted();
}

function view(infoId: CommonType.IdType) {
  handleEdit(infoId);
}

async function handleExport() {
  download('/monitor/logininfor/export', loginSearchParams.value, `登录日志记录_${new Date().getTime()}.xlsx`);
}

async function handleCleanLoginInfor() {
  window.$dialog?.error({
    title: '提示',
    content: '是否确认清空所选登录日志数据？',
    positiveText: '确认清空',
    negativeText: '取消',
    onPositiveClick: async () => {
      const { error } = await fetchCleanLoginInfor();
      if (error) return;
      window.$message?.success('清空成功');
      await loginGetData();
    }
  });
}

async function handleUnlockLoginInfor(username: string) {
  const { error } = await fetchUnlockLoginInfor(username);
  if (error) return;
  window.$message?.success('解锁成功');
  await loginGetDataByPage();
}

// 统计数据
const onlineCount = computed(() => onlineData.value?.length || 0);
const loginCount = computed(() => loginPaginationRef.value?.total || loginData.value?.length || 0);

// WebSocket 监控部分
const wsLoading = ref(false);
const wsCleanupLoading = ref(false);
const wsAutoRefresh = ref(true);
const wsChartLoaded = ref(false);
let wsRefreshTimer: number | null = null;

const wsStats = ref({
  imChatCount: 0,
  messageNotificationCount: 0,
  proxyCount: 0,
  totalCount: 0
});

const wsConnectionHistory = ref<
  Array<{
    timestamp: number;
    imChat: number;
    notification: number;
    proxy: number;
    total: number;
  }>
>([]);

const wsChartOptionsFactory = (): ECOption => {
  const labels = wsConnectionHistory.value.map(r => {
    const date = new Date(r.timestamp);
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  });

  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
    legend: { data: ['IM聊天', '消息通知', '代理连接'], top: 0 },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '20%', containLabel: true },
    xAxis: {
      type: 'category',
      data: labels,
      axisLabel: { interval: Math.max(0, Math.floor(labels.length / 6) - 1), fontSize: 10, rotate: 45 }
    },
    yAxis: { type: 'value', name: '连接数', min: 0 },
    series: [
      {
        name: 'IM聊天',
        type: 'line',
        smooth: true,
        data: wsConnectionHistory.value.map(r => r.imChat),
        itemStyle: { color: '#1890ff' }
      },
      {
        name: '消息通知',
        type: 'line',
        smooth: true,
        data: wsConnectionHistory.value.map(r => r.notification),
        itemStyle: { color: '#52c41a' }
      },
      {
        name: '代理连接',
        type: 'line',
        smooth: true,
        data: wsConnectionHistory.value.map(r => r.proxy),
        itemStyle: { color: '#722ed1' }
      }
    ]
  };
};

const { domRef: wsChartRef, updateOptions: wsUpdateChart } = useEcharts(wsChartOptionsFactory);

async function loadWsStats() {
  wsLoading.value = true;
  try {
    const res = await fetchWebSocketStats();
    if (res) {
      const data = (res as any).data || res;
      wsStats.value = {
        imChatCount: data.imChatCount || 0,
        messageNotificationCount: data.messageNotificationCount || 0,
        proxyCount: data.proxyCount || 0,
        totalCount: data.totalCount || 0
      };
    }
    const record = {
      timestamp: Date.now(),
      imChat: wsStats.value.imChatCount,
      notification: wsStats.value.messageNotificationCount,
      proxy: wsStats.value.proxyCount,
      total: wsStats.value.totalCount
    };
    wsConnectionHistory.value.push(record);
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    wsConnectionHistory.value = wsConnectionHistory.value.filter(r => r.timestamp > oneHourAgo);
    wsUpdateChart(() => wsChartOptionsFactory());
    wsChartLoaded.value = true;
  } catch (error) {
    console.error('加载WebSocket统计失败:', error);
  } finally {
    wsLoading.value = false;
  }
}

function handleWsAutoRefreshChange(checked: boolean) {
  wsAutoRefresh.value = checked;
  if (checked) startWsAutoRefresh();
  else stopWsAutoRefresh();
}

function startWsAutoRefresh() {
  if (!wsRefreshTimer) {
    wsRefreshTimer = window.setInterval(() => {
      if (document.hidden) return;
      loadWsStats();
    }, 30000);
  }
}

function stopWsAutoRefresh() {
  if (wsRefreshTimer) {
    clearInterval(wsRefreshTimer);
    wsRefreshTimer = null;
  }
}

function handleWsCleanup() {
  window.$dialog?.warning({
    title: '确认清理WebSocket连接',
    content: '将关闭所有WebSocket连接，用户需要刷新页面重新连接。是否继续？',
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: async () => {
      wsCleanupLoading.value = true;
      try {
        await cleanupWebSocketConnections();
        window.$notification?.success({ title: '清理成功', content: '所有连接已关闭' });
        loadWsStats();
      } catch {
        window.$message?.error('清理失败');
      } finally {
        wsCleanupLoading.value = false;
      }
    }
  });
}

onMounted(() => {
  loadWsStats();
  startWsAutoRefresh();
  // 直接以 ?tab=login 落地时，setup 阶段的首次请求可能早于 token 就绪，页签可见后补拉一次
  if (activeTab.value === 'login') {
    loginGetDataByPage(1);
  }
});

// 支持从其他入口带 query 切换页签
watch(
  () => route.query.tab,
  tab => {
    const next = tab === 'login' ? 'login' : 'online';
    if (next !== activeTab.value) {
      activeTab.value = next;
      if (next === 'login') loginGetDataByPage(1);
      else onlineGetData();
    }
  }
);

onUnmounted(() => {
  stopWsAutoRefresh();
});
</script>

<template>
  <div class="user-activity-page">
    <NCard :bordered="false" size="small">
      <NTabs type="line" :value="activeTab" :tabs-padding="10" @update:value="handleTabChange">
        <NTabPane name="online" tab="在线用户">
          <template #tab>
            <div class="flex items-center gap-2">
              <NIcon aria-hidden="true"><i class="i-carbon-user-multiple" /></NIcon>
              <span>在线用户</span>
              <NTag v-if="onlineCount > 0" size="small" type="success" round>
                {{ onlineCount }}
              </NTag>
            </div>
          </template>

          <!-- 在线用户内容 -->
          <div class="tab-content">
            <OnlineSearch v-model:model="onlineSearchParams" @search="onlineGetData" />

            <NCard :bordered="false" size="small" class="mt-4">
              <template #header-extra>
                <TableHeaderOperation
                  v-model:columns="onlineColumnChecks"
                  :loading="onlineLoading"
                  :show-add="false"
                  :show-delete="false"
                  :show-export="false"
                  @refresh="onlineGetData"
                />
              </template>
              <NDataTable
                :columns="onlineColumns"
                :data="onlineData"
                size="small"
                :flex-height="!appStore.isMobile"
                :scroll-x="onlineScrollX"
                :loading="onlineLoading"
                remote
                :row-key="row => row.tokenId"
              />
            </NCard>
          </div>
        </NTabPane>

        <NTabPane name="login" tab="登录日志">
          <template #tab>
            <div class="flex items-center gap-2">
              <NIcon aria-hidden="true"><i class="i-material-symbols-history" /></NIcon>
              <span>登录日志</span>
              <NTag v-if="loginCount > 0" size="small" type="info" round>
                {{ loginCount }}
              </NTag>
            </div>
          </template>

          <!-- 登录日志内容 -->
          <div class="tab-content">
            <LoginInforSearch v-model:model="loginSearchFormModel" @search="loginGetDataByPage" />

            <NCard :bordered="false" size="small" class="mt-4">
              <template #header-extra>
                <TableHeaderOperation
                  v-model:columns="loginColumnChecks"
                  :disabled-delete="checkedRowKeys.length === 0"
                  :loading="loginLoading"
                  :show-add="false"
                  :show-delete="hasAuth('monitor:logininfor:remove')"
                  :show-export="hasAuth('monitor:logininfor:export')"
                  @delete="handleBatchDelete"
                  @export="handleExport"
                  @refresh="loginGetData"
                >
                  <template #prefix>
                    <NButton
                      v-if="hasAuth('monitor:logininfor:remove')"
                      type="error"
                      ghost
                      size="small"
                      @click="handleCleanLoginInfor"
                    >
                      <template #icon>
                        <NIcon aria-hidden="true"><i class="i-material-symbols-warning-outline-rounded" /></NIcon>
                      </template>
                      清空
                    </NButton>
                  </template>
                </TableHeaderOperation>
              </template>
              <NAlert v-if="loginError" type="warning" class="mb-4" :title="loginError" />
              <NDataTable
                v-model:checked-row-keys="checkedRowKeys"
                :columns="loginColumns"
                :data="loginData"
                size="small"
                :scroll-x="loginScrollX"
                :loading="loginLoading"
                remote
                :row-key="row => row.infoId"
                :pagination="loginMobilePagination"
              />
              <LoginInforViewDrawer v-model:visible="drawerVisible" :row-data="editingData" />
            </NCard>
          </div>
        </NTabPane>

        <!-- WebSocket连接监控Tab -->
        <NTabPane name="websocket" tab="WebSocket连接">
          <template #tab>
            <div class="flex items-center gap-2">
              <NIcon aria-hidden="true"><i class="i-material-symbols-wifi-find" /></NIcon>
              <span>WebSocket连接</span>
              <NTag size="small" :type="wsStats.totalCount > 50 ? 'warning' : 'success'" round>
                {{ wsStats.totalCount }}
              </NTag>
            </div>
          </template>

          <!-- WebSocket连接监控内容 -->
          <div class="tab-content">
            <!-- 连接概览 -->
            <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
              <NGi>
                <NCard size="small" hoverable>
                  <NStatistic label="IM聊天连接" :value="wsStats.imChatCount">
                    <template #prefix>
                      <NIcon aria-hidden="true"><ChatbubblesOutline /></NIcon>
                    </template>
                  </NStatistic>
                </NCard>
              </NGi>
              <NGi>
                <NCard size="small" hoverable>
                  <NStatistic label="消息通知连接" :value="wsStats.messageNotificationCount">
                    <template #prefix>
                      <Icon icon="ion:-notifications-outline" aria-hidden="true" />
                    </template>
                  </NStatistic>
                </NCard>
              </NGi>
              <NGi>
                <NCard size="small" hoverable>
                  <NStatistic label="代理连接" :value="wsStats.proxyCount">
                    <template #prefix>
                      <Icon icon="ion:-git-network-outline" aria-hidden="true" />
                    </template>
                  </NStatistic>
                </NCard>
              </NGi>
              <NGi>
                <NCard size="small" hoverable>
                  <NStatistic label="总连接数" :value="wsStats.totalCount">
                    <template #prefix>
                      <NIcon aria-hidden="true"><LinkOutline /></NIcon>
                    </template>
                    <template #suffix>
                      <NTag size="small" :type="wsStats.totalCount > 50 ? 'warning' : 'success'">
                        {{ wsStats.totalCount > 50 ? '过多' : '正常' }}
                      </NTag>
                    </template>
                  </NStatistic>
                </NCard>
              </NGi>
            </NGrid>

            <!-- 操作栏 -->
            <NCard size="small" class="mb-4">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-4">
                  <span class="text-sm">自动刷新</span>
                  <NSwitch :value="wsAutoRefresh" @update:value="handleWsAutoRefreshChange" />
                </div>
                <NSpace>
                  <NButton size="small" :loading="wsLoading" @click="loadWsStats">
                    <template #icon>
                      <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                    </template>
                    刷新
                  </NButton>
                  <NButton type="error" size="small" :loading="wsCleanupLoading" @click="handleWsCleanup">
                    <template #icon>
                      <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                    </template>
                    清理连接
                  </NButton>
                </NSpace>
              </div>
            </NCard>

            <!-- 连接趋势图 -->
            <NCard title="连接趋势（最近一小时）" size="small">
              <NSpin :show="wsLoading">
                <div
                  ref="wsChartRef"
                  class="h-300px"
                  :class="[{ 'opacity-0': !wsChartLoaded }]"
                  style="transition: opacity 0.3s"
                ></div>
              </NSpin>
            </NCard>

            <!-- 告警提示 -->
            <NAlert v-if="wsStats.totalCount > 100" type="warning" closable class="mt-4">
              <template #header>连接数过多警告</template>
              WebSocket连接数已超过100个，建议立即清理以释放资源。
            </NAlert>
          </div>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.user-activity-page {
  padding: 16px;
}

.tab-content {
  padding-top: 16px;
}

.mt-4 {
  margin-top: 16px;
}

.mb-4 {
  margin-bottom: 16px;
}

.h-300px {
  height: 300px;
}

.text-sm {
  font-size: 13px;
}
</style>

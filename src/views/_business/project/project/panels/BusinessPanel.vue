<script setup lang="ts">
/**
 * 业务流程面板组件
 * j前端参考: ProcessTaskTabs.vue + ProcessTask.vue
 *
 * 功能说明：
 * 1. 待办/已办/我申请的/我抄送的/抄送我的 Tab切换
 * 2. 紧急程度筛选（全部/紧急/一般/超时）
 * 3. 流程统计数据展示（待办总数、已办总数、今日待办、即将到期）
 * 4. 流程实例列表展示（标题、新建人、新建时间、当前步骤、摘要、办理人，用时）
 * 5. 点击查看任务详情
 * 6. 订阅/取消订阅流程动态
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NIcon,
  NPopover,
  NProgress,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  AlertCircleOutline,
  CheckmarkCircleOutline,
  ChevronForwardOutline,
  DocumentTextOutline,
  RefreshOutline,
  TimeOutline
} from '@vicons/ionicons5';
import {
  fetchDoneTasks,
  fetchMyCC,
  fetchPanelData,
  fetchTaskCounts,
  fetchTodoTasks,
  fetchTodoWorkData
} from '@/service/api/workflow';
import type { FlowTask, FlowTaskCount, FlowTaskListResp, TodoWorkCard } from '@/service/api/workflow/types';

const message = useMessage();

const loading = ref(false);
const listLoading = ref(false);

// 当前Tab: 1-待办 2-已办 3-我抄送 4-抄送我的 5-我申请的
const activeTab = ref('1');

// 紧急程度筛选
const activeStatus = ref('all');

// 统计数据
const stats = ref({
  doNum: 0,
  dealNum: 0,
  ccMyNum: 0,
  myCcNum: 0,
  urgencyNum: 0,
  backNum: 0,
  urgeNum: 0,
  timingOutNum: 0,
  timedOutNum: 0,
  // 面板统计数据
  todoTotal: 0,
  doneTotal: 0,
  todayTodo: 0,
  expiringSoon: 0
});

// 列表数据
const tableData = ref<any[]>([]);

// 头像加载错误记录
const avatarErrors = ref<Record<string, boolean>>({});

// 头像基础URL
const avatarBaseUrl = '/api';

// Tab配置
const tabOptions = [
  { label: '待我办理', value: '1', key: 'doNum', color: '#ff685e' },
  { label: '我已办理', value: '2', key: 'dealNum', color: '#05b400' },
  { label: '我申请的', value: '5', key: 'myApplyNum', color: '#1890ff' },
  { label: '我抄送的', value: '3', key: 'myCcNum', color: '#05b400' },
  { label: '抄送我的', value: '4', key: 'ccMyNum', color: '#05b400' }
];

// 状态配置
const statusOptions = [
  { label: '全部', value: 'all', countKey: 'allCounts' as const },
  { label: '紧急', value: 'urgent', countKey: 'urgent' as const },
  { label: '一般', value: 'commonly', countKey: 'commonly' as const },
  { label: '超时', value: 'timeout', countKey: 'timeOut' as const }
];

// 获取当前Tab配置
const currentTabConfig = computed(() => {
  return tabOptions.find(opt => opt.value === activeTab.value) || tabOptions[0];
});

/**
 * 格式化日期
 */
function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  } catch (e) {
    return dateStr;
  }
}

/**
 * 获取头像URL
 */
function getAvatarUrl(photo: string | undefined): string {
  if (!photo) return '/image/touxiang.svg';
  return photo.startsWith('http') ? photo : avatarBaseUrl + photo;
}

/**
 * 获取紧急程度标签类型
 */
function getUrgencyType(urgency?: string): 'error' | 'info' | 'warning' {
  if (urgency === '紧急' || urgency === 'urgent' || urgency === 'very_urgent') return 'error';
  if (urgency === '一般' || urgency === 'general') return 'warning';
  return 'info';
}

/**
 * Tab切换
 */
function handleTabChange(tab: string) {
  activeTab.value = tab;
  activeStatus.value = 'all';
  loadListData();
}

/**
 * 状态筛选切换
 */
function handleStatusChange(status: string) {
  activeStatus.value = status;
  loadListData();
}

/**
 * 加载统计数据
 */
async function loadStats() {
  try {
    // 获取任务统计数量
    const countsRes = await fetchTaskCounts();
    if (countsRes?.data) {
      const data = countsRes.data;
      stats.value = {
        ...stats.value,
        doNum: data.todoCount || 0,
        dealNum: data.doneCount || 0,
        ccMyNum: data.ccMeCount || 0,
        myCcNum: data.ccCount || 0,
        urgencyNum: 0,
        backNum: 0,
        urgeNum: 0,
        timingOutNum: 0,
        timedOutNum: 0
      };
    }

    // 获取面板统计数据
    const panelRes = await fetchPanelData();
    if (panelRes?.data) {
      const data = panelRes.data;
      stats.value = {
        ...stats.value,
        todoTotal: data.todoTotal || 0,
        doneTotal: data.doneTotal || 0,
        todayTodo: data.todayTodo || 0,
        expiringSoon: data.expiringSoon || 0
      };
    }
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

/**
 * 加载列表数据
 */
async function loadListData() {
  listLoading.value = true;

  try {
    const taskType = Number(activeTab.value);

    if (taskType === 1) {
      // 待办
      const res = await fetchTodoTasks();
      if (res?.data) {
        const data = res.data;
        tableData.value = Array.isArray(data) ? data : data.list || [];
      }
    } else if (taskType === 2) {
      // 已办
      const res = await fetchDoneTasks();
      if (res?.data) {
        const data = res.data;
        tableData.value = Array.isArray(data) ? data : data.list || [];
      }
    } else if (taskType === 3 || taskType === 4) {
      // 抄送
      const res = await fetchMyCC({ type: String(taskType) });
      if (res?.data) {
        const data = res.data;
        tableData.value = Array.isArray(data) ? data : data.list || [];
      }
    }
  } catch (error) {
    console.error('加载列表数据失败:', error);
    message.error('加载列表数据失败');
  } finally {
    listLoading.value = false;
  }
}

/**
 * 打开流程详情
 */
function openDetail(row: any) {
  const procId = row.definitionId || row.procId || row.procid;
  const stepId = row.stepId || row.stepid;
  const formId = row.formId || row.formid;
  const frmVer = row.formVersion || row.frmVer || row.frmver;
  const instId = row.instanceId || row.instId || row.instid;
  const taskId = row.id || row.taskId || row.taskid;
  const curStep = row.stepName || row.curStep || row.curstep;
  const readOnly = activeTab.value === '1' ? 'false' : 'true';

  if (procId) {
    const url = `/flow/task/detail?flowId=${procId}&stepId=${stepId}&formId=${formId}&frmVer=${frmVer}&instId=${instId}&taskId=${taskId}&stepName=${curStep}&readOnly=${readOnly}`;
    window.open(url, '_blank');
  }
}

/**
 * 跳转到业务列表
 */
function goToBusiness() {
  const routes: Record<string, string> = {
    '1': '/workflow/task/todo',
    '2': '/workflow/task/done',
    '3': '/workflow/task/mycc',
    '4': '/workflow/task/ccmy',
    '5': '/workflow/task/myapply'
  };
  const route = routes[activeTab.value] || '/workflow/task';
  window.open(route, '_blank');
}

/**
 * 刷新
 */
function handleRefresh() {
  loadStats();
  loadListData();
  message.success('刷新成功');
}

// 表格列配置
const columns: DataTableColumns<any> = [
  {
    title: '标题',
    key: 'title',
    width: 220,
    ellipsis: { tooltip: true },
    render: row => {
      const urgency = row.urgency || '一般';
      const urgencyType = getUrgencyType(urgency);
      const title = row.title || row.name || '';

      return h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
        h(
          NTag,
          {
            size: 'small',
            type: urgencyType,
            style: { marginRight: '8px' }
          },
          { default: () => urgency }
        ),
        h(
          'span',
          {
            style: {
              color: '#0088fe',
              cursor: 'pointer',
              flex: 1,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            },
            onClick: () => openDetail(row)
          },
          title
        )
      ]);
    }
  },
  {
    title: '新建人',
    key: 'starterName',
    width: 130,
    render: row => {
      const avatarSrc = getAvatarUrl(row.starterPhoto || row.userPhoto);
      const taskId = row.id || row.taskId || '';
      const showDefault = !avatarSrc || avatarErrors.value[taskId];
      const userName = row.starterName || row.userName || row.assigneeName || '';

      return h(
        NPopover,
        { trigger: 'hover', placement: 'right' },
        {
          trigger: () =>
            h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
              h('span', { style: { position: 'relative', display: 'inline-block' } }, [
                h('img', {
                  src: showDefault ? '/image/touxiang.svg' : avatarSrc,
                  style: {
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    objectFit: 'cover',
                    verticalAlign: 'middle'
                  },
                  onError: () => {
                    avatarErrors.value[taskId] = true;
                  }
                })
              ]),
              h(
                'span',
                {
                  style: {
                    position: 'relative',
                    top: '1px',
                    maxWidth: '80px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }
                },
                userName
              )
            ]),
          default: () =>
            h('div', { style: { padding: '8px' } }, [
              h('div', { style: { fontWeight: 500 } }, userName),
              h('div', { style: { fontSize: '12px', color: '#666' } }, `用户ID: ${row.starterId || row.userId || ''}`)
            ])
        }
      );
    }
  },
  {
    title: '新建时间',
    key: 'createTime',
    width: 160,
    render: row => {
      const date = row.createTime || row.startTime || row.startDate || row.startdate;
      if (!date) return '-';
      return formatDate(date);
    }
  },
  {
    title: '当前步骤',
    key: 'stepName',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => {
      return row.stepName || row.curStep || row.curstep || '-';
    }
  },
  {
    title: '摘要',
    key: 'abstractInFo',
    ellipsis: { tooltip: true },
    render: row => {
      const text = row.abstractInFo || row.businessKey || '';
      if (!text) return '-';

      let content = text;
      try {
        const arr = JSON.parse(text);
        content = arr.map((item: any) => item.content).join(' ');
      } catch (e) {
        // 解析失败，直接使用原文本
      }

      return h(
        NTooltip,
        { placement: 'topLeft' },
        {
          default: () => content
        },
        h(
          'div',
          {
            style: {
              overflow: 'hidden',
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis',
              maxWidth: '200px'
            }
          },
          content
        )
      );
    }
  },
  {
    title: '办理人',
    key: 'assigneeName',
    width: 100,
    ellipsis: { tooltip: true },
    render: row => {
      const handler = row.assigneeName || row.curHandler || row.curhandler || '-';
      return h(
        NTooltip,
        null,
        {
          default: () => handler
        },
        h(
          'span',
          {
            style: {
              display: 'inline-block',
              maxWidth: '80px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }
          },
          handler
        )
      );
    }
  },
  {
    title: '用时',
    key: 'consumeTime',
    width: 80,
    render: row => {
      const time = row.consumeTime;
      if (!time) return '-';
      return h('span', { style: { color: '#f56c6c' } }, time);
    }
  }
];

onMounted(() => {
  loadStats();
  loadListData();
});
</script>

<template>
  <div class="business-panel">
    <NCard :bordered="false" :body-style="{ paddingBottom: '0' }" style="border-radius: 12px; min-height: 500px">
      <template #header>
        <div class="panel-header">
          <!-- 主Tab: 待办/已办/我申请的/我抄送的/抄送我的 -->
          <NTabs :value="activeTab" type="line" size="medium" @update:value="handleTabChange">
            <NTabPane
              v-for="tab in tabOptions"
              :key="tab.value"
              :name="tab.value"
              :tab="
                () =>
                  h('span', { class: 'tab-label' }, [
                    h(
                      'span',
                      {
                        class: 'tab-text',
                        style: { marginRight: '4px' }
                      },
                      tab.label
                    ),
                    h(NBadge, {
                      value:
                        tab.key === 'doNum'
                          ? stats.doNum
                          : tab.key === 'dealNum'
                            ? stats.dealNum
                            : tab.key === 'ccMyNum'
                              ? stats.ccMyNum
                              : tab.key === 'myCcNum'
                                ? stats.myCcNum
                                : 0,
                      max: 999,
                      type: tab.value === '1' ? 'error' : 'success',
                      offset: [0, 0]
                    })
                  ])
              "
            />
          </NTabs>

          <!-- 操作按钮 -->
          <div class="header-actions">
            <NButton text type="primary" @click="goToBusiness">
              更多
              <template #icon>
                <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>
        </div>
      </template>

      <!-- 状态筛选Tab -->
      <div class="status-tabs-wrapper">
        <div class="status-tabs">
          <div
            v-for="status in statusOptions"
            :key="status.value"
            class="status-tab"
            :class="[{ active: activeStatus === status.value }]"
            role="button"
            tabindex="0"
            @click="handleStatusChange(status.value)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NBadge
              :value="
                status.value === 'all'
                  ? tableData.length
                  : status.value === 'urgent'
                    ? stats.urgencyNum
                    : status.value === 'timeout'
                      ? stats.timedOutNum
                      : 0
              "
              :type="status.value === 'urgent' ? 'error' : status.value === 'timeout' ? 'warning' : 'default'"
              :max="999"
              :offset="[5, 0]"
            />
            <span class="status-text">{{ status.label }}</span>
          </div>
        </div>
      </div>

      <!-- 统计数据概览 -->
      <div class="stats-overview">
        <div
          class="stats-card"
          role="button"
          tabindex="0"
          @click="goToBusiness"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="stats-icon todo">
            <NIcon :component="DocumentTextOutline" :size="20" aria-hidden="true" />
          </div>
          <div class="stats-info">
            <div class="stats-value">{{ stats.todoTotal || stats.doNum }}</div>
            <div class="stats-label">待办总数</div>
          </div>
        </div>

        <div
          class="stats-card"
          role="button"
          tabindex="0"
          @click="handleTabChange('2')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="stats-icon done">
            <NIcon :component="CheckmarkCircleOutline" :size="20" aria-hidden="true" />
          </div>
          <div class="stats-info">
            <div class="stats-value">{{ stats.doneTotal || stats.dealNum }}</div>
            <div class="stats-label">已办总数</div>
          </div>
        </div>

        <div class="stats-card">
          <div class="stats-icon today">
            <NIcon :component="TimeOutline" :size="20" aria-hidden="true" />
          </div>
          <div class="stats-info">
            <div class="stats-value">{{ stats.todayTodo || stats.timingOutNum }}</div>
            <div class="stats-label">即将到期</div>
          </div>
        </div>

        <div class="stats-card">
          <div class="stats-icon urgent">
            <NIcon :component="AlertCircleOutline" :size="20" aria-hidden="true" />
          </div>
          <div class="stats-info">
            <div class="stats-value">{{ stats.timedOutNum }}</div>
            <div class="stats-label">已超时</div>
          </div>
        </div>
      </div>

      <!-- 列表数据 -->
      <NSpin :show="listLoading">
        <div class="table-container">
          <NEmpty v-if="!listLoading && tableData.length === 0" description="暂无数据" />
          <NDataTable
            v-else
            :columns="columns"
            :data="tableData"
            :pagination="false"
            :bordered="false"
            size="small"
            :row-key="(row: any) => row.id || row.taskId || row.taskid || Math.random().toString()"
            :hoverable="true"
          />
        </div>
      </NSpin>

      <!-- 刷新按钮 -->
      <div class="refresh-btn">
        <NButton quaternary circle size="small" @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
        </NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.business-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  position: relative;
}

.tab-label {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
}

.tab-text {
  margin-right: 4px;
}

.status-tabs-wrapper {
  padding: 0 16px 12px;
}

.status-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.status-tab {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  border-radius: 16px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  background: var(--hover-bg-color);
  font-size: 13px;
}

.status-tab:hover {
  background: var(--hover-bg-color);
}

.status-tab.active {
  background: rgb(var(--primary-color));
  color: #fff;
}

.status-text {
  font-size: 13px;
}

.header-actions {
  position: absolute;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
}

.stats-overview {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  padding: 16px;
  background: var(--hover-bg-color);
  margin: 0 16px 16px;
  border-radius: 8px;
}

.stats-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.stats-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  transform: translateY(-1px);
}

.stats-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.stats-icon.todo {
  background: linear-gradient(135deg, #ff9a44, #ff6b35);
}

.stats-icon.done {
  background: linear-gradient(135deg, #00c4b4, #00a060);
}

.stats-icon.today {
  background: linear-gradient(135deg, #6c5ce7, #a29bfe);
}

.stats-icon.urgent {
  background: linear-gradient(135deg, #f56c6c, #f78966);
}

.stats-info {
  flex: 1;
}

.stats-value {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-1);
  line-height: 1.2;
}

.stats-label {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 2px;
}

.table-container {
  padding: 0 16px 16px;
}

.refresh-btn {
  position: absolute;
  right: 16px;
  bottom: 16px;
}

:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-tabs) {
  padding-left: 0;
}

:deep(.n-tabs-tab) {
  padding: 8px 16px;
}

:deep(.n-data-table) {
  font-size: 13px;
}

:deep(.n-data-table-th) {
  background: var(--hover-bg-color) !important;
  font-weight: 500;
}

:deep(.n-data-table-td) {
  padding: 12px 16px !important;
}

:deep(.n-data-table-tr:hover) {
  background: var(--hover-bg-color);
}

:deep(.n-badge-sup) {
  font-size: 11px;
  min-width: 18px;
  height: 18px;
  line-height: 18px;
}

@media (max-width: 768px) {
  .stats-overview {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>

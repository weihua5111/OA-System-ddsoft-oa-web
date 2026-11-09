<script setup lang="ts">
/**
 * 20260804-重构：消息通知中心（/notification/notification）
 *
 * 重构要点：
 * 1. Tab 角标（unread / carbonCopy / flowTodo / system / workflow / meeting / task）
 *    全部由父组件主动 fetch 各 tab 的未读数；不再依赖懒加载子组件 emit。
 * 2. 三个独立子 Tab（CarbonCopyTab / FlowTodoTab / SystemMessageTab）共享 MessageListPanel，
 *    切换时只显示一个 Tab 内容，避免"两个列表重叠"。
 * 3. 主列表（all / unread / read / workflow / meeting / task）也用 MessageListPanel 渲染。
 * 4. 右上角"个性化设置"按钮保留入口；日期/关键字/模块筛选保留。
 * 5. 全部已读 / 删除 / 标记已读逻辑通过 MessageListPanel 事件统一处理。
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import type { NDateRange } from 'naive-ui';
import { useI18n } from 'vue-i18n';
import {
  type MessageQuery,
  type SysMessage,
  fetchMessageList,
  fetchMessageStatistics,
  markMessageAsRead
} from '@/service/api/notification';
import { useMessageList } from '@/composables/use-message-list';
import { $t } from '@/locales';
import CarbonCopyTab from './components/CarbonCopyTab.vue';
import FlowTodoTab from './components/FlowTodoTab.vue';
import SystemMessageTab from './components/SystemMessageTab.vue';
import MessageListPanel from './components/MessageListPanel.vue';
import PersonalizationSettings from './components/PersonalizationSettings.vue';
import CalendarIntegration from './components/CalendarIntegration.vue';
import TaskIntegration from './components/TaskIntegration.vue';

defineOptions({ name: 'NotificationCenter' });

const { t } = useI18n();

/** Tab 配置（含后端过滤参数） */
interface TabConfig {
  key: string;
  label: string;
  /** 后端 readFlag 过滤参数（all/read 不需要） */
  readFlag?: '0' | '1';
  /** 后端 moduleCode 过滤参数 */
  moduleCode?: string;
  /** 后端 functionCode 过滤参数 */
  functionCode?: string;
  /** 是否为独立子 Tab（由子组件渲染，不走主列表） */
  standalone?: boolean;
}

/**
 * 20260804-简化：只保留 5 个 tab
 *   全部 / 未读 / 已读 → 主列表（MessageListPanel）统一渲染
 *   抄送 / 业务待办 → 子组件独立渲染
 * 删除：系统 / 流程（用户确认多余）
 */
const messageTabs: TabConfig[] = [
  { key: 'all', label: t('page.notification.tabAll') },
  { key: 'unread', label: t('page.notification.tabUnread'), readFlag: '0' },
  { key: 'read', label: t('page.notification.tabRead'), readFlag: '1' },
  { key: 'carbonCopy', label: t('page.notification.carbonCopy'), functionCode: '204', standalone: true },
  { key: 'flowTodo', label: t('page.notification.flowTodo'), moduleCode: '01', functionCode: '201', standalone: true }
];

/** 当前激活的 Tab */
const activeTab = ref('all');

/** 搜索关键词 */
const searchKeyword = ref('');

/** 日期范围 */
const dateRange = ref<NDateRange | null>(null);

/** 各 tab 未读数（角标用）—— 5 个 tab */
const tabUnreadCount = reactive<Record<string, number>>({
  all: 0,
  unread: 0,
  read: 0,
  carbonCopy: 0,
  flowTodo: 0
});

/** 个性化设置弹窗 */
const showSettingsModal = ref(false);

/** 日程/任务集成 */
const calendarRef = ref<InstanceType<typeof CalendarIntegration> | null>(null);
const taskRef = ref<InstanceType<typeof TaskIntegration> | null>(null);

/** 子组件引用（用于刷新） */
const carbonCopyTabRef = ref<InstanceType<typeof CarbonCopyTab> | null>(null);
const flowTodoTabRef = ref<InstanceType<typeof FlowTodoTab> | null>(null);

/** 当前 tab 是否需要显示主列表（all/unread/read 由主列表统一处理） */
const showMainList = computed(() => {
  const tab = messageTabs.find(t => t.key === activeTab.value);
  return tab ? !tab.standalone : true;
});

/** 主列表 composable */
const mainList = useMessageList({
  defaultReadFlag: '',
  pageSize: 10,
  buildParams: () => {
    const tab = messageTabs.find(t => t.key === activeTab.value);
    const params: MessageQuery = {};
    if (tab?.readFlag) {
      params.readFlag = tab.readFlag;
    }
    if (searchKeyword.value) {
      params.content = searchKeyword.value;
    }
    if (dateRange.value) {
      params.beginCreateDate = new Date(dateRange.value[0]).toISOString();
      params.endCreateDate = new Date(dateRange.value[1]).toISOString();
    }
    return params;
  }
});

/**
 * 主动 fetch 各 tab 的未读数（解决"未点击 tab 时角标不显示"问题）。
 * 通过 fetchMessageList({ readFlag: '0', pageSize: 1 }) 取 totalCount。
 *
 * 角标规则：
 *   all     = 总未读数（来自 fetchMessageStatistics）
 *   unread  = 同总未读数
 *   read    = 无角标
 *   carbonCopy / flowTodo = 独立 fetch
 */
async function refreshTabUnreadCounts() {
  const tasks = messageTabs
    .filter(tab => tab.standalone)
    .map(async tab => {
      try {
        const params: MessageQuery = {
          readFlag: '0',
          pageNo: 1,
          pageSize: 1
        };
        if (tab.moduleCode) params.moduleCode = tab.moduleCode;
        if (tab.functionCode) params.functionCode = tab.functionCode;
        const { data, error } = await fetchMessageList(params);
        if (!error && data) {
          tabUnreadCount[tab.key] = Number(data.totalCount || 0);
        }
      } catch {
        // 静默失败
      }
    });
  await Promise.allSettled(tasks);
}

/** 刷新总未读数（设置 all + unread 角标） */
async function refreshTotalUnread() {
  try {
    const { data, error } = await fetchMessageStatistics();
    if (!error && data) {
      const total = Number(data.totalCount || 0);
      tabUnreadCount.unread = total;
      tabUnreadCount.all = total;
    }
  } catch {
    // 静默失败
  }
}

/** Tab 切换 */
function handleTabChange(tabKey: string) {
  if (activeTab.value === tabKey) return;
  activeTab.value = tabKey;
  if (showMainList.value) {
    mainList.handleReadFlagChange('');
  }
}

/** 搜索 */
function handleSearch() {
  mainList.handleReadFlagChange(mainList.readFlag.value);
}

/** 重置搜索 */
function handleReset() {
  searchKeyword.value = '';
  dateRange.value = null;
  mainList.handleReadFlagChange(mainList.readFlag.value);
}

/** 主列表删除（暂未实现，提示） */
function handleDeleteSelected() {
  window.$message?.warning($t('page.notification.deleteNotSupported'));
}

function handleDeleteOne(_message: SysMessage) {
  window.$message?.warning($t('page.notification.deleteNotSupported'));
}

/** 标记全部已读（主列表） */
async function handleMarkAllReadMain() {
  await mainList.handleMarkAllRead();
  await refreshTabUnreadCounts();
  await refreshTotalUnread();
}

/** 标记选中已读（主列表） */
async function handleMarkSelectedReadMain() {
  await mainList.handleMarkSelectedRead();
  await refreshTabUnreadCounts();
  await refreshTotalUnread();
}

/** 子组件视图详情 */
function handleSubViewDetails(message: SysMessage) {
  if (message.isRiCheng === 'true') {
    const id = message.contentUrl?.substring(message.contentUrl.indexOf('=') + 1);
    if (id) calendarRef.value?.show(id);
  } else if (message.contentUrl) {
    // 20261109-chenweihua：点消息用新浏览器窗口打开详情页，并把这条标为已读。
    window.open(message.contentUrl, '_blank');
    markViewedRead(message);
  }
}

/** 主列表视图详情 */
function handleMainViewDetails(message: SysMessage) {
  if (message.isRiCheng === 'true') {
    const id = message.contentUrl?.substring(message.contentUrl.indexOf('=') + 1);
    if (id) calendarRef.value?.show(id);
  } else if (message.contentUrl) {
    // 20261109-chenweihua：点消息用新浏览器窗口打开详情页，并把这条标为已读。
    window.open(message.contentUrl, '_blank');
    markViewedRead(message);
  }
}

/**
 * 20261109-chenweihua：查看详情后标已读并刷新未读数。
 * <p>
 * 之前点消息只跳转不标已读，用户看完再回来看还是「未读」，
 * 铃铛角标也一直挂着。标已读失败不打扰用户（silent）。
 */
async function markViewedRead(message: SysMessage) {
  if (!message.id || message.readFlag === '1') return;
  try {
    await markMessageAsRead(Number(message.id), true);
    message.readFlag = '1';
    await refreshTabUnreadCounts();
    await refreshTotalUnread();
  } catch {
    // 静默失败
  }
}

/** 个性化设置 */
function handleOpenSettings() {
  showSettingsModal.value = true;
}

function handleSettingsSaved() {
  refreshTotalUnread();
  refreshTabUnreadCounts();
  if (showMainList.value) mainList.fetch();
}

/** 子 Tab 未读数变化（来自 emit） */
function handleCarbonCopyCount(count: number) {
  tabUnreadCount.carbonCopy = count;
}

function handleFlowTodoCount(count: number) {
  tabUnreadCount.flowTodo = count;
}

/** 编辑任务 */
function handleEditTask(data: any) {
  taskRef.value?.showModal(data);
}

/** 子 Tab 标记已读后刷新主未读统计 */
async function handleSubUpdate() {
  await refreshTabUnreadCounts();
  await refreshTotalUnread();
}

/** watch activeTab：切换 tab 时刷新对应数据 */
watch(activeTab, async (val, oldVal) => {
  if (val === oldVal) return;
  if (showMainList.value) {
    mainList.reset();
    await mainList.fetch();
  }
  // 切换到子 tab 时主动刷新对应未读数（即使子组件未挂载也保证角标正确）
  if (['carbonCopy', 'flowTodo'].includes(val)) {
    await refreshTabUnreadCounts();
  }
});

onMounted(async () => {
  await Promise.all([refreshTotalUnread(), refreshTabUnreadCounts()]);
  if (showMainList.value) {
    await mainList.fetch();
  }
});
</script>

<template>
  <div class="notification-center">
    <NCard :bordered="false" size="small">
      <template #header>
        <div class="card-header">
          <span class="title">{{ t('page.notification.title') }}</span>
          <div class="header-actions">
            <NInput
              v-model:value="searchKeyword"
              :placeholder="t('page.notification.searchPlaceholder')"
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
            />
            <NDatePicker
              v-model:value="dateRange"
              type="daterange"
              clearable
              :placeholder="t('page.notification.selectDateRange')"
              style="width: 280px"
              @update:value="handleSearch"
            />
            <NButton type="primary" @click="handleSearch">
              <template #icon>
                <SvgIcon icon="mdi:magnify" />
              </template>
              {{ t('page.notification.search') }}
            </NButton>
            <NButton @click="handleReset">
              <template #icon>
                <SvgIcon icon="mdi:refresh" />
              </template>
              {{ t('page.notification.refresh') }}
            </NButton>
            <NTooltip>
              <template #trigger>
                <NButton quaternary circle :aria-label="$t('common.ariaLabel.settings')" @click="handleOpenSettings">
                  <template #icon>
                    <SvgIcon icon="mdi:cog-outline" />
                  </template>
                </NButton>
              </template>
              {{ t('page.notification.personalizationSettings') }}
            </NTooltip>
          </div>
        </div>
      </template>

      <!-- Tab -->
      <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
        <NTab v-for="tab in messageTabs" :key="tab.key" :name="tab.key">
          <div class="tab-label">
            <span>{{ tab.label }}</span>
            <NBadge
              v-if="tabUnreadCount[tab.key] > 0"
              :value="String(tabUnreadCount[tab.key])"
              :max="99"
              type="warning"
              class="tab-badge"
            />
          </div>
        </NTab>
      </NTabs>

      <!-- 独立 Tab 内容（carbonCopy / flowTodo） -->
      <template v-if="activeTab === 'carbonCopy'">
        <CarbonCopyTab
          ref="carbonCopyTabRef"
          @unread-count-change="handleCarbonCopyCount"
          @view-details="handleSubViewDetails"
        />
      </template>
      <template v-else-if="activeTab === 'flowTodo'">
        <FlowTodoTab
          ref="flowTodoTabRef"
          @unread-count-change="handleFlowTodoCount"
          @view-details="handleSubViewDetails"
        />
      </template>

      <!-- 统一消息型 Tab（all / unread / read） -->
      <MessageListPanel
        v-if="showMainList"
        :message-list="mainList.messageList.value"
        :loading="mainList.loading.value"
        :total-count="mainList.totalCount.value"
        :page="mainList.pagination.page"
        :page-size="mainList.pagination.pageSize"
        :checked-messages="mainList.checkedMessages.value"
        :is-all-selected="mainList.isAllSelected.value"
        :is-indeterminate="mainList.isIndeterminate.value"
        :empty-text="t('page.notification.noData')"
        @update:page="mainList.handlePageChange"
        @update:page-size="mainList.handlePageSizeChange"
        @check="mainList.handleCheck"
        @select-all="mainList.handleSelectAll"
        @mark-selected-read="handleMarkSelectedReadMain"
        @mark-all-read="handleMarkAllReadMain"
        @delete-selected="handleDeleteSelected"
        @delete-one="handleDeleteOne"
        @mark-one="mainList.handleMarkOne"
        @view-details="handleMainViewDetails"
        @refresh="mainList.fetch"
      />
    </NCard>

    <PersonalizationSettings
      :visible="showSettingsModal"
      @update:visible="showSettingsModal = $event"
      @saved="handleSettingsSaved"
    />

    <CalendarIntegration ref="calendarRef" @edit="handleEditTask" />
    <TaskIntegration ref="taskRef" @update="handleSubUpdate" />
  </div>
</template>

<style scoped lang="scss">
.notification-center {
  padding: 16px;
  min-height: calc(100vh - 120px);

  .card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;

    .title {
      font-size: 18px;
      font-weight: 600;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;

      .n-button {
        flex-shrink: 0;
      }
    }
  }

  .tab-label {
    display: flex;
    align-items: center;
    gap: 6px;

    .tab-badge {
      margin-left: 4px;
      // 20260804-bug-fix：NaiveUI NBadge 在多位数字时会插入 RTL/LTR 控制字符，
      // 导致 DOM 复制/查看时显示成 "1 1 1" 这种带空格的"虚假数字"。
      unicode-bidi: plaintext;
    }
  }
}
</style>

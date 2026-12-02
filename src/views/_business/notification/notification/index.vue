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
 * 4. 右上角"个性化设置"按钮保留入口；关键字筛选保留（20261110：去掉日期范围筛选与页面标题）。
 * 5. 全部已读 / 删除 / 标记已读逻辑通过 MessageListPanel 事件统一处理。
 */
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  type MessageQuery,
  type SysMessage,
  fetchMessageList,
  fetchMessageStatistics,
  markMessageAsRead
} from '@/service/api/notification';
import { useMessageList } from '@/composables/use-message-list';
// 20261121-chenweihua：任意入口已读（本页/铃铛/IM 助手会话/其他标签页）→ 角标实时递减
import { emitNoticeRead, onNoticeRead } from '@/utils/notice-read-sync';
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
  mainList.handleReadFlagChange(mainList.readFlag.value);
}

/** 主列表删除（暂未实现，提示） */
function handleDeleteSelected() {
  window.$message?.warning($t('page.notification.deleteNotSupported'));
}

function handleDeleteOne(_message: SysMessage) {
  window.$message?.warning($t('page.notification.deleteNotSupported'));
}

/** 子组件视图详情 */
function handleSubViewDetails(message: SysMessage) {
  if (message.isRiCheng === 'true') {
    const id = message.contentUrl?.substring(message.contentUrl.indexOf('=') + 1);
    if (id) calendarRef.value?.show(id);
  } else if (message.contentUrl) {
    // 20261109-chenweihua：点消息用新浏览器窗口打开详情页（同步先开，避免被浏览器弹窗拦截）。
    window.open(message.contentUrl, '_blank');
  }
  // 20261121-chenweihua：标已读移到分支外——历史消息 contentUrl 可能为空无法跳转，
  // 但点击仍应标已读并递减角标，否则旧消息永远挂着未读。
  markViewedRead(message);
}

/** 主列表视图详情 */
function handleMainViewDetails(message: SysMessage) {
  if (message.isRiCheng === 'true') {
    const id = message.contentUrl?.substring(message.contentUrl.indexOf('=') + 1);
    if (id) calendarRef.value?.show(id);
  } else if (message.contentUrl) {
    // 20261109-chenweihua：点消息用新浏览器窗口打开详情页（同步先开，避免被浏览器弹窗拦截）。
    window.open(message.contentUrl, '_blank');
  }
  // 20261121-chenweihua：标已读移到分支外——历史消息 contentUrl 可能为空无法跳转，
  // 但点击仍应标已读并递减角标，否则旧消息永远挂着未读。
  markViewedRead(message);
}

/**
 * 20261109-chenweihua：查看详情后标已读并刷新未读数。
 *
 * 20261202-chenweihua：修 bug —— 之前没检查 markMessageAsRead 返回值，
 * 不管后端有没有真正标记成功都 emitNoticeRead 刷新角标，
 * 结果 findUnReadCount 拿到后端旧值又把 tab 角标覆盖回 33，
 * 看起来就是「点了消息角标不变，刷新后还原」。
 *
 * createFlatRequest 返回值约定：
 *   - HTTP 错误（非 2xx）→ undefined
 *   - 业务错误（HTTP 200 + code ≠ 成功）→ { data, error }
 *   - 全部成功 → { data, error: undefined }
 */
async function markViewedRead(message: SysMessage) {
  if (!message.id || message.readFlag === '1') return;
  try {
    const result = await markMessageAsRead(Number(message.id), true);
    // 不是有效成功 → HTTP 错误 undefined / 业务错误 { error } → 静默跳过
    if (!result || result.error) return;
    message.readFlag = '1';
    // 广播已读，本页角标由统一监听器刷新，其他标签页同步递减
    emitNoticeRead();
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

/**
 * 20261121-chenweihua：已读广播监听器解绑函数。
 * 任意入口（本页列表、顶栏铃铛下拉、IM 助手会话、其他浏览器标签页的通知页）
 * 标已读成功后都会广播；这里统一从后端刷新角标（后端已提交为准，零漂移）。
 * composable 的已读方法只广播不刷新，避免同一页出现双份刷新请求。
 */
let offNoticeRead: (() => void) | null = null;

onMounted(async () => {
  offNoticeRead = onNoticeRead(() => {
    refreshTotalUnread();
    refreshTabUnreadCounts();
  });
  await Promise.all([refreshTotalUnread(), refreshTabUnreadCounts()]);
  if (showMainList.value) {
    await mainList.fetch();
  }
});

onUnmounted(() => {
  offNoticeRead?.();
});
</script>

<template>
  <div class="notification-center">
    <NCard class="ntf-card" :bordered="false" size="small">
      <!-- 顶部工具栏：Tab + 操作栏 + 搜索/设置按钮 同一行（20261202-chenweihua：操作栏从 MessageListPanel 内提到此处，避免换行） -->
      <div class="toolbar-row">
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

        <!--
 20261202-chenweihua：操作栏提到与 tabs 同一行。
             复选框/选中操作只对主列表 tab 有意义；全部已读对所有 tab 都可用（后端接口是全局标记） 
-->
        <div class="tab-action-bar">
          <template v-if="showMainList">
            <NCheckbox
              :checked="mainList.isAllSelected.value"
              :indeterminate="mainList.isIndeterminate.value"
              @update:checked="mainList.handleSelectAll"
            />
            <NButton
              text
              :disabled="mainList.checkedMessages.value.length === 0"
              @click="mainList.handleMarkSelectedRead"
            >
              <template #icon>
                <SvgIcon icon="mdi:email-check-outline" />
              </template>
              {{ $t('page.notification.markAsRead') }}
            </NButton>
          </template>
          <NButton text :disabled="mainList.totalCount.value === 0" @click="mainList.handleMarkAllRead">
            <template #icon>
              <SvgIcon icon="mdi:email-open-outline" />
            </template>
            {{ $t('page.notification.markAllRead') }}
          </NButton>
          <template v-if="showMainList">
            <NButton
              text
              type="error"
              :disabled="mainList.checkedMessages.value.length === 0"
              @click="handleDeleteSelected"
            >
              <template #icon>
                <SvgIcon icon="mdi:delete-outline" />
              </template>
              {{ $t('page.notification.delete') }}
            </NButton>
          </template>
        </div>

        <div class="header-actions">
          <NInput
            v-model:value="searchKeyword"
            :placeholder="t('page.notification.searchPlaceholder')"
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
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

      <!-- 独立 Tab 内容（carbonCopy / flowTodo）—— 它们各自用 MessageListPanel 默认的内部 action-bar -->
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

      <!-- 统一消息型 Tab（all / unread / read）—— 操作栏已提到 toolbar-row，隐藏内部 action-bar 避免重复 -->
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
        :show-action-bar="false"
        :empty-text="t('page.notification.noData')"
        @update:page="mainList.handlePageChange"
        @update:page-size="mainList.handlePageSizeChange"
        @check="mainList.handleCheck"
        @select-all="mainList.handleSelectAll"
        @mark-selected-read="mainList.handleMarkSelectedRead"
        @mark-all-read="mainList.handleMarkAllRead"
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
/*
 * 20261202-chenweihua：flex 链路通了才能让 NScrollbar 内部滚动、列表少时不撑高。
 * 整条链：notification-center(height) → ntf-card(flex:1) → NCard.content(flex:1) → MessageListPanel(flex:1) → list-scroll(flex:1)
 * 每层都要 min-height:0，不然 flex 收缩时被内容最小高度撑出外层滚动条。
 */
.notification-center {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 120px);
  min-height: 400px;

  .ntf-card {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;

    /* NCard 的 content 区域默认是块级，改成 flex column 让子元素能撑满 */
    :deep(.n-card__content) {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }
  }

  /* 顶部工具栏：Tab + 操作栏 + 搜索/设置按钮，同一行垂直居中 */
  .toolbar-row {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    flex-wrap: nowrap;
    gap: 12px;
    margin-bottom: 12px;

    > :deep(.n-tabs) {
      flex: 0 0 auto;
      min-width: 0;
    }
  }

  /* 20261202-chenweihua：操作栏（复选框 + 批量操作按钮）—— 紧跟在 tabs 右侧 */
  .tab-action-bar {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 4px;
    padding-left: 12px;
    border-left: 1px solid var(--border-color);
  }

  .header-actions {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    /* 靠右对齐 */
    margin-left: auto;

    .n-button {
      flex-shrink: 0;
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

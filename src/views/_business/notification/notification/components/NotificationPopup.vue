<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import dayjs from 'dayjs';
import { useLoading } from '@sa/hooks';
import type { SysNotice as MessageModule, SysMessage as MessageNotice } from '@/service/api/notification';
import {
  fetchMessageList as fetchFindNoticeList,
  fetchMessageStatistics as fetchFindUnreadCountList,
  markMessageAsRead as fetchReadNotice
} from '@/service/api/notification';
import { $t } from '@/locales';
import CarbonCopyTab from './CarbonCopyTab.vue';
import FlowTodoTab from './FlowTodoTab.vue';
import SystemMessageTab from './SystemMessageTab.vue';
import CalendarIntegration from './CalendarIntegration.vue';
import TaskIntegration from './TaskIntegration.vue';

/** daterange 选择器值：naive 以时间戳元组作为 v-model */
type DateRangeValue = [number, number] | null;

/** 模块未读数视图模型（统计接口返回 code/name/count，SysNotice 未声明） */
type ModuleUnreadItem = MessageModule & {
  code?: string;
  name?: string;
  count?: number;
};

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({
  name: 'NotificationPopup'
});

interface Props {
  visible: boolean;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'close'): void;
}

/** 消息分类 Tab */
const messageTabs = [
  { key: 'unread', label: '未读', code: '10000' },
  { key: 'read', label: '已读', code: '10001' },
  { key: 'carbonCopy', label: '抄送', code: '204' },
  { key: 'flowTodo', label: '流程待办', code: '01-201' },
  { key: 'system', label: '系统', code: '9999' },
  { key: 'workflow', label: '流程', code: '01' },
  { key: 'meeting', label: '会议', code: '02' },
  { key: 'task', label: '任务', code: '03' }
];

/** 当前激活的 Tab */
const activeTab = ref('unread');

/** 搜索关键词 */
const searchKeyword = ref('');

/** 日期范围 */
const dateRange = ref<DateRangeValue>(null);

/** 消息列表 */
const messageList = ref<MessageNotice[]>([]);

/** 总数 */
const totalCount = ref(0);

/** 分页参数 */
const pagination = reactive({
  page: 1,
  pageSize: 10
});

/** 选中的消息列表 */
const checkedMessages = ref<MessageNotice[]>([]);

/** 模块未读数列表 */
const moduleUnreadList = ref<ModuleUnreadItem[]>([]);

/** 选中模块 */
const selectedModule = ref<string>('');

/** 加载状态 */
const { loading, startLoading, endLoading } = useLoading();

/** 日程详情引用 */
const calendarRef = ref<InstanceType<typeof CalendarIntegration> | null>(null);

/** 任务编辑引用 */
const taskRef = ref<InstanceType<typeof TaskIntegration> | null>(null);

/** 抄送Tab未读数 */
const carbonCopyUnreadCount = ref(0);

/** 流程待办Tab未读数 */
const flowTodoUnreadCount = ref(0);

/** 抄送Tab引用 */
const carbonCopyTabRef = ref<InstanceType<typeof CarbonCopyTab> | null>(null);

/** 流程待办Tab引用 */
const flowTodoTabRef = ref<InstanceType<typeof FlowTodoTab> | null>(null);

/** 弹窗可见性 */
const showPopup = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

/** 是否半选状态 */
const isIndeterminate = computed(() => {
  return checkedMessages.value.length > 0 && checkedMessages.value.length < messageList.value.length;
});

/** 是否全选 */
const isAllSelected = computed(() => {
  return checkedMessages.value.length === messageList.value.length && messageList.value.length > 0;
});

/** 根据 Tab 获取对应的未读数 */
const tabUnreadCount = computed(() => {
  const unreadModule = moduleUnreadList.value.find(m => m.code === '10000');
  return unreadModule?.count || 0;
});

/** 碳抄送Tab未读数 */
const carbonCopyUnreadCountDisplay = computed(() => {
  return carbonCopyUnreadCount.value;
});

/** 流程待办Tab未读数 */
const flowTodoUnreadCountDisplay = computed(() => {
  return flowTodoUnreadCount.value;
});

/** 日期快捷选项（naive daterange 快捷项返回时间戳元组） */
const dateShortcuts = {
  today: () => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    return [now.getTime(), end.getTime()] as [number, number];
  },
  thisMonth: () => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    end.setHours(23, 59, 59, 999);
    return [start.getTime(), end.getTime()] as [number, number];
  }
};

/** 获取未读消息的 ID 列表 */
async function getUnreadMessageIds(): Promise<number[]> {
  const { data, error } = await fetchFindNoticeList({
    readFlag: '0',
    pageNo: 1,
    pageSize: 9999
  });
  if (!error && data) {
    return data.data.map(m => Number(m.id)).filter(Boolean);
  }
  return [];
}

/** 获取消息未读数列表 */
async function getUnreadCountList() {
  const { data, error } = await fetchFindUnreadCountList();
  if (!error && data) {
    moduleUnreadList.value = [{ code: '10000', count: Number(data.totalCount || 0), name: '未读消息' }] as any;
  }
}

/** 获取消息列表 */
async function getMessageList() {
  startLoading();

  const params: any = {
    pageNo: pagination.page,
    pageSize: pagination.pageSize
  };

  switch (activeTab.value) {
    case 'unread':
      params.readFlag = '0';
      break;
    case 'read':
      params.readFlag = '1';
      break;
    case 'carbonCopy':
      params.functionCode = '204';
      break;
    case 'flowTodo':
      params.moduleCode = '01';
      params.functionCode = '201';
      break;
    case 'system':
      params.moduleCode = '9999';
      break;
    case 'workflow':
      params.moduleCode = '01';
      break;
    case 'meeting':
      params.moduleCode = '02';
      break;
    case 'task':
      params.moduleCode = '03';
      break;
    default:
      if (selectedModule.value) {
        params.moduleCode = selectedModule.value;
      }
  }

  if (searchKeyword.value) {
    params.content = searchKeyword.value;
  }
  if (dateRange.value) {
    params.beginCreateDate = new Date(dateRange.value[0]).toISOString();
    params.endCreateDate = new Date(dateRange.value[1]).toISOString();
  }

  const { data, error } = await fetchFindNoticeList(params);
  handleMessageResponse(data, error);
}

/** 处理消息响应 */
function handleMessageResponse(data: any, error: any) {
  if (!error && data) {
    messageList.value = Array.isArray(data.data) ? data.data : [];
    totalCount.value = data.totalCount || 0;
  } else {
    messageList.value = [];
    totalCount.value = 0;
  }
  endLoading();
}

/** Tab 切换 */
function handleTabChange(tabKey: string) {
  activeTab.value = tabKey;
  pagination.page = 1;
  checkedMessages.value = [];
  selectedModule.value = '';
  getMessageList();
}

/** 搜索 */
function handleSearch() {
  pagination.page = 1;
  getMessageList();
}

/** 重置搜索 */
function handleReset() {
  searchKeyword.value = '';
  dateRange.value = null;
  selectedModule.value = '';
  getMessageList();
}

/** 分页变化 */
function handlePageChange(page: number) {
  pagination.page = page;
  getMessageList();
}

/** 每页条数变化 */
function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  getMessageList();
}

/** 全选/取消全选 */
function handleSelectAll() {
  if (isAllSelected.value) {
    checkedMessages.value = [];
  } else {
    checkedMessages.value = [...messageList.value];
  }
}

/** 单选 */
function handleCheck(message: MessageNotice) {
  const index = checkedMessages.value.findIndex(m => m.id === message.id);
  if (index > -1) {
    checkedMessages.value.splice(index, 1);
  } else {
    checkedMessages.value.push(message);
  }
}

/** 标记选中消息已读 */
async function handleMarkSelectedRead() {
  if (checkedMessages.value.length === 0) return;

  const unreadMessages = checkedMessages.value.filter(m => m.readFlag === '0' && m.id);
  if (unreadMessages.length === 0) return;

  const results = await Promise.allSettled(unreadMessages.map(message => fetchReadNotice(Number(message.id))));
  const hasSuccess = results.some(result => result.status === 'fulfilled' && !result.value.error);

  if (hasSuccess) {
    messageList.value.forEach(msg => {
      if (unreadMessages.some(item => item.id === msg.id)) {
        msg.readFlag = '1';
      }
    });
    checkedMessages.value = [];
    getUnreadCountList();
  }
}

/** 标记全部已读 */
async function handleMarkAllRead() {
  const ids = await getUnreadMessageIds();
  if (ids.length === 0) return;

  const results = await Promise.allSettled(ids.map(id => fetchReadNotice(id)));
  const hasSuccess = results.some(result => result.status === 'fulfilled' && !result.value.error);

  if (hasSuccess) {
    messageList.value.forEach(msg => {
      msg.readFlag = '1';
    });
    getUnreadCountList();
  }
}

/** 删除选中消息 */
async function handleDeleteSelected() {
  window.$message?.warning($t('page.notification.deleteNotSupported'));
}

/** 查看消息详情 */
function handleViewDetails(message: MessageNotice) {
  if (message.readFlag === '0') {
    markAsRead(message);
  }

  if (message.isRiCheng === 'true') {
    const id = message.contentUrl?.substring(message.contentUrl.indexOf('=') + 1);
    if (id) {
      calendarRef.value?.show(id);
    }
  } else if (message.contentUrl) {
    window.open(message.contentUrl);
  }
}

/** 编辑任务回调 */
function handleEditTask(data: any) {
  taskRef.value?.showModal(data);
}

/** 更新回调 */
function handleUpdate() {
  getUnreadCountList();
  getMessageList();
}

/** 标记单条已读 */
async function markAsRead(message: MessageNotice) {
  if (message.id === undefined || message.id === null) return;
  const { error } = await fetchReadNotice(message.id);
  if (!error) {
    message.readFlag = '1';
    getUnreadCountList();
  }
}

/** 20261202-chenweihua：统一用 dayjs 格式化通知时间（之前 .slice(0,-3) 只截掉毫秒，输出 ISO 残留） */
function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = dayjs(dateStr);
  return d.isValid() ? d.format('YYYY-MM-DD HH:mm') : dateStr;
}

/** 获取用户头像 */
function getAvatarUrl(message: MessageNotice): string {
  if (message.userPhoto) {
    return message.userPhoto;
  }
  if (message.userName === '小助理') {
    return '/image/xiaozhulitouxiang_nan.svg';
  }
  return '';
}

/** 关闭弹窗 */
function handleClose() {
  emit('close');
}

/** 监听 visible 变化 */
watch(
  () => props.visible,
  val => {
    if (val) {
      // 打开弹窗时加载数据
      getUnreadCountList();
      getMessageList();
    } else {
      // 关闭弹窗时重置状态
      checkedMessages.value = [];
    }
  }
);
</script>

<template>
  <NModal
    v-model:show="showPopup"
    preset="card"
    title="消息通知"
    class="notification-popup-modal"
    :style="{ width: '1000px', maxHeight: '80vh' }"
    :bordered="false"
    size="huge"
    :segmented="{ content: true, footer: true }"
    @close="handleClose"
  >
    <div class="popup-content">
      <div class="search-bar">
        <NInput
          v-model:value="searchKeyword"
          :placeholder="$t('page.notification.searchPlaceholder')"
          clearable
          style="width: 180px"
          @keyup.enter="handleSearch"
        />
        <NSelect
          v-if="activeTab === 'workflow' || activeTab === 'meeting' || activeTab === 'task'"
          v-model:value="selectedModule"
          :options="
            moduleUnreadList
              .filter(m => m.code !== '10000' && m.code !== '10001')
              .map(m => ({ label: m.name ?? '', value: m.code ?? '' }))
          "
          :placeholder="$t('page.notification.selectModule')"
          clearable
          style="width: 150px"
          @update:value="handleSearch"
        />
        <NDatePicker
          v-model:value="dateRange"
          type="daterange"
          clearable
          :shortcuts="dateShortcuts"
          style="width: 280px"
          @update:value="handleSearch"
        />
        <NButton type="primary" @click="handleSearch">
          <template #icon>
            <SvgIcon local-icon="search" />
          </template>
        </NButton>
        <NButton @click="handleReset">
          <template #icon>
            <SvgIcon local-icon="refresh" />
          </template>
        </NButton>
      </div>

      <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
        <NTab v-for="tab in messageTabs" :key="tab.key" :name="tab.key">
          <div class="tab-label">
            <span>{{ tab.label }}</span>
            <NBadge
              v-if="tab.key === 'unread' && tabUnreadCount > 0"
              :value="tabUnreadCount"
              :max="99"
              type="warning"
              class="tab-badge"
            />
            <NBadge
              v-if="tab.key === 'carbonCopy' && carbonCopyUnreadCountDisplay > 0"
              :value="carbonCopyUnreadCountDisplay"
              :max="99"
              type="warning"
              class="tab-badge"
            />
            <NBadge
              v-if="tab.key === 'flowTodo' && flowTodoUnreadCountDisplay > 0"
              :value="flowTodoUnreadCountDisplay"
              :max="99"
              type="warning"
              class="tab-badge"
            />
          </div>
        </NTab>
      </NTabs>

      <!-- 抄送Tab内容 -->
      <CarbonCopyTab
        v-if="activeTab === 'carbonCopy'"
        ref="carbonCopyTabRef"
        :show-read="true"
        @unread-count-change="count => (carbonCopyUnreadCount = count)"
      />

      <!-- 流程待办Tab内容 -->
      <FlowTodoTab
        v-if="activeTab === 'flowTodo'"
        ref="flowTodoTabRef"
        :show-read="true"
        @unread-count-change="count => (flowTodoUnreadCount = count)"
      />

      <!-- 系统消息Tab内容 -->
      <SystemMessageTab v-if="activeTab === 'system'" :show-read="true" />

      <div class="action-bar">
        <div class="action-left">
          <NCheckbox :checked="isAllSelected" :indeterminate="isIndeterminate" @update:checked="handleSelectAll" />
          <NButton text size="small" :disabled="checkedMessages.length === 0" @click="handleMarkSelectedRead">
            {{ $t('page.notification.markAsRead') }}
          </NButton>
          <NButton text size="small" :disabled="activeTab === 'read'" @click="handleMarkAllRead">
            {{ $t('page.notification.markAllRead') }}
          </NButton>
          <NButton
            text
            size="small"
            type="error"
            :disabled="checkedMessages.length === 0"
            @click="handleDeleteSelected"
          >
            {{ $t('page.notification.delete') }}
          </NButton>
        </div>
        <div class="action-right">
          <span class="total-count">共 {{ totalCount }} 条</span>
        </div>
      </div>

      <NScrollbar style="max-height: 500px">
        <div v-if="loading" class="loading-container">
          <NSpin size="large" />
        </div>

        <template v-else-if="messageList.length > 0">
          <div
            v-for="message in messageList"
            :key="message.id"
            class="message-item"
            :class="{ unread: message.readFlag === '0' }"
            role="button"
            tabindex="0"
            @click="handleViewDetails(message)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="message-checkbox" @click.stop>
              <NCheckbox
                :checked="checkedMessages.some(m => m.id === message.id)"
                @update:checked="handleCheck(message)"
              />
            </div>
            <div class="message-avatar">
              <NAvatar v-if="getAvatarUrl(message)" :src="getAvatarUrl(message)" :size="36" round />
              <div v-else class="avatar-placeholder">
                <SvgIcon local-icon="robot" class="robot-icon" />
              </div>
              <span v-if="message.readFlag === '0'" class="unread-dot"></span>
            </div>
            <div class="message-content">
              <div class="message-header">
                <span class="username" :class="{ bold: message.readFlag === '0' }">{{ message.userName }}</span>
                <NTag v-if="message.moduleName" size="small" type="info">{{ message.moduleName }}</NTag>
                <NTag
                  v-if="message.functionName"
                  size="small"
                  :type="message.functionName === '催办' ? 'error' : 'warning'"
                >
                  {{ message.functionName }}
                </NTag>
                <span class="message-date">{{ formatDate(message.createDate || '') }}</span>
              </div>
              <div class="message-body">
                <NEllipsis class="message-text">{{ message.content }}</NEllipsis>
              </div>
            </div>
            <div class="message-actions" @click.stop>
              <NButton
                v-if="message.readFlag === '0'"
                quaternary
                circle
                size="tiny"
                :aria-label="$t('common.ariaLabel.confirm')"
                @click="markAsRead(message)"
              >
                <template #icon>
                  <SvgIcon local-icon="mail-checked" />
                </template>
              </NButton>
            </div>
          </div>
        </template>

        <NEmpty v-else description="暂无消息" class="empty-container" />
      </NScrollbar>
    </div>

    <template #footer>
      <div class="modal-footer">
        <NPagination
          v-model:page="pagination.page"
          :page-size="pagination.pageSize"
          :page-sizes="[10, 20, 50]"
          :item-count="totalCount"
          show-size-changer
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
        <NButton @click="handleClose">关闭</NButton>
      </div>
    </template>
  </NModal>

  <!-- 日程详情集成 -->
  <CalendarIntegration ref="calendarRef" @edit="handleEditTask" />

  <!-- 任务编辑集成 -->
  <TaskIntegration ref="taskRef" @update="handleUpdate" />
</template>

<style scoped lang="scss">
.notification-popup-modal {
  :deep(.n-card-header) {
    padding: 12px 16px;
  }

  :deep(.n-card__content) {
    padding: 0;
  }
}

.popup-content {
  padding: 0 16px 16px;

  .search-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 0;
    flex-wrap: wrap;
  }

  .tab-label {
    display: flex;
    align-items: center;
    gap: 6px;

    .tab-badge {
      margin-left: 4px;
    }
  }

  .action-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 0;
    border-bottom: 1px solid var(--border-color);

    .action-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .action-right {
      .total-count {
        color: var(--text-color-3);
        font-size: 13px;
      }
    }
  }

  .loading-container {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 200px;
  }

  .empty-container {
    min-height: 200px;
    display: flex;
    justify-content: center;
    align-items: center;
  }

  .message-item {
    display: flex;
    align-items: center;
    padding: 10px 4px;
    border-bottom: 1px solid var(--border-color);
    cursor: pointer;
    transition: background-color 0.2s;

    &:hover {
      background-color: var(--hover-color);

      .message-actions {
        opacity: 1;
      }
    }

    &.unread {
      background-color: rgba(24, 144, 255, 0.04);
    }

    .message-checkbox {
      margin-right: 8px;
    }

    .message-avatar {
      position: relative;
      margin-right: 10px;
      flex-shrink: 0;

      .avatar-placeholder {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        background-color: var(--hover-color);
        display: flex;
        justify-content: center;
        align-items: center;

        .robot-icon {
          font-size: 20px;
          color: var(--primary-color);
        }
      }

      .unread-dot {
        position: absolute;
        top: 0;
        right: 0;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background-color: #ff4d4f;
        border: 2px solid #fff;
      }
    }

    .message-content {
      flex: 1;
      min-width: 0;

      .message-header {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 2px;
        flex-wrap: wrap;

        .username {
          font-size: 13px;
          color: var(--text-color-1);

          &.bold {
            font-weight: 600;
          }
        }

        .message-date {
          margin-left: auto;
          font-size: 11px;
          color: var(--text-color-3);
        }
      }

      .message-body {
        .message-text {
          font-size: 12px;
          color: var(--text-color-2);
        }
      }
    }

    .message-actions {
      display: flex;
      align-items: center;
      gap: 2px;
      margin-left: 8px;
      opacity: 0;
      transition: opacity 0.2s;
    }
  }
}

.modal-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>

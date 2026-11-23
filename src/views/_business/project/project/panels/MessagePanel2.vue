<script setup lang="ts">
/**
 * 消息面板组件 - 变体2
 * j前端参考: Message.vue (完整消息页面)
 *
 * 功能说明：
 * 1. Tab切换（未读/已读/系统消息）
 * 2. 消息列表展示（头像、用户名、模块、功能标签、内容、时间）
 * 3. 未读标记（红点、标题加粗）
 * 4. 多选功能
 * 5. 标记已读功能
 * 6. 点击查看详情
 * 7. 分页展示
 */
import { computed, onMounted, ref } from 'vue';
import {
  NBadge,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NEmpty,
  NIcon,
  NSpin,
  NTabPane,
  NTabs,
  useDialog,
  useMessage
} from 'naive-ui';
import { CheckmarkDoneOutline, MailOpenOutline, MailOutline, RefreshOutline } from '@vicons/ionicons5';

// 消息类型
interface MessageItem {
  id: string;
  userName: string;
  userPhoto?: string;
  moduleName: string;
  moduleCode: string;
  functionName?: string;
  functionCode?: string;
  content: string;
  createDate: string;
  readFlag: string;
  contentUrl?: string;
  isDelete?: string;
  isRiCheng?: string;
}

// Tab类型
interface TabItem {
  name: string;
  code: string;
  count: number;
}

const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const activeTab = ref('unread');
const messageList = ref<MessageItem[]>([]);
const checkedList = ref<MessageItem[]>([]);
const totalUnreadCount = ref(0);

const tabList = ref<TabItem[]>([
  { name: '未读', code: 'unread', count: 0 },
  { name: '已读', code: 'read', count: 0 },
  { name: '系统消息', code: 'system', count: 0 }
]);

// Mock数据
const mockUnreadMessages: MessageItem[] = [
  {
    id: '1',
    userName: '张三',
    moduleName: '工作流程',
    functionName: '待办',
    content: '您有一个新的加班申请需要审批，请及时处理',
    createDate: '2026-04-28 10:30:25',
    readFlag: '0',
    contentUrl: '/workflow/task'
  },
  {
    id: '2',
    userName: '系统管理员',
    moduleName: '系统通知',
    functionName: '系统消息',
    content: '系统将于今晚22:00进行例行维护，请提前保存工作内容',
    createDate: '2026-04-28 09:15:00',
    readFlag: '0',
    contentUrl: '/system/notice'
  },
  {
    id: '3',
    userName: '李四',
    moduleName: '项目管理',
    functionName: '抄送',
    content: '项目里程碑节点已完成，请知悉',
    createDate: '2026-04-28 08:45:30',
    readFlag: '0',
    contentUrl: '/project/task'
  },
  {
    id: '4',
    userName: '王五',
    moduleName: '工作流程',
    functionName: '催办',
    content: '您有一个请假申请等待处理，请尽快审批处理',
    createDate: '2026-04-27 18:20:15',
    readFlag: '0',
    contentUrl: '/workflow/task'
  },
  {
    id: '5',
    userName: '赵六',
    moduleName: '工作流程',
    functionName: '待办',
    content: '差旅报销单需要您审批签字',
    createDate: '2026-04-27 16:30:00',
    readFlag: '0',
    contentUrl: '/workflow/task'
  }
];

const mockReadMessages: MessageItem[] = [
  {
    id: '6',
    userName: '小助理',
    moduleName: '智能助手',
    content: '您有一份周报需要填写，上周任务完成情况已汇总',
    createDate: '2026-04-27 16:00:00',
    readFlag: '1',
    contentUrl: '/report/week'
  },
  {
    id: '7',
    userName: '财务部',
    moduleName: '财务报销',
    functionName: '系统消息',
    content: '您的报销单已审核通过，款项将于3个工作日内到账',
    createDate: '2026-04-27 14:30:00',
    readFlag: '1',
    contentUrl: '/finance/reimburse'
  },
  {
    id: '8',
    userName: '人事部',
    moduleName: '人力资源',
    functionName: '系统消息',
    content: '本月考勤统计已生成，请各部门负责人确认',
    createDate: '2026-04-26 10:00:00',
    readFlag: '1',
    contentUrl: '/hr/attendance'
  },
  {
    id: '9',
    userName: '李四',
    moduleName: '项目管理',
    functionName: '抄送',
    content: '项目验收报告已提交，等待您的确认',
    createDate: '2026-04-25 15:20:00',
    readFlag: '1',
    contentUrl: '/project/acceptance'
  }
];

const mockSystemMessages: MessageItem[] = [
  {
    id: '10',
    userName: '系统管理员',
    moduleName: '系统通知',
    functionName: '系统消息',
    content: '系统将于今晚22:00-23:00进行例行维护，届时部分功能将暂停使用',
    createDate: '2026-04-28 09:00:00',
    readFlag: '0',
    contentUrl: '/system/notice'
  },
  {
    id: '11',
    userName: '系统管理员',
    moduleName: '系统通知',
    functionName: '系统消息',
    content: '新版本功能已上线，新增消息提醒和任务指派功能',
    createDate: '2026-04-27 08:00:00',
    readFlag: '1',
    contentUrl: '/system/update'
  },
  {
    id: '12',
    userName: '系统管理员',
    moduleName: '系统通知',
    functionName: '系统消息',
    content: '密码策略已更新，请及时修改为强密码',
    createDate: '2026-04-26 10:00:00',
    readFlag: '1',
    contentUrl: '/system/security'
  }
];

/**
 * Tab切换
 */
function handleTabChange(tabCode: string) {
  activeTab.value = tabCode;
  checkedList.value = [];
  loadMessageList();
}

/**
 * 加载消息列表
 */
async function loadMessageList() {
  loading.value = true;

  try {
    // 模拟API延迟
    await new Promise(resolve => setTimeout(resolve, 300));

    switch (activeTab.value) {
      case 'unread':
        messageList.value = mockUnreadMessages;
        break;
      case 'read':
        messageList.value = mockReadMessages;
        break;
      case 'system':
        messageList.value = mockSystemMessages;
        break;
      default:
        messageList.value = [];
    }

    // 更新未读数
    tabList.value[0].count = mockUnreadMessages.length;
    totalUnreadCount.value = mockUnreadMessages.length;
  } finally {
    loading.value = false;
  }
}

/**
 * 获取格式化时间
 */
function formatTime(createDate: string): string {
  const date = new Date(createDate);
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${month}-${day} ${hours}:${minutes}`;
}

/**
 * 全选状态计算
 */
const checkedAll = computed({
  get: () => checkedList.value.length > 0 && checkedList.value.length === messageList.value.length,
  set: (val: boolean) => {
    checkedList.value = val ? [...messageList.value] : [];
  }
});

/**
 * 半选状态
 */
const checkedIndeterminate = computed(() => {
  return checkedList.value.length > 0 && checkedList.value.length < messageList.value.length;
});

/**
 * 选中消息
 */
function handleCheck(message: MessageItem) {
  const index = checkedList.value.findIndex(m => m.id === message.id);
  if (index > -1) {
    checkedList.value.splice(index, 1);
  } else {
    checkedList.value.push(message);
  }
}

/**
 * 是否选中
 */
function isChecked(message: MessageItem): boolean {
  return checkedList.value.some(m => m.id === message.id);
}

/**
 * 查看详情
 */
function handleViewDetails(item: MessageItem) {
  if (item.isDelete === '1') {
    message.warning('无法查看已删除的消息');
    return;
  }

  if (item.contentUrl) {
    window.open(item.contentUrl, '_blank');
  }
}

/**
 * 标记选中消息为已读
 */
function handleMarkAsRead() {
  if (checkedList.value.length === 0) {
    message.warning('请先选择要标记的消息');
    return;
  }

  dialog.warning({
    title: '确认操作',
    content: `确定要将 ${checkedList.value.length} 条消息标记为已读吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      // 模拟标记已读
      message.success('已标记为已读');
      checkedList.value = [];
      loadMessageList();
    }
  });
}

/**
 * 全部标记为已读
 */
function handleMarkAllAsRead() {
  dialog.warning({
    title: '确认操作',
    content: '确定要将所有未读消息标记为已读吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      // 模拟全部标记已读
      message.success('已全部标记为已读');
      loadMessageList();
    }
  });
}

/**
 * 刷新
 */
function handleRefresh() {
  loadMessageList();
  message.success('刷新成功');
}

onMounted(() => {
  loadMessageList();
});
</script>

<template>
  <div class="message-panel-2">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <NTabs :value="activeTab" type="line" @update:value="handleTabChange">
            <NTabPane v-for="tab in tabList" :key="tab.code" :name="tab.code" :tab="tab.name" />
          </NTabs>

          <div class="header-actions">
            <NButton v-if="activeTab === 'unread'" quaternary size="small" @click="handleMarkAllAsRead">
              <template #icon>
                <NIcon :component="CheckmarkDoneOutline" aria-hidden="true" />
              </template>
              全部已读
            </NButton>
            <NButton quaternary circle size="small" @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>
        </div>
      </template>

      <NSpin :show="loading">
        <!-- 操作栏 -->
        <div v-if="messageList.length > 0" class="action-bar">
          <NCheckbox :checked="checkedAll" :indeterminate="checkedIndeterminate" @update:checked="checkedAll = $event">
            全选
          </NCheckbox>
          <NButton v-if="checkedList.length > 0" size="small" type="info" @click="handleMarkAsRead">
            标记已读 ({{ checkedList.length }})
          </NButton>
        </div>

        <div class="message-list-container">
          <NEmpty v-if="!loading && messageList.length === 0" description="暂无消息" />

          <div v-else class="message-list">
            <div
              v-for="item in messageList"
              :key="item.id"
              class="message-item"
              :class="{ unread: item.readFlag === '0' }"
            >
              <!-- 复选框 -->
              <div
                class="message-checkbox"
                role="button"
                tabindex="0"
                @click.stop="handleCheck(item)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NCheckbox :checked="isChecked(item)" />
              </div>

              <!-- 头像 -->
              <div class="user-avatar">
                <img
                  v-if="item.userName === '小助理'"
                  src="/image/xiaozhulitouxiang_nan.svg"
                  alt="头像"
                  class="avatar-img"
                />
                <div v-else class="avatar-placeholder">
                  <NIcon :component="item.readFlag === '0' ? MailOutline : MailOpenOutline" aria-hidden="true" />
                </div>
                <!-- 未读红点 -->
                <span v-if="item.readFlag === '0'" class="red-dot"></span>
              </div>

              <!-- 消息内容 -->
              <div
                class="message-info"
                role="button"
                tabindex="0"
                @click="handleViewDetails(item)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="message-top">
                  <div class="top-left">
                    <span class="username">{{ item.userName }}</span>
                    <span class="module-name">{{ item.moduleName }}</span>
                    <span v-if="item.functionName" class="function-tag" :class="{ urge: item.functionName === '催办' }">
                      {{ item.functionName }}
                    </span>
                  </div>
                  <span class="message-time">
                    {{ formatTime(item.createDate) }}
                  </span>
                </div>
                <div class="message-bottom">
                  <span class="message-content">{{ item.content }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.message-panel-2 {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  position: relative;
  padding: 0 16px;
}

.header-actions {
  position: absolute;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  gap: 8px;
}

.action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 16px;
  background: var(--hover-bg-color);
  border-bottom: 1px solid var(--line-color);
}

.message-list-container {
  max-height: 450px;
  overflow-y: auto;
}

.message-list {
  padding: 0;
}

.message-item {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  transition: background-color 0.2s;
}

.message-item:hover {
  background-color: #f5f6f7;
}

.message-item.unread {
  background-color: #fafcff;
}

.message-item.unread:hover {
  background-color: rgb(var(--primary-color) / 0.06);
}

.message-checkbox {
  margin-right: 12px;
}

.user-avatar {
  position: relative;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
}

.avatar-img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}

.avatar-placeholder {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background-color: var(--fill-3);
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgb(var(--primary-color));
  font-size: 20px;
}

.red-dot {
  position: absolute;
  right: 0;
  top: 0;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background-color: #ff4d4f;
  border: 2px solid #fff;
}

.message-info {
  flex: 1;
  min-width: 0;
  margin-left: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.message-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.top-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.username {
  font-size: 14px;
  color: var(--text-1);
  font-weight: 500;
}

.unread .username {
  font-weight: 700;
}

.module-name {
  font-size: 12px;
  color: var(--text-2);
}

.function-tag {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 10px;
  background-color: rgba(239, 244, 255, 1);
  color: #0376f5;
  font-weight: normal;
}

.function-tag.urge {
  background-color: rgba(255, 239, 237, 1);
  color: #ff685e;
}

.message-time {
  font-size: 12px;
  color: var(--text-3);
  flex-shrink: 0;
}

.message-bottom {
  display: flex;
  align-items: center;
}

.message-content {
  font-size: 13px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.unread .message-content {
  color: var(--text-2);
}

:deep(.n-tabs) {
  padding-left: 0;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-tabs-tab) {
  padding: 8px 0;
}

:deep(.n-checkbox) {
  align-items: center;
}
</style>

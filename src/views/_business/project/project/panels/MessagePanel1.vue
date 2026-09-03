<script setup lang="ts">
/**
 * 消息面板组件 - 变体1
 * j前端参考: MessageTabs.vue (首页下拉消息列表)
 * 
 * 功能说明：
 * 1. 消息列表展示（头像、标题、内容、时间、未读标记）
 * 2. Tab切换（消息/抄送）
 * 3. 未读消息红点提示
 * 4. 点击查看详情
 * 5. 跳转完整消息页面
 */
import { ref, onMounted } from 'vue';
import { 
  NCard, NTabs, NTabPane, NButton, NIcon, NEmpty, NSpin, NBadge,
  useMessage 
} from 'naive-ui';
;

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
  count: number | string;
  code: string;
}

const message = useMessage();

const loading = ref(false);
const currentTabIndex = ref(0);
const messageList = ref<MessageItem[]>([]);
const totalUnreadCount = ref(0);

const tabList = ref<TabItem[]>([
  { name: '消息', count: 0, code: 'message' },
  { name: '抄送', count: 0, code: 'cc' }
]);

// Mock数据
const mockMessages: MessageItem[] = [
  {
    id: '1',
    userName: '张三',
    moduleName: '工作流程',
    functionName: '待办',
    content: '您有一个新的加班申请需要审批',
    createDate: '2026-04-28 10:30',
    readFlag: '0',
    contentUrl: '/workflow/task'
  },
  {
    id: '2',
    userName: '系统管理员',
    moduleName: '系统通知',
    functionName: '系统消息',
    content: '系统将于今晚22:00进行例行维护，请提前保存工作内容',
    createDate: '2026-04-28 09:15',
    readFlag: '0',
    contentUrl: '/system/notice'
  },
  {
    id: '3',
    userName: '李四',
    moduleName: '项目管理',
    functionName: '抄送',
    content: '项目里程碑节点已完成，请知悉',
    createDate: '2026-04-28 08:45',
    readFlag: '0',
    contentUrl: '/project/task'
  },
  {
    id: '4',
    userName: '王五',
    moduleName: '工作流程',
    functionName: '催办',
    content: '您有一个请假申请等待处理，请尽快审批',
    createDate: '2026-04-27 18:20',
    readFlag: '0',
    contentUrl: '/workflow/task'
  },
  {
    id: '5',
    userName: '小助理',
    moduleName: '智能助手',
    content: '您有一份周报需要填写，上周任务完成情况已汇总',
    createDate: '2026-04-27 16:00',
    readFlag: '1',
    contentUrl: '/report/week'
  },
  {
    id: '6',
    userName: '财务部',
    moduleName: '财务报销',
    functionName: '系统消息',
    content: '您的报销单已审核通过，款项将于3个工作日内到账',
    createDate: '2026-04-27 14:30',
    readFlag: '1',
    contentUrl: '/finance/reimburse'
  }
];

// Mock抄送数据
const mockCcMessages: MessageItem[] = [
  {
    id: '7',
    userName: '李四',
    moduleName: '项目管理',
    functionName: '抄送',
    content: '项目启动会议纪要已发布，请相关人员查阅',
    createDate: '2026-04-28 11:00',
    readFlag: '0',
    contentUrl: '/project/meeting'
  },
  {
    id: '8',
    userName: '王五',
    moduleName: '工作流程',
    functionName: '抄送',
    content: '月度工作总结报告已提交，请相关人员知悉',
    createDate: '2026-04-28 10:00',
    readFlag: '0',
    contentUrl: '/report/monthly'
  },
  {
    id: '9',
    userName: '人事部',
    moduleName: '人力资源',
    functionName: '抄送',
    content: '新员工入职培训计划已制定完成',
    createDate: '2026-04-27 17:00',
    readFlag: '1',
    contentUrl: '/hr/training'
  }
];

/**
 * Tab切换
 */
function handleTabChange(index: number) {
  currentTabIndex.value = index;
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
    
    if (currentTabIndex.value === 0) {
      messageList.value = mockMessages;
      totalUnreadCount.value = mockMessages.filter(m => m.readFlag === '0').length;
      tabList.value[0].count = totalUnreadCount.value > 99 ? '99+' : totalUnreadCount.value;
    } else {
      messageList.value = mockCcMessages;
      totalUnreadCount.value = mockCcMessages.filter(m => m.readFlag === '0').length;
      tabList.value[1].count = totalUnreadCount.value > 99 ? '99+' : totalUnreadCount.value;
    }
  } finally {
    loading.value = false;
  }
}

/**
 * 获取格式化时间
 */
function formatTime(createDate: string): string {
  const date = new Date(createDate);
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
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
 * 跳转完整消息页面
 */
function goToMessagePage() {
  window.open('/message/list', '_blank');
}

onMounted(() => {
  loadMessageList();
});
</script>

<template>
  <div class="message-panel-1">
    <NCard 
      :bordered="false" 
      :body-style="{ padding: '0' }" 
      style="border-radius: 8px;"
    >
      <template #header>
        <div class="panel-header">
          <NTabs 
            :value="currentTabIndex" 
            type="line"
            @update:value="handleTabChange"
          >
            <NTabPane 
              v-for="(tab, index) in tabList" 
              :key="tab.code"
              :name="index"
            >
              <template #tab>
                <span class="tab-label">
                  {{ tab.name }}
                  <NBadge 
                    v-if="tab.count" 
                    :value="tab.count" 
                    :max="99"
                    :show="Number(tab.count) > 0"
                    type="error"
                  />
                </span>
              </template>
            </NTabPane>
          </NTabs>

          <div class="header-actions">
            <NButton quaternary circle @click="goToMessagePage">
              <template #icon>
                <NIcon :component="EllipsisVerticalOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>
        </div>
      </template>

      <NSpin :show="loading">
        <div class="message-list-container">
          <NEmpty v-if="!loading && messageList.length === 0" description="暂无消息" />
          
          <div v-else class="message-list">
            <div 
              v-for="item in messageList" 
              :key="item.id"
              class="message-item"
              @click="handleViewDetails(item)"
             role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <!-- 头像 -->
              <div class="user-avatar">
                <img 
                  v-if="item.userName === '小助理'" 
                  src="/image/xiaozhulitouxiang_nan.svg" 
                  alt="头像" 
                  class="avatar-img"
                />
                <div v-else class="avatar-placeholder">
                  <NIcon :component="MailOutline" aria-hidden="true" />
                </div>
                <!-- 未读红点 -->
                <span v-if="item.readFlag === '0'" class="red-dot"></span>
              </div>

              <!-- 消息内容 -->
              <div class="message-info" :class="{ unread: item.readFlag === '0' }">
                <div class="message-top">
                  <div class="top-left">
                    <span class="username">{{ item.userName }}</span>
                    <span class="module-name">{{ item.moduleName }}</span>
                    <span 
                      v-if="item.functionName" 
                      class="function-tag"
                      :class="{ urge: item.functionName === '催办' }"
                    >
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

        <!-- 底部查看全部 -->
        <div class="view-all" @click="goToMessagePage" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          查看全部
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.message-panel-1 {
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
}

.tab-label {
  display: flex;
  align-items: center;
  gap: 6px;
}

.message-list-container {
  max-height: 400px;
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
  background-color: var(--hover-bg-color);
}

.message-item:last-child {
  border-bottom: none;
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
  background-color: #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #1890ff;
  font-size: 20px;
}

.red-dot {
  position: absolute;
  right: 0;
  top: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: #ff4d4f;
}

.message-info {
  flex: 1;
  min-width: 0;
  margin-left: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.message-info.unread .message-top {
  font-weight: bold;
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
  color: #333;
}

.module-name {
  font-size: 12px;
  color: #666;
}

.function-tag {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 10px;
  background-color: rgba(239, 244, 255, 1);
  color: #0376f5;
}

.function-tag.urge {
  background-color: rgba(255, 239, 237, 1);
  color: #ff685e;
}

.message-time {
  font-size: 12px;
  color: #8c8c8c;
  flex-shrink: 0;
}

.message-bottom {
  display: flex;
  align-items: center;
}

.message-content {
  font-size: 13px;
  color: #8c8c8c;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.view-all {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  color: #0376f5;
  cursor: pointer;
  border-top: 1px solid #f0f0f0;
  transition: background-color 0.2s;
}

.view-all:hover {
  background-color: var(--hover-bg-color);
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
</style>

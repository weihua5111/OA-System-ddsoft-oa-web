<script setup lang="ts">
/**
 * 企业微信 - 主容器（Store 统一数据流版）
 *
 * 数据流：
 *   后台 /fe/im/* API（结构化消息协议，非 LayIM）
 *   → useWecomIm (桥接层) → useSystemDesignStore (共享 Pinia Store)
 *   → wecom-chat.vue / wecom-contact.vue 直接从 Store 读写
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/store/modules/auth';
import WorkAiAgent from '@/views/workbuddy/index.vue';
import { sensitiveWordFilter } from '@/views/_business/im/im/utils/sensitive-word-filter';
import { fetchSensitiveWordConfig } from '@/views/_business/im/im/api';
import { useWecomIm } from './composables/useWecomIm';
import { todoList, typeLabelMap } from './data';
import WecomSideNav from './components/wecom-side-nav.vue';
import WecomIcon from './components/WecomIcon.vue';
import WecomChat from './components/wecom-chat.vue';
import WecomContact from './components/wecom-contact.vue';
import WecomWorkbench from './components/wecom-workbench.vue';
import WecomApps from './components/wecom-apps.vue';
import WecomHall from './components/wecom-hall.vue';
import WecomServices from './components/wecom-services.vue';
import WecomServicesEditor from './components/wecom-services-editor.vue';
import WecomProfile from './components/wecom-profile.vue';
// 智能体页面（页内右侧承载，不跳新窗口）

type TabKey = 'chat' | 'workai' | 'contact' | 'workbench' | 'service' | 'profile' | 'service-settings';
type ChatSubTab = 'chat' | 'todo' | 'workbench';

const activeTab = ref<TabKey>('chat');
const chatSubTab = ref<ChatSubTab>('chat');
const localTodoList = ref(todoList.map(item => ({ ...item, _done: false })));

const authStore = useAuthStore();
const route = useRoute();
const router = useRouter();
const currentUserId = computed(() => (authStore.userInfo.user as any)?.userId?.toString() || '');
const isEditMode = computed(() => route.path === '/wecom/edit');

// ========== IM 状态（统一使用 useWecomIm） ==========
const im = useWecomIm();

// 全局未读数（来自共享 Store）
const totalUnread = computed(() => im.totalUnread.value);

// 子 Tab 角标数据（与 unread-num / todo-tab-badge 风格一致）
// 待办 tab：localTodoList 的未完成数量
const todoCount = computed(() => localTodoList.value.filter(i => !i._done).length);
// 工作台 tab：来自共享 todoList 数据（workbench 内部也是这个数据）
const workbenchTodoCount = computed(() => todoList.length);

// ========== 事件处理 ==========

/** 通讯录点击"发消息" → 切换到聊天 Tab + 创建/定位会话 */
async function handleContactChat(userData: { id: string; type: string; username?: string; avatar?: string }) {
  // 20260808-修复：之前只改了 chatSubTab，但 activeTab 还是 'contact'，
  // 整个聊天 Tab 都在 <template v-if="activeTab === 'chat'"> 里，用户视觉上没有任何变化。
  // 现在先切到顶部聊天 Tab，再切到"消息"子 Tab，最后调 startChat 创建/定位会话。
  activeTab.value = 'chat';
  chatSubTab.value = 'chat';
  await im.startChat(userData);
}

/**
 * 20260808-新增：通讯录点击群聊 / 新建群聊成功
 * 与 handleContactChat 共用同一条"切到聊天 Tab → im.startChat"链路，
 * 区别只是 type='group'，由 store.clickChat 走 groupId 匹配分支。
 */
async function handleOpenGroup(groupData: { id: string; type: string; name: string; avatar?: string }) {
  activeTab.value = 'chat';
  chatSubTab.value = 'chat';
  await im.startChat(groupData);
}

/** Tab 切换 */
function handleTabChange(tab: string) {
  if (tab === 'service') {
    activeTab.value = 'service';
    return;
  }
  activeTab.value = tab as TabKey;
}

/** 应用页点击应用 → 切换到服务 Tab（演示：当前所有应用都打开腾讯频道代理设置） */
function handleOpenService(_serviceKey: string) {
  activeTab.value = 'service';
}

function toggleTodoDone(id: number) {
  const item = localTodoList.value.find(i => i.id === id);
  if (item) {
    item._done = !item._done;
  }
}

function openService() {
  activeTab.value = 'service';
}

function openServiceEditor() {
  router.push('/wecom/edit');
}

// ========== 生命周期 ==========

/** 从路由 / 深链打开指定 IM 会话（通知 / 外链 / 二维码） */
async function openSessionFromRoute() {
  const fromQuery = route.query.sessionId
    ? {
        sessionId: String(route.query.sessionId),
        chatType: (String(route.query.type || 'friend') === 'group' ? 'group' : 'friend') as 'friend' | 'group',
        from: route.query.from ? String(route.query.from) : undefined
      }
    : null;
  const fromLocation =
    typeof window !== 'undefined'
      ? (await import('@/views/_business/im/im/utils/im-deeplink')).parseImDeepLinkFromLocation()
      : null;
  const target = fromQuery || fromLocation;
  if (!target?.sessionId) return;

  const sessionId = target.sessionId;
  const type = target.chatType || 'friend';
  activeTab.value = 'chat';
  chatSubTab.value = 'chat';
  try {
    const list = im.store.messageList || [];
    const exists = list.some((s: any) => {
      const keys = [s.sessionId, s.msgSessionId, s.id, s.toUserId, s.targetUserId, s.groupId, s.fromid].map(x =>
        String(x || '')
      );
      return keys.includes(String(sessionId));
    });
    if (exists) {
      await im.selectSession(String(sessionId), type);
    } else {
      let name = type === 'group' ? `群 ${sessionId}` : `用户 ${sessionId}`;
      if (type === 'friend') {
        const cached = im.store.getImUserProfileById?.(sessionId) as any;
        name = cached?.name || cached?.nickName || cached?.userName || name;
        if (name === `用户 ${sessionId}`) {
          try {
            const { request } = await import('@/service/request');
            const res: any = await request({
              url: '/fe/im/session/userInfo',
              method: 'get',
              params: { userId: sessionId }
            });
            const info = res?.data || res;
            name = info?.nickName || info?.userName || info?.name || name;
          } catch {
            /* 名称失败不阻塞开聊 */
          }
        }
      }
      await im.startChat({
        id: String(sessionId),
        type,
        name
      });
      await im.selectSession(String(sessionId), type);
    }
  } catch (e) {
    console.warn('[wecom] 打开路由会话失败:', sessionId, e);
  }
}

onMounted(async () => {
  await im.initialize();
  await openSessionFromRoute();

  // 20260912-新增：加载敏感词配置（仅在已登录时加载，避免未登录场景触发 401）
  if (authStore.isLogin) {
    try {
      const res: any = await fetchSensitiveWordConfig();
      if (res?.data) {
        sensitiveWordFilter.init(res.data);
        console.log('[SensitiveWord] 敏感词配置加载完成:', res.data);
      }
    } catch (e) {
      console.warn('[SensitiveWord] 敏感词配置加载失败:', e);
    }
  }
});

watch(
  () => [route.query.sessionId, route.query.type],
  async () => {
    if (route.path === '/wecom' || route.path.startsWith('/wecom/')) {
      await openSessionFromRoute();
    }
  }
);

onUnmounted(() => {
  im.disconnectWs();
});
</script>

<template>
  <WecomServicesEditor v-if="isEditMode" @exit="router.push('/wecom')" />
  <div v-else class="wecom-app">
    <!-- 左侧导航栏 -->
    <WecomSideNav :active-tab="activeTab" :total-unread="totalUnread" @change="handleTabChange" />

    <!-- 右侧内容区域 -->
    <main class="wecom-main">
      <!-- 编辑模式：独立路由 /wecom/edit 直达，优先级最高，不影响原入口 -->
      <WecomServicesEditor v-if="isEditMode" @exit="router.push('/wecom')" />

      <!-- 消息模块 -->
      <template v-else-if="activeTab === 'chat'">
        <div class="chat-sub-tab-bar">
          <div class="chat-sub-tabs">
            <div
              class="chat-sub-tab"
              :class="{ active: chatSubTab === 'chat' }"
              role="button"
              tabindex="0"
              @click="chatSubTab = 'chat'"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <WecomIcon name="message" :size="15" />
              消息
              <span v-if="totalUnread > 0" class="chat-sub-badge" :class="{ 'is-many': totalUnread > 99 }">
                {{ totalUnread > 99 ? '99+' : totalUnread }}
              </span>
            </div>
            <div
              class="chat-sub-tab"
              :class="{ active: chatSubTab === 'todo' }"
              role="button"
              tabindex="0"
              @click="chatSubTab = 'todo'"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <WecomIcon name="list-checks" :size="15" />
              待办
              <span v-if="todoCount > 0" class="chat-sub-badge" :class="{ 'is-many': todoCount > 99 }">
                {{ todoCount > 99 ? '99+' : todoCount }}
              </span>
            </div>
            <div
              class="chat-sub-tab"
              :class="{ active: chatSubTab === 'workbench' }"
              role="button"
              tabindex="0"
              @click="chatSubTab = 'workbench'"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <WecomIcon name="grid" :size="15" />
              工作台
              <span
                v-if="workbenchTodoCount > 0"
                class="chat-sub-badge"
                :class="{ 'is-many': workbenchTodoCount > 99 }"
              >
                {{ workbenchTodoCount > 99 ? '99+' : workbenchTodoCount }}
              </span>
            </div>
          </div>
          <div class="chat-sub-actions">
            <button v-if="chatSubTab === 'chat'" class="sub-action-btn" title="新建会话">+</button>
            <button v-if="chatSubTab === 'todo'" class="sub-action-btn" title="标记全部已读">✓</button>
          </div>
        </div>

        <!-- 消息子Tab → wecom-chat 内部通过 useWecomIm 自行管理数据 -->
        <WecomChat v-if="chatSubTab === 'chat'" class="chat-sub-content" :chat-list="[]" />

        <!-- 待办子Tab内容 -->
        <div v-else-if="chatSubTab === 'todo'" class="chat-sub-panel">
          <div class="sub-list-header">
            <span class="sub-list-title">待办事项</span>
            <span class="sub-list-count">{{ localTodoList.length }} 项</span>
          </div>
          <div class="sub-list-scroll">
            <div
              v-for="item in localTodoList"
              :key="item.id"
              class="sub-list-item"
              :class="{ done: item._done }"
              role="button"
              tabindex="0"
              @click="toggleTodoDone(item.id)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="sub-item-check" :class="{ checked: item._done }">
                <span v-if="item._done">✓</span>
              </div>
              <div class="sub-item-body">
                <div class="sub-item-title" :class="{ 'line-through': item._done }">{{ item.title }}</div>
                <div class="sub-item-meta">
                  <span class="sub-item-tag" :class="item.type">{{ typeLabelMap[item.type] || item.type }}</span>
                  <span class="sub-item-from">{{ item.from }}</span>
                  <span class="sub-item-time">{{ item.time }}</span>
                </div>
              </div>
              <span v-if="item.urgent" class="sub-item-urgent">紧急</span>
            </div>
          </div>
        </div>

        <!-- 工作台子Tab内容 -->
        <WecomWorkbench v-else-if="chatSubTab === 'workbench'" class="chat-sub-content" />
      </template>

      <!-- 智能体模块（页内右侧承载 WorkAi Agent 完整页面，带自己的 sidebar+main） -->
      <WorkAiAgent v-else-if="activeTab === 'workai'" class="wecom-workai-wrap" />

      <!-- 通讯录模块（内部通过 Store 获取数据） -->
      <WecomContact v-else-if="activeTab === 'contact'" @chat-user="handleContactChat" @open-group="handleOpenGroup" />

      <!-- 应用模块 -->
      <WecomApps v-else-if="activeTab === 'workbench'" @open-service="handleOpenService" />

      <!-- 服务模块：左侧 nav 第3个 "服务" 按钮 → 政务服务办事大厅 -->
      <WecomHall v-else-if="activeTab === 'service'" />

      <!-- 服务设置：恢复原来的页面，不做编辑模式替换 -->
      <WecomServices v-else-if="activeTab === 'service-settings'" />

      <!-- 我的模块 -->
      <WecomProfile v-else-if="activeTab === 'profile'" />
    </main>
  </div>
</template>

<style scoped>
/* ─── 应用根容器：全屏铺满，柔和背景 ─── */
.wecom-app {
  width: 100%;
  height: 100vh;
  display: flex;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  /* 20260903-隔离 global.css 的 .page-host > div 干预。
     9601c3c 给 page-host 直接子 div 加了 flex:1 + flex-direction:column，
     目的是让普通后台页面的卡片自适应剩余高度；但 wecom 是独立全屏应用布局
    （左侧固定导航 + 右侧内容区），必须保持 row 方向，且不参与 flex 伸缩分配。
     加 !important 确保不被全局样式覆盖。 */
  flex-direction: row !important;
  flex: none !important;
}

/* ─── 内容主区域 ─── */
.wecom-main {
  flex: 1;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 12px;
  min-width: 0;
  min-height: 0;
}

/* ═══ 消息子Tab栏 ═══ */
.chat-sub-tab-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 44px;
  padding: 0 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px 12px 0 0;
  border-bottom: 1px solid var(--line-color);
  flex-shrink: 0;
}

/* 消息子Tab下的内容容器 */
:deep(.chat-sub-content) {
  flex: 1;
  min-height: 0;
  border-radius: 0 0 12px 12px !important;
}

/* 子Tab容器：与工作台 todo-read-tabs 一致的胶囊式分段控件 */
.chat-sub-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  background: var(--fill-2);
  padding: 3px;
  border-radius: 9px;
  height: 30px;
  box-sizing: border-box;
  flex-shrink: 0;
}

.chat-sub-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 24px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
  background: transparent;
  cursor: pointer;
  border: none;
  border-radius: 6px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  line-height: 1;
  height: 24px;
  box-sizing: border-box;
  flex-shrink: 0;
  user-select: none;
}

.chat-sub-tab:hover {
  color: rgb(var(--primary-color));
}

.chat-sub-tab.active {
  background: rgb(var(--container-bg-color));
  color: rgb(var(--primary-color));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  font-weight: 600;
}

/* 子Tab右上角角标（与工作台 todo-read-badge 同款红底白字胶囊） */
.chat-sub-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #ef4444;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  border-radius: 9px;
  line-height: 18px;
  flex-shrink: 0;
  box-sizing: border-box;
  z-index: 1;
}
.chat-sub-badge.is-many {
  padding: 0 4px;
  font-size: 9px;
}

.chat-sub-actions {
  display: flex;
  gap: 4px;
}

.sub-action-btn {
  width: 30px;
  height: 30px;
  border: none;
  background: transparent;
  border-radius: 6px;
  cursor: pointer;
  font-size: 18px;
  font-weight: 300;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
  transition: background 0.15s;
}

.sub-action-btn:hover {
  background: var(--fill-3);
}

/* ═══ 待办/通知面板 ═══ */
.chat-sub-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color));
  border-radius: 0 0 12px 12px;
  overflow: hidden;
  height: 100%;
}

.chat-sub-panel + .chat-sub-panel {
  border-radius: 0;
}

/* 确保wecom-chat跟在sub-tab-bar下面 */
.wecom-main > .wecom-chat {
  border-radius: 0 0 12px 12px;
  height: calc(100% - 44px);
}

.sub-list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
  flex-shrink: 0;
}

.sub-list-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.sub-list-count {
  font-size: 12px;
  color: var(--text-3);
}

.sub-list-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

.sub-list-scroll::-webkit-scrollbar {
  width: 4px;
}
.sub-list-scroll::-webkit-scrollbar-thumb {
  background: var(--fill-3);
  border-radius: 4px;
}

/* 待办/通知列表项 */
.sub-list-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  cursor: pointer;
  transition: background 0.15s;
  border-bottom: 1px solid var(--line-color);
}

.sub-list-item:hover {
  background: #f8f9fc;
}

.sub-list-item.done {
  opacity: 0.5;
}

.sub-item-check {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid var(--line-color);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 11px;
  color: transparent;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.sub-item-check.checked {
  background: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
  color: #fff;
}

.sub-item-body {
  flex: 1;
  min-width: 0;
}

.sub-item-title {
  font-size: 15px;
  color: var(--text-1);
  font-weight: 500;
  margin-bottom: 4px;
  line-height: 1.4;
}

.sub-item-title.line-through {
  text-decoration: line-through;
  color: var(--text-3);
}

.sub-item-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-3);
}

.sub-item-tag {
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
}

.sub-item-tag.approval {
  background: var(--danger-soft);
  color: #ef4444;
}
.sub-item-tag.task {
  background: #eff6ff;
  color: #3b82f6;
}
.sub-item-tag.notice {
  background: color-mix(in srgb, rgb(var(--primary-color)) 6%, var(--mix-base));
  color: rgb(var(--primary-color));
}
.sub-item-tag.cc {
  background: #f5f3ff;
  color: #8b5cf6;
}

.sub-item-from {
  color: var(--text-3);
}

.sub-item-time {
  color: var(--text-4);
}

.sub-item-urgent {
  padding: 2px 8px;
  background: var(--danger-soft);
  color: #ef4444;
  font-size: 11px;
  border-radius: 4px;
  font-weight: 600;
  flex-shrink: 0;
}

/* 通知特有样式 */
.notice-item {
  align-items: flex-start;
}

.notice-item-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex-shrink: 0;
}

.notice-title {
  font-size: 15px;
  font-weight: 600;
}

.notice-summary {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.5;
  margin-bottom: 4px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>

<!--
  ═══ 全局：隐藏 wecom 内所有滚动条（保留滚动能力）═══
  非 scoped，作用域由 .wecom-app 前缀限定，不会污染其他页面。
  各子组件内已有的 ::-webkit-scrollbar 规则被此处统一覆盖；
  若日后想恢复显示滚动条，直接删掉本 style 块即可，子组件原样式会自动生效。
-->
<style>
/* Firefox / IE / 旧 Edge */
.wecom-app,
.wecom-app * {
  scrollbar-width: none;
  -ms-overflow-style: none;
}

/* Chrome / Edge / Safari 原生滚动条 */
.wecom-app::-webkit-scrollbar,
.wecom-app *::-webkit-scrollbar {
  width: 0 !important;
  height: 0 !important;
  display: none !important;
}

/* naive-ui NScrollbar 的模拟滚动条轨道（聊天消息区在用） */
.wecom-app .n-scrollbar-rail,
.wecom-app .n-scrollbar > .n-scrollbar-rail {
  display: none !important;
}
</style>

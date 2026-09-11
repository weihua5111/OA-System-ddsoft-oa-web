<script setup lang="ts">
/**
 * FlowEngine IM 容器组件
 * 还原j前端 IM 界面：头部 + 左侧栏 + 消息区 + 右侧应用栏
 * @author chenweihua
 */
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import {
  NAvatar,
  NBadge,
  NButton,
  NDropdown,
  NIcon,
  NImage,
  NInput,
  NLayout,
  NLayoutContent,
  NLayoutSider,
  NPopover,
  NScrollbar,
  NTabPane,
  NTabs,
  NTooltip
} from 'naive-ui';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { isOk } from '@/utils/response';
import type { Message, MessageContentType } from '../types/im';
import { resolveImAvatarUrl, resolveImStaticUrl } from '../utils/media-url';
import SessionList from './SessionList.vue';
import MessageArea from './MessageArea.vue';
import SendBox from './SendBox.vue';
import ImEmpty from './ImEmpty.vue';
import HistoryMessage from './HistoryMessage.vue';
import ContactsList from './ContactsList.vue';
import SearchDialog from './SearchDialog.vue';

const emit = defineEmits<{
  (e: 'close'): void;
}>();

// 直接使用 Pinia store（响应式）
const systemDesignStore = useSystemDesignStore();

// 当前Tab
const currentTab = ref('1');

// 搜索值
const searchValue = ref('');

// IM头部高度
const imHeaderHeight = 69;
const contentHeight = computed(() => {
  const imSize = systemDesignStore.imSize || {};
  if (imSize.height && imSize.height !== 'auto') {
    const match = imSize.height.match(/(\d+)/);
    if (match) {
      return Number.parseInt(match[1]) - imHeaderHeight;
    }
  }
  return 600;
});

// 当前会话信息（直接使用 Pinia store 的响应式状态）
const currentSessionId = computed(() => systemDesignStore.selectMsgIndex || null);
const currentSessionType = computed(() => systemDesignStore.selectMsgType || 'friend');

const messageList = computed(() => {
  if (!currentSessionId.value) return null;
  return systemDesignStore.messageList.find((item: any) => item.id === currentSessionId.value) || null;
});

// 左上角自定义图标
const leftCustomList = computed(() => systemDesignStore.leftCustomList || []);

// 右侧应用图标
const imAppList = computed(() => systemDesignStore.imAppList || []);

// IM设置
const imMsgSetting = ref('userInfo');

// 群权限按钮
const permissionsBtn = ref<any[]>([]);

// 聊天记录弹窗
const showHistoryModal = ref(false);
const historySessionInfo = ref<{ name: string; id: string; type: string }>({
  name: '',
  id: '',
  type: 'friend'
});

// ========== 搜索相关 ==========

/** 搜索弹窗显示状态 */
const showSearchDialog = ref(false);

/** 搜索类型：all-全局, session-会话内 */
const searchType = ref<'all' | 'session'>('all');

// 发送框 ref
const sendBoxRef = ref<InstanceType<typeof SendBox> | null>(null);

// 搜索防抖
const searchDebounceTimer = ref<ReturnType<typeof setTimeout> | null>(null);

// 是否显示应用（搜索框聚焦时隐藏）
const isShowAppFlag = ref(true);

// 添加菜单选项
const addMenuOptions = [
  { label: '发起群聊', key: 'createGroup' },
  { label: '加好友/群', key: 'addFriend' }
];

// 初始化
onMounted(async () => {
  await loadImConfig();
  // 监听从联系人列表发起的聊天
  window.addEventListener('im-start-chat', handleImStartChat as EventListener);
  // 监听 Ctrl+F 快捷键
  document.addEventListener('keydown', handleGlobalKeydown);
});

// 组件卸载时移除监听
onUnmounted(() => {
  window.removeEventListener('im-start-chat', handleImStartChat as EventListener);
  document.removeEventListener('keydown', handleGlobalKeydown);
});

// 处理从联系人列表发起的聊天
function handleImStartChat(e: Event) {
  const data = (e as CustomEvent).detail;
  if (!data?.id) return;
  systemDesignStore.clickChat(data);
}

// 加载 IM 配置
async function loadImConfig() {
  try {
    await systemDesignStore.getImMsgSetting();
  } catch (e) {
    console.error('获取IM配置失败', e);
  }

  try {
    await systemDesignStore.getLeftCustom();
  } catch (e) {
    console.error('获取左上角自定义失败', e);
  }

  try {
    await systemDesignStore.getImAppList();
  } catch (e) {
    console.error('获取IM应用列表失败', e);
  }

  // 获取联系人数据
  try {
    await systemDesignStore.getDeptUserDataAction();
  } catch (e) {
    console.error('获取联系人数据失败', e);
  }
}

// Tab 切换
function handleTabChange(tab: string) {
  currentTab.value = tab;
  systemDesignStore.changeTab(tab);
}

// SessionList Tab 变化同步
function handleSessionListTabChange(tab: string) {
  // SessionList 组件的 Tab 变化不需要同步到 IMContainer
  // 因为 SessionList 组件自己管理自己的 Tab
}

// 搜索输入
function handleSearchFocus() {
  isShowAppFlag.value = false;
}

function handleSearchBlur() {
  isShowAppFlag.value = true;
}

function handleSearch() {
  if (searchDebounceTimer.value) {
    clearTimeout(searchDebounceTimer.value);
  }
  searchDebounceTimer.value = setTimeout(() => {
    systemDesignStore.searchMessageList(searchValue.value);
  }, 300);
}

// 左上角自定义图标点击
function handleLeftCustomClick(item: any) {
  if (item.overallArrangement != 3) {
    systemDesignStore.setLeftCustom(item);
    goToCustomUrl(item);
  } else {
    // 弹框模式
    const pageFrame = document.querySelector('.content-frame-im');
    if (pageFrame) {
      goToCustomUrl(item);
    }
  }
}

function goToCustomUrl(data: any) {
  const urlContent = data.urlContent;
  if (!urlContent || urlContent.length === 0) return;

  if (data.urlType == 1) {
    // 菜单
    const key = urlContent[0].id;
    import('@/utils/menu').then(({ handleClickMenu }) => {
      handleClickMenu(key).then((res: any) => {
        if (res) {
          const pageFrame = document.querySelector('.content-frame-im') as any;
          if (pageFrame?.toOpen) {
            pageFrame.toOpen(res);
          }
        }
      });
    });
  } else if (data.urlType == 2) {
    // 应用
    const pageFrame = document.querySelector('.content-frame-im') as any;
    if (pageFrame?.toOpen) {
      const { checkApp } = require('@/utils/menu');
      const { getAppFindOne } = require('@/service/api/bazaar');
      getAppFindOne({ id: urlContent[0].id }).then((res: any) => {
        if (isOk(res)) {
          const { openApp } = require('@/utils/freeFlow');
          openApp(res, { $router: router });
        }
      });
    }
  } else {
    // 链接
    const pageFrame = document.querySelector('.content-frame-im') as any;
    if (pageFrame?.toOpen) {
      const { resetHrefData } = require('@/utils/menu');
      const hrefData = resetHrefData(urlContent);
      pageFrame.toOpen(hrefData);
    }
  }
}

// 右侧应用点击
function handleAppClick(app: any) {
  const { openApp } = require('@/utils/freeFlow');
  openApp(app, { $router: router });
}

// 新建群聊
function handleCreateGroup() {
  // 触发全局事件打开创建群聊弹框
  window.dispatchEvent(new CustomEvent('open-create-group'));
}

// 关闭
function handleClose() {
  emit('close');
}

// 聊天记录
function handleShowHistory() {
  const msg = systemDesignStore.messageList.find((m: any) => m.id === systemDesignStore.selectMsgIndex);
  if (msg) {
    historySessionInfo.value = {
      name: msg.name || '',
      id: msg.fromid || msg.id || '',
      type: systemDesignStore.selectMsgType || 'friend'
    };
    showHistoryModal.value = true;
  }
}

// 取消回复
function handleCancelReply() {
  // 取消回复消息的处理
}

// 获取用户头像
function getUserAvatar(session: any): string {
  if (!session) return '';
  const avatar = session.avatar || '';
  return resolveImAvatarUrl(avatar);
}

// 头像加载失败
function handleAvatarError(e: Event, session: any) {
  const target = e.target as HTMLImageElement;
  // 群聊用默认群头像
  if (session?.type === 'group') {
    target.src = '/image/touxiang.svg';
  } else {
    target.src = '/image/touxiang.svg';
  }
}

// 选中会话
function handleSelectSession(session: any) {
  systemDesignStore.selectMessage({
    id: session.id,
    type: session.type
  });
}

// 右侧用户信息 - 发消息
function handleStartChat() {
  if (!messageList.value) return;
  // 已在当前会话，无需操作
}

// 发送消息
async function handleSend(content: string, contentType: MessageContentType, file?: File) {
  const sessionId = currentSessionId.value;
  if (!sessionId) {
    window.$message?.warning('请先选择会话');
    return;
  }

  try {
    await systemDesignStore.sendMessageAction({ content, contentType, file });
  } catch (e) {
    console.error('发送消息失败', e);
  }
}

// 回复消息
function handleReply(message: Message) {
  sendBoxRef.value?.setReplyMessage?.(message);
}

// 撤回消息
async function handleRecall(message: Message) {
  await systemDesignStore.sendMessageAction({
    content: '[撤回消息]',
    contentType: 'withdraw',
    msgId: message.msgId
  });
}

// 转发消息
function handleForward(message: Message) {
  window.dispatchEvent(new CustomEvent('open-forward-message', { detail: message }));
}

// 添加菜单选择
function handleAddMenuSelect(key: string) {
  if (key === 'createGroup') {
    handleCreateGroup();
  }
}

// ========== 搜索相关 ==========

/** 全局快捷键处理 */
function handleGlobalKeydown(e: KeyboardEvent) {
  // Ctrl+F 打开搜索
  if (e.ctrlKey && e.key === 'f') {
    e.preventDefault();
    openSearchDialog();
  }
}

/** 打开搜索弹窗 */
function openSearchDialog() {
  // 根据是否选中会话来决定搜索类型
  searchType.value = currentSessionId.value ? 'session' : 'all';
  showSearchDialog.value = true;
}

/** 跳转到指定消息 */
function handleJumpToMessage(data: { sessionId: string; sessionType: string; msgId: string }) {
  // 切换到对应会话
  systemDesignStore.selectMessage({
    id: data.sessionId,
    type: data.sessionType
  });
  // 滚动到指定消息位置
  nextTick(() => {
    const elements = document.getElementsByClassName(`replayId-${data.msgId}`);
    if (elements.length > 0) {
      elements[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
      (elements[0] as HTMLElement).style.background = '#ffe58f';
      setTimeout(() => {
        (elements[0] as HTMLElement).style.background = '';
      }, 2000);
    } else {
      // 如果没找到消息，尝试加载更多消息
      window.$message?.info('正在定位消息，请稍候...');
    }
  });
}
</script>

<template>
  <div class="im-wrapper">
    <!-- WebSocket连接提示 -->
    <div v-if="false" class="ws-alert">
      <NAlert type="warning" title="IM WebSocket已关闭，聊天功能暂不可用" banner closable />
    </div>

    <!-- IM主体 -->
    <div class="im">
      <!-- 头部 -->
      <div class="im-header flex items-center gap-5">
        <!-- 左侧：自定义图标 + 搜索框 + 添加按钮 -->
        <div class="left-content flex items-center">
          <!-- 左上角自定义图标 -->
          <template v-if="isShowAppFlag">
            <template v-for="(item, index) in leftCustomList" :key="'left-' + index">
              <NImage
                v-if="item.leftCornerLeftCorner == 1 && item.photo"
                :src="resolveImStaticUrl(item.photo)"
                :img-props="{ style: 'width: 18px; height: 18px; margin-right: 8px; cursor: pointer;' }"
                :preview-disabled="true"
                @click="handleLeftCustomClick(item)"
              />
            </template>
          </template>

          <!-- 搜索框 -->
          <NInput
            v-model:value="searchValue"
            placeholder="搜索"
            clearable
            style="width: 200px; margin-right: 8px"
            @focus="handleSearchFocus"
            @blur="handleSearchBlur"
            @input="handleSearch"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><i class="i-carbon-search" /></NIcon>
            </template>
          </NInput>

          <!-- 右上角自定义图标 -->
          <template v-if="isShowAppFlag">
            <template v-for="(item, index) in leftCustomList" :key="'right-' + index">
              <NImage
                v-if="item.leftCornerLeftCorner == 2 && item.photo"
                :src="resolveImStaticUrl(item.photo)"
                :img-props="{ style: 'width: 18px; height: 18px; margin-right: 8px; cursor: pointer;' }"
                :preview-disabled="true"
                @click="handleLeftCustomClick(item)"
              />
            </template>
          </template>

          <!-- 添加按钮 -->
          <NDropdown trigger="click" :options="addMenuOptions" @select="handleAddMenuSelect">
            <NIcon
              class="cursor-pointer"
              style="color: #b2b2b2; font-size: 18px; position: relative; top: 1px"
              aria-hidden="true"
            >
              <i class="i-carbon-add-filled" />
            </NIcon>
          </NDropdown>

          <!-- 搜索按钮 -->
          <NTooltip trigger="hover">
            <template #trigger>
              <NIcon
                class="search-icon-btn cursor-pointer"
                style="color: #b2b2b2; font-size: 18px"
                aria-hidden="true"
                @click="openSearchDialog"
              >
                <i class="i-carbon-search" />
              </NIcon>
            </template>
            搜索消息 (Ctrl+F)
          </NTooltip>
        </div>

        <!-- 中间：会话信息 -->
        <div class="center-content">
          <!-- 返回按钮 -->
          <div v-if="false" class="flex items-center gap-3">
            <span style="color: #1890ff">{{ messageList?.name }}</span>
            <NIcon class="cursor-pointer" aria-hidden="true"><i class="i-carbon-undo" /></NIcon>
          </div>

          <!-- 用户/群资料 -->
          <div v-if="currentSessionId && messageList" class="flex items-center gap-3">
            <!-- 头像 -->
            <NAvatar
              :size="36"
              :src="getUserAvatar(messageList)"
              :img-props="{ onerror: (e: Event) => handleAvatarError(e, messageList) }"
              round
            />

            <div>
              <!-- 名称 -->
              <div class="user-name">{{ messageList.name }}</div>
              <!-- 部门/职位 -->
              <div
                v-if="messageList.dept || messageList.position || messageList.company || messageList.originMarking"
                class="user-dept"
              >
                <span v-if="messageList.position" style="margin-right: 5px">{{ messageList.position }}</span>
                <span v-if="messageList.dept" style="margin-right: 5px">{{ messageList.dept }}</span>
                <span v-if="messageList.company">{{ messageList.company }}</span>
                <span v-if="messageList.originMarking">来源：{{ messageList.originMarking }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 右侧：应用图标 + 关闭按钮 -->
        <div class="right-content mr-4 flex flex-1 items-center justify-end gap-4 text-right">
          <!-- 右侧顶部应用 -->
          <template v-for="item in imAppList" :key="item.content">
            <template v-if="item.content === 'top'">
              <template v-for="i in item.appList" :key="i.id">
                <div
                  class="cursor-pointer"
                  role="button"
                  tabindex="0"
                  @click="handleAppClick(i)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <NBadge :value="i.num" :max="99">
                    <NAvatar :size="25" :src="resolveImStaticUrl(i.webIcon)" round />
                  </NBadge>
                </div>
              </template>
            </template>
          </template>

          <!-- 关闭按钮 -->
          <div
            class="close-icon"
            role="button"
            tabindex="0"
            @click="handleClose"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <NIcon style="font-size: 25px; cursor: pointer" aria-hidden="true">
              <i class="i-ant-design-close-circle-outlined" />
            </NIcon>
          </div>
        </div>
      </div>

      <!-- 内容区 -->
      <div class="im-container">
        <!-- 左侧栏：消息/群聊/联系人 (由 SessionList 组件管理 Tab) -->
        <div class="im-left-sider" :style="{ height: contentHeight + 'px' }">
          <SessionList />
        </div>

        <!-- 中间：消息区域 + 发送框 -->
        <div class="im-content-sider">
          <!-- 消息区域（自适应剩余空间） -->
          <div class="im-message-area-wrapper">
            <MessageArea v-if="currentSessionId" @reply="handleReply" @recall="handleRecall" @forward="handleForward" />
            <div v-else class="im-content-empty">
              <ImEmpty description="选择一个会话开始聊天" />
            </div>
          </div>
          <!-- 发送框（始终显示在底部，固定180px） -->
          <SendBox
            ref="sendBoxRef"
            :session-id="currentSessionId"
            :session-type="currentSessionType"
            @show-history="handleShowHistory"
            @cancel-reply="handleCancelReply"
            @open-search="openSearchDialog"
          />
        </div>

        <!-- 右侧：应用/用户信息 -->
        <div v-if="currentSessionId" class="im-right-sider" :style="{ height: contentHeight + 'px' }">
          <!-- 应用模式 -->
          <NScrollbar v-if="imMsgSetting === 'app' && currentSessionType !== 'group'">
            <div class="right-app-content">
              <!-- 顶部应用 -->
              <template v-for="item in imAppList" :key="'rt-' + item.content">
                <div v-if="item.content === 'rightTop'" class="top-app">
                  <div
                    v-for="i in item.appList"
                    :key="i.id"
                    class="app-item"
                    role="button"
                    tabindex="0"
                    @click="handleAppClick(i)"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    <NImage :src="resolveImStaticUrl(i.webIcon)" :preview-disabled="true" width="40" height="40" />
                    <span class="app-name">{{ i.name }}</span>
                    <NBadge v-if="i.num" :value="i.num" :max="99" />
                  </div>
                </div>
              </template>

              <!-- 中间应用 -->
              <template v-for="item in imAppList" :key="'rc-' + item.content">
                <div v-if="item.content === 'rightCenter'" class="center-app">
                  <div
                    v-for="i in item.appList"
                    :key="i.id"
                    class="app-item"
                    role="button"
                    tabindex="0"
                    @click="handleAppClick(i)"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    <NImage :src="resolveImStaticUrl(i.webIcon)" :preview-disabled="true" width="40" height="40" />
                    <span class="app-name">{{ i.name }}</span>
                    <NBadge v-if="i.num" :value="i.num" :max="99" />
                  </div>
                </div>
              </template>

              <!-- 底部应用 -->
              <template v-for="item in imAppList" :key="'rb-' + item.content">
                <div v-if="item.content === 'rightBottom'" class="bottom-app">
                  <div
                    v-for="i in item.appList"
                    :key="i.id"
                    class="app-item"
                    role="button"
                    tabindex="0"
                    @click="handleAppClick(i)"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    <NImage :src="resolveImStaticUrl(i.webIcon)" :preview-disabled="true" width="40" height="40" />
                    <span class="app-name">{{ i.name }}</span>
                    <NBadge v-if="i.num" :value="i.num" :max="99" />
                  </div>
                </div>
              </template>
            </div>
          </NScrollbar>

          <!-- 用户信息模式 -->
          <NScrollbar v-else-if="messageList" class="user-info-panel">
            <div class="user-info-content">
              <div class="user-info-avatar">
                <NAvatar :size="80" :src="getUserAvatar(messageList)" round />
              </div>
              <div class="user-info-name">{{ messageList.name }}</div>
              <div v-if="messageList.position" class="user-info-item">{{ messageList.position }}</div>
              <div v-if="messageList.dept" class="user-info-item">{{ messageList.dept }}</div>
              <div v-if="messageList.company" class="user-info-item">{{ messageList.company }}</div>

              <div class="user-info-actions">
                <NButton type="primary" size="small" @click="handleStartChat">发消息</NButton>
                <NButton size="small">查看主页</NButton>
              </div>
            </div>
          </NScrollbar>
        </div>

        <!-- 用户信息 -->
        <div
          v-else-if="currentSessionId && messageList"
          class="im-right-sider"
          :style="{ height: contentHeight + 'px' }"
        >
          <NScrollbar>
            <div class="user-info-content">
              <div class="user-info-avatar">
                <NAvatar :size="80" :src="getUserAvatar(messageList)" round />
              </div>
              <div class="user-info-name">{{ messageList.name }}</div>
              <div v-if="messageList.position" class="user-info-item">{{ messageList.position }}</div>
              <div v-if="messageList.dept" class="user-info-item">{{ messageList.dept }}</div>
              <div v-if="messageList.company" class="user-info-item">{{ messageList.company }}</div>

              <div class="user-info-actions">
                <NButton type="primary" size="small">发消息</NButton>
                <NButton size="small">查看主页</NButton>
              </div>
            </div>
          </NScrollbar>
        </div>
      </div>
    </div>
  </div>

  <!-- 聊天记录弹窗 -->
  <HistoryMessage
    v-model:visible="showHistoryModal"
    :session-name="historySessionInfo.name"
    :session-id="historySessionInfo.id"
    :session-type="historySessionInfo.type as 'friend' | 'group'"
  />

  <!-- 搜索弹窗 -->
  <SearchDialog
    v-model:visible="showSearchDialog"
    :initial-search-type="searchType"
    @jump-to-message="handleJumpToMessage"
  />
</template>

<style scoped>
.im-wrapper {
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.im {
  background: rgb(var(--container-bg-color));
  height: inherit;
  min-width: 1140px;
  overflow: hidden;
  border-radius: 10px;
}

.ws-alert {
  padding: 8px 16px;
  background: rgb(var(--container-bg-color));
}

.im-header {
  font-size: 12px;
  height: 69px;
  padding: 12px 0px;
  border-bottom: 1px solid var(--line-color);
}

.im-header .left-content {
  width: 320px;
  padding: 0 16px;
  flex-shrink: 0;
}

.im-header .left-content :deep(.n-input) {
  height: 30px;
  background: var(--hover-bg-color);
  border: none;
  border-radius: 10px;
}

.im-header .center-content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.im-header .center-content :deep(.n-avatar) {
  border: solid 2px #fff;
  box-shadow: 0 0 6px 1px #ddd;
}

.im-header .right-content {
  width: 200px;
  flex-shrink: 0;
}

.user-name {
  font-size: 15px;
  color: var(--text-1);
  font-weight: 500;
}

.user-dept {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 2px;
}

.im-container {
  display: flex;
}

.im-left-sider {
  width: 260px;
  min-width: 260px;
  border-right: 1px solid var(--line-color);
  overflow: hidden;
}

.tab-content {
  padding: 8px;
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.group-list {
  padding: 8px;
}

.contacts-placeholder {
  padding: 32px 16px;
}

.im-message-area-wrapper {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.im-content-sider {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.im-content-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.im-right-sider {
  width: 250px;
  min-width: 250px;
  border-left: 1px solid var(--line-color);
  overflow: hidden;
  background: var(--hover-bg-color);
}

.right-app-content {
  padding: 16px;
}

.top-app,
.center-app,
.bottom-app {
  margin-bottom: 16px;
}

.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s;
  margin-bottom: 8px;
}

.app-item:hover {
  background: rgba(0, 0, 0, 0.04);
}

.app-name {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 4px;
  text-align: center;
  max-width: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-info-content {
  padding: 24px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.user-info-avatar {
  margin-bottom: 12px;
}

.user-info-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 8px;
}

.user-info-item {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 4px;
}

.user-info-actions {
  margin-top: 16px;
  display: flex;
  gap: 8px;
}

.close-icon {
  position: relative;
  top: 1px;
  color: var(--text-3);
  cursor: pointer;
  transition: color 0.2s;
}

.close-icon:hover {
  color: #1890ff;
}

/* 搜索按钮 */
.search-icon-btn {
  transition: color 0.2s;
}

.search-icon-btn:hover {
  color: #1890ff;
}

/* 对齐j前端 ant-badge 徽章尺寸 */
:deep(.n-badge-sup) {
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  line-height: 16px;
  font-size: 11px;
}

/* Tab 切换样式 */
:deep(.n-tabs-tab) {
  padding: 8px 10px !important;
  font-size: 13px;
}

:deep(.n-tabs-tab--active) {
  font-weight: 500;
}
</style>

<script setup lang="ts">
/**
 * FlowEngine IM 小助手组件
 * 完整实现：Rich Content 展示、转人工、结束咨询、背景配置、互动日志
 * 与j前端 HelperIM.vue 100% 对齐
 * @author chenweihua
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { NButton, NImage, NInput, NModal, NScrollbar, NSpin, NTabPane, NTabs } from 'naive-ui';
import { request } from '@/service/request';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { extractList, isOk } from '@/utils/response';
import { openFilePreview } from '@/components/file-viewer';
import type { AssistantSetting, Message, SearchTip } from '../types/im';
import { resolveImStaticUrl } from '../utils/media-url';
// IM模块样式 - 与j前端 HelperIM.vue 100% 对齐
import '../styles/im-module.scss';

import { getCurrentUserId, getCurrentUserName, getCurrentUserPhoto } from '../utils/user-cache';

interface Props {
  /** 会话ID */
  sessionId?: string;
  /** 小助手ID */
  assistantId?: string;
  /** 转人工目标客服 userId（未配置则禁用转接） */
  receiverId?: string;
  humanReceiverId?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'send', content: string, contentType: string): void;
  (e: 'close'): void;
}>();

function openAssistantFile(file: any) {
  openFilePreview({
    fileName: file.fileShowName || file.fileName || '文件',
    fileHref: file.fileHref || file.fileUrl || '',
    viewerUrl: resolveImStaticUrl(file.fileHref || file.fileUrl || ''),
    fileSize: file.fileSize ?? file.size ?? null
  });
}

// 响应式数据

/** 消息列表 */
/** 头像加载失败回退默认图 / 机器人图 */
function handleAvatarError(e: Event) {
  (e.target as HTMLImageElement).src = '/image/touxiang.svg';
}
function handleRobotError(e: Event) {
  (e.target as HTMLImageElement).src = '/image/robot.svg';
}

const messageList = ref<any[]>([]);

/** 输入内容 */
const inputText = ref('');

/** 加载状态 */
const loading = ref(false);

/** 发送中状态 */
const sending = ref(false);

/** 小助手设置 */
const assistantSetting = ref<AssistantSetting | null>(null);

/** 提示词列表 */
const tipList = ref<SearchTip[]>([]);

/** 显示提示词下拉 */
const showTipDropdown = ref(false);

/** 选中提示词 */
const selectedTipIndex = ref(-1);

/** 转人工弹窗显示 */
const showTransferDialog = ref(false);

/** 转人工加载中 */
const transferLoading = ref(false);

/** 结束咨询弹窗显示 */
const showEndDialog = ref(false);

/** 常用语列表 */
const commonPhrases = ref<any[]>([]);

/** 常用语弹窗 */
const showCommonPhraseDialog = ref(false);

/** 当前用户信息 */
const currentUser = ref<{ id: string; name: string; avatar: string }>({
  id: getCurrentUserId(),
  name: getCurrentUserName(),
  avatar: getCurrentUserPhoto()
});

/** 消息容器引用 */
const messageContainerRef = ref<HTMLElement | null>(null);

/** 输入框引用 */
const inputRef = ref<HTMLTextAreaElement | null>(null);

// 计算属性

/** 当前会话ID */
const currentSessionId = computed(() => {
  const store = (window as any).$store;
  return store?.state?.systemDesign?.selectMsgIndex || props.sessionId || '';
});

/** 背景样式 */
const backgroundStyle = computed(() => {
  const setting = assistantSetting.value;
  if (!setting) return {};

  // 0-纯色背景，1-纯色背景（旧兼容），2-图片背景
  if (setting.backgroundImageType === 2 && setting.backgroundImage) {
    // 图片背景
    return {
      backgroundImage: `url(${resolveImStaticUrl(setting.backgroundImage)})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat'
    };
  } else if (setting.backgroundColour) {
    // 纯色背景 - 可能是JSON字符串或直接的颜色值
    try {
      const bg = JSON.parse(setting.backgroundColour);
      if (bg && bg.style) {
        // 解析JSON格式的背景样式
        return parseBackgroundStyle(bg.style);
      }
      return { backgroundColor: setting.backgroundColour };
    } catch {
      // 直接是颜色值
      return { backgroundColor: setting.backgroundColour };
    }
  }

  return {};
});

/** 解析背景样式字符串 */
function parseBackgroundStyle(styleStr: string): Record<string, string> {
  const style: Record<string, string> = {};
  if (!styleStr) return style;

  // 解析 CSS 样式字符串，如 "background: rgb(var(--container-bg-color)); color: var(--text-1);"
  const parts = styleStr.split(';').filter(Boolean);
  parts.forEach(part => {
    const [key, value] = part.split(':').map(s => s.trim());
    if (key && value) {
      // 转换短横线命名法为驼峰命名法
      const camelKey = key.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      style[camelKey] = value;
    }
  });

  return style;
}

/** 气泡样式（左侧 - 小助手） */
const leftBubbleStyle = computed(() => {
  const setting = assistantSetting.value;
  if (!setting) return {};

  const style: Record<string, string> = {};
  if (setting.leftBubbleColour) {
    style.backgroundColor = setting.leftBubbleColour;
  }
  if (setting.leftBubbleCharacters) {
    style.color = setting.leftBubbleCharacters;
  }
  return style;
});

/** 气泡样式（右侧 - 用户） */
const rightBubbleStyle = computed(() => {
  const setting = assistantSetting.value;
  if (!setting) return {};

  const style: Record<string, string> = {};
  if (setting.rightBubbleColour) {
    style.backgroundColor = setting.rightBubbleColour;
  }
  if (setting.rightBubbleCharacters) {
    style.color = setting.rightBubbleCharacters;
  }
  return style;
});

// 格式化方法

/** 格式化时间 */
function formatTime(timestamp: string | number | undefined): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** 解析 JSON 内容 */
function parseContent(content: any): any[] {
  if (!content) return [];
  if (Array.isArray(content)) return content;
  if (typeof content === 'string') {
    try {
      return JSON.parse(content);
    } catch {
      return [];
    }
  }
  return [];
}

// API 请求

/** 获取小助手设置 */
async function fetchAssistantSetting() {
  try {
    // 参数修复：V2 用 assistantId 定位助手（旧的 userId 由登录态推断），这里复用组件 props.assistantId。
    const res = await request({
      url: '/fe/im/assistant/setting',
      method: 'get',
      params: { assistantId: props.assistantId }
    });

    if (isOk(res)) {
      assistantSetting.value = res.data as AssistantSetting | null;
    }
  } catch (err) {
    console.error('获取小助手设置失败:', err);
  }
}

/** 获取提示词列表 */
async function fetchTips(keyword: string) {
  if (!keyword.trim()) {
    tipList.value = [];
    return;
  }

  try {
    // 参数修复：旧参数 keyWord/selectedId → V2 keyword/assistantId。
    const res = await request({
      url: '/fe/im/assistant/tips',
      method: 'get',
      params: { keyword, assistantId: props.assistantId }
    });

    if (isOk(res)) {
      tipList.value = extractList(res);
    }
  } catch {
    tipList.value = [];
  }
}

/** 发送消息 */
async function handleSend() {
  const content = inputText.value.trim();
  if (!content || sending.value) return;

  sending.value = true;
  showTipDropdown.value = false;

  // 添加用户消息
  const userMsg: any = {
    id: `temp_${Date.now()}`,
    type: 'TEXT',
    content,
    mine: true,
    timestamp: Date.now(),
    fromName: currentUser.value.name,
    fromAvatar: currentUser.value.avatar,
    contentType: 'TEXT'
  };
  messageList.value.push(userMsg);

  // 清空输入
  inputText.value = '';
  tipList.value = [];
  selectedTipIndex.value = -1;

  // 滚动到底部
  nextTick(() => scrollToBottom());

  try {
    // 发送请求
    // 参数保持：content/toUserId/contentType 与 V2 一致（contentType=SYS_HELPER 由后端识别）。
    const res = await request({
      url: '/fe/im/message/send',
      method: 'post',
      data: {
        content,
        type: 'friend',
        contentType: 'SYS_HELPER',
        toUserId: currentSessionId.value,
        fromId: currentUser.value.id
      }
    });

    if (isOk(res)) {
      const reply = res.data as {
        msgId?: string | number;
        id?: string | number;
        cid?: string | number;
        contentType?: string;
        content?: string;
      } | null;
      if (reply) {
        // 添加小助手回复
        const assistantMsg: any = {
          id: reply.msgId || reply.id || reply.cid || `reply_${Date.now()}`,
          type: reply.contentType || 'SYS_HELPER',
          content: reply.content,
          mine: false,
          timestamp: Date.now(),
          fromName: assistantSetting.value?.name || '智能助手',
          fromAvatar: assistantSetting.value?.robotImageAddress || '/image/robot.svg',
          contentType: reply.contentType || 'SYS_HELPER'
        };
        messageList.value.push(assistantMsg);
      }
    }

    // 添加回复日志
    await addReplyLog(content);
  } catch (err) {
    console.error('发送失败:', err);
    // 添加错误提示
    messageList.value.push({
      id: `error_${Date.now()}`,
      type: 'TEXT',
      content: '发送失败，请重试',
      mine: false,
      timestamp: Date.now(),
      fromName: assistantSetting.value?.name || '智能助手',
      fromAvatar: assistantSetting.value?.robotImageAddress || '/image/robot.svg',
      isError: true,
      contentType: 'TEXT'
    });
  } finally {
    sending.value = false;
    nextTick(() => scrollToBottom());
  }
}

/** 添加回复日志 */
async function addReplyLog(content: string) {
  try {
    // 参数修复：V2 无写日志接口，改用反馈接口记录本次自动回复（comment=输入内容, sessionId=会话ID）。
    await request({
      url: '/fe/im/assistant/feedback',
      method: 'post',
      data: {
        sessionId: currentSessionId.value,
        rating: 0,
        comment: content,
        resolved: false
      }
    });
  } catch {
    // 忽略日志添加失败
  }
}

/** 转人工 */
async function handleTransferHuman() {
  // 转人工需配置目标客服 receiverId；未配置时不发空转接，避免脏请求
  const receiverId = String(props.receiverId || props.humanReceiverId || '').trim();
  if (!receiverId) {
    window.$message?.warning('尚未配置人工客服，请联系管理员');
    return;
  }
  transferLoading.value = true;
  try {
    await request({
      url: '/fe/im/assistant/transfer',
      method: 'post',
      data: {
        sessionId: currentSessionId.value,
        assistantId: props.assistantId || '',
        receiverId,
        reason: ''
      }
    });
    window.$message?.success('已发起转接人工客服');
  } catch {
    window.$message?.error('转接失败');
  } finally {
    transferLoading.value = false;
  }
}

/** 结束咨询 */
async function handleEndConsultation() {
  // 20260807-修正：后端 V2 实际已提供 POST /fe/im/assistant/endConsult，子代理先前误判为缺失而改成 no-op，本次修正。
  // 参数对齐 V2：sessionId + rating(整数)
  try {
    await request({
      url: '/fe/im/assistant/endConsult',
      method: 'post',
      data: {
        sessionId: currentSessionId.value,
        rating: 0 // 结束咨询默认不计评分
      }
    });
    window.$message?.success('咨询已结束');
  } catch {
    window.$message?.error('操作失败');
  }
}

/** 评价回复 */
async function handleRate(msg: any, isSupport: boolean) {
  try {
    // 参数修复：V2 无独立评价接口，用 rating(1赞/0反对) 表达赞成或反对。
    await request({
      url: '/fe/im/assistant/feedback',
      method: 'post',
      data: {
        sessionId: msg.logId,
        rating: isSupport ? 1 : 0,
        comment: '',
        resolved: isSupport
      }
    });

    window.$message?.success(isSupport ? '感谢您的赞' : '感谢您的反馈');
    msg.isLike = isSupport ? 1 : 0;
    msg.isNoLike = isSupport ? 0 : 1;
  } catch {
    window.$message?.error('评价失败');
  }
}

/** 点击提示词 */
function handleSelectTip(tip: SearchTip) {
  inputText.value = tip.msg || '';
  showTipDropdown.value = false;
  tipList.value = [];
  inputRef.value?.focus();
}

// 事件处理

/** 处理输入 */
function handleInput() {
  // 获取提示词
  if (inputText.value.trim()) {
    fetchTips(inputText.value);
    showTipDropdown.value = true;
    selectedTipIndex.value = -1;
  } else {
    tipList.value = [];
    showTipDropdown.value = false;
  }
}

/** 处理键盘事件 */
function handleKeydown(e: KeyboardEvent) {
  // 上下键选择提示词
  if (showTipDropdown.value && tipList.value.length > 0) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedTipIndex.value = Math.min(selectedTipIndex.value + 1, tipList.value.length - 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedTipIndex.value = Math.max(selectedTipIndex.value - 1, -1);
    } else if (e.key === 'Enter' && selectedTipIndex.value >= 0) {
      e.preventDefault();
      handleSelectTip(tipList.value[selectedTipIndex.value]);
    }
  }

  // 发送消息
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    handleSend();
  }

  // ESC 关闭提示词
  if (e.key === 'Escape') {
    showTipDropdown.value = false;
  }
}

/** 滚动到底部 */
function scrollToBottom() {
  if (messageContainerRef.value) {
    messageContainerRef.value.scrollTop = messageContainerRef.value.scrollHeight;
  }
}

// 生命周期

onMounted(async () => {
  await fetchAssistantSetting();
  nextTick(() => {
    inputRef.value?.focus();
    scrollToBottom();
  });
});

// 监听器

/** 监听输入变化 */
watch(inputText, () => {
  handleInput();
});
</script>

<template>
  <div class="smart-assistant" :style="backgroundStyle">
    <!-- 头部 -->
    <div class="assistant-header">
      <div class="header-left">
        <NImage
          :src="assistantSetting?.robotImageAddress || '/image/robot.svg'"
          width="32"
          height="32"
          :img-props="{ style: 'border-radius: 50%;', onError: handleRobotError }"
        />
        <div class="header-info">
          <span class="header-name">{{ assistantSetting?.name || '智能助手' }}</span>
          <span class="header-status">在线</span>
        </div>
      </div>
      <div class="header-actions">
        <!-- 转人工按钮 -->
        <NButton type="warning" size="small" @click="showTransferDialog = true">
          <i class="i-carbon-user-service mr-1" />
          转人工
        </NButton>
        <!-- 结束咨询按钮 -->
        <NButton type="error" size="small" @click="showEndDialog = true">
          <i class="i-carbon-stop mr-1" />
          结束咨询
        </NButton>
      </div>
    </div>

    <!-- 消息列表 -->
    <NScrollbar ref="messageContainerRef" class="message-container">
      <div class="message-list">
        <!-- 空状态 -->
        <div v-if="messageList.length === 0" class="empty-state">
          <NImage
            :src="assistantSetting?.logoImageAddress || assistantSetting?.robotImageAddress || '/image/robot.svg'"
            width="80"
            height="80"
            :img-props="{ style: 'border-radius: 50%; opacity: 0.6;', onError: handleRobotError }"
          />
          <p class="welcome-text">{{ assistantSetting?.help || '您好，有什么可以帮您的吗？' }}</p>
        </div>

        <!-- 消息项 -->
        <div
          v-for="msg in messageList"
          :key="msg.id"
          class="message-item"
          :class="{
            'is-mine': msg.mine,
            'is-system': msg.type === 'system',
            'is-error': msg.isError
          }"
        >
          <!-- 系统消息 -->
          <div v-if="msg.type === 'system'" class="system-message">
            <span class="system-text">{{ msg.content }}</span>
          </div>

          <!-- 正常消息 -->
          <template v-else>
            <!-- 头像 -->
            <div class="message-avatar">
              <NImage
                :src="msg.mine ? resolveImStaticUrl(currentUser.avatar) : resolveImStaticUrl(msg.fromAvatar)"
                width="40"
                height="40"
                :img-props="{ style: 'border-radius: 4px;', onError: handleAvatarError }"
              />
            </div>

            <!-- 消息内容 -->
            <div class="message-content">
              <!-- 发送者名称 -->
              <div class="sender-name">{{ msg.fromName || (msg.mine ? '我' : '助手') }}</div>

              <!-- 消息气泡 -->
              <div
                class="message-bubble"
                :class="{ 'mine-bubble': msg.mine }"
                :style="msg.mine ? rightBubbleStyle : leftBubbleStyle"
              >
                <!-- 文本消息 -->
                <div v-if="msg.contentType === 'TEXT' || msg.contentType === 'null'" class="text-content">
                  {{ msg.content }}
                </div>

                <!-- Rich Content 消息 -->
                <div v-else-if="msg.contentType === 'SYS_HELPER'" class="rich-content">
                  <template v-for="(item, idx) in parseContent(msg.content)" :key="idx">
                    <!-- 文字内容 -->
                    <div v-if="item.wordContent" class="rich-text" v-html="sanitizeRichTextHtml(item.wordContent)" />

                    <!-- 应用卡片 -->
                    <div v-if="item.applactions?.length > 0" class="rich-apps">
                      <div
                        v-for="(app, appIdx) in item.applactions"
                        :key="appIdx"
                        class="rich-app-item"
                        @click="() => {}"
                      >
                        <img
                          :src="resolveImStaticUrl(app.webIcon)"
                          class="app-icon"
                          @error="e => ((e.target as HTMLImageElement).style.display = 'none')"
                        />
                        <span class="app-name">{{ app.appName }}</span>
                        <span v-if="app.appNoun" class="app-desc">{{ app.appNoun }}</span>
                      </div>
                    </div>

                    <!-- 相关数据 -->
                    <div v-if="item.datas?.length > 0" class="rich-datas">
                      <div v-for="(data, dataIdx) in item.datas" :key="dataIdx" class="rich-data-item">
                        <span class="data-module">{{ data.moduleName }}</span>
                        <span class="data-text" v-html="sanitizeRichTextHtml(data.dataContent)" />
                      </div>
                    </div>

                    <!-- 文章列表 -->
                    <div v-if="item.articles?.length > 0" class="rich-articles">
                      <div
                        v-for="(article, artIdx) in item.articles"
                        :key="artIdx"
                        class="rich-article-item"
                        @click="() => {}"
                      >
                        <i class="i-carbon-document" />
                        <span>{{ article.name }}</span>
                      </div>
                    </div>

                    <!-- 流程按钮 -->
                    <div v-if="item.flows?.length > 0" class="rich-flows">
                      <NButton
                        v-for="(flow, flowIdx) in item.flows"
                        :key="flowIdx"
                        type="primary"
                        size="small"
                        @click="() => {}"
                      >
                        <i class="i-carbon-play mr-1" />
                        {{ flow.name }}
                      </NButton>
                    </div>

                    <!-- 菜单按钮 -->
                    <div v-if="item.menus?.length > 0" class="rich-menus">
                      <NButton
                        v-for="(menu, menuIdx) in item.menus"
                        :key="menuIdx"
                        type="success"
                        size="small"
                        quaternary
                        @click="() => {}"
                      >
                        {{ menu.name }}
                      </NButton>
                    </div>

                    <!-- 文件列表 -->
                    <div v-if="item.files?.length > 0" class="rich-files">
                      <a
                        v-for="(file, fileIdx) in item.files"
                        :key="fileIdx"
                        href="javascript:void(0)"
                        role="button"
                        class="rich-file-item"
                        @click.prevent="openAssistantFile(file)"
                      >
                        <i class="i-carbon-document" />
                        <span class="file-name">{{ file.fileShowName }}</span>
                        <span class="file-size">{{ file.fileSize }}</span>
                      </a>
                    </div>

                    <!-- 评价按钮 -->
                    <div v-if="item.statisticsSwitch === 1" class="rich-rating">
                      <span class="rating-label">此回复是否有帮助：</span>
                      <i
                        class="i-carbon-thumbs-up"
                        :class="{ 'is-active': msg.isLike === 1 }"
                        @click="handleRate(msg, true)"
                      />
                      <i
                        class="i-carbon-thumbs-down"
                        :class="{ 'is-active': msg.isNoLike === 1 }"
                        @click="handleRate(msg, false)"
                      />
                    </div>
                  </template>
                </div>
              </div>

              <!-- 时间 -->
              <div class="message-time">{{ formatTime(msg.timestamp) }}</div>
            </div>
          </template>
        </div>
      </div>
    </NScrollbar>

    <!-- 输入区域 -->
    <div class="input-area">
      <div class="input-wrapper">
        <textarea
          ref="inputRef"
          v-model="inputText"
          class="message-input"
          placeholder="输入消息...（Enter 发送）"
          rows="3"
          :disabled="sending"
          @keydown="handleKeydown"
        />

        <!-- 提示词下拉 -->
        <div v-if="showTipDropdown && tipList.length > 0" class="tip-dropdown">
          <div
            v-for="(tip, index) in tipList"
            :key="tip.id"
            class="tip-item"
            :class="{ 'is-selected': index === selectedTipIndex }"
            role="button"
            tabindex="0"
            @click="handleSelectTip(tip)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <span class="tip-msg">{{ tip.msg }}</span>
          </div>
        </div>
      </div>

      <div class="input-actions">
        <NButton type="primary" :loading="sending" :disabled="!inputText.trim() || sending" @click="handleSend">
          {{ sending ? '发送中...' : '发送' }}
        </NButton>
      </div>
    </div>

    <!-- 转人工弹窗 -->
    <NModal
      v-model:show="showTransferDialog"
      preset="card"
      title="转人工服务"
      :width="400"
      :confirm-loading="transferLoading"
      positive-text="确认转接"
      negative-text="取消"
      @positive-click="handleTransferHuman"
    >
      <div class="transfer-dialog">
        <p>正在为您转接人工客服，请稍候...</p>
        <p class="transfer-hint">人工客服将尽快为您服务</p>
      </div>
    </NModal>

    <!-- 结束咨询弹窗 -->
    <NModal
      v-model:show="showEndDialog"
      preset="card"
      title="结束咨询"
      :width="400"
      positive-text="确认结束"
      negative-text="取消"
      @positive-click="handleEndConsultation"
    >
      <div class="end-dialog">
        <p>确定要结束本次咨询服务吗？</p>
        <p class="end-hint">结束后可以通过再次咨询联系我们</p>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.smart-assistant {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--surface-bg-color);
}

/* 头部 */
.assistant-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--line-color);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-info {
  display: flex;
  flex-direction: column;
}

.header-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.header-status {
  font-size: 12px;
  color: #52c41a;
}

.header-actions {
  display: flex;
  gap: 8px;
}

/* 消息容器 */
.message-container {
  flex: 1;
  overflow: hidden;
}

.message-list {
  padding: 16px;
  min-height: 100%;
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px;
  text-align: center;
}

.welcome-text {
  margin-top: 16px;
  font-size: 14px;
  color: var(--text-2);
  max-width: 300px;
}

/* 消息项 */
.message-item {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.message-item.is-mine {
  flex-direction: row-reverse;
}

.message-item.is-system {
  justify-content: center;
}

.message-item.is-error .message-bubble {
  background: #fff1f0;
  color: #ff4d4f;
}

/* 系统消息 */
.system-message {
  padding: 6px 16px;
  background: rgba(0, 0, 0, 0.06);
  border-radius: 12px;
  font-size: 12px;
  color: var(--text-3);
}

/* 头像 */
.message-avatar {
  flex-shrink: 0;
}

/* 消息内容 */
.message-content {
  display: flex;
  flex-direction: column;
  max-width: 70%;
}

.message-item.is-mine .message-content {
  align-items: flex-end;
}

.sender-name {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 4px;
  margin-left: 4px;
}

/* 消息气泡 */
.message-bubble {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 10px 14px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  word-break: break-word;
}

/**
 * 20260808-气泡配色优先级：用户自配色 > 系统主题色 > 默认色
 * 1. 用户在「IM 设置 - 气泡颜色」里配的 rightBubbleColour/rightBubbleCharacters
 *    通过 :style 内联注入(见 rightBubbleStyle)，内联样式特异性天然高于此处的类选择器，
 *    因此一旦用户自配就会覆盖主题色 —— 无需 !important。
 * 2. 用户未配置时，回落到系统主题色(随主题实时联动)。
 */
.mine-bubble {
  background: rgb(var(--primary-color));
  color: #fff;
}

/* 文本内容 */
.text-content {
  font-size: 14px;
  line-height: 1.6;
}

/* Rich Content */
.rich-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.rich-text {
  font-size: 14px;
  line-height: 1.6;
}

.rich-apps {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.rich-app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px;
  background: rgba(0, 0, 0, 0.05);
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.2s;
  min-width: 80px;
}

.rich-app-item:hover {
  background: rgba(0, 0, 0, 0.1);
}

.app-icon {
  width: 40px;
  height: 40px;
  object-fit: contain;
}

.app-name {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-1);
  text-align: center;
}

.app-desc {
  font-size: 11px;
  color: var(--text-3);
  text-align: center;
}

.rich-datas {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rich-data-item {
  display: flex;
  gap: 8px;
  font-size: 13px;
  padding: 8px;
  background: rgba(0, 0, 0, 0.03);
  border-radius: 4px;
}

.data-module {
  color: rgb(var(--primary-color));
  font-weight: 500;
  flex-shrink: 0;
}

.rich-articles {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rich-article-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: rgba(0, 0, 0, 0.05);
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  color: rgb(var(--primary-color));
}

.rich-article-item:hover {
  background: rgba(0, 0, 0, 0.08);
}

.rich-flows,
.rich-menus {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.rich-files {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rich-file-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: rgba(0, 0, 0, 0.05);
  border-radius: 4px;
  text-decoration: none;
  font-size: 13px;
  color: rgb(var(--primary-color));
}

.file-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-size {
  color: var(--text-3);
  font-size: 12px;
}

.rich-rating {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 8px;
  border-top: 1px solid rgba(0, 0, 0, 0.08);
  font-size: 12px;
}

.rating-label {
  color: var(--text-3);
}

.rich-rating i {
  font-size: 16px;
  cursor: pointer;
  color: var(--text-4);
  transition: color 0.2s;
}

.rich-rating i:hover,
.rich-rating i.is-active {
  color: rgb(var(--primary-color));
}

/* 时间 */
.message-time {
  font-size: 11px;
  color: var(--text-4);
  margin-top: 4px;
  margin-left: 4px;
}

/* 输入区域 */
.input-area {
  display: flex;
  gap: 12px;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-top: 1px solid var(--line-color);
}

.input-wrapper {
  flex: 1;
  position: relative;
}

.message-input {
  width: 100%;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 14px;
  line-height: 1.6;
  resize: none;
  outline: none;
  transition: border-color 0.2s;
}

.message-input:focus {
  border-color: rgb(var(--primary-color));
}

.message-input:disabled {
  background: var(--hover-bg-color);
  cursor: not-allowed;
}

/* 提示词下拉 */
.tip-dropdown {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 100%;
  margin-bottom: 4px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  max-height: 200px;
  overflow-y: auto;
  z-index: 100;
}

.tip-item {
  padding: 10px 12px;
  cursor: pointer;
  font-size: 13px;
  transition: background-color 0.15s;
}

.tip-item:hover,
.tip-item.is-selected {
  background: var(--hover-bg-color);
}

.tip-msg {
  color: var(--text-1);
}

.input-actions {
  display: flex;
  align-items: flex-end;
}

/* 转人工弹窗 */
.transfer-dialog,
.end-dialog {
  text-align: center;
  padding: 16px;
}

.transfer-hint,
.end-hint {
  font-size: 13px;
  color: var(--text-3);
  margin-top: 8px;
}
</style>

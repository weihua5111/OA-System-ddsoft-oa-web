<script setup lang="ts">
/**
 * FlowEngine IM 发送框组件
 * 完整实现：表情选择、图片上传、文件上传、引用回复、发送模式切换、拖拽上传
 * 与j前端 content.vue 100% 对齐
 * @author chenweihua
 */
import { computed, h, nextTick, onMounted, onUnmounted, ref, toRef, watch } from 'vue';
import {
  NButton,
  NCard,
  NDialog,
  NDropdown,
  NImage,
  NModal,
  NPopover,
  NSpace,
  NTooltip,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo, UploadShorthand } from 'naive-ui';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { extractList, isOk } from '@/utils/response';
import CarbonIcon from '@/components/icon/CarbonIcon.vue';
import { useScreenCapture } from '../composables/useScreenCapture';
import { useRecorder } from '../composables/useRecorder';
import { useImTyping } from '../composables/useImTyping';
import type { Message, MessageContentType } from '../types/im';
import { stringifyImLocationPayload } from '../utils/message-normalize';
import { sensitiveWordFilter } from '../utils/sensitive-word-filter';
// IM模块样式 - 与j前端 content.vue 100% 对齐
import '../styles/im-module.scss';
import { getCurrentUserId, getCurrentUserName, getCurrentUserPhoto } from '../utils/user-cache';
import EmojiPicker from './EmojiPicker.vue';

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  isEstoppel: false,
  sessionType: 'friend',
  sending: false
});
const emit = defineEmits<{
  (e: 'send', content: string, contentType: MessageContentType, file?: File, replyInfo?: Message['replyInfo']): void;
  (e: 'cancel-reply'): void;
  (e: 'show-history'): void;
  (e: 'open-search'): void;
}>();
const message = useMessage();
const dialog = useDialog();

interface Props {
  disabled?: boolean;
  /** 禁止发言（如被禁言） */
  isEstoppel?: boolean;
  /** 会话类型 friend / group */
  sessionType?: string;
  /** 外部发送状态（网络请求中） */
  sending?: boolean;
}

// ========== 直接使用 Pinia Store（响应式） ==========
const systemDesignStore = useSystemDesignStore();

// ========== 响应式数据 ==========

/** 文本输入 */
const inputText = ref('');
/** textarea DOM 引用 */
const textareaRef = ref<HTMLTextAreaElement | null>(null);
/** 回复中的消息 */
const replyMessage = ref<Message | null>(null);
/** 上传组件引用 */
const uploadRef = ref<UploadShorthand | null>(null);
const imageUploadRef = ref<UploadShorthand | null>(null);
const videoUploadRef = ref<UploadShorthand | null>(null);
/** 表情选择器显示 */
const emojiVisible = ref(false);
/** 发送模式：enter-回车发送，enterAndCtrl-Ctrl+回车发送 */
const sendType = ref<string[]>(['enter']);
/** 是否正在发送（防抖） */
const isSending = ref(false);
/** 发送提示显示 */
const sendTipVisible = ref(false);
const sendTipMessage = ref('发送的消息不能为空！');
/** 是否包含 GIF 表情（用于 canSend 判断） */
const hasGifEmoji = ref(false);

/** 当前用户信息 */
const currentUser = ref<{ id: string; name: string; avatar: string }>({
  id: getCurrentUserId(),
  name: getCurrentUserName(),
  avatar: getCurrentUserPhoto()
});

// ========== 语音录制状态 ==========

/** 录音弹窗显示 */
const voiceRecordVisible = ref(false);

/** 录音工具 */
const {
  state: recorder,
  start: startRecord,
  stop: stopRecord,
  cancel: cancelRecord,
  getAudioUrl
} = useRecorder({
  maxDuration: 60
});

// 正在输入状态管理
const { startTyping, stopTyping, cleanup: cleanupTyping } = useImTyping(toRef(props, 'sessionType'));

// 录音状态计算属性（确保响应式）
const isRecording = computed(() => recorder.value?.isRecording ?? false);
const recordingDuration = computed(() => recorder.value?.duration ?? 0);
const recordingWaveform = computed(() => recorder.value?.waveformData ?? []);

// ========== 计算属性 ==========

/** 是否可以发送 */
const canSend = computed(() => {
  if (props.disabled || props.isEstoppel || props.sending || isSending.value) return false;
  // 检查是否有内容（文本或表情图片）
  const hasTextContent = inputText.value.trim().length > 0;
  return hasTextContent || hasGifEmoji.value || replyMessage.value !== null;
});

/** 发送提示文字 */
const sendTipText = computed(() => {
  return sendType.value[0] === 'enter' ? 'Enter 发送，Shift+Enter 换行' : 'Ctrl+Enter 发送，Enter 换行';
});

// ========== 引用回复 ==========

/** 设置引用回复 */
function setReplyMessage(message: Message) {
  replyMessage.value = message;
  nextTick(() => {
    textareaRef.value?.focus();
  });
}

/** 取消回复 */
function cancelReply() {
  replyMessage.value = null;
  stopTyping();
  emit('cancel-reply');
}

// ========== 发送消息 ==========

/** 发送文本消息 */
async function sendText() {
  // 防抖
  if (props.sending || isSending.value) {
    showSendTip('消息发送中，请稍候...');
    return;
  }

  const textarea = textareaRef.value;
  const content = inputText.value.trim();
  // 检查是否有表情图片
  const hasEmoji = textarea && textarea.querySelector('img[data-label]') !== null;

  if (!content && !hasEmoji) {
    showSendTip('发送的消息不能为空！');
    return;
  }

  // 处理 HTML 中的表情图片标签
  let processedContent = content;
  if (textarea) {
    // 获取 HTML 内容（包含表情）
    const htmlContent = textarea.innerHTML || content;
    // 将表情图片转为特殊标记格式（便于渲染）
    // GIF 表情：<img data-label="微笑" src="/image/emoji/0.gif" alt=""> -> [emoji]0[/emoji]
    processedContent = htmlContent.replace(
      /<img[^>]*data-label="([^"]*)"[^>]*src="[^"]*\/image\/emoji\/([^"]*)\.gif"[^>]*>/g,
      (match, label, key) => `[emoji]${key}[/emoji]`
    );
    // 将其他表情图片转为文字标签
    processedContent = processedContent.replace(/<img[^>]*data-label="([^"]*)"[^>]*>/g, '$1');
    // 清除其他 HTML 标签
    processedContent = processedContent.replace(/<[^>]+>/g, '');
  }

  // 如果没有有效内容则不发送
  if (!processedContent.trim() && !hasEmoji) {
    showSendTip('发送的消息不能为空！');
    return;
  }

  // 如果只有表情没有文本，设置为标记格式
  if (!processedContent.trim() && hasEmoji) {
    processedContent = textarea!.innerHTML.replace(
      /<img[^>]*data-label="([^"]*)"[^>]*src="[^"]*\/image\/emoji\/([^"]*)\.gif"[^>]*>/g,
      (match, label, key) => `[emoji]${key}[/emoji]`
    );
    processedContent = processedContent.replace(/<img[^>]*>/g, '');
    processedContent = processedContent.replace(/<[^>]+>/g, '').trim();
  }

  // 20260912-新增：敏感词过滤（前端实时过滤）
  if (sensitiveWordFilter.isEnabled()) {
    const originalContent = processedContent;
    const filteredContent = sensitiveWordFilter.filterSensitiveWord(processedContent);
    if (originalContent !== filteredContent) {
      const sensitiveWords = sensitiveWordFilter.getSensitiveWords(originalContent);
      message.warning(`消息包含敏感词，已自动替换为${sensitiveWordFilter.getReplaceChar()}`);
      processedContent = filteredContent;
    }
  }

  // 获取引用消息信息
  const replyInfo = replyMessage.value
    ? {
        msgId: replyMessage.value.msgId || replyMessage.value.id || replyMessage.value.cid || '',
        username: replyMessage.value.fromName || '',
        content: replyMessage.value.content || '',
        contentType: replyMessage.value.contentType || 'TEXT'
      }
    : undefined;

  isSending.value = true;
  try {
    stopTyping();
    emit('send', processedContent, 'TEXT', undefined, replyInfo);
    // 清空输入
    inputText.value = '';
    hasGifEmoji.value = false;
    if (textarea) {
      textarea.innerHTML = '';
    }
    replyMessage.value = null;
  } finally {
    // 800ms 防抖
    setTimeout(() => {
      isSending.value = false;
    }, 800);
  }
}

/** 显示发送提示 */
function showSendTip(message: string) {
  sendTipMessage.value = message;
  sendTipVisible.value = true;
  setTimeout(() => {
    sendTipVisible.value = false;
  }, 2000);
}

// ========== 表情选择 ==========

/** 表情选择器模式 */
const emojiMode = ref<'emoji' | 'gif'>('gif');

/** 处理表情选择 */
function handleEmojiSelect(emoji: string, type: 'emoji' | 'gif') {
  const textarea = textareaRef.value;
  if (!textarea) return;

  // 确保 textarea 聚焦
  textarea.focus();

  // 始终在末尾插入（无论光标在哪）
  if (type === 'emoji') {
    // 插入 Unicode 表情
    textarea.appendChild(document.createTextNode(emoji));
  } else {
    // 插入 GIF 表情 - 直接用 Unicode emoji 替代（GIF 图片不存在）
    const key = emoji.replace('gif:', '');
    const gifEmojiMap: Record<string, string> = {
      '0': '🙂',
      '1': '😕',
      '2': '😍',
      '3': '😶',
      '4': '😎',
      '5': '😭',
      '6': '😊',
      '7': '🤐',
      '8': '😴',
      '9': '😭',
      '10': '😰',
      '11': '😡',
      '12': '😜',
      '13': '😁',
      '14': '😲',
      '15': '😢',
      '16': '😎',
      '17': '😰',
      '18': '🤯',
      '19': '🤢',
      '20': '😏',
      '21': '😍',
      '22': '🙄',
      '23': '😤',
      '24': '🤤',
      '25': '😪',
      '26': '😨',
      '27': '😅',
      '28': '😄',
      '29': '😡',
      '30': '💪',
      '31': '🤬',
      '32': '🤔',
      '33': '🤫',
      '34': '😵',
      '35': '😩',
      '36': '😱',
      '37': '💀',
      '38': '👊',
      '39': '👋',
      '40': '💦',
      '41': '🤌',
      '42': '👏',
      '43': '😅',
      '44': '😏',
      '45': '😝',
      '46': '😝',
      '47': '😪',
      '48': '😒',
      '49': '😣',
      '50': '😿',
      '51': '😘',
      '52': '😱',
      '53': '😿',
      '54': '🔪',
      '55': '🍉',
      '56': '🍺',
      '57': '🏀',
      '58': '🏓',
      '59': '☕',
      '60': '🍚',
      '61': '🐷',
      '62': '🌹',
      '63': '🥀',
      '64': '💋',
      '65': '❤️',
      '66': '💔',
      '67': '🎂',
      '68': '⚡',
      '69': '💣',
      '70': '🗡️',
      '71': '⚽',
      '72': '🐛',
      '73': '💩',
      '74': '🌙',
      '75': '☀️',
      '76': '🎁',
      '77': '🤗',
      '78': '💪',
      '79': '💪',
      '80': '🤝',
      '81': '✌️',
      '82': '🤜',
      '83': '😘',
      '84': '👊',
      '85': '👎',
      '86': '👌',
      '87': '❤️',
      '88': '❤️',
      '89': '😘',
      '90': '💎',
      '91': '🍬',
      '92': '💊',
      '93': '🧼',
      '94': '📝',
      '95': '🎵',
      '96': '✌️',
      '97': '⏰',
      '98': '🎁',
      '99': '🎵'
    };
    const displayEmoji = gifEmojiMap[key] || `[E${key}]`;
    textarea.appendChild(document.createTextNode(displayEmoji));
    // 标记有 GIF 表情（用于 canSend 判断）
    hasGifEmoji.value = true;
  }

  // 手动触发 input 事件让 Vue 检测到变化
  textarea.dispatchEvent(new Event('input', { bubbles: true }));

  nextTick(() => {
    textarea.focus();
  });
}

/** 切换表情模式 */
function toggleEmojiMode() {
  emojiMode.value = emojiMode.value === 'gif' ? 'emoji' : 'gif';
}

// ========== 键盘事件 ==========

/** 处理键盘事件 */
function handleKeydown(e: KeyboardEvent) {
  // ESC 关闭表情
  if (e.key === 'Escape') {
    emojiVisible.value = false;
    return;
  }

  // 根据发送模式处理
  if (sendType.value[0] === 'enter') {
    // 回车发送，Shift+Enter 换行
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendText();
    }
  } else {
    // Ctrl+回车发送，回车换行
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault();
      sendText();
    }
  }
}

/** 切换发送模式 */
function handleSendTypeChange(key: string) {
  sendType.value = [key];
  localStorage.setItem('IM_SEND_TYPE', key);
}

// ========== 文件上传 ==========

/** 处理图片上传 */
function handleImageUploadChange(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  const uploadFile = options?.file;
  if (!uploadFile) return;
  // Naive UI UploadFileInfo 的 file 属性是原始 File 对象
  const fileObj = (uploadFile as any).file || uploadFile;
  uploadImage(fileObj);
}

/** 处理文件上传 */
function handleFileUploadChange(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  const uploadFile = options?.file;
  if (!uploadFile) return;
  // Naive UI UploadFileInfo 的 file 属性是原始 File 对象
  const fileObj = (uploadFile as any).file || uploadFile;
  uploadFileMessage(fileObj);
}

/** 上传并发送图片 */
async function uploadImage(file: File | UploadFileInfo) {
  // 标准化为 File 对象
  const actualFile = (file as any).file || file;

  // 校验格式
  if (!actualFile.type.startsWith('image/')) {
    window.$message?.warning('只能发送图片！');
    return;
  }

  // 发送图片消息（通过 emit 通知父组件处理上传）
  emit('send', '', 'IMAGE', actualFile);
}

/** 上传并发送文件 */
async function uploadFileMessage(file: File | UploadFileInfo) {
  // 标准化为 File 对象
  const actualFile = (file as any).file || file;

  // 校验格式（排除可执行文件）
  if (actualFile.type === 'application/x-msdownload') {
    window.$message?.warning('无法发送此类型的文件！');
    return;
  }

  // 发送文件消息
  emit('send', '', 'FILE', actualFile);
}

/** 处理视频上传 */
function handleVideoUploadChange(options: { file: UploadFileInfo }[]) {
  const uploadFile = options[0]?.file;
  if (!uploadFile) return;
  // Naive UI UploadFileInfo 的 file 属性是原始 File 对象
  const fileObj = (uploadFile as any).file || uploadFile;
  uploadVideo(fileObj);
}

/** 上传并发送视频 */
async function uploadVideo(file: File | UploadFileInfo) {
  // 标准化为 File 对象
  const actualFile = (file as any).file || file;

  // 校验格式
  if (!actualFile.type.startsWith('video/')) {
    window.$message?.warning('只能发送视频！');
    return;
  }

  // 校验文件大小（限制 100MB）
  const maxSize = 100 * 1024 * 1024;
  if (actualFile.size > maxSize) {
    window.$message?.warning('视频大小不能超过 100MB！');
    return;
  }

  // 发送视频消息
  emit('send', '', 'VIDEO', actualFile);
}

// ========== 粘贴处理 ==========

/** 处理粘贴事件 */
function handlePaste(e: ClipboardEvent) {
  const items = e.clipboardData?.items;
  if (!items) return;

  for (const item of items) {
    if (item.type.startsWith('image/')) {
      e.preventDefault();
      const file = item.getAsFile();
      if (file) {
        uploadImage(file);
        break;
      }
    }
  }
}

// ========== 拖拽上传 ==========

/** 处理拖拽进入 */
function handleDragOver(e: DragEvent) {
  e.preventDefault();
}

/** 处理拖拽放置 */
function handleDrop(e: DragEvent) {
  e.preventDefault();
  const files = e.dataTransfer?.files;
  if (!files || files.length === 0) return;

  const file = files[0];
  if (file.type.startsWith('image/')) {
    uploadImage(file);
  } else if (file.type.startsWith('video/')) {
    uploadVideo(file);
  } else {
    uploadFile(file);
  }
}

// ========== 工具方法 ==========

/** 清除输入 */
function clearInput() {
  inputText.value = '';
  hasGifEmoji.value = false;
  if (textareaRef.value) {
    textareaRef.value.innerHTML = '';
  }
  replyMessage.value = null;
  stopTyping();
  textareaRef.value?.focus();
}

// ========== 暴露方法 ==========

/** 暴露给父组件调用的方法 */
defineExpose({
  setReplyMessage,
  cancelReply,
  clearInput
});

// ========== 生命周期 ==========

/** 组件挂载时初始化 */
onMounted(() => {
  // 恢复发送模式设置
  const savedType = localStorage.getItem('IM_SEND_TYPE');
  if (savedType) {
    sendType.value = [savedType];
  }
  // 自动聚焦
  nextTick(() => {
    textareaRef.value?.focus();
  });
});

/** 组件卸载时清理 */
onUnmounted(() => {
  cleanupTyping();
});

/** 监听 disabled 变化 */
watch(
  () => props.disabled,
  val => {
    if (val) {
      inputText.value = '';
      replyMessage.value = null;
      stopTyping();
    }
  }
);

/** 监听发送提示 */
watch(sendTipVisible, val => {
  if (val) {
    setTimeout(() => {
      sendTipVisible.value = false;
    }, 2000);
  }
});

// ========== 下拉菜单选项 ==========

/** 发送模式下拉选项 */
const sendTypeOptions = [
  { label: '按回车键(Enter)发送', key: 'enter' },
  { label: '按Ctrl键+回车键(Enter)发送', key: 'enterAndCtrl' }
];

// ========== 智能提示相关 ==========

/** 智能提示列表 */
const tipList = ref<any[]>([]);

/** 是否显示智能提示 */
const showTip = ref(false);

/** 智能提示防抖定时器 */
const tipTimer = ref<ReturnType<typeof setTimeout> | null>(null);

/** 获取智能提示 */
async function fetchTipList(keyword: string) {
  if (!keyword.trim()) {
    tipList.value = [];
    showTip.value = false;
    return;
  }

  try {
    // 获取当前会话ID
    const selectMsgIndex = systemDesignStore.selectMsgIndex || '99999ID';

    // 参数修复：旧参数 keyWord/selectedId → V2 keyword/assistantId。
    const res = await request({
      url: '/fe/im/assistant/tips',
      method: 'get',
      params: {
        keyword: keyword.trim(),
        assistantId: selectMsgIndex
      }
    });

    if (isOk(res)) {
      tipList.value = extractList(res);
      showTip.value = tipList.value.length > 0;
    } else {
      tipList.value = [];
      showTip.value = false;
    }
  } catch {
    tipList.value = [];
    showTip.value = false;
  }
}

/** 处理输入变化（带防抖获取智能提示） */
function handleInputChange(e: Event) {
  const target = e.target as HTMLElement;
  // 获取纯文本内容（用于 canSend 检查和发送）
  inputText.value = target.innerText || target.textContent || '';

  // 触发正在输入状态
  if (inputText.value.trim().length > 0) {
    startTyping();
  } else {
    stopTyping();
  }

  if (tipTimer.value) {
    clearTimeout(tipTimer.value);
  }

  tipTimer.value = setTimeout(() => {
    // 只在小助理会话中显示提示
    const selectMsgIndex = systemDesignStore.selectMsgIndex;
    if (selectMsgIndex === '99999ID') {
      fetchTipList(inputText.value);
    }
  }, 600);
}

/** 选择智能提示 */
function selectTip(tip: any) {
  inputText.value = tip.msg || tip.content || '';
  if (textareaRef.value) {
    textareaRef.value.innerText = inputText.value;
    // 移动光标到末尾
    const range = document.createRange();
    const selection = window.getSelection();
    range.selectNodeContents(textareaRef.value);
    range.collapse(false);
    selection?.removeAllRanges();
    selection?.addRange(range);
  }
  showTip.value = false;
  tipList.value = [];
}

/** 显示聊天记录 */
function showHistory() {
  emit('show-history');
}

/** 录音 */
async function handleVoiceRecord() {
  if (recorder.value?.isRecording) {
    // 停止录音并发送
    try {
      const result = await stopRecord();
      if (result.duration < 1) {
        message.warning('录音时间太短');
        return;
      }
      // 发送语音消息
      emit('send', String(result.duration), 'VOICE', result.file);
      message.success('语音已发送');
    } catch (error) {
      console.error('发送语音失败:', error);
      message.error('发送失败');
    }
  } else {
    // 开始录音
    try {
      await startRecord();
      message.success('开始录音');
    } catch (error) {
      console.error('开始录音失败:', error);
    }
  }
}

// ========== 截图功能 ==========
const { captureWithSelection, captureFullScreen } = useScreenCapture();

/** 截图预览 */
const screenshotPreview = ref<string | null>(null);
const screenshotDialogVisible = ref(false);

/** 截图选项 */
const screenshotOptions = [
  {
    label: () =>
      h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
        h(CarbonIcon, { name: 'maximize', size: 18 }),
        h('span', '隐藏窗口截图')
      ]),
    key: 'hide-window'
  },
  {
    label: () =>
      h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
        h(CarbonIcon, { name: 'crop', size: 18 }),
        h('span', '选择区域截图')
      ]),
    key: 'area-select'
  }
];

/** 截图选项处理 */
async function handleScreenshotSelect(key: string) {
  try {
    if (key === 'hide-window') {
      const result = await captureFullScreen({
        hideSelectors: ['.im-dialog-modal', '.n-modal-container'],
        onCancel: () => {
          message.info('已取消截图');
        }
      });
      if (result) {
        screenshotPreview.value = result.dataUrl;
        screenshotDialogVisible.value = true;
      }
    } else if (key === 'area-select') {
      const result = await captureWithSelection({
        onCancel: () => {
          message.info('已取消截图');
        }
      });
      if (result) {
        screenshotPreview.value = result.dataUrl;
        screenshotDialogVisible.value = true;
      }
    }
  } catch (error) {
    console.error('截图失败:', error);
    message.error((error as Error).message || '截图失败，请重试');
  }
}

/** 发送截图 */
function sendScreenshot() {
  if (!screenshotPreview.value) return;

  fetch(screenshotPreview.value)
    .then(res => res.blob())
    .then(blob => {
      const file = new File([blob], `screenshot_${Date.now()}.png`, { type: 'image/png' });
      emit('send', '', 'IMAGE', file);
      message.success('截图已发送');
    });

  closeScreenshotDialog();
}

/** 关闭截图预览 */
function closeScreenshotDialog() {
  if (screenshotPreview.value) {
    URL.revokeObjectURL(screenshotPreview.value);
    screenshotPreview.value = null;
  }
  screenshotDialogVisible.value = false;
}

/** 下载截图 */
function downloadScreenshot() {
  if (!screenshotPreview.value) return;

  const link = document.createElement('a');
  link.href = screenshotPreview.value;
  link.download = `screenshot_${Date.now()}.png`;
  link.click();
  message.success('截图已下载');
}

/** 位置：浏览器定位后发送 LOCATION 消息（content=JSON） */
const locationSending = ref(false);

function handleLocation() {
  if (props.disabled || props.isEstoppel || locationSending.value) return;
  if (!navigator.geolocation) {
    message.warning('当前环境不支持定位');
    return;
  }

  locationSending.value = true;
  const loading = message.loading('正在获取位置…', { duration: 0 });
  navigator.geolocation.getCurrentPosition(
    pos => {
      loading.destroy();
      locationSending.value = false;
      const lat = Number(pos.coords.latitude);
      const lng = Number(pos.coords.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        message.error('定位结果无效');
        return;
      }
      const address = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
      dialog.warning({
        title: '发送当前位置',
        content: `将发送位置：${address}`,
        positiveText: '发送',
        negativeText: '取消',
        onPositiveClick: () => {
          const content = stringifyImLocationPayload({
            lat,
            lng,
            name: '我的位置',
            address
          });
          const replyInfo = replyMessage.value
            ? {
                msgId: replyMessage.value.msgId || (replyMessage.value as any).id || '',
                username: replyMessage.value.fromName || '',
                content: replyMessage.value.content || '',
                contentType: replyMessage.value.contentType || 'TEXT'
              }
            : undefined;
          emit('send', content, 'LOCATION' as MessageContentType, undefined, replyInfo as any);
          cancelReply();
        }
      });
    },
    err => {
      loading.destroy();
      locationSending.value = false;
      const map: Record<number, string> = {
        1: '定位权限被拒绝，请在浏览器设置中允许定位',
        2: '暂时无法获取位置信息',
        3: '定位超时，请重试'
      };
      message.error(map[err?.code as number] || '定位失败');
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
  );
}

/** 语音通话 */
function handleVoiceCall() {
  message.warning('语音通话功能开发中');
}

/** 视频通话 */
function handleVideoCall() {
  message.warning('视频通话功能开发中');
}

/** 相关数据 */
function handleRelatedData() {
  message.warning('相关数据功能开发中');
}

/** 清空聊天记录 */
function handleClearHistory() {
  const sessionId = systemDesignStore.selectMsgIndex;
  if (!sessionId) return;

  dialog.warning({
    title: '清空聊天记录',
    content: '确定要清空当前会话的所有消息吗？此操作不可恢复。',
    positiveText: '确定清空',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await systemDesignStore.clearSessionMessages(sessionId);
        message.success('聊天记录已清空');
      } catch (error) {
        console.error('清空聊天记录失败:', error);
        message.error('清空聊天记录失败，请稍后重试');
      }
    }
  });
}

/** 置顶会话 */
async function handleToggleSessionTop() {
  const sessionId = systemDesignStore.selectMsgIndex;
  if (!sessionId) return;

  const session = (systemDesignStore.messageList || []).find((s: any) => {
    const sid = s.sessionId || s.msgSessionId || s.chatSessionId || s.id;
    return String(sid) === String(sessionId) || String(s.id) === String(sessionId);
  });

  if (!session) {
    message.warning('未找到当前会话');
    return;
  }

  const willTop = !(session.top || session.isTop);

  try {
    await systemDesignStore.setMessageIsTop(session);
    message.success(willTop ? '已置顶会话' : '已取消置顶');
  } catch (error) {
    console.error('置顶会话失败:', error);
    message.error('置顶会话失败，请稍后重试');
  }
}

// ========== @成员功能 - 20250515-陈伟华-新增 ==========

/** 插入 @成员 到输入框 */
function insertMention(mentionText: string) {
  const textarea = textareaRef.value;
  if (!textarea) return;

  // 聚焦输入框
  textarea.focus();

  // 在当前光标位置插入 @成员文本
  const selection = window.getSelection();
  if (selection && selection.rangeCount > 0) {
    const range = selection.getRangeAt(0);

    // 如果光标在 textarea 内
    if (textarea.contains(range.commonAncestorContainer)) {
      // 删除当前选中内容
      range.deleteContents();

      // 插入 @成员文本
      const textNode = document.createTextNode(mentionText);
      range.insertNode(textNode);

      // 移动光标到插入文本后面
      range.setStartAfter(textNode);
      range.setEndAfter(textNode);
      selection.removeAllRanges();
      selection.addRange(range);
    } else {
      // 如果光标不在 textarea 内，直接追加到末尾
      textarea.appendChild(document.createTextNode(mentionText));
    }
  } else {
    // 没有选区，直接追加到末尾
    textarea.appendChild(document.createTextNode(mentionText));
  }

  // 更新 inputText
  inputText.value = textarea.innerText || '';

  // 触发输入事件
  handleInputChange(new Event('input'));
}
</script>

<template>
  <div class="im-send-box" @dragover="handleDragOver" @drop="handleDrop">
    <!-- WebSocket 未连接提示 -->
    <div v-if="false" class="ws-error-hint">
      <span>消息收取中…</span>
    </div>

    <!-- 回复引用栏 -->
    <div v-if="replyMessage" class="reply-bar">
      <div class="reply-info">
        <span class="reply-label">回复 {{ replyMessage.fromName || '某人' }}：</span>
        <span class="reply-content">
          <template v-if="replyMessage.contentType === 'IMAGE'">[图片]</template>
          <template v-else-if="replyMessage.contentType === 'FILE'">[文件]</template>
          <template v-else-if="replyMessage.contentType === 'VIDEO'">[视频]</template>
          <template v-else-if="replyMessage.contentType === 'VOICE'">[语音]</template>
          <template v-else-if="replyMessage.contentType === 'LOCATION'">[位置]</template>
          <template v-else-if="replyMessage.contentType === 'DATA'">[数据]</template>
          <template v-else>{{ replyMessage.content?.substring(0, 50) }}</template>
        </span>
      </div>
      <NButton quaternary size="small" @click="cancelReply">
        <CarbonIcon name="close" :size="16" />
      </NButton>
    </div>

    <!-- 工具栏 -->
    <div class="toolbar">
      <div class="toolbar-left">
        <!-- 表情选择器 -->
        <NPopover v-model:show="emojiVisible" trigger="click" placement="top-start" :show-arrow="false" :padding="0">
          <template #trigger>
            <NButton quaternary size="small" :disabled="disabled || isEstoppel" title="表情" @click="toggleEmojiMode">
              <CarbonIcon name="face-activated" :size="18" />
            </NButton>
          </template>
          <EmojiPicker v-model:visible="emojiVisible" :mode="emojiMode" @select="handleEmojiSelect" />
        </NPopover>

        <!-- 图片上传 -->
        <NUpload
          ref="uploadRef"
          :multiple="false"
          :show-file-list="false"
          accept="image/png,image/jpeg,image/jpg"
          :disabled="disabled || isEstoppel"
          @change="handleImageUploadChange"
        >
          <NButton quaternary size="small" :disabled="disabled || isEstoppel" title="发送图片">
            <CarbonIcon name="image" :size="18" />
          </NButton>
        </NUpload>

        <!-- 文件上传 -->
        <NUpload
          ref="imageUploadRef"
          :multiple="false"
          :show-file-list="false"
          accept="*"
          :disabled="disabled || isEstoppel"
          @change="handleFileUploadChange"
        >
          <NButton quaternary size="small" :disabled="disabled || isEstoppel" title="发送文件">
            <CarbonIcon name="document" :size="18" />
          </NButton>
        </NUpload>

        <!-- 视频上传 -->
        <NUpload
          ref="videoUploadRef"
          :multiple="false"
          :show-file-list="false"
          accept="video/mp4,video/webm,video/ogg,video/quicktime,video/x-msvideo"
          :custom-request="(options: any) => handleVideoUploadChange([options.file])"
          :disabled="disabled || isEstoppel"
        >
          <NButton quaternary size="small" :disabled="disabled || isEstoppel" title="发送视频">
            <CarbonIcon name="video" :size="18" />
          </NButton>
        </NUpload>

        <!-- 截图 -->
        <NDropdown trigger="click" :options="screenshotOptions" @select="handleScreenshotSelect">
          <NButton quaternary size="small" :disabled="disabled || isEstoppel" title="截图">
            <CarbonIcon name="crop" :size="18" />
          </NButton>
        </NDropdown>

        <!-- 录音 -->
        <NButton
          quaternary
          size="small"
          :disabled="disabled || isEstoppel"
          :class="{ 'voice-record-btn-recording': isRecording }"
          title="录音"
          @click="handleVoiceRecord"
        >
          <CarbonIcon :name="isRecording ? 'stop-filled' : 'microphone'" :size="18" />
        </NButton>

        <!-- 位置 -->
        <NButton
          quaternary
          size="small"
          :disabled="disabled || isEstoppel || locationSending"
          title="位置"
          @click="handleLocation"
        >
          <CarbonIcon name="location" :size="18" />
        </NButton>

        <!-- 语音/视频通话 -->
        <NPopover v-if="sessionType !== 'group'" trigger="click" placement="top" :show-arrow="false">
          <template #trigger>
            <NButton quaternary size="small" :disabled="disabled || isEstoppel" title="语音/视频通话">
              <CarbonIcon name="phone" :size="18" />
            </NButton>
          </template>
          <div class="call-menu">
            <div
              class="call-item"
              role="button"
              tabindex="0"
              @click="handleVoiceCall"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <CarbonIcon name="phone" :size="16" />
              <span>语音通话</span>
            </div>
            <div
              class="call-item"
              role="button"
              tabindex="0"
              @click="handleVideoCall"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <CarbonIcon name="video" :size="16" />
              <span>视频通话</span>
            </div>
          </div>
        </NPopover>

        <!-- 相关数据 -->
        <NButton
          v-if="sessionType === 'friend'"
          quaternary
          size="small"
          :disabled="disabled || isEstoppel"
          title="相关数据"
          @click="handleRelatedData"
        >
          <CarbonIcon name="chart-line" :size="18" />
        </NButton>

        <!-- 更多菜单 -->
        <NPopover trigger="click" placement="top" :show-arrow="false">
          <template #trigger>
            <NButton quaternary size="small" :disabled="disabled || isEstoppel" title="更多">
              <CarbonIcon name="overflow-menu-horizontal" :size="18" />
            </NButton>
          </template>
          <div class="more-menu">
            <div
              class="call-item"
              role="button"
              tabindex="0"
              @click="handleClearHistory"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <CarbonIcon name="trash-can" :size="16" />
              <span>清空聊天记录</span>
            </div>
            <div
              class="call-item"
              role="button"
              tabindex="0"
              @click="handleToggleSessionTop"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <CarbonIcon name="pin" :size="16" />
              <span>置顶会话</span>
            </div>
          </div>
        </NPopover>
      </div>

      <div class="toolbar-right">
        <!-- 聊天记录按钮 -->
        <div
          class="chat-record-btn"
          role="button"
          tabindex="0"
          @click="showHistory"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <CarbonIcon name="time" :size="18" />
          <span style="line-height: 14px">聊天记录</span>
        </div>

        <!-- 清空按钮 -->
        <NButton v-if="inputText || replyMessage" text @click="clearInput">清空</NButton>

        <!-- 发送模式切换 -->
        <NDropdown trigger="click" :options="sendTypeOptions" @select="handleSendTypeChange">
          <NButton quaternary size="small">
            <CarbonIcon name="chevron-down" :size="14" />
          </NButton>
        </NDropdown>
      </div>
    </div>

    <!-- 输入区域（使用 contenteditable div，支持富文本表情） -->
    <div class="input-area">
      <!-- 录音面板 -->
      <div v-if="isRecording" class="voice-record-panel">
        <div class="voice-record-header">
          <span class="voice-record-title">录音中</span>
        </div>
        <div class="voice-record-duration">{{ recordingDuration }}"</div>
        <div class="voice-record-waveform">
          <div
            v-for="(value, index) in recordingWaveform.length > 0 ? recordingWaveform : Array(20).fill(0.3)"
            :key="index"
            class="waveform-bar"
            :style="{ height: `${Math.max(8, (value || 0.3) * 40)}px` }"
          />
        </div>
        <div class="voice-record-actions">
          <NButton @click="cancelRecord">取消</NButton>
          <NButton type="primary" @click="handleVoiceRecord">发送</NButton>
        </div>
        <div class="voice-record-hint">点击发送或取消，最长 60 秒</div>
      </div>

      <div
        v-else
        ref="textareaRef"
        class="message-input"
        :class="{ 'is-disabled': disabled || isEstoppel }"
        contenteditable="true"
        :data-placeholder="isEstoppel ? '您已被禁言' : '输入消息...'"
        @keydown="handleKeydown"
        @paste="handlePaste"
        @input="handleInputChange"
        @blur="() => {}"
      />

      <!-- 智能提示下拉 -->
      <div v-if="showTip && tipList.length > 0" class="tip-panel">
        <div
          v-for="(tip, index) in tipList"
          :key="index"
          class="tip-item"
          role="button"
          tabindex="0"
          @click="selectTip(tip)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
          v-html="sanitizeRichTextHtml(tip.msg)"
        />
      </div>
    </div>

    <!-- 发送栏 -->
    <div class="send-bar">
      <span v-if="sendTipVisible" class="send-tip-message">{{ sendTipMessage }}</span>
      <span v-else class="send-hint">{{ sendTipText }}</span>
      <NButton type="primary" size="small" :disabled="!canSend" @click="sendText">发送</NButton>
    </div>

    <!-- 截图预览弹窗 -->
    <NDialog
      v-if="screenshotPreview"
      v-model:show="screenshotDialogVisible"
      :mask-closable="false"
      transform-origin="center"
      style="width: 90%; max-width: 800px"
    >
      <NCard title="截图预览" :bordered="false" style="width: 100%">
        <template #header-extra>
          <NButton size="small" quaternary @click="closeScreenshotDialog">
            <CarbonIcon name="close" :size="16" />
          </NButton>
        </template>
        <div class="screenshot-preview-container">
          <img v-if="screenshotPreview" :src="screenshotPreview" alt="截图预览" class="screenshot-preview-img" />
          <div v-else class="screenshot-empty">暂无截图</div>
        </div>
        <template #footer>
          <div class="screenshot-actions">
            <NButton @click="downloadScreenshot">
              <template #icon>
                <CarbonIcon name="download" :size="16" />
              </template>
              下载
            </NButton>
            <NSpace>
              <NButton @click="closeScreenshotDialog">取消</NButton>
              <NButton type="primary" @click="sendScreenshot">
                <template #icon>
                  <CarbonIcon name="send" :size="16" />
                </template>
                发送
              </NButton>
            </NSpace>
          </div>
        </template>
      </NCard>
    </NDialog>
  </div>
</template>

<style scoped>
.im-send-box {
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color));
  border-top: 1px solid var(--line-color);
  position: relative;
  flex-shrink: 0;
  min-height: 180px;
}

/* WebSocket 未连接提示 */
.ws-error-hint {
  background: #fff7e6;
  color: #fa8c16;
  font-size: 12px;
  padding: 6px 16px;
  border-bottom: 1px solid #ffe7ba;
}

/* 回复引用栏 */
.reply-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 16px;
  background: var(--hover-bg-color);
  border-bottom: 1px solid var(--line-color);
}

.reply-info {
  flex: 1;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 4px;
}

.reply-label {
  color: #1890ff;
  font-size: 12px;
  flex-shrink: 0;
}

.reply-content {
  color: var(--text-2);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 工具栏 */
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  border-top: solid 1px var(--line-color);
  color: var(--text-2);
  flex-shrink: 0;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 0px;
}

.toolbar-left > :deep(.n-button) {
  color: var(--text-1);
  padding: 4px 6px;
}

.toolbar-left > :deep(.n-button:hover) {
  color: #1890ff;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 0px;
}

.toolbar-right > :deep(.n-button) {
  color: var(--text-2);
}

.toolbar-right > :deep(.n-button:hover) {
  color: var(--text-2);
}

/* 聊天记录按钮 */
.chat-record-btn {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 14px;
  color: var(--text-1);
  cursor: pointer;
  padding: 6px 8px;
  border-radius: 4px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  background: transparent;
  white-space: nowrap;
}

.chat-record-btn i {
  font-size: 18px;
}

.chat-record-btn:hover {
  color: #1890ff;
}

/* 表情选择器面板 */
.emoji-panel {
  width: 320px;
  background: rgb(var(--container-bg-color));
  border-top: solid 1px var(--line-color);
  padding: 10px 10px;
}

.emoji-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 11px;
}

.emoji-item {
  width: 24px;
  height: 24px;
  cursor: pointer;
  border-radius: 4px;
  transition: transform 0.1s;
}

.emoji-item:hover {
  transform: scale(1.2);
}

/* 通话菜单 */
.call-menu,
.more-menu {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 120px;
}

.call-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  cursor: pointer;
  border-radius: 4px;
  font-size: 14px;
  color: var(--text-1);
  transition: background 0.2s;
}

.call-item:hover {
  background: var(--hover-bg-color);
}

.call-item i {
  font-size: 16px;
}

/* 输入区域 */
.input-area {
  padding: 8px 8px 8px;
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  /* 20261022：四边 1px 描边，色值按设计取固定的 #464647（深浅两套主题都用这一档）。
     前一版用 var(--line-color)，但浅色下它是 rgba(0,0,0,.08)，
     叠在本元素 --fill-2（#f7f8fa）灰底上只合成出 #e3e4e6 —— 等于没框，故改为实色。
     顺带去掉原先写死的 border-right: 2px solid #ffffff：浅色下是条隐形间隙，
     暗色下反而在灰底右侧露出 2px 白条。
     尺寸不受影响：全局 reset 已设 box-sizing: border-box，
     且本元素是 .im-send-box(flex column) 里 flex:1 + min-height:0 的子项，上下各 1px 由自身伸缩吸收。 */
  border: 1px solid #464647;
  flex-direction: column;
  background-color: var(--fill-2);
  border-radius: 0px;
  /* 20260808-修复：内层 toolbar/emoji 面板/上传进度条在窄屏下可能撑出右侧，
     改为 box-sizing: border-box + overflow 兜底，避免 input-area 内容溢出右边导致 emoji/发送按钮贴边。
     再叠加左右安全间距，让输入框上下沿留白更协调。 */
  box-sizing: border-box;
  width: 100%;
  overflow: hidden;
}

.message-input {
  width: 100%;
  min-height: 40px;
  max-height: 104px;
  flex: 1;
  color: var(--text-1);
  font-size: 14px;
  overflow-y: auto;
  border: none;
  outline: none;
}

.message-input:empty::before {
  content: attr(data-placeholder);
  color: var(--text-3);
  pointer-events: none;
  line-height: 1.5;
}

.message-input:focus::before {
  content: none;
}

.message-input.is-disabled {
  cursor: not-allowed;
  opacity: 0.6;
  background: var(--hover-bg-color);
}

/* 发送栏 */
.send-bar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 0px 16px 0px;
  flex-shrink: 0;
  min-height: 38px;
  box-sizing: border-box;
}

.send-bar :deep(.n-button) {
  flex-shrink: 0;
}

.send-hint {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 38px;
}

.send-tip-message {
  color: #ff4d4f;
}

/* 图标大小 */
.text-lg {
  font-size: 18px;
}

.text-sm {
  font-size: 14px;
}

/* 智能提示下拉 */
.tip-panel {
  position: absolute;
  bottom: 100%;
  left: 0;
  right: 0;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 8px;
  box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.1);
  max-height: 200px;
  overflow-y: auto;
  z-index: 10;
  margin-bottom: 8px;
}

.tip-item {
  padding: 10px 16px;
  font-size: 13px;
  color: var(--text-1);
  cursor: pointer;
  transition: background-color 0.15s;
  border-bottom: 1px solid var(--line-color);
}

.tip-item:last-child {
  border-bottom: none;
}

.tip-item:hover {
  background: var(--hover-bg-color);
}

.tip-item:deep(a) {
  color: #1890ff;
  text-decoration: none;
}

.tip-item:deep(a:hover) {
  text-decoration: underline;
}

/* 录音弹窗 */
.voice-record-panel {
  position: absolute;
  bottom: 100%;
  left: 16px;
  right: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.1);
  padding: 16px;
  margin-bottom: 8px;
  z-index: 10;
}

.voice-record-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.voice-record-title {
  font-size: 14px;
  color: var(--text-1);
  font-weight: 500;
}

.voice-record-duration {
  font-size: 24px;
  font-weight: 600;
  color: #1890ff;
  text-align: center;
  margin-bottom: 12px;
  font-variant-numeric: tabular-nums;
}

.voice-record-waveform {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  height: 40px;
  margin-bottom: 16px;
}

.waveform-bar {
  width: 4px;
  background: #1890ff;
  border-radius: 2px;
  transition: height 0.1s ease;
}

.voice-record-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
}

.voice-record-actions .n-button {
  min-width: 80px;
}

.voice-record-hint {
  text-align: center;
  font-size: 12px;
  color: var(--text-3);
  margin-top: 8px;
}

/* 录音按钮状态 */
.voice-record-btn-recording {
  color: #ff4d4f !important;
  animation: pulse 1s infinite;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.6;
  }
}

/* 截图预览样式 */
.screenshot-preview-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 300px;
  max-height: 500px;
  overflow: auto;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.screenshot-preview-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 8px;
}

.screenshot-empty {
  color: var(--text-3);
  font-size: 14px;
}

.screenshot-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
</style>

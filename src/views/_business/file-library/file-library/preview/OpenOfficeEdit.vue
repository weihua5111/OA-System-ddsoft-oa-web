<script setup lang="tsx">
/**
 * OpenOffice 在线编辑组件
 *
 * 提供 OpenOffice 在线编辑功能，支持：
 * - 查看模式
 * - 编辑模式
 * - 用户插入功能
 */
import { ref, computed, onMounted, watch } from 'vue';
import { NButton, NSpace, useMessage } from 'naive-ui';

import { fetchVerificationToken, getOpenOfficeEditorUrl } from './file-preview-api';

defineOptions({
  name: 'OpenOfficeEdit'
});

interface Props {
  /** 文件ID */
  id: string;
  /** 是否临时文件 */
  temp?: boolean;
  /** 高度 */
  height?: string | number;
  /** 初始模式 */
  mode?: 'view' | 'edit';
}

const props = withDefaults(defineProps<Props>(), {
  temp: false,
  height: 'calc(100vh - 32px)',
  mode: 'view'
});

const emit = defineEmits<{
  (e: 'loaded'): void;
  (e: 'error', error: Error): void;
  (e: 'tokenExpired'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(true);
const reloadFlag = ref(false);
const url = ref('');
const userNameList = ref<string[]>([]);
const isEditMode = ref(props.mode === 'edit');

// 计算 URL
const editorUrl = computed(() => {
  let editorUrl = getOpenOfficeEditorUrl(props.id, props.temp);
  if (isEditMode.value) {
    editorUrl += '&mode=edit';
  }
  return editorUrl;
});

// 高度样式
const contentHeightStyle = computed(() => {
  const h = typeof props.height === 'number' ? `${props.height}px` : props.height;
  return { height: h };
});

/**
 * 验证 Token
 */
async function verifyToken(): Promise<boolean> {
  try {
    const token = localStorage.getItem('pro__Access-Token');
    const tokenValue = token ? JSON.parse(token).value : null;

    if (!tokenValue) {
      message.warning('Token 已失效，请重新登录');
      emit('tokenExpired');
      return false;
    }

    const res = await fetchVerificationToken({ userAccessToken: tokenValue });
    if (res.code === '0') {
      return true;
    } else {
      message.warning('Token 已失效，请重新登录');
      emit('tokenExpired');
      return false;
    }
  } catch (error) {
    console.error('Token 验证失败:', error);
    message.warning('Token 验证失败，请重新登录');
    emit('tokenExpired');
    return false;
  }
}

/**
 * 初始化
 */
async function init() {
  loading.value = true;
  try {
    const valid = await verifyToken();
    if (valid) {
      url.value = editorUrl.value;
    }
  } finally {
    loading.value = false;
  }
}

/**
 * 重新加载
 */
function handleReload() {
  reloadFlag.value = true;
  setTimeout(() => {
    reloadFlag.value = false;
  }, 100);
}

/**
 * 切换编辑模式
 */
function handleEditMode() {
  isEditMode.value = true;
  handleReload();
}

/**
 * 复制文本到剪贴板
 */
async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    } else {
      // 降级方案
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const success = document.execCommand('copy');
      document.body.removeChild(textarea);
      return success;
    }
  } catch (error) {
    console.error('复制失败:', error);
    return false;
  }
}

/**
 * 显示用户选择器
 */
function handleShowUserSelector() {
  // TODO: 实现用户选择器
  message.info('用户选择器功能开发中');
}

/**
 * 插入选中用户
 */
async function handleInsertUsers() {
  if (userNameList.value.length === 0) {
    message.warning('请先选择要插入的用户');
    return;
  }

  const text = userNameList.value.join(',');
  const success = await copyToClipboard(text);
  if (success) {
    message.success(`已将 ${userNameList.value.length} 位用户名复制到剪贴板`);
    userNameList.value = [];
  } else {
    message.error('复制失败，请手动复制');
  }
}

/**
 * iframe 加载完成
 */
function handleIframeLoad() {
  loading.value = false;
  emit('loaded');
}

/**
 * iframe 加载错误
 */
function handleIframeError() {
  loading.value = false;
  message.error('文档加载失败，请检查网络或刷新重试');
  emit('error', new Error('文档加载失败'));
}

onMounted(() => {
  init();
});

// 监听 mode 变化
watch(
  () => props.mode,
  (newMode) => {
    isEditMode.value = newMode === 'edit';
    if (newMode === 'edit') {
      handleReload();
    }
  }
);
</script>

<template>
  <div class="openoffice-edit-container">
    <!-- 操作栏 -->
    <div class="toolbar">
      <NSpace>
        <NButton size="small" @click="handleReload">
          <template #icon>
            <icon-material-symbols:refresh />
          </template>
          重新加载
        </NButton>
        <NButton size="small" @click="handleEditMode">
          <template #icon>
            <icon-material-symbols:edit />
          </template>
          编辑模式
        </NButton>
        <NButton size="small" @click="handleShowUserSelector">
          <template #icon>
            <icon-material-symbols:person-add />
          </template>
          插入用户
        </NButton>
      </NSpace>
      <div v-if="isEditMode" class="edit-mode-indicator">
        <span class="indicator-dot"></span>
        编辑模式
      </div>
    </div>

    <!-- iframe 编辑器 -->
    <div class="editor-wrapper" :style="contentHeightStyle">
      <iframe
        v-show="!reloadFlag && url"
        :src="url"
        class="editor-iframe"
        frameborder="0"
        allowfullscreen
        @load="handleIframeLoad"
        @error="handleIframeError"
      ></iframe>

      <!-- 重新加载时的占位 -->
      <div v-if="reloadFlag" class="reload-placeholder">
        <div class="placeholder-content">
          <icon-material-symbols:refresh class="spin-icon" />
          <span>正在重新加载...</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.openoffice-edit-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color));
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 16px;
  background: var(--hover-bg-color);
  border-bottom: 1px solid #e8e8e8;

  .edit-mode-indicator {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    color: #f0ad4e;

    .indicator-dot {
      width: 8px;
      height: 8px;
      background: #f0ad4e;
      border-radius: 50%;
      animation: pulse 2s infinite;
    }
  }
}

.editor-wrapper {
  width: 100%;
  flex: 1;
  position: relative;
}

.editor-iframe {
  width: 100%;
  height: 100%;
  border: none;
}

.reload-placeholder {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: var(--hover-bg-color);
  display: flex;
  justify-content: center;
  align-items: center;

  .placeholder-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    color: #666;

    .spin-icon {
      font-size: 32px;
      animation: spin 1s linear infinite;
    }
  }
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>

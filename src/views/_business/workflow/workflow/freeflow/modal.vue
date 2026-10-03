<script setup lang="ts">
/**
 * 通用弹窗组件
 * @description 用于显示iframe内容，支持自定义标题、尺寸和加载状态
 */
import { defineOptions } from 'vue';
import { computed, ref, watch } from 'vue';
import { NButton, NModal, NResult, NSpin } from 'naive-ui';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  title: '',
  src: '',
  width: '80%',
  height: '70vh',
  showClose: true,
  showFullscreen: true,
  loading: false
});

const emit = defineEmits<Emits>();

defineOptions({ name: 'FreeFlowModal' });

// ==================== Props & Emits ====================
interface Props {
  /** 是否显示 */
  visible: boolean;
  /** 弹窗标题 */
  title?: string;
  /** iframe地址 */
  src?: string;
  /** 弹窗宽度 */
  width?: string | number;
  /** 弹窗高度 */
  height?: string | number;
  /** 是否显示关闭按钮 */
  showClose?: boolean;
  /** 是否显示全屏按钮 */
  showFullscreen?: boolean;
  /** 加载状态 */
  loading?: boolean;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'close'): void;
  (e: 'fullscreen'): void;
}

// ==================== 状态 ====================
const isFullscreen = ref(false);
const iframeLoading = ref(false);

// ==================== 计算属性 ====================

/** 实际弹窗宽度 */
const actualWidth = computed(() => {
  if (isFullscreen.value) return '100vw';
  return typeof props.width === 'number' ? `${props.width}px` : props.width;
});

/** 实际弹窗高度 */
const actualHeight = computed(() => {
  if (isFullscreen.value) return '100vh';
  return typeof props.height === 'number' ? `${props.height}px` : props.height;
});

// ==================== 方法 ====================

/**
 * iframe加载开始
 */
function handleLoadStart() {
  iframeLoading.value = true;
}

/**
 * iframe加载完成
 */
function handleLoadEnd() {
  iframeLoading.value = false;
}

/**
 * iframe加载错误
 */
function handleLoadError() {
  iframeLoading.value = false;
}

/**
 * 切换全屏
 */
function toggleFullscreen() {
  isFullscreen.value = !isFullscreen.value;
  emit('fullscreen');
}

/**
 * 关闭弹窗
 */
function handleClose() {
  isFullscreen.value = false;
  emit('update:visible', false);
  emit('close');
}

// ==================== 监听器 ====================

/** 监听显示状态变化，重置全屏状态 */
watch(
  () => props.visible,
  val => {
    if (!val) {
      isFullscreen.value = false;
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    preset="card"
    :title="title"
    :style="{
      width: actualWidth,
      height: actualHeight,
      maxWidth: '100vw',
      maxHeight: '100vh'
    }"
    class="freeflow-modal"
    :class="[{ 'fullscreen-modal': isFullscreen }]"
    @update:show="handleClose"
  >
    <!-- 工具栏 -->
    <template #header-extra>
      <NSpace v-if="showFullscreen" align="center">
        <NButton quaternary circle size="small" @click="toggleFullscreen">
          <template #icon>
            <span class="fullscreen-icon">
              {{ isFullscreen ? '⊝' : '⊞' }}
            </span>
          </template>
        </NButton>
      </NSpace>
    </template>

    <!-- 内容区域 -->
    <div class="modal-content">
      <NSpin :show="iframeLoading || loading">
        <template v-if="src">
          <iframe
            :src="src"
            class="modal-iframe"
            frameborder="0"
            scrolling="auto"
            @load="handleLoadEnd"
            @error="handleLoadError"
          />
        </template>

        <template v-else>
          <NResult status="warning" title="提示" description="未设置iframe地址" />
        </template>
      </NSpin>
    </div>
  </NModal>
</template>

<style scoped>
.freeflow-modal {
  transition:
    width 0.3s ease,
    height 0.3s ease;
}

.fullscreen-modal {
  border-radius: 0 !important;
}

.modal-content {
  height: calc(100% - 50px);
  overflow: hidden;
}

.modal-iframe {
  width: 100%;
  height: 100%;
  min-height: 400px;
  border: none;
  background: rgb(var(--container-bg-color));
}

.fullscreen-icon {
  font-size: 16px;
}
</style>

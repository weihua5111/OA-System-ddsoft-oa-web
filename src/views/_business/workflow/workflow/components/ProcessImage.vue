<script setup lang="ts">
/**
 * 流程图查看组件 - 100% 对齐旧前端 ProcessImage.vue
 *
 * 功能：
 * 1. 支持两种模式：inst=实例流程图（含高亮）/ model=模型流程图
 * 2. 实例流程图显示补充说明（红色箭头=已流转/红色框=当前步骤/灰色箭头=跳转）
 * 3. 使用原生 XMLHttpRequest 直接请求 PNG 二进制，绕过 axios 拦截器
 * 4. 检测 PNG 文件头（0x89 50 4E 47），非 PNG 时解析 JSON 错误信息
 *
 * API：
 * - 流程实例图: GET /workflow/model/image/instImage?id={instId}&stepId={stepId}
 * - 流程模型图: GET /workflow/model/image/modelImage?id={modelId}
 *
 * @see 旧前端 tr/src/views/flow/ProcessImage.vue
 */
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NImage, NModal, NSpace, NSpin, useMessage } from 'naive-ui';
import { getSessionToken } from '@/utils/auth/tokenStore';
import { $t } from '@/locales';

const props = withDefaults(
  defineProps<{
    visible?: boolean;
    type?: 'model' | 'inst';
    id?: string;
    stepId?: string;
    name?: string;
  }>(),
  {
    visible: false,
    type: 'model',
    id: '',
    stepId: '',
    name: ''
  }
);

const emit = defineEmits<{
  'update:visible': [val: boolean];
  close: [];
}>();

defineOptions({ name: 'ProcessImage' });

// 20260723-修复：template 里用 drawerVisible 替代不存在的局部变量 visible
const drawerVisible = computed(() => props.visible);

const message = useMessage();

/** 加载状态 */
const loading = ref(false);
/** 图片对象 URL（blob URL） */
const imageUrl = ref('');

/**
 * 标题：{流程名称}业务图
 */
const title = computed(() => {
  return props.name ? `${props.name}业务图` : props.type === 'inst' ? '实例流程图' : '模型流程图';
});

/** 环境变量 */
const apiPrefix = (import.meta.env.VITE_APP_BASE_API as string) || '/dev-api';

/**
 * 关闭弹窗
 */
function handleClose() {
  // 清理 blob URL 避免内存泄漏
  if (imageUrl.value) {
    URL.revokeObjectURL(imageUrl.value);
    imageUrl.value = '';
  }
  emit('update:visible', false);
  emit('close');
}

/**
 * 刷新图片
 */
function handleRefresh() {
  loadImage();
}

/** NImage 加载成功 */
function handleImageLoad() {
  loading.value = false;
}

/** NImage 加载失败 */
function handleImageError() {
  loading.value = false;
}

/**
 * 使用原生 XMLHttpRequest 直接请求 PNG 二进制。完全绕开 axios 所有拦截器。
 * 对齐旧前端 ProcessImage.vue 的 showImage 方法
 */
async function loadImage() {
  if (!props.id) {
    message.warning('流程ID不能为空');
    return;
  }

  loading.value = true;
  imageUrl.value = '';

  try {
    // 构建 URL
    let url = '';
    if (props.type === 'inst') {
      // 实例流程图（带高亮）
      url = `${window.location.origin}${apiPrefix}/workflow/model/image/instImage?id=${encodeURIComponent(String(props.id))}&stepId=${encodeURIComponent(String(props.stepId || ''))}`;
    } else {
      // 模型流程图
      url = `${window.location.origin}${apiPrefix}/workflow/model/image/modelImage?id=${encodeURIComponent(String(props.id))}`;
    }

    // 使用 Promise 封装 XMLHttpRequest
    const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url, true);
      xhr.responseType = 'arraybuffer';

      // 设置请求头
      const token = getSessionToken() || '';
      const clientId = import.meta.env.VITE_APP_CLIENT_ID || '';
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      if (clientId) xhr.setRequestHeader('clientid', clientId);
      xhr.setRequestHeader('Content-Language', 'zh_CN');

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(xhr.response);
        } else {
          reject(new Error(`HTTP ${xhr.status}`));
        }
      };
      xhr.onerror = () => reject(new Error('网络异常'));
      xhr.send();
    });

    // 检查响应数据
    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      message.warning('该流程暂无业务图，请先发布流程');
      loading.value = false;
      return;
    }

    // 检测 PNG 文件头（89 50 4E 47）
    const u8 = new Uint8Array(arrayBuffer);
    const isPngMagic = u8.length >= 4 && u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47;

    if (!isPngMagic) {
      // 非 PNG，尝试解析 JSON 错误信息
      const text = new TextDecoder().decode(arrayBuffer);
      try {
        const json = JSON.parse(text);
        message.warning(json.msg || '该流程暂无业务图，请先发布流程');
      } catch {
        message.warning('该流程暂无业务图，请先发布流程');
      }
      loading.value = false;
      return;
    }

    // 创建 blob 并生成 object URL
    const blob = new Blob([arrayBuffer], { type: 'image/png' });
    imageUrl.value = URL.createObjectURL(blob);
    loading.value = false;
  } catch (e: any) {
    console.error('[ProcessImage] 加载流程图失败:', e);
    message.warning('该流程暂无业务图，请先发布流程');
    loading.value = false;
  }
}

/**
 * 监听 visible 变化，打开时加载图片
 */
watch(
  () => props.visible,
  v => {
    if (v) {
      loadImage();
    } else {
      // 关闭时清理 blob URL
      if (imageUrl.value) {
        URL.revokeObjectURL(imageUrl.value);
        imageUrl.value = '';
      }
    }
  }
);

/**
 * 监听 id 或 type 变化，重新加载图片
 */
watch(
  () => [props.id, props.type, props.stepId],
  () => {
    if (props.visible && props.id) {
      loadImage();
    }
  }
);
</script>

<template>
  <NModal
    :show="drawerVisible"
    preset="card"
    class="process-image-modal"
    style="width: 900px; max-height: 80vh"
    :title="title"
    @update:show="val => emit('update:visible', val)"
  >
    <div class="process-image-container">
      <!-- 图片说明 -->
      <NCard v-if="props.type === 'inst'" size="small" class="image-legend">
        <NSpace vertical size="small">
          <div class="legend-title">补充说明：</div>
          <div class="legend-item">1、红色箭头表示业务已流转；</div>
          <div class="legend-item">2、红色框表示当前步骤；</div>
          <div class="legend-item">3、红色箭头与红色框之前如果存在灰色箭头，表示业务跳转。</div>
        </NSpace>
      </NCard>

      <!-- 图片区域 -->
      <NSpin :show="loading">
        <div class="image-wrapper">
          <NImage
            v-if="imageUrl"
            :src="imageUrl"
            :alt="title"
            width="100%"
            :preview="false"
            @load="handleImageLoad"
            @error="handleImageError"
          />
        </div>
      </NSpin>
    </div>
    <template #footer>
      <NSpace justify="space-between">
        <NButton @click="handleRefresh">🔄 刷新</NButton>
        <NButton @click="handleClose">{{ $t('common.close') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

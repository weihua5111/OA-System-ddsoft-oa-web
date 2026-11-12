<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NIcon, NResult, NSpace, useMessage } from 'naive-ui';
// 2026-10-05 chenweihua：@vicons/ionicons5 无 TableGrid / Upload 图标（构建报 "not exported"），
//   改用语义同等的 Grid（网格）、CloudUpload（云端上传），仅替换图标不改变功能。
import { Add, CloudUpload, Grid } from '@vicons/ionicons5';

const router = useRouter();
const message = useMessage();

const teableIframe = ref<HTMLIFrameElement | null>(null);
const teableBaseUrl = import.meta.env.VITE_TEABLE_URL || '';

/**
 * 20261019-修复：Teable 的 origin（只含 scheme://host:port）。
 *
 * <p>原先直接拿 {@code event.origin} 和 {@code teableBaseUrl} 比。两者语义不同 ——
 * {@code event.origin} 不含路径也不含尾斜杠，而 {@code VITE_TEABLE_URL} 是人写的，
 * 只要写成 {@code https://teable.example.com/}（带尾斜杠，.env 里极常见）
 * 或带子路径，比较就永远不相等 ⇒ Teable 回传的消息<b>被静默丢弃</b>，
 * 表现为「点了没反应」，且没有任何报错。</p>
 *
 * <p>取不到时返回空串：此时下面所有 origin 校验都会失败（fail-closed），
 * 不放行任何来源的消息。</p>
 */
const teableOrigin = computed(() => {
  if (!teableBaseUrl) return '';
  try {
    return new URL(teableBaseUrl).origin;
  } catch {
    return '';
  }
});

// 计算嵌入URL
const teableEmbedUrl = computed(() => {
  if (!teableBaseUrl) return '';
  // 20261112-chenweihua：OA 会话 access token 绝不能拼进第三方源的 URL（审计 M5）——
  // 它会进 Teable 访问日志/浏览器历史/Referer，等于把会话凭据外带。
  // 嵌入鉴权应由后端代理签发 Teable 侧专用 share/embed token（待后端提供接口），
  // 在此之前不带任何 OA 凭据，Teable 侧按自身的分享/登录机制鉴权
  return `${teableBaseUrl}/embed?lang=zh-CN`;
});

// 是否配置了Teable
const teableUrl = computed(() => Boolean(teableBaseUrl));

// iframe加载完成
const handleIframeLoad = () => {
  message.success('Teable工作空间加载完成');
};

// 新建表格
const handleCreateTable = () => {
  if (!teableBaseUrl) {
    message.warning('请先配置Teable服务地址');
    return;
  }
  // 通过postMessage与Teable通信
  // 20261019：targetOrigin 传规范化 origin，传 '' 会抛异常，直接不发
  if (teableIframe.value?.contentWindow && teableOrigin.value) {
    teableIframe.value.contentWindow.postMessage(
      {
        type: 'CREATE_TABLE',
        payload: {}
      },
      teableOrigin.value
    );
  }
};

// 导入数据
const handleImport = () => {
  message.info('导入功能开发中...');
};

// 前往配置
const goToConfig = () => {
  message.info('请在.env文件中配置VITE_TEABLE_URL环境变量');
};

// 监听来自Teable的消息
const handleTeableMessage = (event: MessageEvent) => {
  // 验证消息来源（20261019：改用规范化 origin，避免尾斜杠/路径导致误判丢弃）
  if (!teableOrigin.value || event.origin !== teableOrigin.value) return;

  const { type, payload } = event.data;
  switch (type) {
    case 'TABLE_CREATED':
      message.success('表格创建成功');
      break;
    case 'DATA_UPDATED':
      message.success('数据更新成功');
      break;
    case 'ERROR':
      message.error(payload.message || '操作失败');
      break;
  }
};

onMounted(() => {
  window.addEventListener('message', handleTeableMessage);
});

onUnmounted(() => {
  window.removeEventListener('message', handleTeableMessage);
});
</script>

<template>
  <div class="teable-workspace">
    <NCard :bordered="false">
      <template #header>
        <div class="workspace-header">
          <div class="header-left">
            <NSpace align="center">
              <NIcon size="24" color="#18a058">
                <Grid />
              </NIcon>
              <span class="title">多维表格工作空间</span>
            </NSpace>
          </div>
          <div class="header-right">
            <NSpace>
              <NButton type="primary" @click="handleCreateTable">
                <template #icon>
                  <NIcon><Add /></NIcon>
                </template>
                新建表格
              </NButton>
              <NButton @click="handleImport">
                <template #icon>
                  <NIcon><CloudUpload /></NIcon>
                </template>
                导入数据
              </NButton>
            </NSpace>
          </div>
        </div>
      </template>

      <!-- Teable iframe嵌入 -->
      <div class="teable-iframe-container">
        <div v-if="!teableUrl" class="placeholder">
          <NResult status="info" title="Teable服务未配置" description="请在环境变量中配置Teable服务地址">
            <template #footer>
              <NButton @click="goToConfig">前往配置</NButton>
            </template>
          </NResult>
        </div>
        <iframe
          v-else
          ref="teableIframe"
          :src="teableEmbedUrl"
          class="teable-iframe"
          frameborder="0"
          @load="handleIframeLoad"
        />
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.teable-workspace {
  height: 100%;
}

.workspace-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.title {
  font-size: 18px;
  font-weight: 600;
}

.teable-iframe-container {
  height: calc(100vh - 250px);
  border-radius: 8px;
  overflow: hidden;
  background: #f5f5f5;
}

.teable-iframe {
  width: 100%;
  height: 100%;
  border: none;
}

.placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}
</style>

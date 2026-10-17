<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NIcon, NResult, NSpace, useMessage } from 'naive-ui';
// 2026-10-05 chenweihua：@vicons/ionicons5 无 TableGrid / Upload 图标（构建报 "not exported"），
//   改用语义同等的 Grid（网格）、CloudUpload（云端上传），仅替换图标不改变功能。
import { Add, CloudUpload, Grid } from '@vicons/ionicons5';
import { getSessionToken } from '@/utils/auth/tokenStore';

const router = useRouter();
const message = useMessage();

const teableIframe = ref<HTMLIFrameElement | null>(null);
const teableBaseUrl = import.meta.env.VITE_TEABLE_URL || '';

// 计算嵌入URL
const teableEmbedUrl = computed(() => {
  if (!teableBaseUrl) return '';
  const token = getSessionToken();
  return `${teableBaseUrl}/embed?token=${token}&lang=zh-CN`;
});

// 是否配置了Teable
const teableUrl = computed(() => Boolean(teableBaseUrl));

// iframe加载完成
const handleIframeLoad = () => {
  console.log('Teable iframe loaded');
  message.success('Teable工作空间加载完成');
};

// 新建表格
const handleCreateTable = () => {
  if (!teableBaseUrl) {
    message.warning('请先配置Teable服务地址');
    return;
  }
  // 通过postMessage与Teable通信
  if (teableIframe.value?.contentWindow) {
    teableIframe.value.contentWindow.postMessage(
      {
        type: 'CREATE_TABLE',
        payload: {}
      },
      teableBaseUrl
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
  // 验证消息来源
  if (event.origin !== teableBaseUrl) return;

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

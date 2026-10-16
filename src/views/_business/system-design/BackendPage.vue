/** * 后台页面 * 用于展示第三方后台页面 */
<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NSpin, useMessage } from 'naive-ui';
import { fetchGetBackendPage } from '@/service/api/resourcesPanel';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
defineOptions({ name: 'BackendPage' });

const route = useRoute();
const message = useMessage();

// 状态
const loading = ref(false);

// 页面内容
const pageContent = ref('');

// 方法
async function loadBackendPage() {
  const url = route.query.url as string;
  const baseURL = route.query.baseURL as string;

  if (!url) {
    message.warning('缺少页面URL参数');
    return;
  }

  loading.value = true;
  try {
    const res = await fetchGetBackendPage(baseURL, url, {
      div_width: '100%',
      div_height: '100vh'
    });
    pageContent.value = res;
  } catch {
    message.error('加载后台页面失败');
  } finally {
    loading.value = false;
  }
}

// 生命周期
onMounted(() => {
  loadBackendPage();
});
</script>

<template>
  <div class="backend-page-container">
    <NSpin :show="loading" description="正在加载页面...">
      <div class="page-content" v-html="sanitizeRichTextHtml(pageContent)"></div>
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.backend-page-container {
  width: 100%;
  min-height: 100vh;
  padding: 16px;
}

.page-content {
  width: 1280px;
  max-width: 100%;
  margin: 0 auto;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  overflow: hidden;

  :deep(iframe) {
    width: 100%;
    border: none;
    min-height: calc(100vh - 32px);
  }
}
</style>

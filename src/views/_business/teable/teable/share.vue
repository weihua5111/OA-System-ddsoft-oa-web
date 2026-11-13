<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { NEmpty } from 'naive-ui';
import { buildTeableShareUrl } from '@/service/api/teable';

defineOptions({ name: 'TeableShare' });

const route = useRoute();
const shareId = String(route.params.shareId || '');
const teableOrigin = import.meta.env.VITE_TEABLE_URL || '';

// 20261113-chenweihua：分享页 iframe 嵌入。shareId 即能力凭证，URL 不含任何 OA 凭据；
// Teable 分享页设了 CSP frame-ancestors *，允许跨域 iframe；grid/kanban/form 等按 view.type 自动切换。
const shareUrl = computed(() => (teableOrigin && shareId ? buildTeableShareUrl(teableOrigin, shareId) : ''));
</script>

<template>
  <div class="teable-share">
    <NEmpty v-if="!shareUrl" description="分享链接无效或未配置 Teable 服务地址" class="ts-empty" />
    <iframe v-else :src="shareUrl" class="ts-frame" frameborder="0" allow="clipboard-write" />
  </div>
</template>

<style scoped>
.teable-share {
  height: 100%;
  min-height: calc(100vh - 120px);
}
.ts-empty {
  padding: 64px 0;
}
.ts-frame {
  width: 100%;
  height: calc(100vh - 120px);
  border: none;
}
</style>

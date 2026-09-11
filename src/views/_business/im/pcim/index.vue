<script setup lang="ts">
/**
 * 旧 /im/pcim 全页壳已下线。
 * 统一 IM 入口为 /wecom（悬浮球与路由共用一套引擎）。
 */
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';

const router = useRouter();

onMounted(() => {
  router.replace({ path: '/wecom' });
});
</script>

<template>
  <div class="im-redirect" />
</template>

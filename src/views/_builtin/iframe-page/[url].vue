<script setup lang="ts">
import { computed } from 'vue';
import { resolveSafeUrl } from '@/utils/safeUrl';

interface Props {
  url: string;
}

const props = defineProps<Props>();

// 20261112-chenweihua：路由参数/后端菜单 query 直进 iframe src，javascript: 会继承
// 父页源执行（反射型 XSS，审计 M8）——渲染前过协议白名单，非法值显示拦截态
const safeUrl = computed(() => resolveSafeUrl(props.url));
</script>

<template>
  <div class="h-full">
    <iframe v-if="safeUrl" id="iframePage" class="size-full" :src="safeUrl"></iframe>
    <div v-else class="h-full flex items-center justify-center text-gray-400">链接不安全或无效，已拦截嵌入</div>
  </div>
</template>

<style scoped></style>

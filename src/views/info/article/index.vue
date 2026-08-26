<script setup lang="ts">
/**
 * 信息平台 - 文章模块统一入口
 * 路由：/info/article/editor、/info/article/editor/:id、/info/article/detail/:id
 * 作用：把 3 个动态路由的 view key 统一成 info_article，
 *       避免 elegant-router 自动扫描因为文件名（detail.vue/editor.vue）不是
 *       index.vue 而漏生成 key 导致 404；
 *       这里再根据当前 route 动态加载并渲染对应子页面。
 */
import { computed, defineAsyncComponent } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();

/** 子页面组件（按需懒加载） */
const EditorPage = defineAsyncComponent(() => import('./editor/index.vue'));
const DetailPage = defineAsyncComponent(() => import('./detail/index.vue'));

/** 当前应该展示的子页面：detail > editor */
const activePage = computed<'detail' | 'editor'>(() => {
  if (route.path.includes('/article/detail/')) return 'detail';
  return 'editor';
});
</script>

<template>
  <component :is="activePage === 'detail' ? DetailPage : EditorPage" />
</template>

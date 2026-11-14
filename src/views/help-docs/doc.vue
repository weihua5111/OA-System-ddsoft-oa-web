<script setup lang="ts">
/**
 * 20261112-chenweihua：文件详情页（/help-docs/doc/{文件ID}）。
 *
 * <p>需求6：原来的「左侧相关文档栏 + 下方文件列表」都不要，页面只保留文件本身的详情，
 * 标题与内容全部来自文件管理器的真实文件（见 DocDetail）。</p>
 */
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import TopNavBar from './components/TopNavBar.vue';
import DocDetail from './components/DocDetail.vue';

const route = useRoute();
const fileId = computed(() => String(route.params.id || ''));
</script>

<template>
  <!-- 全屏独立页（layout.blank）：页面根锁高不滚，详情区自己滚动 -->
  <div class="h-full min-h-0 flex flex-col overflow-hidden bg-[var(--hd-bg)]">
    <TopNavBar />
    <main class="mx-auto max-w-[1440px] min-h-0 w-full flex-1 overflow-hidden px-6 py-5">
      <DocDetail :file-id="fileId" />
    </main>
  </div>
</template>

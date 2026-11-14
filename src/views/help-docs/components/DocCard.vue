<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import type { DocItem } from '../mock/docs';
import DocThumb from './DocThumb.vue';

const props = withDefaults(defineProps<{ doc: DocItem; premium?: boolean }>(), { premium: false });

const router = useRouter();

const badgeText = computed(() => {
  if (props.doc.badge === 'free') return '限免';
  return '';
});
const badgeColor = computed(() => {
  if (props.doc.badge === 'free') return 'background:#ffece8;color:#ff4d4f;';
  return '';
});

/** 20261114-chenweihua：卡片点击在新浏览器窗口打开详情，不覆盖当前文库页 */
function goDetail() {
  if (!props.doc.id) return;
  const href = router.resolve(`/help-docs/doc/${props.doc.id}`).href;
  window.open(href, '_blank', 'noopener');
}
</script>

<template>
  <div
    class="doc-card cursor-pointer border border-[var(--hd-border)] rounded-lg bg-[var(--hd-surface)] p-2.5 transition-all duration-200 hover:shadow-[0_8px_24px_var(--hd-shadow)] hover:-translate-y-0.5"
    @click="goDetail"
  >
    <div class="relative aspect-[3/4] w-full overflow-hidden rounded bg-[var(--hd-bg)]">
      <DocThumb :kind="doc.thumb" :cover-title="doc.coverTitle" :cover-url="doc.coverUrl" />
      <span v-if="badgeText" class="absolute right-1.5 top-1.5 rounded px-1.5 py-px text-[11px]" :style="badgeColor">
        {{ badgeText }}
      </span>
    </div>

    <div class="line-clamp-2 mt-2 min-h-[36px] text-[13px] text-[var(--hd-text-1)] font-medium leading-snug">
      {{ doc.title }}
    </div>

    <div v-if="premium" class="mt-1 flex items-center gap-1 text-[12px] text-[var(--hd-text-3)]">
      <span class="text-[#ff9500]">★</span>
      <span class="text-[#ff9500] font-medium">{{ doc.rating?.toFixed(1) }}</span>
      <span class="ml-1">共{{ doc.pages }}页</span>
    </div>
  </div>
</template>

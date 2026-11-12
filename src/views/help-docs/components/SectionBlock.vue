<script setup lang="ts">
import type { DocItem } from '../mock/docs';
import DocCard from './DocCard.vue';

defineProps<{
  title: string;
  subtitle?: string;
  tabs?: string[];
  activeTab?: string;
  docs: DocItem[];
  columns?: 6 | 7;
  premium?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:activeTab', v: string): void;
  (e: 'viewMore'): void;
}>();
</script>

<template>
  <section class="mb-7">
    <!--
      区块头部只占一行：标题（+副标题）在最左，页签紧随其后并撑满中间空间，查看更多固定在右。
      items-end 让三部分的底边对齐到同一条分隔线上，激活页签用 -mb-px 压线形成下划线。
      无页签时中间容器不渲染，标题与查看更多仍按左右分布。
    -->
    <div class="mb-3 flex items-end gap-5 border-b border-[#ebedf0]">
      <div class="flex shrink-0 items-baseline gap-3 pb-2">
        <h2 class="text-[20px] text-[#1f2329] font-bold leading-none">{{ title }}</h2>
        <span v-if="subtitle" class="text-[13px] text-[#8a8f99]">{{ subtitle }}</span>
      </div>

      <div v-if="tabs && tabs.length" class="min-w-0 flex flex-1 items-center gap-5">
        <span
          v-for="t in tabs"
          :key="t"
          class="cursor-pointer pb-2 text-[14px] transition-colors"
          :class="
            t === activeTab
              ? 'text-[#1f2329] font-bold border-b-2 border-[#1f2329] -mb-px'
              : 'text-[#8a8f99] hover:text-[#4e5969]'
          "
          @click="emit('update:activeTab', t)"
        >
          {{ t }}
        </span>
      </div>

      <a
        class="hover:text-brand ml-auto flex shrink-0 cursor-pointer items-center gap-0.5 pb-2 text-[13px] text-[#8a8f99]"
        @click="emit('viewMore')"
      >
        查看更多
        <span class="text-[10px]">›</span>
      </a>
    </div>

    <div
      class="grid gap-3"
      :class="
        columns === 6
          ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6'
          : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7'
      "
    >
      <DocCard v-for="d in docs" :key="d.id" :doc="d" :premium="premium" />
    </div>
  </section>
</template>

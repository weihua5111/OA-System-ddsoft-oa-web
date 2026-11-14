<script setup lang="ts">
import { NPagination } from 'naive-ui';
import type { DocItem } from '../mock/docs';
import DocCard from './DocCard.vue';

/** 页签项：value 是稳定标识（如文件夹ID），label 才是显示名，避免重名串台 */
interface SectionTab {
  label: string;
  value: string;
}

withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    tabs?: SectionTab[];
    activeTab?: string;
    docs: DocItem[];
    columns?: 6 | 7;
    premium?: boolean;
    /** 20261112-chenweihua：当前页码（1 起）与总页数；>1 时在网格下方显示分页 */
    page?: number;
    pageCount?: number;
    /** 20261114-chenweihua：页签行右侧是否显示「更多」，点击进当前栏目的完整列表页 */
    more?: boolean;
  }>(),
  { subtitle: '', tabs: () => [], activeTab: '', columns: 7, page: 1, pageCount: 1, more: false }
);

const emit = defineEmits<{
  (e: 'update:activeTab', v: string): void;
  (e: 'update:page', v: number): void;
  (e: 'more'): void;
}>();
</script>

<template>
  <section class="mb-7">
    <!--
      区块头部只占一行：标题（+副标题）在最左，页签紧随其后并撑满中间空间。
      items-end 让两部分的底边对齐到同一条分隔线上，激活页签用 -mb-px 压线形成下划线。
      20261114-chenweihua：页签行最右补回「更多」，用于跳到当前栏目的完整列表页。
    -->
    <div class="mb-3 flex items-end gap-5 border-b border-[var(--hd-border)]">
      <div class="flex shrink-0 items-baseline gap-3 pb-2">
        <h2 class="text-[20px] text-[var(--hd-text-1)] font-bold leading-none">{{ title }}</h2>
        <span v-if="subtitle" class="text-[13px] text-[var(--hd-text-3)]">{{ subtitle }}</span>
      </div>

      <div v-if="tabs && tabs.length" class="min-w-0 flex flex-1 items-center gap-5">
        <span
          v-for="t in tabs"
          :key="t.value"
          class="cursor-pointer pb-2 text-[14px] transition-colors"
          :class="
            t.value === activeTab
              ? 'text-[var(--hd-text-1)] font-bold border-b-2 border-[var(--hd-text-1)] -mb-px'
              : 'text-[var(--hd-text-3)] hover:text-[var(--hd-text-2)]'
          "
          @click="emit('update:activeTab', t.value)"
        >
          {{ t.label }}
        </span>
      </div>

      <!-- 20261114-chenweihua：「更多」固定在页签行最右侧，与页签同底边 -->
      <button
        v-if="more"
        type="button"
        class="shrink-0 cursor-pointer pb-2 text-[13px] text-[var(--hd-text-3)] transition-colors hover:text-[#1e6fff]"
        @click="emit('more')"
      >
        更多 ›
      </button>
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

    <!-- 两行（7 列 × 2）放不下时在网格下方分页，而不是把整页拉得很长 -->
    <div v-if="pageCount > 1" class="mt-5 flex justify-center">
      <NPagination :page="page" :page-count="pageCount" size="small" @update:page="emit('update:page', $event)" />
    </div>
  </section>
</template>

<script setup lang="ts">
/**
 * 任务详情入口（20261206-chenweihua 数据源统一）
 *
 * 项目任务与任务中心现在共用 collab_task 的同一行、同一个 id，不再有「PM 任务 → 同步副本」的映射，
 * 因此本组件只做入口跳转：把项目任务 id 直接当作任务中心详情页的任务 id 打开。
 * - 组件契约保持不变（show / taskId / projectId，update:show / saved），项目任务列表、看板、
 *   甘特、日历、我的任务等调用方零改动；
 * - 立即收起自身（本组件不渲染抽屉），调用方状态与点击前保持一致。
 */
import { watch } from 'vue';

const props = defineProps<{ taskId: string | null; show: boolean; projectId: string }>();
/** saved 保留以兼容调用方的事件绑定；详情页自行保存后不再经由本组件通知刷新 */
// eslint-disable-next-line vue/no-unused-emit-declarations
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved'): void }>();

watch(
  () => [props.show, props.taskId] as const,
  ([show, id]) => {
    if (!show || !id) return;
    // 本组件不再渲染抽屉：立即收起，调用方状态与点击前保持一致
    emit('update:show', false);
    window.open(`${window.location.origin}/collab-task/report/detail/${id}`, '_blank');
  },
  { immediate: true }
);
</script>

<template>
  <!-- 详情统一由任务中心详情页承载，本组件只做入口跳转，不渲染可见内容 -->
  <span v-if="false" />
</template>

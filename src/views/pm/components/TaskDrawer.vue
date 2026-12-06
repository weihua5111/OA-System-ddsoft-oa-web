<script setup lang="ts">
/**
 * 任务详情入口（20261206-chenweihua 合并去重）
 *
 * 原来 PM 任务抽屉与任务中心详情页各维护一套详情（不同数据源、不同字段与操作），
 * 现已统一到任务中心详情页 /collab-task/report/detail/:id：
 * - 组件契约保持不变（show / taskId / projectId，update:show / saved），项目任务列表、看板、
 *   甘特、日历、我的任务等调用方零改动；
 * - 打开时把 PM 任务 ID 映射为任务中心同步副本主键，在新窗口打开统一详情页；
 * - 历史任务没有副本（升级前只在保存/流转时同步）则先按项目补同步一次再重试映射。
 */
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { fetchTaskIdBySource } from '@/service/api/collab-task';
import { pmTaskApi } from '@/service/api/pm';

const props = defineProps<{ taskId: string | null; show: boolean; projectId: string }>();
/** saved 保留以兼容调用方的事件绑定；详情页自行保存后不再经由本组件通知刷新 */
// eslint-disable-next-line vue/no-unused-emit-declarations
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved'): void }>();

const message = useMessage();
/** 映射中标记：连续点击时不重复补同步 */
const resolving = ref(false);

/** PM 任务 → 任务中心副本主键；没有副本时先按项目补同步再查一次 */
async function resolveCollabId(pmTaskId: string): Promise<string | null> {
  const first = await fetchTaskIdBySource('PM', pmTaskId);
  if (first.data) return first.data;
  // 历史任务没有副本：按项目补同步一次（幂等）；缺少项目 ID 或同步失败按未同步处理
  if (!props.projectId) return null;
  try {
    await pmTaskApi.syncProject(props.projectId);
  } catch {
    return null;
  }
  const retry = await fetchTaskIdBySource('PM', pmTaskId);
  return retry.data || null;
}

watch(
  () => [props.show, props.taskId] as const,
  async ([show, id]) => {
    if (!show || !id || resolving.value) return;
    // 本组件不再渲染抽屉：立即收起，调用方状态与点击前保持一致
    emit('update:show', false);
    resolving.value = true;
    try {
      const collabId = await resolveCollabId(id);
      if (!collabId) {
        message.warning('该任务尚未同步到任务中心，请稍后重试');
        return;
      }
      window.open(`${window.location.origin}/collab-task/report/detail/${collabId}`, '_blank');
    } catch (e) {
      message.error(e instanceof Error ? e.message : '打开任务详情失败');
    } finally {
      resolving.value = false;
    }
  },
  { immediate: true }
);
</script>

<template>
  <!-- 详情统一由任务中心详情页承载，本组件只做入口跳转，不渲染可见内容 -->
  <span v-if="false" />
</template>

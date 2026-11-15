<script setup lang="ts">
/**
 * 上下级结构图页（§6.3.3 树状层级）
 */

import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NCard, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import { fetchViewTree } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import type { GanttNode } from '@/types/api/collab-task';
import TreeChartView from '@/views/collab-task/components/TreeChartView.vue';

defineOptions({ name: 'CollabTaskViewsChart' });

const router = useRouter();
const store = useCollabTaskStore();
const message = useMessage();
/** 数据权限：结构图按范围过滤 */
const { scopeGantt } = usePerms();
const nodes = ref<GanttNode[]>([]);
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    const all = (await fetchViewTree()).data;
    nodes.value = scopeGantt(all);
  } catch (e) {
    message.error(e instanceof Error ? `结构图加载失败：${e.message}` : '结构图加载失败，请稍后重试');
  } finally {
    loading.value = false;
  }
}
onMounted(load);
watch(() => store.version, load);

function findTitle(list: GanttNode[], id: string): string | undefined {
  let hit: string | undefined;
  list.some(n => {
    if (n.id === id) {
      hit = n.title;
      return true;
    }
    hit = n.children?.length ? findTitle(n.children, id) : undefined;
    return Boolean(hit);
  });
  return hit;
}

function onSelect(id: string) {
  store.visit({ id, title: findTitle(nodes.value, id) || `任务 ${id}` });
  router.push({ name: 'collab-task_report_detail', params: { id } });
}
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NCard size="small" :bordered="true">
      <NSpace align="center">
        <span>任务上下级结构图</span>
        <NTag size="small" :bordered="false" :color="{ color: '#18a0581a', textColor: '#18a058' }">
          节点显示 名称/负责人/状态/进度，按状态着色
        </NTag>
      </NSpace>
    </NCard>
    <NSpin :show="loading">
      <TreeChartView :nodes="nodes" :initial-expanded-level="2" @select="onSelect" />
    </NSpin>
  </div>
</template>

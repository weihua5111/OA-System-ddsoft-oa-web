<script setup lang="ts">
/**
 * 思维导图页（§6.3.2）与 上下级结构图页（§6.3.3）共用入口
 * 本页 = 思维导图视图；结构图见 /collab-task/views/chart
 */

import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NSpace, NTag, useMessage } from 'naive-ui';
import { fetchViewTree } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import type { GanttNode } from '@/types/api/collab-task';
import MindMapView from '@/views/collab-task/components/MindMapView.vue';

defineOptions({ name: 'CollabTaskViewsMindmap' });

const router = useRouter();
const store = useCollabTaskStore();
const message = useMessage();
/** 数据权限：思维导图按范围过滤 */
const { scopeGantt } = usePerms();
const nodes = ref<GanttNode[]>([]);

async function load() {
  const all = (await fetchViewTree()).data;
  nodes.value = scopeGantt(all);
}
onMounted(load);
watch(() => store.version, load);

function onSelect(id: string) {
  store.visit({ id, title: '思维导图任务' });
  router.push({ name: 'collab-task_report_detail', params: { id } });
}

/** 导出 SVG → PNG */
function exportPng() {
  const svg = document.querySelector('svg');
  if (!svg) return;
  const xml = new XMLSerializer().serializeToString(svg);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 600;
    canvas.getContext('2d')?.drawImage(img, 0, 0);
    const a = document.createElement('a');
    a.download = 'mindmap.png';
    a.href = canvas.toDataURL('image/png');
    a.click();
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  message.success('已导出 PNG');
}
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NCard size="small" :bordered="true">
      <NSpace align="center" justify="space-between" style="width: 100%">
        <span>任务思维导图（点击节点跳转任务详情）</span>
        <NSpace>
          <NTag size="small" :bordered="false">节点颜色 = 任务状态</NTag>
          <NButton size="small" secondary @click="exportPng">导出图片</NButton>
        </NSpace>
      </NSpace>
    </NCard>
    <MindMapView :nodes="nodes" :initial-expanded-level="2" @select="onSelect" />
  </div>
</template>

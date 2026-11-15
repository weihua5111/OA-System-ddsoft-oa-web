<script setup lang="ts">
/**
 * 思维导图页（§6.3.2）与 上下级结构图页（§6.3.3）共用入口
 * 本页 = 思维导图视图；结构图见 /collab-task/views/chart
 */

import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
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
const loading = ref(false);
/** 导出只认本视图容器内的 SVG：document.querySelector('svg') 会抓到页面上第一个图标 */
const chartWrap = ref<HTMLElement | null>(null);

async function load() {
  loading.value = true;
  try {
    const all = (await fetchViewTree()).data;
    nodes.value = scopeGantt(all);
  } catch (e) {
    message.error(e instanceof Error ? `思维导图加载失败：${e.message}` : '思维导图加载失败，请稍后重试');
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

/** 导出 SVG → PNG：成功提示必须在图片真正画出来之后给，加载失败要报错而不是假成功 */
function exportPng() {
  const svg = chartWrap.value?.querySelector('svg');
  if (!svg) {
    message.warning('当前没有可导出的图形');
    return;
  }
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
    message.success('已导出 PNG');
  };
  img.onerror = () => message.error('导出失败：图形渲染异常');
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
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
    <NSpin :show="loading">
      <div ref="chartWrap">
        <MindMapView :nodes="nodes" :initial-expanded-level="2" @select="onSelect" />
      </div>
    </NSpin>
  </div>
</template>

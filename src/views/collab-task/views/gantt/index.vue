<script setup lang="ts">
/**
 * 任务甘特图页（§6.3.1 / §6.3.7）
 * 复用自研 GanttChart：CPM 关键路径、依赖、里程碑、基线对比、状态着色；
 * 支持按项目/关键路径筛选、一键隐藏非关键任务（关键路径专属视图）。
 */

import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NCheckbox, NSelect, NSpace, NTag, useMessage } from 'naive-ui';
import { fetchDependencies, fetchViewGantt } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { setMockScale } from '@/views/collab-task/mock/store';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import type { Dependency, GanttNode } from '@/types/api/collab-task';
import GanttChart from '@/views/collab-task/components/GanttChart.vue';

defineOptions({ name: 'CollabTaskViewsGantt' });

const router = useRouter();
const store = useCollabTaskStore();
const message = useMessage();
/** 数据权限：甘特图按范围过滤 */
const { scopeGantt } = usePerms();
const nodes = ref<GanttNode[]>([]);
const deps = ref<Dependency[]>([]);
const projectId = ref<string>('');
const onlyCritical = ref(false);
const loading = ref(false);
/** 数据规模（F-P4-04 万级性能实测）：0=默认，其余=批量任务数量 */
const scale = ref(0);
const scaleOptions = [
  { label: '默认演示数据', value: 0 },
  { label: '千级 (1000)', value: 1000 },
  { label: '五千级 (5000)', value: 5000 },
  { label: '万级 (10000)', value: 10000 }
];

/** 从甘特树递归收集各节点自带的前置依赖（不再单独调全量依赖接口，避免 405） */
function collectDeps(tree: GanttNode[]): Dependency[] {
  const out: Dependency[] = [];
  const walk = (list: GanttNode[]) => {
    list.forEach(n => {
      if (n.dependencies?.length) out.push(...n.dependencies);
      if (n.children?.length) walk(n.children);
    });
  };
  walk(tree);
  return out;
}

async function load() {
  loading.value = true;
  const all = (await fetchViewGantt(projectId.value || undefined)).data;
  nodes.value = scopeGantt(all);
  // 真实数据依赖随节点返回；mock/降级场景节点无 dependencies 时，回退全局依赖
  deps.value = collectDeps(all);
  if (!deps.value.length) deps.value = (await fetchDependencies()).data;
  loading.value = false;
}
onMounted(load);
watch(() => store.version, load);

/** 切换数据规模：重置 Mock 仓储后重载（F-P4-04） */
function onScaleChange(v: number) {
  setMockScale(v);
  projectId.value = '';
  load();
}

/** 项目下拉（从任务数据推导） */
const projectOptions = computed(() => {
  const map = new Map<string, string>();
  const walk = (list: GanttNode[]) =>
    list.forEach(n => {
      if (n.projectId) map.set(n.projectId, n.projectName || n.projectId);
      if (n.children) walk(n.children);
    });
  walk(nodes.value);
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

/** 过滤：仅保留关键路径任务（§6.3.7①） */
const filtered = computed(() => (onlyCritical.value ? filterCritical(nodes.value) : nodes.value));
function filterCritical(list: GanttNode[]): GanttNode[] {
  return list
    .map(n => ({ ...n, children: n.children ? filterCritical(n.children) : undefined }))
    .filter(n => n.critical || (n.children?.length || 0) > 0);
}

function onSelect(id: string) {
  store.visit({ id, title: '甘特图任务' });
  router.push({ name: 'collab-task_report_detail', params: { id } });
}

function exportPng() {
  message.info('导出 PNG 将在对接后端后提供（当前为演示数据）');
}
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NCard size="small" :bordered="true">
      <NSpace align="center" wrap>
        <NSelect
          v-model:value="projectId"
          :options="projectOptions"
          placeholder="全部项目"
          clearable
          style="width: 200px"
          @update:value="load"
        />
        <NSelect v-model:value="scale" :options="scaleOptions" style="width: 160px" @update:value="onScaleChange" />
        <NCheckbox v-model:checked="onlyCritical">关键路径专属视图（隐藏非关键）</NCheckbox>
        <NTag v-if="onlyCritical" size="small" type="info" :bordered="false">共 {{ filtered.length }} 个关键分支</NTag>
        <NButton size="small" secondary @click="exportPng">导出</NButton>
      </NSpace>
    </NCard>
    <GanttChart :nodes="filtered" :deps="deps" @select="onSelect" />
  </div>
</template>

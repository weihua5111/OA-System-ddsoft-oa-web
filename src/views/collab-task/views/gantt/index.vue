<script setup lang="ts">
/**
 * 任务甘特图页（§6.3.1 / §6.3.7 → P2-07/08 增强）
 * 自研 GanttChart：CPM 关键路径、依赖、里程碑、状态着色；
 * P2-07：基线选择/保存 + 双条对比 + 偏差计数；
 * P2-08：拖拽改期、拖拽建依赖、PNG 导出（SVG 快照，无第三方依赖）。
 */

import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NCheckbox, NInput, NModal, NSelect, NSpace, NTag, useMessage } from 'naive-ui';
import {
  addDependency,
  fetchBaselineItems,
  fetchBaselines,
  fetchDependencies,
  fetchViewGantt,
  saveBaseline,
  updateTask
} from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { setMockScale } from '@/views/collab-task/mock/store';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import type { Dependency, GanttNode, TaskBaseline } from '@/types/api/collab-task';
import { TASK_STATUS_COLOR } from '@/types/api/collab-task';
import GanttChart from '@/views/collab-task/components/GanttChart.vue';

defineOptions({ name: 'CollabTaskViewsGantt' });

const router = useRouter();
const store = useCollabTaskStore();
const message = useMessage();
const { scopeGantt, can } = usePerms();
const nodes = ref<GanttNode[]>([]);
const deps = ref<Dependency[]>([]);
const projectId = ref<string>('');
const onlyCritical = ref(false);
const loading = ref(false);
const isDev = import.meta.env.DEV;
const scale = ref(0);
const scaleOptions = [
  { label: '默认演示数据', value: 0 },
  { label: '千级 (1000)', value: 1000 },
  { label: '五千级 (5000)', value: 5000 },
  { label: '万级 (10000)', value: 10000 }
];

/* ===== P2-07 基线 ===== */
const baselines = ref<TaskBaseline[]>([]);
const baselineId = ref<string>('');
const baselineMap = ref<Record<string, { start?: string; end?: string }>>({});
const showSaveBaseline = ref(false);
const baselineName = ref('');

async function loadBaselines() {
  baselines.value = (await fetchBaselines(projectId.value || undefined)).data;
}

async function onBaselineChange(id: string | null) {
  baselineId.value = id || '';
  if (!id) {
    baselineMap.value = {};
    return;
  }
  const items = (await fetchBaselineItems(id)).data;
  const map: Record<string, { start?: string; end?: string }> = {};
  items.forEach(it => {
    map[it.taskId] = { start: it.planStart, end: it.planEnd };
  });
  baselineMap.value = map;
}

async function doSaveBaseline() {
  if (!baselineName.value.trim()) {
    message.warning('请填写基线名称');
    return;
  }
  await saveBaseline(baselineName.value.trim(), projectId.value || undefined);
  showSaveBaseline.value = false;
  baselineName.value = '';
  await loadBaselines();
}

/** 偏差计数：当前计划截止与基线不一致的任务数 */
const deviationCount = computed(() => {
  if (!baselineId.value) return 0;
  let count = 0;
  const walk = (list: GanttNode[]) =>
    list.forEach(n => {
      const b = baselineMap.value[n.id];
      if (b && (b.end || '').slice(0, 10) !== (n.planEnd || '').slice(0, 10)) count += 1;
      if (n.children) walk(n.children);
    });
  walk(nodes.value);
  return count;
});

/* ===== 数据加载 ===== */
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
  try {
    const all = (await fetchViewGantt(projectId.value || undefined)).data;
    nodes.value = scopeGantt(all);
    deps.value = collectDeps(all);
    if (!deps.value.length) deps.value = (await fetchDependencies()).data;
    await loadBaselines();
    if (baselineId.value) await onBaselineChange(baselineId.value);
  } catch (e) {
    message.error(e instanceof Error ? `甘特图加载失败：${e.message}` : '甘特图加载失败，请稍后重试');
  } finally {
    loading.value = false;
  }
}
onMounted(load);
watch(() => store.version, load);

function onScaleChange(v: number) {
  setMockScale(v);
  projectId.value = '';
  load();
}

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

const filtered = computed(() => (onlyCritical.value ? filterCritical(nodes.value) : nodes.value));
function filterCritical(list: GanttNode[]): GanttNode[] {
  return list
    .map(n => ({ ...n, children: n.children ? filterCritical(n.children) : undefined }))
    .filter(n => n.critical || (n.children?.length || 0) > 0);
}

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

/* ===== P2-08 拖拽改期 / 建依赖 ===== */
async function onReschedule(id: string, start: string | undefined, end: string | undefined) {
  if (!can('task:update')) {
    message.warning('无任务编辑权限，无法改期');
    return;
  }
  try {
    await updateTask(id, { planStart: start, planEnd: end }, '甘特拖拽改期');
    message.success('已调整任务日期');
    store.bump();
  } catch (e) {
    message.error(e instanceof Error ? e.message : '改期失败');
    load();
  }
}

async function onCreateDep(toId: string, fromId: string) {
  if (!can('task:update')) {
    message.warning('无任务编辑权限，无法建立依赖');
    return;
  }
  try {
    await addDependency(toId, fromId, 'FS');
    message.success('已建立依赖（FS）');
    store.bump();
  } catch (e) {
    message.error(e instanceof Error ? e.message : '建立依赖失败（可能存在循环）');
  }
}

/* ===== P2-08 PNG 导出：按数据绘制 SVG 快照 → canvas → PNG ===== */
function flatten(list: GanttNode[], out: GanttNode[] = []): GanttNode[] {
  list.forEach(n => {
    out.push(n);
    if (n.children) flatten(n.children, out);
  });
  return out;
}

function exportPng() {
  const rows = flatten(filtered.value).filter(n => n.planStart || n.planEnd);
  if (!rows.length) {
    message.warning('当前视图没有可导出的排期任务');
    return;
  }
  const DAY = 14;
  const ROW = 26;
  const LEFT = 220;
  const times = rows.flatMap(n => [new Date(n.planStart || n.planEnd || '').getTime(), new Date(n.planEnd || n.planStart || '').getTime()]);
  const min = Math.min(...times) - 2 * 86400000;
  const max = Math.max(...times) + 2 * 86400000;
  const days = Math.max(1, Math.ceil((max - min) / 86400000));
  const width = LEFT + days * DAY + 20;
  const height = rows.length * ROW + 40;
  const x = (d?: string) => LEFT + ((new Date(d || '').getTime() - min) / 86400000) * DAY;
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="sans-serif" font-size="11">`;
  svg += `<rect width="${width}" height="${height}" fill="#ffffff"/>`;
  svg += `<text x="10" y="20" font-size="13" font-weight="bold">任务甘特图（${new Date().toLocaleDateString()}）</text>`;
  rows.forEach((n, i) => {
    const y = 34 + i * ROW;
    const color = TASK_STATUS_COLOR[n.status] || '#2080f0';
    svg += `<text x="10" y="${y + 12}" fill="#333">${esc((n.title || '').slice(0, 24))}</text>`;
    const bx = x(n.planStart || n.planEnd);
    const bw = Math.max(4, x(n.planEnd || n.planStart) - bx);
    const b = baselineMap.value[n.id];
    if (b && (b.start || b.end)) {
      const bx2 = x(b.start || b.end);
      const bw2 = Math.max(4, x(b.end || b.start) - bx2);
      svg += `<rect x="${bx2}" y="${y + 16}" width="${bw2}" height="4" rx="2" fill="#909399" opacity="0.5"/>`;
    }
    svg += `<rect x="${bx}" y="${y + 4}" width="${bw}" height="12" rx="3" fill="${color}" opacity="0.85"/>`;
  });
  svg += '</svg>';
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(2, 2);
    ctx.drawImage(img, 0, 0);
    const a = document.createElement('a');
    a.download = `甘特图-${new Date().toISOString().slice(0, 10)}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    message.success('已导出 PNG');
  };
  img.onerror = () => message.error('导出失败：图形渲染异常');
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NCard size="small" :bordered="true">
      <NSpace align="center" wrap>
        <NSelect
          :value="projectId"
          :options="projectOptions"
          placeholder="全部项目"
          clearable
          style="width: 200px"
          @update:value="(v: string | null) => { projectId = v || ''; load(); }"
        />
        <NSelect
          v-if="isDev"
          :value="scale"
          :options="scaleOptions"
          style="width: 160px"
          @update:value="onScaleChange"
        />
        <NCheckbox :checked="onlyCritical" @update:checked="(v: boolean) => (onlyCritical = v)">
          关键路径专属视图（隐藏非关键）
        </NCheckbox>
        <NTag v-if="onlyCritical" size="small" type="info" :bordered="false">共 {{ filtered.length }} 个关键分支</NTag>
        <!-- P2-07 基线对比 -->
        <NSelect
          :value="baselineId || null"
          :options="baselines.map(b => ({ label: `${b.name}（v${b.version}）`, value: b.id }))"
          placeholder="选择基线对比"
          clearable
          style="width: 200px"
          @update:value="onBaselineChange"
        />
        <NButton v-if="can('task:update')" size="small" secondary @click="showSaveBaseline = true">保存当前为基线</NButton>
        <NTag v-if="baselineId" size="small" :type="deviationCount ? 'warning' : 'success'" :bordered="false">
          偏差 {{ deviationCount }} 项
        </NTag>
        <!-- P2-08 真实导出 -->
        <NButton size="small" secondary @click="exportPng">导出 PNG</NButton>
      </NSpace>
    </NCard>
    <GanttChart
      :nodes="filtered"
      :deps="deps"
      :baseline="baselineMap"
      @select="onSelect"
      @reschedule="onReschedule"
      @create-dep="onCreateDep"
    />

    <NModal :show="showSaveBaseline" preset="card" title="保存当前计划为基线" style="width: 420px" @update:show="(v: boolean) => (showSaveBaseline = v)">
      <NInput :value="baselineName" placeholder="基线名称，如：立项评审版" @update:value="(v: string) => (baselineName = v)" />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showSaveBaseline = false">取消</NButton>
          <NButton type="primary" @click="doSaveBaseline">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>
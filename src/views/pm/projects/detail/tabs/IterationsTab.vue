<script setup lang="ts">
// 20261127-chenweihua：迭代 tab——卡片列表 + CRUD + 启动/关闭（关闭走去向向导）+ 燃尽/速度图
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { AddOutline, RefreshOutline } from '@vicons/ionicons5';
import { pmIterationApi } from '@/service/api/pm';
import type { PmIteration } from '@/types/api/pm';
import { pmCall } from '../components/f7Request';
import IterationFormModal from '../components/iteration/IterationFormModal.vue';
import IterationCloseModal from '../components/iteration/IterationCloseModal.vue';
import IterationCharts from '../components/iteration/IterationCharts.vue';

const props = defineProps<{ projectId: string }>();
const message = useMessage();

const loading = ref(false);
const loadError = ref(false);
const iterations = ref<PmIteration[]>([]);
const selectedId = ref<string | null>(null);
const busyId = ref('');

const formShow = ref(false);
const editTarget = ref<PmIteration | null>(null);
const closeShow = ref(false);
const closeTarget = ref<PmIteration | null>(null);

const STATUS_META: Record<string, { label: string; type: 'default' | 'info' | 'success' | 'warning' }> = {
  planning: { label: '规划中', type: 'warning' },
  active: { label: '进行中', type: 'info' },
  closed: { label: '已关闭', type: 'default' }
};

function statusMeta(it: PmIteration) {
  return STATUS_META[it.status || ''] || { label: it.status || '未知', type: 'default' as const };
}

const selected = computed(() => iterations.value.find(it => String(it.id) === String(selectedId.value)) || null);

async function load() {
  loading.value = true;
  loadError.value = false;
  try {
    const list = await pmCall<PmIteration[]>(pmIterationApi.list(props.projectId));
    iterations.value = list || [];
    // 选中项失效时回落到进行中迭代，其次第一个
    if (!iterations.value.some(it => String(it.id) === String(selectedId.value))) {
      const active = iterations.value.find(it => it.status === 'active');
      if (active) selectedId.value = String(active.id);
      else selectedId.value = iterations.value.length ? String(iterations.value[0].id) : null;
    }
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

watch(() => props.projectId, load, { immediate: true });

function dateRange(it: PmIteration): string {
  if (it.startDate && it.endDate) return `${it.startDate} ~ ${it.endDate}`;
  if (it.startDate) return `${it.startDate} 起`;
  if (it.endDate) return `截至 ${it.endDate}`;
  return '未排期';
}

function capacityText(it: PmIteration): string {
  const parts: string[] = [];
  if (Number(it.capacityPoints || 0) > 0) parts.push(`${Number(it.capacityPoints)} 点`);
  if (Number(it.capacityHours || 0) > 0) parts.push(`${Number(it.capacityHours)} 小时`);
  return parts.length ? parts.join(' / ') : '容量未设置';
}

function openCreate() {
  editTarget.value = null;
  formShow.value = true;
}

function openEdit(it: PmIteration) {
  editTarget.value = it;
  formShow.value = true;
}

function openClose(it: PmIteration) {
  closeTarget.value = it;
  closeShow.value = true;
}

async function start(it: PmIteration) {
  busyId.value = String(it.id);
  try {
    await pmCall(pmIterationApi.start(it.id));
    message.success('迭代已启动，范围冻结');
    await load();
  } catch {
    // 全局已提示（如已有进行中迭代）
  } finally {
    busyId.value = '';
  }
}

async function remove(it: PmIteration) {
  busyId.value = String(it.id);
  try {
    await pmCall(pmIterationApi.remove(it.id));
    message.success('迭代已删除');
    await load();
  } catch {
    // 全局已提示（如迭代下仍有任务）
  } finally {
    busyId.value = '';
  }
}

async function onFormDone() {
  await load();
}

async function onCloseDone() {
  await load();
}
</script>

<template>
  <div class="iterations-tab">
    <div class="it-toolbar">
      <NButton type="primary" size="small" @click="openCreate">
        <template #icon>
          <NIcon><AddOutline /></NIcon>
        </template>
        新建迭代
      </NButton>
      <NButton size="small" quaternary :loading="loading" @click="load">
        <template #icon>
          <NIcon><RefreshOutline /></NIcon>
        </template>
        刷新
      </NButton>
    </div>

    <NSpin v-if="loading" class="tab-spin" />
    <NResult v-else-if="loadError" status="error" title="迭代加载失败" description="后端服务异常或无权限">
      <template #footer>
        <NButton @click="load">重试</NButton>
      </template>
    </NResult>
    <NEmpty v-else-if="!iterations.length" description="暂无迭代，新建后可挂任务并跟踪燃尽" class="tab-empty">
      <template #extra>
        <NButton size="small" type="primary" @click="openCreate">新建迭代</NButton>
      </template>
    </NEmpty>

    <template v-else>
      <div class="it-grid">
        <div
          v-for="it in iterations"
          :key="it.id"
          class="pv-panel it-card"
          :class="{ 'it-card-selected': String(it.id) === String(selectedId) }"
        >
          <div class="it-head">
            <span class="it-name">{{ it.name }}</span>
            <NTag size="small" :type="statusMeta(it).type" :bordered="false">{{ statusMeta(it).label }}</NTag>
          </div>
          <div class="it-goal">{{ it.goal || '未设置迭代目标' }}</div>
          <div class="it-meta">
            <span>{{ dateRange(it) }}</span>
            <span>{{ capacityText(it) }}</span>
          </div>
          <div class="it-actions">
            <NButton size="tiny" quaternary type="primary" @click="selectedId = String(it.id)">燃尽</NButton>
            <NButton v-if="it.status !== 'closed'" size="tiny" quaternary @click="openEdit(it)">编辑</NButton>
            <NButton
              v-if="it.status === 'planning'"
              size="tiny"
              quaternary
              type="primary"
              :loading="busyId === String(it.id)"
              @click="start(it)"
            >
              启动
            </NButton>
            <NButton v-if="it.status === 'active'" size="tiny" quaternary type="warning" @click="openClose(it)">
              关闭
            </NButton>
            <NPopconfirm v-if="it.status === 'planning'" @positive-click="remove(it)">
              <template #trigger>
                <NButton size="tiny" quaternary type="error" :loading="busyId === String(it.id)">删除</NButton>
              </template>
              仅规划中且无任务的迭代可删除，确认删除「{{ it.name }}」？
            </NPopconfirm>
          </div>
        </div>
      </div>

      <IterationCharts :project-id="projectId" :iteration="selected" />
    </template>

    <IterationFormModal v-model:show="formShow" :project-id="projectId" :iteration="editTarget" @done="onFormDone" />
    <IterationCloseModal
      v-model:show="closeShow"
      :project-id="projectId"
      :iteration="closeTarget"
      :iterations="iterations"
      @done="onCloseDone"
    />
  </div>
</template>

<style scoped>
.iterations-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.it-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.tab-spin {
  display: flex;
  justify-content: center;
  padding: 60px 0;
}
.tab-empty {
  padding: 48px 0;
}
.it-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
/* 20261127-chenweihua：兜底面板外观——.pv-panel 全局样式作用域在 .pm-page/.pv-app 下，详情外壳未必带该祖先 */
.iterations-tab .pv-panel {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: 6px;
  min-width: 0;
}
.it-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
  transition: border-color 0.15s;
}
.it-card-selected {
  border-color: rgb(var(--primary-color));
}
.it-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.it-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.it-goal {
  font-size: 12px;
  color: var(--text-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 34px;
}
.it-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 12px;
  color: var(--text-3);
}
.it-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding-top: 8px;
  border-top: 1px solid var(--line-color);
}
</style>

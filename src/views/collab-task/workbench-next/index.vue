<script setup lang="ts">
/**
 * 任务中心（ct 契约）
 *
 * 页面只做四件事：筛选、切换列表/看板、建/改任务、跳详情。
 * 数据统一走 /oa/ct/task/*；统计与列表共用同一份筛选条件。
 * 不做本地全量拉取，分页与筛选都由服务端完成。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCheckbox,
  NInput,
  NPopconfirm,
  NRadioButton,
  NRadioGroup,
  NSelect,
  useMessage
} from 'naive-ui';
import { deleteCtTasks, fetchCtTaskPage, fetchCtTaskStatistics, transitCtTask } from '@/service/api/ct';
import { CT_STATUS_LABEL, type CtStats, type CtStatusCode, type CtTask, type CtTaskQuery } from '@/types/api/ct';
import { ensureUserDirectory } from '../composables/useUserDirectory';
import CtTaskFormDrawer from '../components/CtTaskFormDrawer.vue';
import { PRIORITY_OPTIONS, STATUS_OPTIONS, TRANSITIONS, resolveDropCode } from './constants';
import type { BoardColumn } from './constants';
import TaskBoardView from './components/TaskBoardView.vue';
import TaskListView from './components/TaskListView.vue';
import TaskStats from './components/TaskStats.vue';

defineOptions({ name: 'CollabTaskWorkbench' });

const router = useRouter();
const message = useMessage();

type ViewMode = 'list' | 'board';

const view = ref<ViewMode>('list');
const keyword = ref('');
const statusCodes = ref<CtStatusCode[]>([]);
const priorities = ref<number[]>([]);
const overdueOnly = ref(false);
const blockedOnly = ref(false);
const orderBy = ref<NonNullable<CtTaskQuery['orderBy']>>('due_date');
const orderAsc = ref(true);
const pageNum = ref(1);
const pageSize = ref(20);

const rows = ref<CtTask[]>([]);
const total = ref(0);
const stats = ref<CtStats | null>(null);
const loading = ref(false);
const statsLoading = ref(false);
const errorText = ref('');
const checkedKeys = ref<string[]>([]);

const formVisible = ref(false);
const editingTask = ref<CtTask | null>(null);

let requestSeq = 0;
let searchTimer: ReturnType<typeof setTimeout> | undefined;

function filterQuery(): CtTaskQuery {
  return {
    keyword: keyword.value.trim() || undefined,
    statusCodes: statusCodes.value.length ? statusCodes.value : undefined,
    priorities: priorities.value.length ? priorities.value : undefined,
    overdueOnly: overdueOnly.value || undefined,
    blockedOnly: blockedOnly.value || undefined
  };
}

function listQuery(): CtTaskQuery {
  return {
    ...filterQuery(),
    pageNum: pageNum.value,
    pageSize: view.value === 'board' ? 200 : pageSize.value,
    orderBy: orderBy.value,
    orderAsc: orderAsc.value
  };
}

async function load() {
  requestSeq += 1;
  const seq = requestSeq;
  loading.value = true;
  statsLoading.value = true;
  errorText.value = '';
  try {
    const [page, statistics] = await Promise.all([
      fetchCtTaskPage(listQuery()),
      fetchCtTaskStatistics({ ...filterQuery(), pageNum: 1, pageSize: 1 })
    ]);
    if (seq !== requestSeq) return;
    rows.value = page.rows;
    total.value = page.total;
    stats.value = statistics;
    const visible = new Set(page.rows.map(row => row.id));
    checkedKeys.value = checkedKeys.value.filter(id => visible.has(id));
  } catch (error) {
    if (seq !== requestSeq) return;
    errorText.value = error instanceof Error ? error.message : '任务加载失败';
  } finally {
    if (seq === requestSeq) {
      loading.value = false;
      statsLoading.value = false;
    }
  }
}

function resetAndLoad() {
  pageNum.value = 1;
  load();
}

watch(keyword, () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(resetAndLoad, 300);
});

watch([statusCodes, priorities, overdueOnly, blockedOnly], resetAndLoad, { deep: true });
watch(view, () => {
  pageNum.value = 1;
  load();
});

function onSort(value: { field: NonNullable<CtTaskQuery['orderBy']>; asc: boolean } | null) {
  if (value) {
    orderBy.value = value.field;
    orderAsc.value = value.asc;
  } else {
    orderBy.value = 'due_date';
    orderAsc.value = true;
  }
  resetAndLoad();
}

function onPageChange(page: number) {
  pageNum.value = page;
  load();
}

function onPageSizeChange(size: number) {
  pageSize.value = size;
  pageNum.value = 1;
  load();
}

function openCreate() {
  editingTask.value = null;
  formVisible.value = true;
}

function openEdit(task: CtTask) {
  editingTask.value = task;
  formVisible.value = true;
}

function openDetail(task: CtTask) {
  router.push({ name: 'collab-task_task_detail', params: { id: task.id } });
}

async function onSaved() {
  formVisible.value = false;
  await load();
}

async function removeTask(task: CtTask) {
  try {
    await deleteCtTasks([task.id]);
    message.success('已删除');
    if (rows.value.length === 1 && pageNum.value > 1) pageNum.value -= 1;
    await load();
  } catch (error) {
    message.error(error instanceof Error ? error.message : '删除失败');
  }
}

async function removeSelected() {
  const ids = [...checkedKeys.value];
  if (!ids.length) return;
  try {
    await deleteCtTasks(ids);
    message.success(`已删除 ${ids.length} 项`);
    checkedKeys.value = [];
    if (rows.value.length === ids.length && pageNum.value > 1) pageNum.value -= 1;
    await load();
  } catch (error) {
    message.error(error instanceof Error ? error.message : '批量删除失败');
  }
}

async function moveTask(task: CtTask, column: BoardColumn) {
  const toCode = resolveDropCode(task, column);
  if (!toCode) return;
  if (!TRANSITIONS[task.statusCode].includes(toCode)) {
    message.warning(`不能从「${CT_STATUS_LABEL[task.statusCode]}」直接变为「${CT_STATUS_LABEL[toCode]}」`);
    return;
  }
  try {
    await transitCtTask(task.id, toCode);
    message.success(`已移至「${CT_STATUS_LABEL[toCode]}」`);
    await load();
  } catch (error) {
    message.error(error instanceof Error ? error.message : '状态更新失败');
  }
}

const selectedCount = computed(() => checkedKeys.value.length);

onMounted(() => {
  ensureUserDirectory();
  load();
});
</script>

<template>
  <div class="task-center">
    <header class="task-center__header">
      <div class="task-center__heading">
        <h2>任务中心</h2>
        <p>按截止日推进；逾期、阻塞与待验收优先处理。</p>
      </div>
      <div class="task-center__actions">
        <NButton quaternary :loading="loading" @click="load">刷新</NButton>
        <NButton type="primary" @click="openCreate">新建任务</NButton>
      </div>
    </header>

    <TaskStats :stats="stats" :loading="statsLoading" />

    <section class="toolbar" aria-label="任务筛选">
      <NInput v-model:value="keyword" size="small" clearable placeholder="搜索标题或编号" class="toolbar__search" />
      <NSelect
        v-model:value="statusCodes"
        size="small"
        multiple
        clearable
        max-tag-count="responsive"
        :options="STATUS_OPTIONS"
        placeholder="状态"
        class="toolbar__select"
      />
      <NSelect
        v-model:value="priorities"
        size="small"
        multiple
        clearable
        max-tag-count="responsive"
        :options="PRIORITY_OPTIONS"
        placeholder="优先级"
        class="toolbar__select toolbar__select--narrow"
      />
      <NCheckbox v-model:checked="overdueOnly" size="small">仅逾期</NCheckbox>
      <NCheckbox v-model:checked="blockedOnly" size="small">仅阻塞</NCheckbox>

      <div class="toolbar__spacer" />

      <NRadioGroup v-model:value="view" size="small">
        <NRadioButton value="list">列表</NRadioButton>
        <NRadioButton value="board">看板</NRadioButton>
      </NRadioGroup>
    </section>

    <div v-if="selectedCount" class="bulk">
      <span>已选 {{ selectedCount }} 项</span>
      <NPopconfirm @positive-click="removeSelected">
        <template #trigger>
          <NButton size="tiny" type="error" secondary>删除</NButton>
        </template>
        删除后不可恢复，确认删除选中的 {{ selectedCount }} 个任务？
      </NPopconfirm>
      <NButton size="tiny" quaternary @click="checkedKeys = []">取消选择</NButton>
    </div>

    <NAlert v-if="errorText" type="error" :show-icon="true" closable @close="errorText = ''">
      <span class="alert-text">{{ errorText }}</span>
      <NButton text type="primary" size="tiny" class="alert-retry" @click="load">重试</NButton>
    </NAlert>

    <TaskListView
      v-if="view === 'list'"
      :rows="rows"
      :loading="loading"
      :total="total"
      :page="pageNum"
      :page-size="pageSize"
      :checked-keys="checkedKeys"
      @update:page="onPageChange"
      @update:page-size="onPageSizeChange"
      @update:checked-keys="checkedKeys = $event"
      @sort="onSort"
      @open="openDetail"
      @edit="openEdit"
      @delete="removeTask"
    />
    <TaskBoardView v-else :rows="rows" :loading="loading" :total="total" @open="openDetail" @move="moveTask" />

    <CtTaskFormDrawer :show="formVisible" :task="editingTask" @update:show="formVisible = $event" @saved="onSaved" />
  </div>
</template>

<style scoped>
.task-center {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 20px 12px;
  box-sizing: border-box;
  overflow: hidden;
}

.task-center__header {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  flex: 0 0 auto;
}

.task-center__heading h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.task-center__heading p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-3);
}

.task-center__actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  flex: 0 0 auto;
}

.toolbar__search {
  width: 240px;
}

.toolbar__select {
  width: 170px;
}

.toolbar__select--narrow {
  width: 150px;
}

.toolbar__spacer {
  flex: 1 1 auto;
}

.bulk {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  border: 1px solid rgba(22, 93, 255, 0.24);
  background: rgba(22, 93, 255, 0.06);
  border-radius: 8px;
  font-size: 12px;
  color: var(--text-2);
  flex: 0 0 auto;
}

.alert-text {
  margin-right: 10px;
}

.alert-retry {
  vertical-align: baseline;
}
</style>

<script setup lang="ts">
// 20261226：需求追溯 FE-W03-05（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-G1-08 任务分工与进度。
// 任务编号、名称、负责人 / 协办人、计划 / 实际完成、工时、优先级、状态、进度；新建任务、更新进度、标记完成、筛选与看板汇总。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { projectApi } from '../api/project-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { TASK_PRIORITY_MAP, TASK_STATUS_MAP } from '../demo/ext/project-ext';
import { c04Advice, downloadCsv, useBatchDelete } from '../demo/ext/depth-C04';
import type { AuditProject, ProjectTask, TaskPriority, TaskStatus } from '../demo/ext/project-ext';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditProjectTasks' });

const route = useRoute();
const router = useRouter();
const pid = String(route.params.id || '');

const PRIORITY_OPTIONS = (Object.keys(TASK_PRIORITY_MAP) as TaskPriority[]).map(k => ({
  label: TASK_PRIORITY_MAP[k],
  value: k
}));
const STATUS_OPTIONS = (Object.keys(TASK_STATUS_MAP) as TaskStatus[]).map(k => ({
  label: TASK_STATUS_MAP[k],
  value: k
}));

function statusTagType(s: TaskStatus): 'default' | 'warning' | 'success' | 'error' {
  if (s === 'DONE') return 'success';
  if (s === 'DELAYED') return 'error';
  if (s === 'DOING') return 'warning';
  return 'default';
}
function priorityTagType(p: TaskPriority): 'error' | 'warning' | 'default' {
  if (p === 'HIGH') return 'error';
  if (p === 'MID') return 'warning';
  return 'default';
}

const loading = ref(false);
const err = ref('');
const project = ref<AuditProject | null>(null);
const rows = ref<ProjectTask[]>([]);
const query = reactive({
  owner: null as string | null,
  status: null as string | null,
  priority: null as string | null
});

const filtered = computed(() =>
  rows.value.filter(t => {
    if (query.owner && t.owner !== query.owner) return false;
    if (query.status && t.status !== query.status) return false;
    if (query.priority && t.priority !== query.priority) return false;
    return true;
  })
);

const ownerOptions = computed(() => [...new Set(rows.value.map(t => t.owner))].map(o => ({ label: o, value: o })));

const cards = computed(() => [
  { label: '待开始', count: rows.value.filter(t => t.status === 'PENDING').length, status: 'PENDING' as TaskStatus },
  { label: '进行中', count: rows.value.filter(t => t.status === 'DOING').length, status: 'DOING' as TaskStatus },
  { label: '已完成', count: rows.value.filter(t => t.status === 'DONE').length, status: 'DONE' as TaskStatus },
  { label: '已延期', count: rows.value.filter(t => t.status === 'DELAYED').length, status: 'DELAYED' as TaskStatus }
]);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    project.value = await projectApi.project.get(pid);
    rows.value = await projectApi.task.list(pid, {
      owner: query.owner || undefined,
      status: query.status || undefined,
      priority: query.priority || undefined
    });
  } catch (e) {
    err.value = errText(e);
    project.value = null;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function go(path: string): void {
  router.push(path);
}

function pickStatus(s: TaskStatus): void {
  query.status = query.status === s ? null : s;
  load();
}

// ---------------- 新建 / 更新 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { name: '', owner: '', assistant: '', planDate: '', hours: 24, priority: 'MID' as TaskPriority }
});

function openCreate(): void {
  createModal.form = { name: '', owner: '', assistant: '', planDate: '', hours: 24, priority: 'MID' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.name.trim()) {
    toastError('请填写任务名称');
    return;
  }
  if (!createModal.form.owner.trim()) {
    toastError('请填写负责人');
    return;
  }
  if (!createModal.form.planDate) {
    toastError('请选择计划完成日期');
    return;
  }
  createModal.saving = true;
  try {
    await projectApi.task.create({ projectId: pid, ...createModal.form });
    toastOk('任务已创建');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

const editModal = reactive({
  show: false,
  id: '',
  saving: false,
  form: { progress: 0, status: 'PENDING' as TaskStatus, actualDate: '' }
});

function openEdit(t: ProjectTask): void {
  editModal.id = t.id;
  editModal.form = {
    progress: t.progress,
    status: t.status,
    actualDate: t.actualDate || (t.status === 'DONE' ? dayjs().format('YYYY-MM-DD') : '')
  };
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  const progress = Number(editModal.form.progress) || 0;
  if (progress < 0 || progress > 100) {
    toastError('进度须为 0-100 的数字');
    return;
  }
  if (editModal.form.status === 'DONE') {
    if (!editModal.form.actualDate) {
      toastError('任务完成时必须填写实际完成日期');
      return;
    }
    editModal.form.progress = 100;
  }
  editModal.saving = true;
  try {
    await projectApi.task.update(editModal.id, { ...editModal.form, progress });
    toastOk('任务进度已更新并留痕');
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

async function complete(t: ProjectTask): Promise<void> {
  try {
    await projectApi.task.update(t.id, {
      progress: 100,
      status: 'DONE',
      actualDate: t.actualDate || dayjs().format('YYYY-MM-DD')
    });
    toastOk('任务已标记完成，实际完成日期已记录');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function removeTask(t: ProjectTask): Promise<void> {
  try {
    await projectApi.task.remove(t.id);
    toastOk('任务已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// r3：批量勾选删除（仅未完成任务，复用带守卫 task.remove）
const batch = useBatchDelete<ProjectTask>(
  id => projectApi.task.remove(id),
  () => filtered.value,
  { reload: load, canRemove: t => t.status !== 'DONE', nameOf: t => t.name }
);

async function onBatchRemove(): Promise<void> {
  const result = await batch.runBatchDelete();
  if (result.ok) toastOk(`已批量删除 ${result.ok} 项任务`);
  if (result.failed.length) toastError(result.failed.join('；'));
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选条件下没有可导出的任务');
    return;
  }
  downloadCsv(
    `审计任务_${project.value?.code || pid}.csv`,
    ['任务编号', '任务名称', '负责人', '协办人', '计划完成', '实际完成', '工时', '优先级', '状态', '进度(%)'],
    filtered.value.map(t => [
      t.code,
      t.name,
      t.owner,
      t.assistant,
      t.planDate,
      t.actualDate,
      t.hours,
      TASK_PRIORITY_MAP[t.priority],
      TASK_STATUS_MAP[t.status],
      t.progress
    ])
  );
  toastOk(`已导出 ${filtered.value.length} 条任务（CSV）`);
}

const taskColumns = [
  { type: 'selection' as const, width: 40 },
  { title: '任务编号', key: 'code', width: 120, render: (t: ProjectTask) => h('span', { class: 'mono' }, t.code) },
  { title: '任务名称', key: 'name', minWidth: 160 },
  { title: '负责人', key: 'owner', width: 90 },
  { title: '协办人', key: 'assistant', width: 90, render: (t: ProjectTask) => t.assistant || '-' },
  {
    title: '计划完成',
    key: 'planDate',
    width: 110,
    render: (t: ProjectTask) => h('span', { class: 'cell-mono' }, t.planDate)
  },
  {
    title: '实际完成',
    key: 'actualDate',
    width: 110,
    render: (t: ProjectTask) => h('span', { class: 'cell-mono' }, t.actualDate || '-')
  },
  {
    title: '工时',
    key: 'hours',
    width: 80,
    align: 'right' as const,
    render: (t: ProjectTask) => h('span', { class: 'num' }, String(t.hours))
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    render: (t: ProjectTask) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: priorityTagType(t.priority) },
        () => TASK_PRIORITY_MAP[t.priority]
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (t: ProjectTask) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(t.status) }, () => TASK_STATUS_MAP[t.status])
  },
  {
    title: '进度',
    key: 'progress',
    width: 130,
    render: (t: ProjectTask) =>
      h('div', { class: 'prog' }, [
        h('div', { class: 'prog-track' }, [h('div', { class: 'prog-fill', style: { width: `${t.progress}%` } })]),
        h('span', { class: 'prog-num' }, `${t.progress}%`)
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (t: ProjectTask) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(t) }, () => '编辑'),
        h(
          NButton,
          { text: true, type: 'success', size: 'tiny', disabled: t.status === 'DONE', onClick: () => complete(t) },
          () => '完成'
        ),
        t.status !== 'DONE'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeTask(t) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除未完成任务「${t.name}」？已完成任务保留执行记录。`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="任务分工与进度" desc="项目任务分解、负责人 / 协办人、计划与实际完成、工时、优先级与进度跟踪">
    <AiAdvice :advice="c04Advice('project/tasks')" page-key="project/tasks" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.owner"
          size="small"
          placeholder="负责人"
          clearable
          :options="ownerOptions"
          style="width: 140px"
          @update:value="load"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 130px"
          @update:value="load"
        />
        <NSelect
          v-model:value="query.priority"
          size="small"
          placeholder="优先级"
          clearable
          :options="PRIORITY_OPTIONS"
          style="width: 120px"
          @update:value="load"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!filtered.length" @click="exportCsv">导出 CSV</NButton>
      <NPopconfirm @positive-click="onBatchRemove">
        <template #trigger>
          <NButton
            size="small"
            type="error"
            :disabled="!batch.checkedKeys.value.length"
            :loading="batch.batchLoading.value"
          >
            批量删除<template v-if="batch.checkedKeys.value.length">（{{ batch.checkedKeys.value.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ batch.checkedKeys.value.length }} 项任务？仅未完成任务可删除，已完成任务保留执行记录。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新建任务</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">
        <span>加载失败：{{ err }}</span>
        <NButton size="tiny" type="primary" @click="load">重试</NButton>
      </div>
      <NEmpty v-else-if="!project && !loading" description="未找到对应项目" size="small">
        <NButton size="small" type="primary" @click="go('/audit/project/list')">返回项目列表</NButton>
      </NEmpty>

      <template v-else-if="project">
        <!-- 看板汇总卡 -->
        <div class="kanban">
          <button
            v-for="c in cards"
            :key="c.status"
            class="kanban-card"
            :class="{ active: query.status === c.status }"
            @click="pickStatus(c.status)"
          >
            <span class="kanban-num">{{ c.count }}</span>
            <span class="kanban-label">{{ c.label }}</span>
          </button>
        </div>

        <div class="card">
          <NDataTable
            class="dt"
            :columns="taskColumns"
            :data="filtered"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ProjectTask) => r.id"
            :checked-row-keys="batch.checkedKeys.value"
            @update:checked-row-keys="batch.onCheckedRowKeys"
          >
            <template #empty>
              <NEmpty description="暂无符合条件的任务" size="small" />
            </template>
          </NDataTable>
        </div>
      </template>
    </NSpin>

    <!-- 新建任务 -->
    <NModal v-model:show="createModal.show" preset="card" title="新建任务" style="width: 560px">
      <div class="form">
        <div class="f-row span2">
          <label>
            任务名称
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>
            负责人
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.owner" size="small" />
        </div>
        <div class="f-row">
          <label>协办人</label>
          <NInput v-model:value="createModal.form.assistant" size="small" />
        </div>
        <div class="f-row">
          <label>
            计划完成
            <i>*</i>
          </label>
          <input v-model="createModal.form.planDate" type="date" class="date-native" />
        </div>
        <div class="f-row">
          <label>工时（小时）</label>
          <NInputNumber
            v-model:value="createModal.form.hours"
            size="small"
            :min="0"
            :show-button="false"
            style="width: 180px"
          />
        </div>
        <div class="f-row">
          <label>优先级</label>
          <NSelect v-model:value="createModal.form.priority" size="small" :options="PRIORITY_OPTIONS" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 更新进度 -->
    <NModal v-model:show="editModal.show" preset="card" title="更新任务进度" style="width: 520px">
      <div class="form">
        <div class="f-row">
          <label>状态</label>
          <NSelect v-model:value="editModal.form.status" size="small" :options="STATUS_OPTIONS" />
        </div>
        <div class="f-row">
          <label>实际完成日期</label>
          <input v-model="editModal.form.actualDate" type="date" class="date-native" />
        </div>
        <div class="f-row">
          <label>进度（%）</label>
          <NInputNumber
            v-model:value="editModal.form.progress"
            size="small"
            :min="0"
            :max="100"
            :show-button="false"
            style="width: 180px"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.err {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
  margin-bottom: 12px;
}
.kanban {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
}
.kanban-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  cursor: pointer;
  min-width: 0;
}
.kanban-card.active {
  border-color: var(--pv-primary);
}
.kanban-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kanban-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.cell-mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.prog) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.prog-track) {
  flex: 1;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.prog-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.prog-num) {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.date-native {
  width: 100%;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 12px;
  box-sizing: border-box;
}
.date-native:focus {
  outline: none;
  border-color: var(--pv-primary);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

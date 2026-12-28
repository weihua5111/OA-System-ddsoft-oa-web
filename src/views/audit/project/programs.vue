<script setup lang="ts">
// 20261225-chenweihua：FE-G1-07 审计程序。
// 程序编号、名称、对应审计目标 / 风险、程序类型、执行人、执行状态、结论、关联底稿数；新增程序、更改状态并填结论、筛选与详情。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { projectApi } from '../api/project-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { PROGRAM_STATUS_MAP, PROGRAM_TYPE_MAP } from '../demo/ext/project-ext';
import { c04Advice, downloadCsv, useBatchDelete } from '../demo/ext/depth-C04';
import type { AuditProject, Program, ProgramStatus, ProgramType } from '../demo/ext/project-ext';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditProjectPrograms' });

const route = useRoute();
const router = useRouter();
const pid = String(route.params.id || '');

const TYPE_OPTIONS = (Object.keys(PROGRAM_TYPE_MAP) as ProgramType[]).map(k => ({
  label: PROGRAM_TYPE_MAP[k],
  value: k
}));
const STATUS_OPTIONS = (Object.keys(PROGRAM_STATUS_MAP) as ProgramStatus[]).map(k => ({
  label: PROGRAM_STATUS_MAP[k],
  value: k
}));

function statusTagType(s: ProgramStatus): 'default' | 'warning' | 'success' | 'info' {
  if (s === 'DONE') return 'success';
  if (s === 'DOING') return 'warning';
  if (s === 'N_A') return 'info';
  return 'default';
}

const loading = ref(false);
const err = ref('');
const project = ref<AuditProject | null>(null);
const rows = ref<Program[]>([]);
const query = reactive({ keyword: '', status: null as string | null });

const filtered = computed(() =>
  rows.value.filter(p => {
    if (query.status && p.status !== query.status) return false;
    if (
      query.keyword &&
      ![p.code, p.name, p.objective, p.executor].some(v =>
        (v || '').toLowerCase().includes(query.keyword.toLowerCase())
      )
    ) {
      return false;
    }
    return true;
  })
);

const stats = computed(() => ({
  total: rows.value.length,
  done: rows.value.filter(p => p.status === 'DONE').length,
  doing: rows.value.filter(p => p.status === 'DOING' || p.status === 'NOT_START').length
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    project.value = await projectApi.project.get(pid);
    rows.value = await projectApi.program.list(pid, {
      status: query.status || undefined,
      keyword: query.keyword || undefined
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

// ---------------- 新增程序 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { name: '', objective: '', risk: '', type: 'CHECK' as ProgramType, executor: '' }
});

function openCreate(): void {
  createModal.form = { name: '', objective: '', risk: '', type: 'CHECK', executor: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.name.trim()) {
    toastError('请填写程序名称');
    return;
  }
  if (!createModal.form.executor.trim()) {
    toastError('请填写执行人');
    return;
  }
  createModal.saving = true;
  try {
    await projectApi.program.create({ projectId: pid, ...createModal.form });
    toastOk('程序已新增');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 状态 / 结论 ----------------

const editModal = reactive({
  show: false,
  id: '',
  saving: false,
  form: { status: 'NOT_START' as ProgramStatus, conclusion: '', wpCount: 0 }
});

function openEdit(p: Program): void {
  editModal.id = p.id;
  editModal.form = { status: p.status, conclusion: p.conclusion, wpCount: p.wpCount };
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  if (editModal.form.status === 'DONE' && !editModal.form.conclusion.trim()) {
    toastError('程序完成前必须填写结论');
    return;
  }
  editModal.saving = true;
  try {
    await projectApi.program.update(editModal.id, editModal.form);
    toastOk('程序状态已更新');
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

const detail = reactive({ show: false, item: null as Program | null });

function openDetail(p: Program): void {
  detail.item = p;
  detail.show = true;
}

async function removeProgram(p: Program): Promise<void> {
  try {
    await projectApi.program.remove(p.id);
    toastOk('审计程序已删除');
    if (detail.item?.id === p.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// r3：批量勾选删除（仅未完成程序，复用带守卫 program.remove）
const batch = useBatchDelete<Program>(
  id => projectApi.program.remove(id),
  () => filtered.value,
  { reload: load, canRemove: p => p.status !== 'DONE', nameOf: p => p.name }
);

async function onBatchRemove(): Promise<void> {
  const result = await batch.runBatchDelete();
  if (result.ok) toastOk(`已批量删除 ${result.ok} 条审计程序`);
  if (result.failed.length) toastError(result.failed.join('；'));
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选条件下没有可导出的程序');
    return;
  }
  downloadCsv(
    `审计程序_${project.value?.code || pid}.csv`,
    ['程序编号', '程序名称', '审计目标', '关联风险', '程序类型', '执行人', '状态', '底稿数', '执行结论'],
    filtered.value.map(p => [
      p.code,
      p.name,
      p.objective,
      p.risk,
      PROGRAM_TYPE_MAP[p.type],
      p.executor,
      PROGRAM_STATUS_MAP[p.status],
      p.wpCount,
      p.conclusion
    ])
  );
  toastOk(`已导出 ${filtered.value.length} 条审计程序（CSV）`);
}

const programColumns = [
  { type: 'selection' as const, width: 40 },
  { title: '程序编号', key: 'code', width: 120, render: (p: Program) => h('span', { class: 'mono' }, p.code) },
  {
    title: '程序名称',
    key: 'name',
    minWidth: 200,
    render: (p: Program) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(p) }, () => p.name),
        h('div', { class: 'sub-text', title: p.conclusion }, p.conclusion || '暂无结论')
      ])
  },
  {
    title: '对应目标 / 风险',
    key: 'objective',
    minWidth: 200,
    render: (p: Program) =>
      h('div', { class: 'cell-stack' }, [
        h('div', null, p.objective || '-'),
        h('div', { class: 'sub-text', title: p.risk }, p.risk || '')
      ])
  },
  { title: '程序类型', key: 'type', width: 100, render: (p: Program) => PROGRAM_TYPE_MAP[p.type] },
  { title: '执行人', key: 'executor', width: 90 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (p: Program) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(p.status) }, () => PROGRAM_STATUS_MAP[p.status])
  },
  {
    title: '底稿数',
    key: 'wpCount',
    width: 80,
    align: 'right' as const,
    render: (p: Program) => h('span', { class: 'num' }, String(p.wpCount))
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (p: Program) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(p) }, () => '详情'),
        h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openEdit(p) }, () => '编辑'),
        p.status !== 'DONE'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeProgram(p) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除未完成程序「${p.name}」？已完成程序含底稿索引不可删除。`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage
    title="审计程序"
    desc="围绕审计目标与风险设计的检查 / 观察 / 询问 / 函证 / 重新计算 / 重新执行 / 分析程序，记录执行状态与结论"
  >
    <AiAdvice :advice="c04Advice('project/programs')" page-key="project/programs" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 名称 / 目标 / 执行人"
          clearable
          style="width: 220px"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="执行状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 130px"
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
            批量删除
            <template v-if="batch.checkedKeys.value.length">（{{ batch.checkedKeys.value.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ batch.checkedKeys.value.length }} 条程序？仅未完成程序可删除，已完成程序含底稿索引不可删除。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新增程序</NButton>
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
        <div class="stats">
          <div class="stat-card">
            <span class="stat-num">{{ stats.total }}</span>
            <span class="stat-label">程序总数</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.done }}</span>
            <span class="stat-label">已完成</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.doing }}</span>
            <span class="stat-label">未完成</span>
          </div>
        </div>

        <div class="card">
          <NDataTable
            class="dt"
            :columns="programColumns"
            :data="filtered"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: Program) => r.id"
            :checked-row-keys="batch.checkedKeys.value"
            @update:checked-row-keys="batch.onCheckedRowKeys"
          >
            <template #empty>
              <NEmpty description="暂无符合条件的程序" size="small" />
            </template>
          </NDataTable>
        </div>
      </template>
    </NSpin>

    <!-- 新增程序 -->
    <NModal v-model:show="createModal.show" preset="card" title="新增审计程序" style="width: 560px">
      <div class="form">
        <div class="f-row span2">
          <label>
            程序名称
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>程序类型</label>
          <NSelect v-model:value="createModal.form.type" size="small" :options="TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>执行人</label>
          <NInput v-model:value="createModal.form.executor" size="small" />
        </div>
        <div class="f-row span2">
          <label>对应审计目标</label>
          <NInput v-model:value="createModal.form.objective" size="small" />
        </div>
        <div class="f-row span2">
          <label>对应风险</label>
          <NInput v-model:value="createModal.form.risk" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 状态 / 结论 -->
    <NModal v-model:show="editModal.show" preset="card" title="更新审计程序" style="width: 560px">
      <div class="form">
        <div class="f-row">
          <label>执行状态</label>
          <NSelect v-model:value="editModal.form.status" size="small" :options="STATUS_OPTIONS" />
        </div>
        <div class="f-row">
          <label>关联底稿数</label>
          <NInputNumber
            v-model:value="editModal.form.wpCount"
            size="small"
            :min="0"
            :show-button="false"
            style="width: 180px"
          />
        </div>
        <div class="f-row span2">
          <label>程序结论</label>
          <NInput
            v-model:value="editModal.form.conclusion"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="程序完成时须填写核查结论"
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

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ PROGRAM_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
            <span>{{ PROGRAM_TYPE_MAP[detail.item.type] }}</span>
          </div>
        </div>
        <div class="d-block">
          <label>对应审计目标</label>
          <p>{{ detail.item.objective || '-' }}</p>
        </div>
        <div class="d-block">
          <label>对应风险</label>
          <p>{{ detail.item.risk || '-' }}</p>
        </div>
        <div class="d-block">
          <label>执行人</label>
          <p>{{ detail.item.executor }}</p>
        </div>
        <div class="d-block">
          <label>程序结论</label>
          <p>{{ detail.item.conclusion || '-' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>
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
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 240px;
}
.dt :deep(.num) {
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
</style>

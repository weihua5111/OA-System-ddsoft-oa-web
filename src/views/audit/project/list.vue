<script setup lang="ts">
// 20261226：需求追溯 FE-W03-01（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-G1-01 审计项目列表。
// 状态 / 类型 / 年度 / 关键词筛选；分页；详情抽屉；新建项目；进入项目工作台；进度条与状态标签。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { projectApi } from '../api/project-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { PROJECT_STATUS_MAP, PROJECT_TYPE_MAP } from '../demo/ext/project-ext';
import { downloadCsv } from '../demo/ext/depth-C04';
import type { AuditProject, ProjectStatus, ProjectType } from '../demo/ext/project-ext';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditProjectList' });

const router = useRouter();

const STATUS_OPTIONS = (Object.keys(PROJECT_STATUS_MAP) as ProjectStatus[]).map(k => ({
  label: PROJECT_STATUS_MAP[k],
  value: k
}));
const TYPE_OPTIONS = (Object.keys(PROJECT_TYPE_MAP) as ProjectType[]).map(k => ({
  label: PROJECT_TYPE_MAP[k],
  value: k
}));
const YEAR_OPTIONS = [2026, 2025, 2027].map(y => ({ label: `${y} 年度`, value: y }));

function statusTagType(s: ProjectStatus): 'default' | 'warning' | 'info' | 'success' | 'error' {
  if (s === 'ARCHIVED') return 'success';
  if (s === 'TERMINATED') return 'error';
  if (s === 'APPROVING' || s === 'REPORT' || s === 'RECTIFY') return 'warning';
  if (s === 'ON_SITE' || s === 'ONSITE_DONE') return 'info';
  return 'default';
}

const loading = ref(false);
const err = ref('');
const rows = ref<AuditProject[]>([]);
const total = ref(0);
const stats = reactive({ total: 0, inProgress: 0, archived: 0, terminated: 0 });

const query = reactive({
  keyword: '',
  status: null as string | null,
  type: null as string | null,
  year: null as number | null,
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageSize * query.pageNum);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function loadStats(): Promise<void> {
  const all = await projectApi.project.page({ pageNum: 1, pageSize: 500 });
  stats.total = all.total;
  stats.inProgress = all.rows.filter(
    p => p.status === 'ON_SITE' || p.status === 'ONSITE_DONE' || p.status === 'REPORT'
  ).length;
  stats.archived = all.rows.filter(p => p.status === 'ARCHIVED').length;
  stats.terminated = all.rows.filter(p => p.status === 'TERMINATED').length;
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await projectApi.project.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      type: query.type || undefined,
      year: query.year || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadAll(): Promise<void> {
  await Promise.all([load(), loadStats()]);
}

onMounted(loadAll);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.status = null;
  query.type = null;
  query.year = null;
  query.pageNum = 1;
  load();
}

function goHome(p: AuditProject): void {
  router.push(`/audit/project/${p.id}/home`);
}

function exportDetail(p: AuditProject): void {
  downloadCsv(
    `审计项目_${p.code}.csv`,
    ['项目编号', '项目名称', '类型', '被审计单位', '负责人', '计划开始', '计划结束', '进度(%)', '状态', '阶段', '说明'],
    [[
      p.code,
      p.name,
      PROJECT_TYPE_MAP[p.type],
      p.auditedUnit,
      p.owner,
      p.planStart,
      p.planEnd,
      p.progress,
      PROJECT_STATUS_MAP[p.status],
      p.stage,
      p.remark
    ]]
  );
  toastOk('项目台账已导出（CSV）');
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as AuditProject | null });

function openDetail(p: AuditProject): void {
  detail.item = p;
  detail.show = true;
}

const projectColumns = [
  { title: '项目编号', key: 'code', width: 110, render: (p: AuditProject) => h('span', { class: 'mono' }, p.code) },
  {
    title: '项目名称',
    key: 'name',
    minWidth: 200,
    render: (p: AuditProject) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(p) }, () => p.name),
        h('div', { class: 'sub-text', title: p.remark }, p.remark || '-')
      ])
  },
  { title: '类型', key: 'type', width: 110, render: (p: AuditProject) => PROJECT_TYPE_MAP[p.type] },
  { title: '被审计单位', key: 'auditedUnit', minWidth: 160 },
  { title: '负责人', key: 'owner', width: 90 },
  {
    title: '计划周期',
    key: 'planRange',
    width: 160,
    render: (p: AuditProject) => h('span', { class: 'cell-mono' }, `${p.planStart} ~ ${p.planEnd}`)
  },
  {
    title: '进度',
    key: 'progress',
    width: 150,
    render: (p: AuditProject) =>
      h('div', { class: 'prog' }, [
        h('div', { class: 'prog-track' }, [h('div', { class: 'prog-fill', style: { width: `${p.progress}%` } })]),
        h('span', { class: 'prog-num' }, `${p.progress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (p: AuditProject) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(p.status) }, () => PROJECT_STATUS_MAP[p.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 250,
    render: (p: AuditProject) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(p) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => goHome(p) }, () => '工作台'),
        p.status !== 'ARCHIVED' && p.status !== 'TERMINATED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(p) }, () => '编辑')
          : null,
        p.status === 'PREP'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeProject(p) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除筹备中项目「${p.name}」及其全部演示子表？删除后不可恢复。`
              }
            )
          : null
      ])
  }
];

// ---------------- 新建项目 ----------------

const modal = reactive({
  show: false,
  saving: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: { name: '', type: 'SPECIAL' as ProjectType, auditedUnit: '', owner: '', planStart: '', planEnd: '', remark: '' }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = { name: '', type: 'SPECIAL', auditedUnit: '', owner: '', planStart: '', planEnd: '', remark: '' };
  modal.show = true;
}

function openEdit(p: AuditProject): void {
  modal.mode = 'edit';
  modal.id = p.id;
  modal.form = {
    name: p.name,
    type: p.type,
    auditedUnit: p.auditedUnit,
    owner: p.owner,
    planStart: p.planStart,
    planEnd: p.planEnd,
    remark: p.remark
  };
  modal.show = true;
}

async function removeProject(p: AuditProject): Promise<void> {
  try {
    await projectApi.project.remove(p.id);
    toastOk('筹备中项目及其演示子表已删除');
    if (detail.item?.id === p.id) detail.show = false;
    await loadAll();
  } catch (e) {
    toastError(e);
  }
}

async function exportCsv(): Promise<void> {
  try {
    const page = await projectApi.project.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      type: query.type || undefined,
      year: query.year || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的项目');
      return;
    }
    downloadCsv(
      '审计项目台账导出.csv',
      ['项目编号', '项目名称', '类型', '被审计单位', '负责人', '计划开始', '计划结束', '进度(%)', '状态', '阶段', '说明'],
      list.map(p => [
        p.code,
        p.name,
        PROJECT_TYPE_MAP[p.type],
        p.auditedUnit,
        p.owner,
        p.planStart,
        p.planEnd,
        p.progress,
        PROJECT_STATUS_MAP[p.status],
        p.stage,
        p.remark
      ])
    );
    toastOk(`已按当前筛选导出 ${list.length} 个项目（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写项目名称');
    return;
  }
  if (!modal.form.auditedUnit.trim()) {
    toastError('请填写被审计单位');
    return;
  }
  if (!modal.form.planStart || !modal.form.planEnd) {
    toastError('请选择计划起止日期');
    return;
  }
  if (modal.form.planEnd < modal.form.planStart) {
    toastError('计划结束日期不能早于开始日期');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      const id = await projectApi.project.create(modal.form);
      toastOk('项目已创建，进入工作台编排');
      modal.show = false;
      await loadAll();
      router.push(`/audit/project/${id}/home`);
    } else {
      await projectApi.project.update(modal.id, modal.form);
      toastOk('项目立项信息已保存');
      modal.show = false;
      await loadAll();
      if (detail.item?.id === modal.id) {
        const fresh = await projectApi.project.get(modal.id);
        detail.item = fresh;
      }
    }
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}
</script>

<template>
  <AuditPage title="审计项目列表" desc="年度立项的审计项目台账：项目类型、被审计单位、负责人、计划周期、进度与执行状态">
    <PageAiAdvice page-key="project/list" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 名称 / 被审计单位 / 负责人"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="类型"
          clearable
          :options="TYPE_OPTIONS"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="YEAR_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建项目</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">项目总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.inProgress }}</span>
        <span class="stat-label">执行中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.archived }}</span>
        <span class="stat-label">已归档</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.terminated }}</span>
        <span class="stat-label">已终止</span>
      </div>
    </div>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="loadAll">重试</NButton>
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="projectColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: AuditProject) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的项目" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ PROJECT_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
            <span>{{ PROJECT_TYPE_MAP[detail.item.type] }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>被审计单位</label>
            {{ detail.item.auditedUnit }}
          </div>
          <div>
            <label>项目负责人</label>
            {{ detail.item.owner }}
          </div>
          <div>
            <label>当前阶段</label>
            {{ detail.item.stage }}
          </div>
          <div>
            <label>计划开始</label>
            {{ detail.item.planStart }}
          </div>
          <div>
            <label>计划结束</label>
            {{ detail.item.planEnd }}
          </div>
          <div>
            <label>当前进度</label>
            {{ detail.item.progress }}%
          </div>
        </div>
        <div class="d-block">
          <label>项目说明</label>
          <p>{{ detail.item.remark || '-' }}</p>
        </div>
        <div class="m-foot">
          <NButton size="small" @click="detail.show = false">关闭</NButton>
          <NButton size="small" :disabled="detail.item.status === 'ARCHIVED' || detail.item.status === 'TERMINATED'" @click="openEdit(detail.item)">
            编辑
          </NButton>
          <NButton size="small" @click="exportDetail(detail.item)">导出</NButton>
          <NButton size="small" type="primary" @click="goHome(detail.item)">进入项目工作台</NButton>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建项目 -->
    <NModal v-model:show="modal.show" preset="card" :title="modal.mode === 'create' ? '新建审计项目' : '编辑审计项目'" style="width: 560px">
      <div class="form">
        <div class="f-row span2">
          <label>
            项目名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.name"
            size="small"
            maxlength="80"
            placeholder="如：集团本部 2026 年度财务收支专项审计"
          />
        </div>
        <div class="f-row">
          <label>项目类型</label>
          <NSelect v-model:value="modal.form.type" size="small" :options="TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            被审计单位
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.auditedUnit" size="small" />
        </div>
        <div class="f-row">
          <label>项目负责人</label>
          <NInput v-model:value="modal.form.owner" size="small" />
        </div>
        <div class="f-row">
          <label>计划周期</label>
          <div class="date-pair">
            <input v-model="modal.form.planStart" type="date" class="date-native" />
            <span>至</span>
            <input v-model="modal.form.planEnd" type="date" class="date-native" />
          </div>
        </div>
        <div class="f-row span2">
          <label>说明</label>
          <NInput v-model:value="modal.form.remark" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">
            {{ modal.mode === 'create' ? '创建并编排' : '保存' }}
          </NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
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
.dt :deep(.cell-mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 300px;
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
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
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
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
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
.date-pair {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.date-pair span {
  color: var(--pv-muted);
  white-space: nowrap;
}
.date-native {
  flex: 1;
  min-width: 0;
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
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

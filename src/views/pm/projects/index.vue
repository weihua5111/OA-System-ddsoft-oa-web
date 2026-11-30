<script setup lang="ts">
// 20261127-chenweihua：项目列表——筛选 + 表格/卡片双模式 + 立项向导 + 状态操作（按 status 条件显示）
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { AddOutline, RefreshOutline, SearchOutline } from '@vicons/ionicons5';
import { pmIoApi, pmProgramApi, pmProjectApi, pmTypeApi } from '@/service/api/pm';
import type { PmPageResult, PmProgram, PmProject, PmProjectType } from '@/types/api/pm';
import PvPage from '@/views/partner/components/PvPage.vue';
import PmHealthBadge from '@/views/pm/components/PmHealthBadge.vue';
import PmUserPicker from '@/views/pm/components/PmUserPicker.vue';
import { pmData } from './components/pm-data';
import { PROJECT_STATUS_OPTIONS, fmtRange, showsHealth, statusMeta } from './components/project-meta';
import ProjectCardGrid from './components/ProjectCardGrid.vue';
import ProjectHealthModal from './components/ProjectHealthModal.vue';
import ProjectReviewModal from './components/ProjectReviewModal.vue';
import ProjectWizard from './components/ProjectWizard.vue';

defineOptions({ name: 'PmProjects' });

const router = useRouter();
const route = useRoute();
const message = useMessage();

/**
 * 20261128-chenweihua：筛选/分页写入 URL。
 * 原实现只存组件状态，刷新即丢、无法分享链接；这里以 URL 为唯一真源（首屏回填 + 变更回写）。
 */
function queryText(key: string): string {
  const v = route.query[key];
  return typeof v === 'string' ? v : '';
}

const filters = reactive({
  name: queryText('name'),
  status: queryText('status') || null,
  typeCode: queryText('typeCode') || null,
  programId: queryText('programId') || null,
  managerId: queryText('managerId') || null
});
const mode = ref<string>('table');
const page = ref(Math.max(1, Number(queryText('page')) || 1));
const pageSize = ref(Math.max(1, Number(queryText('pageSize')) || 10));
const total = ref(0);
const rows = ref<PmProject[]>([]);
const loading = ref(false);
const loadError = ref(false);

const types = ref<PmProjectType[]>([]);
const typeOptions = computed(() => types.value.map(t => ({ label: t.name, value: t.typeCode })));
const typeNameMap = computed(() => {
  const m: Record<string, string> = {};
  for (const t of types.value) m[t.typeCode] = t.name;
  return m;
});

async function loadTypes() {
  types.value = (await pmData<PmProjectType[]>(pmTypeApi.list())) || [];
}

const programOptions = ref<{ label: string; value: string }[]>([]);
const programNameMap = ref<Record<string, string>>({});

function flattenPrograms(list: PmProgram[], depth = 0, out: { label: string; value: string }[] = []) {
  for (const p of list) {
    out.push({ label: `${'　'.repeat(depth)}${p.name}`, value: String(p.id) });
    programNameMap.value[String(p.id)] = p.name;
    if (p.children?.length) flattenPrograms(p.children, depth + 1, out);
  }
  return out;
}

async function loadPrograms() {
  const tree = (await pmData<PmProgram[]>(pmProgramApi.tree())) || [];
  programOptions.value = flattenPrograms(tree);
}

async function loadList() {
  loading.value = true;
  loadError.value = false;
  try {
    const data = await pmData<PmPageResult<PmProject>>(
      pmProjectApi.page({
        pageNum: page.value,
        pageSize: pageSize.value,
        name: filters.name.trim() || undefined,
        status: filters.status || undefined,
        typeCode: filters.typeCode || undefined,
        programId: filters.programId || undefined,
        managerId: filters.managerId || undefined
      })
    );
    if (data) {
      rows.value = data.rows || [];
      total.value = Number(data.total ?? 0);
    } else {
      loadError.value = true;
    }
  } finally {
    loading.value = false;
  }
}

function syncQuery() {
  const next: Record<string, string> = {};
  if (filters.name.trim()) next.name = filters.name.trim();
  if (filters.status) next.status = filters.status;
  if (filters.typeCode) next.typeCode = filters.typeCode;
  if (filters.programId) next.programId = filters.programId;
  if (filters.managerId) next.managerId = filters.managerId;
  if (page.value > 1) next.page = String(page.value);
  if (pageSize.value !== 10) next.pageSize = String(pageSize.value);
  const current = route.query as Record<string, unknown>;
  const same =
    Object.keys(next).length === Object.keys(current).length &&
    Object.entries(next).every(([k, v]) => current[k] === v);
  if (!same) {
    // replace 而非 push：筛选不产生历史栈噪音，返回键仍回到上一页
    router.replace({ query: next });
  }
}

watch([() => filters.status, () => filters.typeCode, () => filters.programId, () => filters.managerId], () => {
  page.value = 1;
  syncQuery();
  loadList();
});

function search() {
  page.value = 1;
  syncQuery();
  loadList();
}

function resetFilters() {
  // 下拉项变化会触发 watch 重载；全为空时 watch 不动，需手动拉一次
  const changed =
    filters.status !== null || filters.typeCode !== null || filters.programId !== null || filters.managerId !== null;
  filters.name = '';
  filters.status = null;
  filters.typeCode = null;
  filters.programId = null;
  filters.managerId = null;
  page.value = 1;
  syncQuery();
  if (!changed) loadList();
}

function onPageChange(p: number) {
  page.value = p;
  syncQuery();
  loadList();
}

function onPageSizeChange(size: number) {
  pageSize.value = size;
  page.value = 1;
  syncQuery();
  loadList();
}

onMounted(() => {
  loadTypes();
  loadPrograms();
  loadList();
});

/* 状态操作 */

const busy = ref('');
const ACTION_DONE: Record<string, string> = {
  submit: '已提交评审',
  start: '项目已启动',
  archive: '已归档',
  unarchive: '已恢复',
  delete: '已删除，可在回收站恢复'
};

function canSubmit(p: PmProject) {
  return p.status === 'draft' || p.status === 'rejected';
}
function canReview(p: PmProject) {
  return p.status === 'pending_review' || p.status === 'reviewing';
}

async function doAction(action: 'submit' | 'start' | 'archive' | 'unarchive' | 'delete', row: PmProject) {
  busy.value = `${action}:${row.id}`;
  try {
    let ok: unknown = null;
    if (action === 'submit') ok = await pmData(pmProjectApi.submitReview(row.id));
    else if (action === 'start') ok = await pmData(pmProjectApi.start(row.id));
    else if (action === 'archive') ok = await pmData(pmProjectApi.archive(row.id));
    else if (action === 'unarchive') ok = await pmData(pmProjectApi.unarchive(row.id));
    else ok = await pmData(pmProjectApi.remove(row.id));
    if (ok !== null) {
      message.success(ACTION_DONE[action]);
      if (action === 'delete' && rows.value.length === 1 && page.value > 1) page.value -= 1;
      await loadList();
    }
  } finally {
    busy.value = '';
  }
}

function openDetail(id: string) {
  router.push(`/pm/projects/detail/${id}`);
}

/* 导出（任务/风险/工时） */

const EXPORT_LABEL: Record<string, string> = { task: '任务清单', risk: '风险清单', worklog: '工时明细' };

async function doExport(kind: 'task' | 'risk' | 'worklog', row: PmProject) {
  busy.value = `export:${row.id}`;
  try {
    const blob = await pmIoApi.export({ kind, projectId: row.id });
    if (!(blob instanceof Blob)) throw new Error('empty export');
    // 后端业务异常仍以 200 返回 JSON，不能当文件下载
    if (blob.type.includes('application/json')) {
      const text = await blob.text();
      let msg = '导出失败，请稍后重试';
      try {
        msg = JSON.parse(text)?.msg || msg;
      } catch {
        /* 非 JSON 时保留兜底文案 */
      }
      throw new Error(msg);
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${row.projectCode || row.name || 'project'}-${EXPORT_LABEL[kind]}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
    message.success('导出文件已开始下载');
  } catch (e) {
    message.error(e instanceof Error && e.message !== 'empty export' ? e.message : '导出失败，请稍后重试');
  } finally {
    busy.value = '';
  }
}

/* 行内更多操作：归档/恢复/导出收进下拉，避免操作列过挤 */

/**
 * 20261129：必须用 type 别名而不是 interface ——
 * naive-ui 的 MenuOptionSharedPart 带 [key: string]: unknown 索引签名，
 * interface 没有隐式索引签名，赋给 DropdownMixedOption[] 会报 TS2322。
 */
type MoreOption = {
  label: string;
  key: string;
};

function moreOptions(row: PmProject): MoreOption[] {
  const opts: MoreOption[] = [];
  if (row.status === 'active') opts.push({ label: '归档项目', key: 'archive' });
  if (row.status === 'archived') opts.push({ label: '恢复项目', key: 'unarchive' });
  opts.push(
    { label: '导出任务清单', key: 'export:task' },
    { label: '导出风险清单', key: 'export:risk' },
    { label: '导出工时明细', key: 'export:worklog' }
  );
  return opts;
}

function onMoreSelect(key: string, row: PmProject) {
  if (key.startsWith('export:')) {
    doExport(key.slice(7) as 'task' | 'risk' | 'worklog', row);
    return;
  }
  doAction(key as 'archive' | 'unarchive', row);
}

/* 弹窗 */

const wizardShow = ref(false);
const reviewShow = ref(false);
const reviewProject = ref<PmProject | null>(null);
const healthShow = ref(false);
const healthProject = ref<PmProject | null>(null);

function openReview(row: PmProject) {
  reviewProject.value = row;
  reviewShow.value = true;
}

function openHealth(id: string) {
  healthProject.value = rows.value.find(r => String(r.id) === String(id)) || null;
  healthShow.value = true;
}

function onWizardCreated() {
  loadList();
}

function onReviewed() {
  loadList();
}
</script>

<template>
  <PvPage title="项目列表" desc="立项四态：草稿 → 待评审 → 评审中 → 已立项；编号规则 类型码-年份-流水">
    <template #actions>
      <NButton type="primary" @click="wizardShow = true">
        <template #icon>
          <NIcon><AddOutline /></NIcon>
        </template>
        立项
      </NButton>
    </template>

    <div class="pv-panel filter-panel">
      <NInput
        v-model:value="filters.name"
        placeholder="搜索项目名称"
        clearable
        class="filter-name"
        @keyup.enter="search"
        @clear="search"
      >
        <template #prefix>
          <NIcon><SearchOutline /></NIcon>
        </template>
      </NInput>
      <NSelect
        v-model:value="filters.status"
        :options="PROJECT_STATUS_OPTIONS"
        clearable
        placeholder="状态"
        class="filter-item"
      />
      <NSelect
        v-model:value="filters.typeCode"
        :options="typeOptions"
        clearable
        placeholder="类型"
        class="filter-item"
      />
      <NSelect
        v-model:value="filters.programId"
        :options="programOptions"
        clearable
        placeholder="所属组合"
        class="filter-item filter-program"
      />
      <PmUserPicker v-model="filters.managerId" placeholder="负责人" class="filter-item" />
      <NButton quaternary @click="resetFilters">
        <template #icon>
          <NIcon><RefreshOutline /></NIcon>
        </template>
        重置
      </NButton>
      <NRadioGroup v-model:value="mode" size="small" class="mode-switch">
        <NRadioButton value="table">表格</NRadioButton>
        <NRadioButton value="card">卡片</NRadioButton>
      </NRadioGroup>
    </div>

    <div class="pv-panel list-panel">
      <NSpin :show="loading">
        <div class="list-body">
          <NResult
            v-if="loadError"
            status="error"
            title="项目列表加载失败"
            description="请检查网络或稍后重试"
            size="small"
          >
            <template #footer>
              <NButton size="small" @click="loadList">重试</NButton>
            </template>
          </NResult>
          <NEmpty v-else-if="!rows.length && !loading" description="暂无项目">
            <template #extra>
              <NButton size="small" type="primary" @click="wizardShow = true">发起立项</NButton>
            </template>
          </NEmpty>
          <template v-else-if="mode === 'card'">
            <ProjectCardGrid :projects="rows" @open="openDetail" @health="openHealth" />
          </template>
          <div v-else class="table-wrap">
            <table class="proj-table">
              <thead>
                <tr>
                  <th>编号</th>
                  <th>名称</th>
                  <th>组合</th>
                  <th>类型</th>
                  <th>状态</th>
                  <th>健康度</th>
                  <th>负责人</th>
                  <th>计划起止</th>
                  <th>进度</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in rows" :key="row.id">
                  <td class="col-code">{{ row.projectCode || '—' }}</td>
                  <td>
                    <button type="button" class="name-link" :title="row.name" @click="openDetail(row.id)">
                      {{ row.name }}
                    </button>
                  </td>
                  <td class="col-program" :title="programNameMap[row.programId || ''] || ''">
                    {{ programNameMap[row.programId || ''] || '—' }}
                  </td>
                  <td>{{ (row.typeCode && typeNameMap[row.typeCode]) || row.typeCode || '—' }}</td>
                  <td>
                    <NTag size="small" :type="statusMeta(row.status).type" :bordered="false">
                      {{ statusMeta(row.status).label }}
                    </NTag>
                  </td>
                  <td>
                    <PmHealthBadge
                      v-if="showsHealth(row.status)"
                      :health="row.health"
                      :manual="row.healthManual"
                      @detail="openHealth(row.id)"
                    />
                    <span v-else class="cell-muted">—</span>
                  </td>
                  <td>{{ row.managerName || '—' }}</td>
                  <td class="col-range">{{ fmtRange(row.plannedStart, row.plannedEnd) }}</td>
                  <td class="col-progress">
                    <NProgress type="line" :percentage="Number(row.progress ?? 0)" :height="6" />
                  </td>
                  <td>
                    <div class="ops">
                      <NButton size="tiny" quaternary type="primary" @click="openDetail(row.id)">详情</NButton>
                      <NButton
                        v-if="canSubmit(row)"
                        size="tiny"
                        quaternary
                        type="primary"
                        :loading="busy === `submit:${row.id}`"
                        @click="doAction('submit', row)"
                      >
                        提交评审
                      </NButton>
                      <NButton v-if="canReview(row)" size="tiny" quaternary type="primary" @click="openReview(row)">
                        评审
                      </NButton>
                      <NButton
                        v-if="row.status === 'approved'"
                        size="tiny"
                        quaternary
                        type="primary"
                        :loading="busy === `start:${row.id}`"
                        @click="doAction('start', row)"
                      >
                        启动
                      </NButton>
                      <NDropdown
                        trigger="click"
                        :options="moreOptions(row)"
                        @select="(k: string | number) => onMoreSelect(String(k), row)"
                      >
                        <NButton
                          size="tiny"
                          quaternary
                          :loading="
                            busy === `archive:${row.id}` ||
                            busy === `unarchive:${row.id}` ||
                            busy === `export:${row.id}`
                          "
                        >
                          更多
                        </NButton>
                      </NDropdown>
                      <NPopconfirm @positive-click="doAction('delete', row)">
                        <template #trigger>
                          <NButton size="tiny" quaternary type="error" :loading="busy === `delete:${row.id}`">
                            删除
                          </NButton>
                        </template>
                        删除后项目及其任务、工时等关联数据将级联进入回收站，确认删除？
                      </NPopconfirm>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </NSpin>
      <div v-if="total > 0" class="pager">
        <NPagination
          :page="page"
          :page-size="pageSize"
          :item-count="total"
          :page-sizes="[10, 20, 50]"
          show-size-picker
          @update:page="onPageChange"
          @update:page-size="onPageSizeChange"
        />
      </div>
    </div>

    <ProjectWizard v-model:show="wizardShow" @created="onWizardCreated" />
    <ProjectReviewModal
      v-model:show="reviewShow"
      :project-id="reviewProject?.id ?? null"
      :project-name="reviewProject?.name"
      @done="onReviewed"
    />
    <ProjectHealthModal
      v-model:show="healthShow"
      :project-id="healthProject?.id ?? null"
      :project-name="healthProject?.name"
    />
  </PvPage>
</template>

<style scoped>
.pv-panel {
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 10px;
  padding: 16px 20px;
  min-width: 0;
  box-shadow: 0 1px 2px rgb(15 23 42 / 0.04);
}
.filter-panel {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 16px;
  /* 外壳给 .pv-body 的直系面板统一加了 flex:1，筛选条要按内容高，不参与伸展 */
  flex: 0 0 auto;
}
/* 20261127-chenweihua：列表面板吃满剩余高度（少量数据也铺到底），分页钉在面板底部 */
.list-panel {
  display: flex;
  flex-direction: column;
}
.filter-name {
  width: 220px;
}
.filter-item {
  width: 160px;
}
.filter-program {
  width: 180px;
}
.mode-switch {
  margin-left: auto;
}
.list-body {
  min-height: 200px;
}
.table-wrap {
  overflow-x: auto;
}
.proj-table {
  width: 100%;
  /* 20261127-chenweihua：10 列在窄屏会被压到一格一字，给最小宽走横向滚动 */
  min-width: 1180px;
  border-collapse: collapse;
  font-size: 13px;
}
.proj-table th {
  padding: 10px 12px;
  border-bottom: 1px solid var(--line-color);
  background: var(--fill-2);
  color: var(--text-2);
  font-size: 12px;
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
}
.proj-table td {
  height: 46px;
  padding: 6px 12px;
  border-bottom: 1px solid var(--line-color);
  color: var(--text-1);
  vertical-align: middle;
  /* 20261127-chenweihua：单元格一律单行（类型/状态/负责人等短字段不折行），超宽由 .table-wrap 横向滚动 */
  white-space: nowrap;
}
.proj-table tbody tr:last-child td {
  border-bottom: 0;
}
.col-code {
  color: var(--text-2);
  white-space: nowrap;
}
.cell-muted {
  color: var(--text-2);
  opacity: 0.5;
}
.col-range {
  color: var(--text-2);
  white-space: nowrap;
}
.col-program {
  max-width: 140px;
  overflow: hidden;
  color: var(--text-2);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.col-progress {
  min-width: 120px;
}
.name-link {
  max-width: 220px;
  overflow: hidden;
  padding: 0;
  border: 0;
  background: none;
  color: rgb(var(--primary-color));
  font-size: 13px;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.name-link:hover {
  text-decoration: underline;
}
.ops {
  display: flex;
  align-items: center;
  gap: 2px;
  white-space: nowrap;
}
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: auto;
  padding-top: 14px;
}
</style>

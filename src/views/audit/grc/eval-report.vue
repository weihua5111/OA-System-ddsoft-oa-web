<script setup lang="ts">
// 20261225-chenweihua：FE-W30-07 内控评价报告。
// 报告列表（编号 / 年度 / 报告名 / 编制单位 / 状态；年度 + 状态 + 关键词筛选 + 分页）+
// 详情抽屉（章节树 + 内容摘要 + 缺陷统计）+ 生成报告弹窗 + 提交审核 / 印发操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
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
import dayjs from 'dayjs';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcOpsApi } from '../api/grc-core-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayPage,
  overlayRemove,
  overlayUpsert,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
import type { EvalChapter, EvalReport, EvalStatus } from '../demo/ext/grc-core-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcEvalReport' });

const STATUS_MAP: Record<EvalStatus, string> = {
  DRAFT: '草稿',
  REVIEWING: '审核中',
  ISSUED: '已印发'
};
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as EvalStatus[]).map(k => ({ label: STATUS_MAP[k], value: k }));
const statusTag = (s: EvalStatus): 'success' | 'warning' | 'default' => {
  if (s === 'ISSUED') return 'success';
  if (s === 'REVIEWING') return 'warning';
  return 'default';
};

const loading = ref(false);
const err = ref('');
const rows = ref<EvalReport[]>([]);
const total = ref(0);

const query = reactive({
  year: null as number | null,
  status: null as EvalStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});
const yearOptions = ref<Array<{ label: string; value: number }>>([]);

async function loadYearOptions(): Promise<void> {
  try {
    const all = await grcOpsApi.evalReport.page({ pageNum: 1, pageSize: 500 });
    yearOptions.value = [...new Set((all.rows || []).map(r => r.year))]
      .sort((a, b) => b - a)
      .map(y => ({ label: `${y} 年`, value: y }));
  } catch {
    yearOptions.value = [];
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcOpsApi.evalReport.page({
      year: query.year || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    const mergedPage = overlayPage('c01-eval-report', page.rows || [], page.total || 0);
    rows.value = mergedPage.rows;
    total.value = mergedPage.total;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  load();
  loadYearOptions();
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.year = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as EvalReport | null });

const currentYear = dayjs().year();

const modal = reactive({
  show: false,
  saving: false,
  editId: '',
  form: { year: currentYear, name: '', unit: '内控合规部', summary: '' }
});

async function openDetail(item: EvalReport): Promise<void> {
  try {
    const fetched = await grcOpsApi.evalReport.detail(item.id);
    const [merged] = overlayList('c01-eval-report', [fetched]);
    detail.item = merged ?? fetched;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function submitReview(): Promise<void> {
  if (!detail.item) return;
  try {
    await grcOpsApi.evalReport.submitReview(detail.item.id);
    addTrace(traceScope('grc-eval-report', detail.item.id), '提交审核', `${detail.item.code} ${detail.item.name}`);
    toastOk('已提交审核并留痕');
    await openDetail(detail.item);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function issue(): Promise<void> {
  if (!detail.item) return;
  try {
    await grcOpsApi.evalReport.issue(detail.item.id);
    addTrace(traceScope('grc-eval-report', detail.item.id), '印发报告', `${detail.item.code} ${detail.item.name}`);
    toastOk('报告已印发并留痕');
    await openDetail(detail.item);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 编辑 / 删除 / 导出 / 章节与缺陷维护 ----------------

function openEdit(item: EvalReport): void {
  modal.editId = item.id;
  modal.form = { year: item.year, name: item.name, unit: item.unit, summary: item.summary };
  modal.show = true;
}

async function removeReport(item: EvalReport): Promise<void> {
  overlayRemove('c01-eval-report', item.id);
  addTrace(traceScope('grc-eval-report', item.id), '删除评价报告', `${item.code} ${item.name}`);
  toastOk('报告已删除（演示内存态，刷新复位）');
  if (detail.item?.id === item.id) detail.show = false;
  await load();
}

const exportColumns: C01Column<EvalReport>[] = [
  { title: '编号', key: 'code' },
  { title: '年度', key: 'year' },
  { title: '报告名称', key: 'name' },
  { title: '编制单位', key: 'unit' },
  { title: '状态', key: 'status', format: r => STATUS_MAP[r.status] },
  { title: '编制人', key: 'creatorName' },
  { title: '重要缺陷', key: 'defects', format: r => String(r.defects.major) },
  { title: '一般缺陷', key: 'defects', format: r => String(r.defects.general) },
  { title: '轻微缺陷', key: 'defects', format: r => String(r.defects.minor) },
  { title: '创建时间', key: 'createdAt' }
];

async function exportReports(): Promise<void> {
  try {
    const page = await grcOpsApi.evalReport.page({
      year: query.year || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const exportRows = overlayList('c01-eval-report', page.rows || []);
    const count = exportCsv(`内控评价报告台账-${fileStamp()}`, exportColumns, exportRows);
    addTrace(traceScope('grc-eval-report', '*'), '导出评价报告 CSV', `导出 ${count} 条`);
    toastOk(`已按当前筛选导出 ${count} 条报告（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

function persistReport(): void {
  if (!detail.item) return;
  overlayUpsert('c01-eval-report', detail.item, true);
}

function updateDefect(key: 'major' | 'general' | 'minor', value: number | null): void {
  const item = detail.item;
  if (!item) return;
  if (value === null || !Number.isFinite(value) || value < 0) {
    toastError('缺陷数量须为不小于 0 的整数');
    return;
  }
  item.defects[key] = Math.floor(value);
  persistReport();
  addTrace(traceScope('grc-eval-report', item.id), '更新缺陷统计', `${key}=${item.defects[key]}`);
  toastOk('缺陷统计已更新并留痕');
}

const chapterModal = reactive({ show: false, editIndex: -1, form: { title: '', summary: '' } });

function openChapterCreate(): void {
  chapterModal.editIndex = -1;
  chapterModal.form = { title: '', summary: '' };
  chapterModal.show = true;
}

function openChapterEdit(index: number): void {
  const c = detail.item?.chapters[index];
  if (!c) return;
  chapterModal.editIndex = index;
  chapterModal.form = { title: c.title, summary: c.summary };
  chapterModal.show = true;
}

function submitChapter(): void {
  const item = detail.item;
  if (!item) return;
  if (!chapterModal.form.title.trim()) {
    toastError('请填写章节标题');
    return;
  }
  const chapter: EvalChapter = { title: chapterModal.form.title.trim(), summary: chapterModal.form.summary.trim() };
  if (chapterModal.editIndex >= 0) {
    item.chapters[chapterModal.editIndex] = chapter;
    addTrace(traceScope('grc-eval-report', item.id), '编辑报告章节', chapter.title);
  } else {
    item.chapters.push(chapter);
    addTrace(traceScope('grc-eval-report', item.id), '新增报告章节', chapter.title);
  }
  persistReport();
  chapterModal.show = false;
  toastOk('章节已保存并留痕');
}

function removeChapter(index: number): void {
  const item = detail.item;
  if (!item) return;
  const [removed] = item.chapters.splice(index, 1);
  persistReport();
  addTrace(traceScope('grc-eval-report', item.id), '删除报告章节', removed?.title ?? '');
  toastOk('章节已删除');
}

// ---------------- 生成 / 编辑报告 ----------------

function openCreate(): void {
  modal.editId = '';
  modal.form = { year: dayjs().year(), name: '', unit: '内控合规部', summary: '' };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写报告名称');
    return;
  }
  if (!Number.isInteger(f.year) || f.year < 2000 || f.year > 2100) {
    toastError('请填写合法的报告年度（2000-2100）');
    return;
  }
  modal.saving = true;
  try {
    if (modal.editId) {
      const origin = rows.value.find(r => r.id === modal.editId) ?? detail.item;
      if (!origin) throw new Error('报告不存在或已被删除');
      const updated: EvalReport = {
        ...origin,
        year: f.year,
        name: f.name.trim(),
        unit: f.unit.trim() || '内控合规部',
        summary: f.summary.trim()
      };
      overlayUpsert('c01-eval-report', updated, true);
      addTrace(traceScope('grc-eval-report', updated.id), '编辑评价报告', `${updated.code} ${updated.name}`);
      toastOk('报告已更新（演示内存态，刷新复位）');
      if (detail.item?.id === updated.id) detail.item = updated;
    } else {
      await grcOpsApi.evalReport.create({ ...f, year: f.year });
      addTrace(traceScope('grc-eval-report', '*'), '生成评价报告', f.name.trim());
      toastOk('报告已生成（草稿）');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 130, render: (r: EvalReport) => h('span', { class: 'mono' }, r.code) },
  {
    title: '报告名称',
    key: 'name',
    minWidth: 200,
    render: (r: EvalReport) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  { title: '编制单位', key: 'unit', width: 150 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: EvalReport) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTag(r.status) }, () => STATUS_MAP[r.status])
  },
  { title: '编制人', key: 'creatorName', width: 100 },
  {
    title: '创建时间',
    key: 'createdAt',
    width: 140,
    render: (r: EvalReport) => h('span', { class: 'muted' }, r.createdAt)
  },
  {
    title: '操作',
    key: 'ops',
    width: 172,
    fixed: 'right' as const,
    render: (r: EvalReport) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeReport(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除报告「${r.name}」？删除仅在当前演示会话生效。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="内控评价报告" desc="内控评价报告台账：章节摘要、缺陷统计与编制单位，支持草稿提交审核与印发流程">
    <PageAiAdvice page-key="grc/eval-report" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 报告名 / 编制单位"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportReports">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">生成报告</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <PanelCard title="" :extra="rangeText">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: EvalReport) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的评价报告" size="small">
              <NButton size="tiny" type="primary" @click="openCreate">生成报告</NButton>
            </NEmpty>
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTag(detail.item.status)">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.year }} 年度</span>
          </div>
        </div>

        <div class="defect-row">
          <div class="defect-card">
            <NInputNumber
              :value="detail.item.defects.major"
              size="small"
              :min="0"
              :show-button="false"
              class="defect-input"
              @update:value="(v: number | null) => updateDefect('major', v)"
            />
            <span class="defect-label">重要缺陷（可编辑）</span>
          </div>
          <div class="defect-card">
            <NInputNumber
              :value="detail.item.defects.general"
              size="small"
              :min="0"
              :show-button="false"
              class="defect-input"
              @update:value="(v: number | null) => updateDefect('general', v)"
            />
            <span class="defect-label">一般缺陷（可编辑）</span>
          </div>
          <div class="defect-card">
            <NInputNumber
              :value="detail.item.defects.minor"
              size="small"
              :min="0"
              :show-button="false"
              class="defect-input"
              @update:value="(v: number | null) => updateDefect('minor', v)"
            />
            <span class="defect-label">轻微缺陷（可编辑）</span>
          </div>
        </div>

        <div class="d-block">
          <label>评价摘要</label>
          <p>{{ detail.item.summary }}</p>
        </div>
        <div class="d-block">
          <div class="d-label-row">
            <label>章节（{{ detail.item.chapters.length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openChapterCreate">新增章节</NButton>
          </div>
          <div class="chapter-list">
            <div v-for="(c, i) in detail.item.chapters" :key="`${c.title}-${i}`" class="chapter-row">
              <div class="chapter-head">
                <div class="chapter-title">{{ i + 1 }}. {{ c.title }}</div>
                <span class="row-ops">
                  <NButton text type="primary" size="tiny" @click="openChapterEdit(i)">编辑</NButton>
                  <NPopconfirm @positive-click="removeChapter(i)">
                    <template #trigger>
                      <NButton text type="error" size="tiny">删除</NButton>
                    </template>
                    确认删除该章节？
                  </NPopconfirm>
                </span>
              </div>
              <div class="muted">{{ c.summary }}</div>
            </div>
          </div>
          <NEmpty v-if="!detail.item.chapters.length" description="暂无章节内容，可点击右上角新增" size="small">
            <NButton size="tiny" type="primary" @click="openChapterCreate">新增章节</NButton>
          </NEmpty>
        </div>
        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.item.id" entity="grc-eval-report" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportReports">导出 CSV</NButton>
            <NButton size="small" @click="openEdit(detail.item)">编辑</NButton>
            <NPopconfirm @positive-click="submitReview">
              <template #trigger>
                <NButton size="small" :disabled="detail.item.status !== 'DRAFT'">提交审核</NButton>
              </template>
              确认提交该评价报告进入审核流程？
            </NPopconfirm>
            <NPopconfirm @positive-click="issue">
              <template #trigger>
                <NButton size="small" type="success" :disabled="detail.item.status !== 'REVIEWING'">印发报告</NButton>
              </template>
              确认印发该报告？印发后将对全集团发布。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑报告 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editId ? '编辑评价报告' : '生成评价报告'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>年度</label>
          <NInputNumber
            v-model:value="modal.form.year"
            size="small"
            :min="2000"
            :max="2100"
            :show-button="false"
            placeholder="如 2026"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>编制单位</label>
          <NInput v-model:value="modal.form.unit" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            报告名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row span2">
          <label>评价摘要</label>
          <NInput v-model:value="modal.form.summary" type="textarea" :rows="3" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">
            {{ modal.editId ? '保存' : '生成' }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 章节新增 / 编辑 -->
    <NModal
      v-model:show="chapterModal.show"
      preset="card"
      :title="chapterModal.editIndex >= 0 ? '编辑章节' : '新增章节'"
      style="width: 480px"
    >
      <div class="form-grid single">
        <div class="f-row span2">
          <label>
            章节标题
            <i>*</i>
          </label>
          <NInput v-model:value="chapterModal.form.title" size="small" maxlength="80" />
        </div>
        <div class="f-row span2">
          <label>章节内容</label>
          <NInput v-model:value="chapterModal.form.summary" type="textarea" :rows="4" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="chapterModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitChapter">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.tbl th {
  padding: 10px 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.tbl td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.muted {
  color: var(--pv-muted);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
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
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
.defect-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
}
.defect-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.defect-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.defect-label {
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
}
.chapter-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.chapter-row {
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.chapter-title {
  font-size: 13px;
  color: var(--pv-text);
  margin-bottom: 2px;
}
.d-foot {
  display: flex;
  gap: 12px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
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
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.d-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.d-label-row label {
  margin: 0;
}
.chapter-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.row-ops {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.drawer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.defect-input {
  width: 100%;
  font-size: 24px;
  font-weight: 600;
}
.form-grid.single {
  grid-template-columns: minmax(0, 1fr);
}
</style>

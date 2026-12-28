<script setup lang="ts">
// 20261226：需求追溯 FE-W03-07（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：G2-审计报告列表。
// 报告类型 / 状态 / 关键词筛选；分页；新建报告、详情抽屉；进入编辑器、发起审核。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { findingReportApi } from '../api/finding-report-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { REPORT_STATUS_MAP, REPORT_TYPES } from '../demo/ext/finding-report';
import type { AuditReport, Finding, ReportStatus } from '../demo/ext/finding-report';
import { c05Advice, downloadCsv, fileStamp } from '../demo/ext/depth-C05';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditReportList' });

const aiAdvice = c05Advice('report/list');

const router = useRouter();
const loading = ref(false);
const exporting = ref(false);
const err = ref('');
const rows = ref<AuditReport[]>([]);
const total = ref(0);
const detail = reactive({ show: false, item: null as AuditReport | null });
const findingOptions = ref<Finding[]>([]);

async function loadFindingOptions(): Promise<void> {
  try {
    const page = await findingReportApi.finding.page({ pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    findingOptions.value = page.rows || [];
  } catch {
    findingOptions.value = [];
  }
}

const findingLabel = (id: string): string => {
  const f = findingOptions.value.find(x => x.id === id);
  return f ? `${f.id} ${f.title}` : id;
};

const query = reactive({
  type: null as string | null,
  status: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const typeOptions = REPORT_TYPES.map(t => ({ label: t, value: t }));
const statusOptions = Object.entries(REPORT_STATUS_MAP).map(([value, label]) => ({ label, value }));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function statusTagType(s: ReportStatus): 'default' | 'info' | 'warning' | 'success' {
  if (s === 'ARCHIVED') return 'success';
  if (s === 'ISSUED') return 'info';
  if (s === 'CONSULTATION' || s === 'INTERNAL_REVIEW') return 'warning';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await findingReportApi.report.page({
      type: query.type || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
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

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.type = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

const modal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: { title: '', type: '审计报告征求意见稿', orgName: '', author: '' }
});

function openCreate(): void {
  modal.editingId = '';
  modal.form = { title: '', type: '审计报告征求意见稿', orgName: '', author: '' };
  modal.show = true;
}

function openEdit(row: AuditReport): void {
  modal.editingId = row.id;
  modal.form = { title: row.title, type: row.type, orgName: row.orgName, author: row.author };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!modal.form.title.trim()) {
    toastError('请填写报告标题');
    return;
  }
  if (!modal.form.orgName.trim()) {
    toastError('请填写被审计单位');
    return;
  }
  if (!modal.form.author.trim()) {
    toastError('请填写撰稿人');
    return;
  }
  modal.saving = true;
  try {
    if (modal.editingId) {
      await findingReportApi.report.updateMeta(modal.editingId, { ...modal.form });
      toastOk('报告信息已更新');
      modal.show = false;
      await load();
      if (detail.item?.id === modal.editingId) await refreshDetail(modal.editingId);
    } else {
      const id = await findingReportApi.report.create(modal.form);
      toastOk('报告已创建');
      modal.show = false;
      await load();
      router.push(`/audit/report/editor/${id}`);
    }
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function removeRow(row: AuditReport): Promise<void> {
  try {
    await findingReportApi.report.remove(row.id);
    toastOk(`报告 ${row.id} 已删除（含其复核记录）`);
    if (detail.item?.id === row.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportCsv(): Promise<void> {
  exporting.value = true;
  try {
    const page = await findingReportApi.report.page({
      type: query.type || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的报告');
      return;
    }
    downloadCsv(
      `审计报告清单-${fileStamp()}.csv`,
      ['报告编号', '报告标题', '报告类型', '被审计单位', '撰稿人', '出具日期', '发现数', '状态', '发现引用'],
      list.map(r => [
        r.id,
        r.title,
        r.type,
        r.orgName,
        r.author,
        r.issueDate || '',
        r.findingRefs.length,
        REPORT_STATUS_MAP[r.status],
        r.findingRefs.join('；')
      ])
    );
    toastOk(`已导出当前筛选全量 ${list.length} 份报告（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  } finally {
    exporting.value = false;
  }
}

// ---------------- 详情与发现关联维护 ----------------

const linkModal = reactive({ show: false, saving: false, findingId: null as string | null });

async function refreshDetail(id: string): Promise<void> {
  try {
    detail.item = await findingReportApi.report.get(id);
  } catch (e) {
    toastError(e);
  }
}

async function openDetail(row: AuditReport): Promise<void> {
  detail.item = null;
  detail.show = true;
  await Promise.all([refreshDetail(row.id), loadFindingOptions()]);
}

function openLink(): void {
  linkModal.findingId = null;
  linkModal.show = true;
}

async function submitLink(): Promise<void> {
  if (!detail.item || !linkModal.findingId) {
    toastError('请选择要关联的审计发现');
    return;
  }
  linkModal.saving = true;
  try {
    await findingReportApi.report.linkFinding(detail.item.id, linkModal.findingId, true);
    toastOk('发现已关联到报告');
    linkModal.show = false;
    await refreshDetail(detail.item.id);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    linkModal.saving = false;
  }
}

async function unlinkFinding(findingId: string): Promise<void> {
  if (!detail.item) return;
  try {
    await findingReportApi.report.linkFinding(detail.item.id, findingId, false);
    toastOk('已解除发现关联');
    await refreshDetail(detail.item.id);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function goEditor(row: AuditReport): void {
  router.push(`/audit/report/editor/${row.id}`);
}

function goReview(row: AuditReport): void {
  router.push(`/audit/review/${row.id}`);
}

async function submitReview(row: AuditReport): Promise<void> {
  try {
    await findingReportApi.report.submitReview(row.id);
    toastOk('已提交内部审核，提交记录已留痕');
    await load();
    if (detail.item?.id === row.id) await refreshDetail(row.id);
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '报告编号', key: 'id', width: 130, render: (row: AuditReport) => h('span', { class: 'mono' }, row.id) },
  {
    title: '报告标题',
    key: 'title',
    minWidth: 200,
    render: (row: AuditReport) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(row) }, () => row.title)
  },
  { title: '报告类型', key: 'type', width: 150 },
  { title: '被审计单位', key: 'orgName', width: 140 },
  { title: '撰稿人', key: 'author', width: 100 },
  { title: '出具日期', key: 'issueDate', width: 100, render: (row: AuditReport) => row.issueDate || '-' },
  {
    title: '发现数',
    key: 'findingCount',
    width: 80,
    render: (row: AuditReport) => h('span', { class: 'num' }, row.findingRefs.length)
  },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (row: AuditReport) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(row.status) }, () => REPORT_STATUS_MAP[row.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 300,
    fixed: 'right' as const,
    render: (row: AuditReport) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(row) }, () => '详情'),
        row.status !== 'ISSUED' && row.status !== 'ARCHIVED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(row) }, () => '编辑')
          : null,
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => goEditor(row) }, () => '编辑器'),
        row.status === 'WRITING' || row.status === 'DRAFT' || row.status === 'INTERNAL_REVIEW'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => submitReview(row) },
              {
                trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '发起审核'),
                default: () => '确认将该报告提交内部审核？提交后进入三级复核流程。'
              }
            )
          : null,
        h(
          NButton,
          {
            text: true,
            type: 'success',
            size: 'tiny',
            disabled: row.status !== 'INTERNAL_REVIEW' && row.status !== 'CONSULTATION',
            onClick: () => goReview(row)
          },
          () => '复核'
        ),
        row.status === 'DRAFT'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeRow(row) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除草稿报告「${row.title}」及其复核记录？删除后演示数据不可恢复。`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="审计报告" desc="审计报告征求意见稿、正式报告、审计专报与整改情况报告的撰写、审核与签发台账">
    <AiAdvice v-if="aiAdvice" :advice="aiAdvice" page-key="report/list" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="报告类型"
          clearable
          :options="typeOptions"
          style="width: 200px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="标题 / 单位 / 撰稿人"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="exporting" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建报告</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" text @click="load">重试</NButton>
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(row: AuditReport) => row.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的审计报告" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新建审计报告</NButton>
                <NButton size="small" @click="reset">清空筛选</NButton>
              </template>
            </NEmpty>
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

    <!-- 新建 / 编辑 -->
    <NDrawer v-model:show="modal.show" :width="520" placement="right">
      <NDrawerContent :title="modal.editingId ? `编辑报告 ${modal.editingId}` : '新建审计报告'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              报告标题
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.title" size="small" maxlength="120" placeholder="请输入报告标题" />
          </div>
          <div class="f-row">
            <label>报告类型</label>
            <NSelect v-model:value="modal.form.type" size="small" :options="typeOptions" />
          </div>
          <div class="f-row">
            <label>
              被审计单位
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.orgName" size="small" placeholder="如：华南区域分公司" />
          </div>
          <div class="f-row">
            <label>
              撰稿人
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.author" size="small" placeholder="请输入撰稿人姓名" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 详情 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ REPORT_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.id }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>报告类型</label>
            {{ detail.item.type }}
          </div>
          <div>
            <label>被审计单位</label>
            {{ detail.item.orgName }}
          </div>
          <div>
            <label>撰稿人</label>
            {{ detail.item.author }}
          </div>
        </div>
        <div class="d-block">
          <div class="block-head">
            <label>关联发现（{{ detail.item.findingRefs.length }}）</label>
            <NButton
              v-if="detail.item.status !== 'ISSUED' && detail.item.status !== 'ARCHIVED'"
              size="tiny"
              type="primary"
              @click="openLink"
            >
              关联发现
            </NButton>
          </div>
          <ul v-if="detail.item.findingRefs.length" class="ref-list">
            <li v-for="fid in detail.item.findingRefs" :key="fid">
              <span class="ref-text">{{ findingLabel(fid) }}</span>
              <NPopconfirm
                v-if="detail.item.status !== 'ISSUED' && detail.item.status !== 'ARCHIVED'"
                @positive-click="unlinkFinding(fid)"
              >
                <template #trigger>
                  <NButton size="tiny" text type="error">解除</NButton>
                </template>
                解除该发现与本报告的引用关联？发现台账本身不受影响。
              </NPopconfirm>
            </li>
          </ul>
          <p v-else class="muted-line">暂无关联发现，可点击右上角“关联发现”从发现台账选择。</p>
        </div>
        <template #footer>
          <div class="m-foot detail-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton
              v-if="detail.item.status !== 'ISSUED' && detail.item.status !== 'ARCHIVED'"
              size="small"
              @click="openEdit(detail.item)"
            >
              编辑
            </NButton>
            <NButton size="small" @click="goEditor(detail.item)">进入编辑器</NButton>
            <NButton
              v-if="
                detail.item.status === 'WRITING' ||
                detail.item.status === 'DRAFT' ||
                detail.item.status === 'INTERNAL_REVIEW'
              "
              size="small"
              type="warning"
              @click="submitReview(detail.item)"
            >
              发起审核
            </NButton>
            <NButton
              size="small"
              type="primary"
              :disabled="detail.item.status !== 'INTERNAL_REVIEW' && detail.item.status !== 'CONSULTATION'"
              @click="goReview(detail.item)"
            >
              发起复核
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 关联发现 -->
    <NDrawer v-model:show="linkModal.show" :width="480" placement="right">
      <NDrawerContent title="关联审计发现" closable>
        <div class="link-tip">仅可关联尚未被本报告引用的发现；已签发 / 归档报告不可调整引用。</div>
        <NSelect
          v-model:value="linkModal.findingId"
          size="small"
          filterable
          placeholder="选择审计发现（编号 + 标题）"
          :options="
            findingOptions
              .filter(f => !detail.item?.findingRefs.includes(f.id))
              .map(f => ({ label: `${f.id} ${f.title}`, value: f.id }))
          "
        />
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="linkModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="linkModal.saving" @click="submitLink">确认关联</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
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
  margin-left: 2px;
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
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 4px;
}
.block-head label {
  margin-bottom: 0;
}
.ref-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ref-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
}
.ref-text {
  color: var(--pv-text-2);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.muted-line {
  margin: 0;
  color: var(--pv-muted);
  font-size: 12px;
}
.detail-foot {
  flex-wrap: wrap;
}
.link-tip {
  margin-bottom: 12px;
  padding: 8px 10px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  color: var(--pv-muted);
  font-size: 12px;
  line-height: 1.5;
}
</style>

<script setup lang="ts">
// 20261225-chenweihua：FE-W16-09 综合监督报告。
// 报告列表（编号 / 标题 / 期次 / 状态），状态 / 关键词筛选 + 分页；章节编辑与数据块插入；
// 预览抽屉；提交审核 / 签发操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { assuranceOpsApi } from '../api/assurance-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AssuranceReport, ReportStatus } from '../demo/ext/assurance-ops';

defineOptions({ name: 'AuditAssuranceReport' });

const STATUS_MAP: Record<ReportStatus, string> = { DRAFT: '草稿', REVIEW: '审核中', ISSUED: '已签发' };
const STATUS_TAG: Record<ReportStatus, 'default' | 'info' | 'success'> = {
  DRAFT: 'default',
  REVIEW: 'info',
  ISSUED: 'success'
};

const loading = ref(false);
const err = ref('');
const rows = ref<AssuranceReport[]>([]);
const total = ref(0);

const query = reactive({ status: null as string | null, keyword: '', pageNum: 1, pageSize: 8 });

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await assuranceOpsApi.report.page({
      status: query.status,
      keyword: query.keyword.trim(),
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows;
    total.value = page.total;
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

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as AssuranceReport | null });

async function openDetail(id: string): Promise<void> {
  try {
    detail.item = await assuranceOpsApi.reportGet(id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 状态操作 ----------------

async function submitReport(r: AssuranceReport): Promise<void> {
  try {
    await assuranceOpsApi.report.submit(r.id);
    toastOk('已提交审核');
    await load();
    if (detail.item && detail.item.id === r.id) await openDetail(r.id);
  } catch (e) {
    toastError(e);
  }
}

async function issueReport(r: AssuranceReport): Promise<void> {
  try {
    await assuranceOpsApi.report.issue(r.id);
    toastOk('报告已签发');
    await load();
    if (detail.item && detail.item.id === r.id) await openDetail(r.id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 章节 / 数据块弹窗 ----------------

const modal = reactive({
  show: false,
  saving: false,
  id: '',
  kind: 'section' as 'section' | 'block',
  title: '',
  content: '',
  label: '',
  value: ''
});

function openSection(r: AssuranceReport): void {
  modal.id = r.id;
  modal.kind = 'section';
  modal.title = '';
  modal.content = '';
  modal.label = '';
  modal.value = '';
  modal.show = true;
}

function openBlock(r: AssuranceReport): void {
  modal.id = r.id;
  modal.kind = 'block';
  modal.title = '';
  modal.content = '';
  modal.label = '';
  modal.value = '';
  modal.show = true;
}

async function submit(): Promise<void> {
  try {
    if (modal.kind === 'section') {
      await assuranceOpsApi.report.sectionAdd(modal.id, modal.title, modal.content);
    } else {
      await assuranceOpsApi.report.blockAdd(modal.id, modal.label, modal.value);
    }
    toastOk(modal.kind === 'section' ? '章节已添加' : '数据块已插入');
    modal.show = false;
    await load();
    if (detail.item && detail.item.id === modal.id) await openDetail(modal.id);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const reportColumns = [
  { title: '编号', key: 'code', width: 120, render: (r: AssuranceReport) => h('span', { class: 'mono' }, r.code) },
  {
    title: '报告标题',
    key: 'title',
    minWidth: 220,
    render: (r: AssuranceReport) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r.id) }, () => r.title),
        h('div', { class: 'sub-text' }, r.summary)
      ])
  },
  { title: '期次', key: 'period', width: 120 },
  {
    title: '编制部门 / 人',
    key: 'ownerDept',
    width: 130,
    render: (r: AssuranceReport) => h('div', {}, [h('div', {}, r.ownerDept), h('div', { class: 'sub-text' }, r.owner)])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: AssuranceReport) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_TAG[r.status] }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 190,
    render: (r: AssuranceReport) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r.id) }, () => '预览'),
        r.status === 'DRAFT'
          ? h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => submitReport(r) }, () => '提交审核')
          : null,
        r.status === 'REVIEW'
          ? h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => issueReport(r) }, () => '签发')
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="综合监督报告" desc="内控审计、专项检查与监督协同综合报告：章节内容、数据块与签发状态">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="(Object.keys(STATUS_MAP) as ReportStatus[]).map(k => ({ label: STATUS_MAP[k], value: k }))"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 标题 / 责任人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="reportColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无监督报告" size="small" />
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

    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.item" :title="`${detail.item.code} · ${detail.item.title}`" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.item.status]">
            {{ STATUS_MAP[detail.item.status] }}
          </NTag>
          <span>期次：{{ detail.item.period }}</span>
          <span>编制：{{ detail.item.ownerDept }} · {{ detail.item.owner }}</span>
          <span v-if="detail.item.issuedAt">签发：{{ detail.item.issuedAt }}</span>
        </div>

        <div class="d-block">
          <label>摘要</label>
          <p>{{ detail.item.summary }}</p>
        </div>

        <div v-if="detail.item.blocks.length" class="block-grid">
          <div v-for="b in detail.item.blocks" :key="b.id" class="block-card">
            <span class="block-label">{{ b.label }}</span>
            <span class="block-value">{{ b.value }}</span>
          </div>
        </div>
        <NEmpty v-else description="暂无数据块" size="small" />

        <div class="d-block">
          <label>章节（{{ detail.item.sections.length }}）</label>
          <div v-if="detail.item.sections.length" class="section-list">
            <div v-for="s in detail.item.sections" :key="s.id" class="section-row">
              <div class="section-title">{{ s.title }}</div>
              <p>{{ s.content || '—' }}</p>
            </div>
          </div>
          <NEmpty v-else description="暂无章节" size="small" />
        </div>

        <div class="d-foot">
          <NButton size="small" :disabled="detail.item.status === 'ISSUED'" @click="openSection(detail.item)">
            添加章节
          </NButton>
          <NButton size="small" :disabled="detail.item.status === 'ISSUED'" @click="openBlock(detail.item)">
            插入数据块
          </NButton>
          <NButton v-if="detail.item.status === 'DRAFT'" size="small" type="info" @click="submitReport(detail.item)">
            提交审核
          </NButton>
          <NButton v-if="detail.item.status === 'REVIEW'" size="small" type="success" @click="issueReport(detail.item)">
            签发报告
          </NButton>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.kind === 'section' ? '添加章节' : '插入数据块'"
      style="width: 560px"
    >
      <div class="form-grid">
        <template v-if="modal.kind === 'section'">
          <div class="f-row span2">
            <label>
              章节标题
              <i>*</i>
            </label>
            <NInput v-model:value="modal.title" size="small" />
          </div>
          <div class="f-row span2">
            <label>章节内容</label>
            <NInput v-model:value="modal.content" type="textarea" size="small" :rows="4" />
          </div>
        </template>
        <template v-else>
          <div class="f-row">
            <label>
              数据块名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.label" size="small" placeholder="如：发现问题" />
          </div>
          <div class="f-row">
            <label>数值 / 说明</label>
            <NInput v-model:value="modal.value" size="small" placeholder="如：10 项" />
          </div>
        </template>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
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
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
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
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.sub-text {
  margin-top: 2px;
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
  gap: 8px;
  white-space: nowrap;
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
  margin-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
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
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-block {
  margin-top: 12px;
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
.block-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 12px;
  margin: 12px 0;
}
.block-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.block-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.block-value {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.section-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.section-row {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 6px;
}
.section-row p {
  margin: 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.d-foot {
  display: flex;
  flex-wrap: wrap;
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
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

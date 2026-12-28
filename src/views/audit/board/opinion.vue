<script setup lang="ts">
// 20261225-chenweihua：FE-W23-05 董事会审计意见。
// 董事会/专门委员会审计意见列表（编号/事项/意见类型/签发日期/落实情况/状态，类型与状态筛选 + 分页）；
// 详情抽屉；登记意见弹窗；落实确认操作。数据出口：boardCoreApi.opinion。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { boardCoreApi } from '../api/board-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { OPINION_STATUS_MAP, OPINION_TYPE_MAP } from '../demo/ext/board-core';
import type { AuditOpinion, OpinionStatus, OpinionType } from '../demo/ext/board-core';
import { type DepthRow, DepthRowsEditor } from '../demo/ext/depth-C06';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditBoardOpinion' });

const query = reactive({
  opinionType: null as OpinionType | null,
  status: null as OpinionStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeHtml(v: unknown): string {
  return String(v ?? '').replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string
  );
}

function csvCell(v: unknown): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

/** 导出审计意见台账 CSV */
async function exportCsv(): Promise<void> {
  try {
    const p = await boardCoreApi.opinion.page({
      opinionType: query.opinionType,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!p.rows.length) {
      toastError('当前筛选无审计意见可导出');
      return;
    }
    const header = ['意见编号', '项目/事项', '事项类型', '意见类型', '签发主体', '签发日期', '落实情况', '状态'];
    const lines = p.rows.map(o =>
      [
        o.no,
        o.subject,
        o.itemType,
        OPINION_TYPE_MAP[o.opinionType],
        o.issuer,
        o.issuedAt,
        o.implementation,
        OPINION_STATUS_MAP[o.status]
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `董事会审计意见台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.map(csvCell).join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${p.rows.length} 条审计意见`);
  } catch (e) {
    toastError(e);
  }
}

/** 导出单条审计意见（Word） */
function exportOpinionWord(o: AuditOpinion): void {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(o.no)} 审计意见</title>
<style>body{font-family:"SimSun",serif;font-size:12pt;}h1{font-size:18pt;text-align:center;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #333;padding:6px;}th{background:#f0f0f0;}</style></head>
<body>
<h1>董事会审计意见</h1>
<p>意见编号：${escapeHtml(o.no)}&emsp;意见类型：${escapeHtml(OPINION_TYPE_MAP[o.opinionType])}&emsp;状态：${escapeHtml(OPINION_STATUS_MAP[o.status])}</p>
<p>项目/事项：${escapeHtml(o.subject)}（${escapeHtml(o.itemType)}）</p>
<p>签发主体：${escapeHtml(o.issuer)}&emsp;签发日期：${escapeHtml(o.issuedAt)}</p>
<h3>一、落实要求 / 情况</h3><p>${escapeHtml(o.implementation || '暂无')}</p>
<h3>二、附件材料（${o.attachments.length}）</h3>
<p>${o.attachments.length ? o.attachments.map(escapeHtml).join('；') : '无'}</p>
<p style="margin-top:24px;">导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}</p>
</body></html>`;
  downloadBlob(`${o.no}-审计意见.doc`, `\uFEFF${html}`, 'application/msword;charset=utf-8');
  toastOk('审计意见 Word 文档已开始下载');
}

const TYPE_OPTIONS = [
  { label: '肯定意见', value: 'POSITIVE' },
  { label: '标准意见', value: 'STANDARD' },
  { label: '关注事项', value: 'QUALIFIED' },
  { label: '否定意见', value: 'NEGATIVE' }
];

const STATUS_OPTIONS = [
  { label: '已签发', value: 'ISSUED' },
  { label: '落实中', value: 'IMPL' },
  { label: '已闭环', value: 'CLOSED' }
];

const loading = ref(false);
const err = ref('');
const rows = ref<AuditOpinion[]>([]);
const total = ref(0);

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function typeTagType(type: OpinionType): 'success' | 'default' | 'warning' | 'error' {
  if (type === 'POSITIVE') return 'success';
  if (type === 'QUALIFIED') return 'warning';
  if (type === 'NEGATIVE') return 'error';
  return 'default';
}

function statusTagType(status: OpinionStatus): 'default' | 'info' | 'success' {
  if (status === 'CLOSED') return 'success';
  if (status === 'IMPL') return 'info';
  return 'default';
}

const columns = [
  { title: '编号', key: 'no', width: 120, render: (r: AuditOpinion) => h('span', { class: 'mono' }, r.no) },
  {
    title: '项目 / 事项',
    key: 'subject',
    minWidth: 220,
    render: (r: AuditOpinion) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.subject),
        h('div', { class: 'sub-text' }, r.itemType)
      ])
  },
  {
    title: '意见类型',
    key: 'opinionType',
    width: 110,
    render: (r: AuditOpinion) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: typeTagType(r.opinionType) },
        () => OPINION_TYPE_MAP[r.opinionType]
      )
  },
  {
    title: '签发日期',
    key: 'issuedAt',
    width: 110,
    render: (r: AuditOpinion) => h('span', { class: 'num' }, r.issuedAt)
  },
  { title: '落实情况', key: 'implementation', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: AuditOpinion) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => OPINION_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (r: AuditOpinion) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(
          NButton,
          {
            text: true,
            type: 'success',
            size: 'tiny',
            disabled: r.status === 'CLOSED',
            onClick: () => askConfirmImplement(r)
          },
          () => (r.status === 'IMPL' ? '确认闭环' : '落实确认')
        )
      ])
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await boardCoreApi.opinion.page({
      opinionType: query.opinionType,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = p.rows;
    total.value = p.total;
    if (!p.rows.length && p.total > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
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
  query.opinionType = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as AuditOpinion | null });

async function openDetail(item: AuditOpinion): Promise<void> {
  try {
    detail.item = await boardCoreApi.opinion.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- C06：附件清单新增 / 编辑 / 删除 ----------------

async function refreshDetail(): Promise<void> {
  if (!detail.item) return;
  detail.item = await boardCoreApi.opinion.detail(detail.item.id);
}

async function saveAttachment(payload: DepthRow, index: number | null): Promise<void> {
  const item = detail.item;
  if (!item) return;
  await boardCoreApi.opinion.saveAttachment(item.id, index, String(payload.value ?? ''));
  toastOk(index === null ? '附件已登记（演示内存态）' : '附件名称已更新（演示内存态）');
  await Promise.all([refreshDetail(), load()]);
}

async function removeAttachment(index: number): Promise<void> {
  const item = detail.item;
  if (!item) return;
  await boardCoreApi.opinion.removeAttachment(item.id, index);
  toastOk('附件已移除（演示内存态）');
  await Promise.all([refreshDetail(), load()]);
}

// ---------------- 登记意见 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { subject: '', itemType: '', opinionType: 'STANDARD' as OpinionType, issuer: '董事会', implementation: '' }
});

function openCreate(): void {
  modal.form = { subject: '', itemType: '', opinionType: 'STANDARD', issuer: '董事会', implementation: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.subject.trim()) {
    toastError('请填写意见事项');
    return;
  }
  if (!modal.form.itemType.trim()) {
    toastError('请填写事项类型');
    return;
  }
  if (!modal.form.issuer.trim()) {
    toastError('请填写签发主体');
    return;
  }
  modal.saving = true;
  try {
    await boardCoreApi.opinion.create(modal.form);
    toastOk('审计意见已登记签发');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 落实 / 闭环二次确认 ----------------

const confirmState = reactive({ show: false, saving: false, item: null as AuditOpinion | null });

function askConfirmImplement(item: AuditOpinion): void {
  confirmState.item = item;
  confirmState.show = true;
}

async function doConfirmImplement(): Promise<void> {
  const item = confirmState.item;
  if (!item) return;
  confirmState.saving = true;
  try {
    await boardCoreApi.opinion.confirmImplement(item.id);
    toastOk(item.status === 'IMPL' ? '已确认闭环，状态与轨迹已更新' : '已确认进入落实跟踪');
    confirmState.show = false;
    if (detail.item?.id === item.id) await openDetail(item);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    confirmState.saving = false;
  }
}
</script>

<template>
  <AuditPage title="审计意见" desc="董事会及审计与风险委员会出具的审计意见类型、签发与落实闭环跟踪">
    <PageAiAdvice page-key="board/opinion" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.opinionType"
          size="small"
          placeholder="意见类型"
          clearable
          :options="TYPE_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="落实状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="事项 / 编号 / 签发主体"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出台账（CSV）</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记意见</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: AuditOpinion) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无审计意见" size="small" />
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
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.subject }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="typeTagType(detail.item.opinionType)">
              {{ OPINION_TYPE_MAP[detail.item.opinionType] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ OPINION_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.no }}</span>
          </div>
          <div class="d-actions">
            <NButton size="tiny" @click="exportOpinionWord(detail.item)">导出意见（Word）</NButton>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>事项类型</label>
            {{ detail.item.itemType }}
          </div>
          <div>
            <label>签发主体</label>
            {{ detail.item.issuer }}
          </div>
          <div>
            <label>签发日期</label>
            {{ detail.item.issuedAt }}
          </div>
        </div>

        <div class="d-block">
          <label>落实情况</label>
          <p>{{ detail.item.implementation || '-' }}</p>
        </div>

        <div class="d-block">
          <label>附件材料（可维护）</label>
          <DepthRowsEditor
            primitive
            :rows="detail.item.attachments"
            :fields="[{ key: 'value', label: '附件名称', type: 'text', required: true }]"
            title="意见附件"
            add-label="登记附件"
            empty-text="暂无附件，点击「登记附件」维护材料清单"
            :on-save="saveAttachment"
            :on-remove="removeAttachment"
          />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" secondary @click="exportCsv">导出意见台账（CSV）</NButton>
            <NButton size="small" type="primary" @click="detail.show = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记意见 -->
    <NModal v-model:show="modal.show" preset="card" title="登记审计意见" :style="{ width: '560px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            意见事项
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.subject" size="small" maxlength="80" />
        </div>
        <div class="f-row">
          <label>事项类型</label>
          <NInput v-model:value="modal.form.itemType" size="small" placeholder="专项审计 / 年度审计工作" />
        </div>
        <div class="f-row">
          <label>意见类型</label>
          <NSelect v-model:value="modal.form.opinionType" size="small" :options="TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>签发主体</label>
          <NInput v-model:value="modal.form.issuer" size="small" />
        </div>
        <div class="f-row span2">
          <label>落实要求</label>
          <NInput v-model:value="modal.form.implementation" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存签发</NButton>
        </div>
      </template>
    </NModal>

    <!-- 落实 / 闭环二次确认 -->
    <NModal
      :show="confirmState.show"
      preset="card"
      :title="confirmState.item?.status === 'IMPL' ? '确认意见闭环' : '确认落实跟踪'"
      :style="{ width: '420px' }"
      @update:show="(v: boolean) => !v && (confirmState.show = false)"
    >
      <div class="c-body">
        <template v-if="confirmState.item?.status === 'IMPL'">
          确认意见「{{ confirmState.item?.no }}」已完成整改并闭环？闭环后不可重复确认。
        </template>
        <template v-else>确认将意见「{{ confirmState.item?.no }}」转入落实跟踪？后续可在落实完成后确认闭环。</template>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="confirmState.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="confirmState.saving" @click="doConfirmImplement">确认</NButton>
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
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
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-actions {
  margin-top: 10px;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.c-body {
  font-size: 13px;
  color: var(--pv-text);
  line-height: 1.6;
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
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.muted {
  color: var(--pv-muted);
  font-size: 12px;
}
</style>

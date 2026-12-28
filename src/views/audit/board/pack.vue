<script setup lang="ts">
// 20261225-chenweihua：FE-W23-01 董事会审计包。
// 审计包列表（期次/会议日期/材料数/状态，状态与关键词筛选 + 分页）；详情抽屉展示材料清单与编制说明；
// 新建审计包弹窗；材料齐备后提交。数据出口：boardCoreApi.pack。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import { boardCoreApi } from '../api/board-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { PACK_STATUS_MAP, PACK_STATUS_OPTIONS } from '../demo/ext/board-core';
import type { AuditPack, PackStatus } from '../demo/ext/board-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { type DepthField, type DepthRow, DepthRowsEditor } from '../demo/ext/depth-C06';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import AuditTraceableMetric from '../components/AuditTraceableMetric.vue';

/** 真实文件下载（Word 兼容 HTML / CSV 等 Blob），导出均生成可打开的实际文件 */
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

/** 导出董事会审计包为 Word 可打开的 HTML 文档 */
function exportPackWord(item: AuditPack): void {
  const rows = item.materials
    .map(
      (m, i) =>
        `<tr><td>${i + 1}</td><td>${escapeHtml(m.kind)}</td><td>${escapeHtml(m.title)}</td>` +
        `<td>${m.ready ? '已就绪' : '待补充'}</td><td>${escapeHtml(m.updatedAt)}</td></tr>`
    )
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(item.title)}</title>
<style>body{font-family:"SimSun",serif;font-size:12pt;}h1{font-size:18pt;text-align:center;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #333;padding:6px;}th{background:#f0f0f0;}</style></head>
<body>
<h1>董事会审计包</h1>
<p>包编号：${escapeHtml(item.no)}&emsp;会议日期：${escapeHtml(item.meetingDate)}&emsp;状态：${escapeHtml(PACK_STATUS_MAP[item.status])}</p>
<p>审计包名称：${escapeHtml(item.title)}</p>
<p>覆盖范围：${escapeHtml(item.scope)}</p>
<p>编制日期：${escapeHtml(item.createdAt)}&emsp;提交时间：${escapeHtml(item.submittedAt || '尚未提交')}</p>
<h3>一、编制说明</h3><p>${escapeHtml(item.summary || '无')}</p>
<h3>二、材料清单（${item.materials.length}）</h3>
<table><thead><tr><th>序号</th><th>材料类别</th><th>材料名称</th><th>就绪状态</th><th>更新时间</th></tr></thead><tbody>${rows}</tbody></table>
<p style="margin-top:24px;">导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}</p>
</body></html>`;
  downloadBlob(`${item.no}-董事会审计包.doc`, `\uFEFF${html}`, 'application/msword;charset=utf-8');
  toastOk('审计包 Word 文档已开始下载');
}

defineOptions({ name: 'AuditBoardPack' });

const loading = ref(false);
const err = ref('');
const rows = ref<AuditPack[]>([]);
const total = ref(0);

const query = reactive({
  status: null as PackStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
// 汇总数直接由当前页源记录派生，避免额外拉取全量列表造成口径与分页展示不一致
const packSummary = computed(() => {
  const materials = rows.value.flatMap(r => r.materials);
  return {
    total: total.value,
    submitted: rows.value.filter(r => r.status === 'SUBMITTED').length,
    readyMaterials: materials.filter(m => m.ready).length,
    pagePacks: rows.value.length
  };
});
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function packTagType(status: PackStatus): 'default' | 'info' | 'success' | 'warning' {
  if (status === 'SUBMITTED') return 'success';
  if (status === 'PENDING') return 'info';
  return 'warning';
}

const columns = [
  { title: '期次', key: 'no', width: 110, render: (r: AuditPack) => h('span', { class: 'mono' }, r.no) },
  {
    title: '审计包名称',
    key: 'title',
    minWidth: 180,
    render: (r: AuditPack) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.title)
  },
  { title: '覆盖范围', key: 'scope', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '会议日期',
    key: 'meetingDate',
    width: 130,
    render: (r: AuditPack) => h('span', { class: 'num' }, r.meetingDate)
  },
  {
    title: '材料数',
    key: 'materialCount',
    width: 90,
    render: (r: AuditPack) => h('span', { class: 'num' }, String(r.materials.length))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: AuditPack) => h('span', { class: ['pill', `pill-${packTagType(r.status)}`] }, PACK_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (r: AuditPack) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(
          NButton,
          {
            text: true,
            type: 'success',
            size: 'tiny',
            disabled: r.status === 'SUBMITTED',
            // 20261226：大数据量下逐行 NPopconfirm 会实例化上千个浮层组件，改为页面级单一确认弹窗
            onClick: () => askSubmit(r)
          },
          () => '提交'
        )
      ])
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await boardCoreApi.pack.page({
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
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as AuditPack | null });

async function openDetail(item: AuditPack): Promise<void> {
  try {
    detail.item = await boardCoreApi.pack.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新建弹窗 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { title: '', meetingDate: dayjs().add(14, 'day').format('YYYY-MM-DD'), scope: '', summary: '' }
});

function openCreate(): void {
  modal.form = {
    title: '',
    meetingDate: dayjs().add(14, 'day').format('YYYY-MM-DD'),
    scope: '',
    summary: ''
  };
  modal.show = true;
}

function isValidDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && dayjs(s, 'YYYY-MM-DD', true).isValid();
}

async function submit(): Promise<void> {
  if (!modal.form.title.trim()) {
    toastError('请填写审计包名称');
    return;
  }
  if (!isValidDate(modal.form.meetingDate.trim())) {
    toastError('请填写正确的会议日期（YYYY-MM-DD）');
    return;
  }
  if (!modal.form.scope.trim()) {
    toastError('请填写覆盖范围');
    return;
  }
  modal.saving = true;
  try {
    await boardCoreApi.pack.create(modal.form);
    toastOk('审计包已创建，处于编制中');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// 提交确认（单一页面级弹窗，替代逐行 NPopconfirm）
const confirmItem = ref<AuditPack | null>(null);

function askSubmit(item: AuditPack): void {
  confirmItem.value = item;
}

async function confirmSubmit(): Promise<void> {
  const item = confirmItem.value;
  if (!item) return;
  confirmItem.value = null;
  await submitPack(item);
}

async function submitPack(item: AuditPack): Promise<void> {
  try {
    await boardCoreApi.pack.submit(item.id);
    toastOk('审计包已提交');
    if (detail.item?.id === item.id) await openDetail(item);
    await load();
  } catch (e) {
    toastError(e);
  }
}

/** 确认弹窗中待就绪材料数（列表行已含 materials 快照） */
const confirmMissing = computed(() => confirmItem.value?.materials.filter(m => !m.ready).length ?? 0);

// ---------------- 材料就绪切换（演示态直连内存库，留痕更新时间） ----------------

// ---------------- C06：材料清单新增 / 编辑 / 删除 ----------------

const materialFields: DepthField[] = [
  { key: 'kind', label: '材料类别', type: 'text', required: true, placeholder: '如：审计报告 / 问题清单' },
  { key: 'title', label: '材料名称', type: 'text', required: true, placeholder: '材料完整名称' },
  {
    key: 'ready',
    label: '就绪状态',
    type: 'select',
    required: true,
    options: [
      { label: '已就绪', value: true },
      { label: '待补充', value: false }
    ]
  }
];

async function refreshDetail(): Promise<void> {
  if (!detail.item) return;
  detail.item = await boardCoreApi.pack.detail(detail.item.id);
}

async function saveMaterial(payload: DepthRow, index: number | null): Promise<void> {
  const item = detail.item;
  if (!item) return;
  await boardCoreApi.pack.saveMaterial(item.id, index, {
    kind: String(payload.kind ?? ''),
    title: String(payload.title ?? ''),
    ready: Boolean(payload.ready)
  });
  toastOk(index === null ? '材料已加入清单（演示内存态）' : '材料已更新（演示内存态）');
  await Promise.all([refreshDetail(), load()]);
}

async function removeMaterial(index: number): Promise<void> {
  const item = detail.item;
  if (!item) return;
  await boardCoreApi.pack.removeMaterial(item.id, index);
  toastOk('材料已从清单删除（演示内存态）');
  await Promise.all([refreshDetail(), load()]);
}
</script>

<template>
  <AuditPage title="董事会审计包" desc="提交董事会审议的审计材料包：审计报告、问题清单、整改情况与风险提示的归集与流转">
    <PageAiAdvice page-key="board/pack" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="PACK_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="期次 / 名称 / 覆盖范围"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建审计包</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="pack-trace">
      <AuditTraceableMetric
        label="审计包总数"
        :value="packSummary.total"
        unit="个"
        scope="当前筛选条件下审计包台账条目数，取自分页记录 total 字段"
        source-to="/audit/board/pack"
        owner="审计与风控部（董事会审计包归集）"
        note="按状态与关键词筛选后同步变化，逐包明细见下方清单"
      />
      <AuditTraceableMetric
        label="已提交数"
        :value="packSummary.submitted"
        unit="个"
        scope="当前页审计包中 status 为 SUBMITTED 的数量，随筛选与分页变化"
        source-to="/audit/board/pack"
        owner="审计与风控部（董事会审计包归集）"
        note="提交时间见审计包详情 submittedAt 字段"
      />
      <AuditTraceableMetric
        label="材料齐备数"
        :value="packSummary.readyMaterials"
        unit="份"
        :scope="`当前页 ${packSummary.pagePacks} 个审计包材料清单中 ready=true 的材料份数`"
        source-to="/audit/board/pack"
        owner="审计与风控部（董事会审计包归集）"
        note="逐份材料标题与更新时间见详情抽屉 materials 清单"
      />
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
          :row-key="(r: AuditPack) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无审计包" size="small" />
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

    <!-- 提交确认（页面级单一弹窗，替代逐行 NPopconfirm） -->
    <NModal
      :show="!!confirmItem"
      preset="card"
      title="提交审计包"
      :style="{ width: '420px' }"
      @update:show="(v: boolean) => !v && (confirmItem = null)"
    >
      <div class="c-body">
        确认提交审计包「{{ confirmItem?.title }}」？提交后材料将锁定，不可再变更。
        <div v-if="confirmMissing > 0" class="c-warn">
          尚有 {{ confirmMissing }} 份材料未就绪，请先在详情中勾选就绪后再提交。
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="confirmItem = null">取消</NButton>
          <NButton size="small" type="primary" :disabled="confirmMissing > 0" @click="confirmSubmit">确认提交</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="packTagType(detail.item.status)">
              {{ PACK_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.no }}</span>
            <span>会议日期：{{ detail.item.meetingDate }}</span>
          </div>
          <div class="d-actions">
            <NButton size="tiny" @click="exportPackWord(detail.item)">导出审计包（Word）</NButton>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>覆盖范围</label>
            {{ detail.item.scope }}
          </div>
          <div>
            <label>编制日期</label>
            {{ detail.item.createdAt }}
          </div>
          <div>
            <label>提交时间</label>
            {{ detail.item.submittedAt || '尚未提交' }}
          </div>
        </div>

        <div class="d-block">
          <label>编制说明</label>
          <p>{{ detail.item.summary || '-' }}</p>
        </div>

        <div class="d-block">
          <label>材料清单（{{ detail.item.materials.length }}）</label>
          <DepthRowsEditor
            :rows="detail.item.materials"
            :fields="materialFields"
            title="审计包材料"
            add-label="新增材料"
            empty-text="暂无材料，点击「新增材料」维护审计包清单"
            :can-add="detail.item.status !== 'SUBMITTED'"
            :can-edit="detail.item.status !== 'SUBMITTED'"
            :can-delete="detail.item.status !== 'SUBMITTED'"
            :on-save="saveMaterial"
            :on-remove="removeMaterial"
          />
          <div v-if="detail.item.status === 'SUBMITTED'" class="locked-tip">
            审计包已提交，材料清单锁定；如需变更请先撤回提交（演示态可在列表操作中处理）。
          </div>
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton v-if="detail.item" size="small" secondary @click="exportPackWord(detail.item)">
              导出审计包（Word）
            </NButton>
            <NButton size="small" type="primary" @click="detail.show = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建审计包 -->
    <NModal v-model:show="modal.show" preset="card" title="新建审计包" :style="{ width: '560px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            审计包名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.title" size="small" maxlength="80" />
        </div>
        <div class="f-row">
          <label>会议日期</label>
          <NInput v-model:value="modal.form.meetingDate" size="small" placeholder="YYYY-MM-DD" />
        </div>
        <div class="f-row">
          <label>覆盖范围</label>
          <NInput v-model:value="modal.form.scope" size="small" placeholder="集团本部及二级单位" />
        </div>
        <div class="f-row span2">
          <label>编制说明</label>
          <NInput v-model:value="modal.form.summary" type="textarea" size="small" :rows="3" />
        </div>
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
.pack-trace {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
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
.dt :deep(.pill) {
  display: inline-block;
  padding: 0 8px;
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  line-height: 18px;
  font-weight: 500;
  white-space: nowrap;
}
.dt :deep(.pill-success) {
  color: rgb(var(--success-color));
  background: rgb(var(--success-color) / 0.12);
}
.dt :deep(.pill-info) {
  color: rgb(var(--info-color));
  background: rgb(var(--info-color) / 0.12);
}
.dt :deep(.pill-warning) {
  color: rgb(var(--warning-color));
  background: rgb(var(--warning-color) / 0.12);
}
.dt :deep(.pill-default) {
  color: var(--pv-text-2);
  background: var(--pv-fill);
}
.c-body {
  font-size: 13px;
  color: var(--pv-text);
  line-height: 1.6;
}
.c-warn {
  margin-top: 8px;
  padding: 8px 10px;
  border: 1px solid var(--pv-warning);
  border-radius: var(--pv-radius-sm);
  color: var(--pv-warning);
  font-size: 12px;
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
.locked-tip {
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-warning);
}
.material-ops {
  display: inline-flex;
  align-items: center;
  gap: 8px;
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
.material-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.material-row:last-child {
  border-bottom: 0;
}
.material-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.material-kind {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.material-title {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-text);
}
.material-time {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
</style>

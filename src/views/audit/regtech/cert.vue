<script setup lang="ts">
// 20261225-chenweihua：FE-W24-06 证照与资质。
// 证照台账（名称/编号/持有主体/发证机关/有效期至/状态，状态与持有主体筛选 + 分页）；到期提醒条；
// 详情抽屉；新增证照、续期操作。数据出口：regCoreApi.cert。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import { regCoreApi } from '../api/reg-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { CERT_STATUS_MAP, CERT_STATUS_OPTIONS } from '../demo/ext/reg-core';
import type { CertStatus, RegCert } from '../demo/ext/reg-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditRegCert' });

const HOLDER_OPTIONS = [
  { label: '集团本部', value: '集团本部' },
  { label: '信息技术中心', value: '信息技术中心' },
  { label: '工程管理部', value: '工程管理部' },
  { label: '海外业务部', value: '海外业务部' },
  { label: '采购中心', value: '采购中心' }
];

const loading = ref(false);
const err = ref('');
const rows = ref<RegCert[]>([]);
const total = ref(0);
const summary = ref({ expiring: 0, expired: 0 });

const query = reactive({
  status: null as CertStatus | null,
  holder: null as string | null,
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

function statusTagType(status: CertStatus): 'success' | 'warning' | 'error' {
  if (status === 'VALID') return 'success';
  if (status === 'EXPIRING') return 'warning';
  return 'error';
}

const columns = [
  {
    title: '证照名称',
    key: 'name',
    minWidth: 200,
    render: (r: RegCert) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, r.category)
      ])
  },
  { title: '编号', key: 'no', width: 140, render: (r: RegCert) => h('span', { class: 'mono' }, r.no) },
  { title: '持有主体', key: 'holder', width: 130 },
  { title: '发证机关', key: 'issuer', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '有效期至',
    key: 'validUntil',
    width: 110,
    render: (r: RegCert) => h('span', { class: 'num' }, r.validUntil)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: RegCert) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => CERT_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (r: RegCert) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(
          NButton,
          { text: true, type: 'success', size: 'tiny', disabled: r.status === 'VALID', onClick: () => openRenew(r) },
          () => '续期'
        )
      ])
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [p, all] = await Promise.all([
      regCoreApi.cert.page({
        status: query.status,
        holder: query.holder,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      regCoreApi.cert.page({ pageNum: 1, pageSize: 9999 })
    ]);
    rows.value = p.rows;
    total.value = p.total;
    summary.value = {
      expiring: all.rows.filter(c => c.status === 'EXPIRING').length,
      expired: all.rows.filter(c => c.status === 'EXPIRED').length
    };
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
  query.holder = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

function isValidDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && dayjs(s, 'YYYY-MM-DD', true).isValid();
}

// ---------------- 导出台账 CSV ----------------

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

function csvCell(v: unknown): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

async function exportCsv(): Promise<void> {
  try {
    const p = await regCoreApi.cert.page({
      status: query.status,
      holder: query.holder,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 9999
    });
    if (!p.rows.length) {
      toastError('当前筛选无证照可导出');
      return;
    }
    const header = ['证照名称', '编号', '持有主体', '发证机关', '证照类别', '签发日期', '有效期至', '状态', '备注'];
    const lines = p.rows.map(c =>
      [c.name, c.no, c.holder, c.issuer, c.category, c.issuedAt, c.validUntil, CERT_STATUS_MAP[c.status], c.remark]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `证照资质台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.map(csvCell).join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${p.rows.length} 条证照记录`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as RegCert | null });

async function openDetail(item: RegCert): Promise<void> {
  try {
    detail.item = await regCoreApi.cert.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增证照 ----------------

function defaultValidUntil(): string {
  return dayjs().add(365, 'day').format('YYYY-MM-DD');
}

const createModal = reactive({
  show: false,
  saving: false,
  form: { name: '', no: '', holder: '集团本部', issuer: '', category: '', validUntil: defaultValidUntil(), remark: '' }
});

function openCreate(): void {
  createModal.form = {
    name: '',
    no: '',
    holder: '集团本部',
    issuer: '',
    category: '',
    validUntil: defaultValidUntil(),
    remark: ''
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.name.trim()) {
    toastError('请填写证照名称');
    return;
  }
  if (!createModal.form.no.trim()) {
    toastError('请填写证照编号');
    return;
  }
  if (!createModal.form.issuer.trim()) {
    toastError('请填写发证机关');
    return;
  }
  if (!createModal.form.category.trim()) {
    toastError('请填写证照类别');
    return;
  }
  if (!isValidDate(createModal.form.validUntil.trim())) {
    toastError('请填写正确的有效期（YYYY-MM-DD）');
    return;
  }
  if (dayjs(createModal.form.validUntil).isBefore(dayjs().startOf('day'))) {
    toastError('新登记证照的有效期不能早于今天');
    return;
  }
  createModal.saving = true;
  try {
    await regCoreApi.cert.create(createModal.form);
    toastOk('证照已登记');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 续期 ----------------

const renewModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { validUntil: '' }
});

function openRenew(item: RegCert): void {
  renewModal.id = item.id;
  renewModal.form.validUntil = item.validUntil;
  renewModal.show = true;
}

async function submitRenew(): Promise<void> {
  if (!renewModal.form.validUntil) {
    toastError('请填写新有效期');
    return;
  }
  if (!isValidDate(renewModal.form.validUntil.trim())) {
    toastError('请填写正确的有效期（YYYY-MM-DD）');
    return;
  }
  if (dayjs(renewModal.form.validUntil).isBefore(dayjs().startOf('day'))) {
    toastError('续期有效期不能早于今天');
    return;
  }
  renewModal.saving = true;
  try {
    await regCoreApi.cert.renew(renewModal.id, renewModal.form);
    toastOk('证照已续期');
    renewModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    renewModal.saving = false;
  }
}
</script>

<template>
  <AuditPage title="证照与资质" desc="企业经营资质、体系认证与许可证照台账，临期与过期提醒及续期跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="CERT_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.holder"
          size="small"
          placeholder="持有主体"
          clearable
          :options="HOLDER_OPTIONS"
          style="width: 160px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="名称 / 编号 / 发证机关"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出台账（CSV）</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增证照</NButton>
    </template>

    <NAlert v-if="summary.expiring || summary.expired" type="warning" :bordered="false" class="reminder">
      当前临期证照 {{ summary.expiring }} 项，过期证照 {{ summary.expired }} 项，请及时安排复评、续期或重新申报。
    </NAlert>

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
          :row-key="(r: RegCert) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无证照记录" size="small" />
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
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ CERT_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.no }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>持有主体</label>
            {{ detail.item.holder }}
          </div>
          <div>
            <label>证照类别</label>
            {{ detail.item.category }}
          </div>
          <div>
            <label>发证机关</label>
            {{ detail.item.issuer }}
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>签发日期</label>
            {{ detail.item.issuedAt }}
          </div>
          <div>
            <label>有效期至</label>
            {{ detail.item.validUntil }}
          </div>
          <div>
            <label>当前状态</label>
            {{ CERT_STATUS_MAP[detail.item.status] }}
          </div>
        </div>

        <div class="d-block">
          <label>备注</label>
          <p>{{ detail.item.remark || '-' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增证照 -->
    <NModal v-model:show="createModal.show" preset="card" title="新增证照" :style="{ width: '560px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            证照名称
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.name" size="small" maxlength="60" />
        </div>
        <div class="f-row">
          <label>证照编号</label>
          <NInput v-model:value="createModal.form.no" size="small" />
        </div>
        <div class="f-row">
          <label>持有主体</label>
          <NSelect v-model:value="createModal.form.holder" size="small" :options="HOLDER_OPTIONS" />
        </div>
        <div class="f-row">
          <label>发证机关</label>
          <NInput v-model:value="createModal.form.issuer" size="small" />
        </div>
        <div class="f-row">
          <label>证照类别</label>
          <NInput v-model:value="createModal.form.category" size="small" />
        </div>
        <div class="f-row">
          <label>有效期至</label>
          <NInput v-model:value="createModal.form.validUntil" size="small" placeholder="YYYY-MM-DD" />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="createModal.form.remark" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 续期 -->
    <NModal v-model:show="renewModal.show" preset="card" title="证照续期" :style="{ width: '480px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            新有效期至
            <i>*</i>
          </label>
          <NInput v-model:value="renewModal.form.validUntil" size="small" placeholder="YYYY-MM-DD，须晚于今天" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="renewModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="renewModal.saving" @click="submitRenew">确认续期</NButton>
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
  margin-top: 12px;
}
.reminder {
  margin-top: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
  margin-top: 12px;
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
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
  margin-top: 12px;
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
</style>

<script setup lang="ts">
// 20261225-chenweihua：G2-PBC 被审计单位填报门户。
// 顶部单位切换（≥3 个单位）+ 提交进度概览；卡片 / 列表双视图；在线填写说明、本地选择附件（校验类型/大小）、提交 / 撤回、查看退回原因重提。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { findingReportApi } from '../api/finding-report-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { PBC_STATUS_MAP } from '../demo/ext/finding-report';
import type { PbcRequest, PortalUnit } from '../demo/ext/finding-report';

defineOptions({ name: 'AuditPortalPbc' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const units = ref<PortalUnit[]>([]);
const rows = ref<PbcRequest[]>([]);
const activeUnit = ref('');
const view = ref<'card' | 'list'>('card');

interface PickedFile {
  name: string;
  size: number;
}

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const ACCEPT_EXT = [
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'zip',
  'rar',
  '7z',
  'jpg',
  'jpeg',
  'png',
  'txt'
];

const modal = reactive({
  show: false,
  id: '',
  fillNote: '',
  /** 历史已提交附件数（演示库口径） */
  existingCount: 0,
  /** 本次弹窗新选择的本地文件（仅记录元数据，演示态不上传二进制） */
  files: [] as PickedFile[],
  saving: false
});
const fileInput = ref<HTMLInputElement | null>(null);

const stats = computed(() => {
  const total = rows.value.length;
  const submitted = rows.value.filter(r => r.status === 'SUBMITTED' || r.status === 'CONFIRMED').length;
  const pending = rows.value.filter(r => r.status === 'PENDING' || r.status === 'OVERDUE').length;
  const returned = rows.value.filter(r => r.status === 'RETURNED').length;
  const confirmed = rows.value.filter(r => r.status === 'CONFIRMED').length;
  const rate = total ? Math.round((submitted / total) * 100) : 0;
  return { total, submitted, pending, returned, confirmed, rate };
});

async function load(): Promise<void> {
  if (!activeUnit.value) return;
  loading.value = true;
  err.value = '';
  try {
    rows.value = await findingReportApi.portal.list(activeUnit.value, {});
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

async function loadUnits(): Promise<void> {
  units.value = await findingReportApi.portal.units();
  if (units.value.length && !activeUnit.value) activeUnit.value = units.value[0].name;
}

onMounted(async () => {
  await loadUnits();
  await load();
});

function switchUnit(): void {
  load();
}

function openSubmit(row: PbcRequest): void {
  modal.id = row.id;
  modal.fillNote = row.fillNote;
  modal.existingCount = row.attachCount;
  modal.files = [];
  modal.saving = false;
  modal.show = true;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function onPickFiles(event: Event): void {
  const input = event.target as HTMLInputElement;
  const picked = Array.from(input.files || []);
  input.value = '';
  picked.forEach(file => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ACCEPT_EXT.includes(ext)) {
      toastError(`不支持的文件类型：${file.name}`);
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toastError(`文件超过 20MB 限制：${file.name}`);
      return;
    }
    if (modal.files.some(f => f.name === file.name && f.size === file.size)) return;
    modal.files.push({ name: file.name, size: file.size });
  });
}

function removeFile(index: number): void {
  modal.files.splice(index, 1);
}

async function submit(): Promise<void> {
  if (!modal.fillNote.trim()) {
    toastError('请填写填报说明后再提交');
    return;
  }
  modal.saving = true;
  try {
    await findingReportApi.portal.submit(modal.id, modal.fillNote.trim(), modal.existingCount + modal.files.length);
    toastOk('资料已提交');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function withdraw(row: PbcRequest): Promise<void> {
  try {
    await findingReportApi.portal.withdraw(row.id);
    toastOk('已撤回');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function statusTagType(s: PbcRequest['status']): 'info' | 'warning' | 'success' | 'error' | 'default' {
  if (s === 'CONFIRMED') return 'success';
  if (s === 'SUBMITTED') return 'info';
  if (s === 'RETURNED') return 'warning';
  if (s === 'OVERDUE') return 'error';
  return 'default';
}

const columns = [
  { title: '需求编号', key: 'id', width: 150, render: (row: PbcRequest) => h('span', { class: 'mono' }, row.id) },
  { title: '资料名称', key: 'name', minWidth: 200 },
  { title: '要求提交日', key: 'requiredDate', width: 110 },
  {
    title: '附件',
    key: 'attachCount',
    width: 80,
    render: (row: PbcRequest) => h('span', { class: 'num' }, row.attachCount)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: PbcRequest) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(row.status) }, () => PBC_STATUS_MAP[row.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (row: PbcRequest) =>
      h('div', { class: 'ops' }, [
        row.status !== 'CONFIRMED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openSubmit(row) }, () => '填报')
          : null,
        row.status === 'SUBMITTED'
          ? h(NButton, { text: true, size: 'tiny', onClick: () => withdraw(row) }, () => '撤回')
          : null
      ])
  }
];
</script>

<template>
  <AuditPage
    title="被审计单位 PBC 填报门户"
    desc="按被审计单位身份查看待提交资料、在线填写说明并上传附件、提交或撤回，查看退回原因"
  >
    <template #actions>
      <NButton size="small" @click="router.push('/audit/pbc/list')">审计方需求台账</NButton>
      <NButton size="small" @click="load">刷新</NButton>
    </template>

    <div class="head-row">
      <NSelect
        v-model:value="activeUnit"
        size="small"
        placeholder="选择被审计单位"
        :options="units.map(u => ({ label: `${u.name}（${u.dept} · 对接人 ${u.contact}）`, value: u.name }))"
        style="width: 360px"
        @update:value="switchUnit"
      />
      <div class="view-switch">
        <NButton size="small" :type="view === 'card' ? 'primary' : 'default'" @click="view = 'card'">卡片视图</NButton>
        <NButton size="small" :type="view === 'list' ? 'primary' : 'default'" @click="view = 'list'">列表视图</NButton>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">待办资料总数</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.submitted }}</span>
        <span class="kpi-label">已提交 / 已确认</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.pending }}</span>
        <span class="kpi-label">待提交 / 逾期</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.returned }}</span>
        <span class="kpi-label">被退回</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.rate }}%</span>
        <span class="kpi-label">提交进度</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <!-- 卡片视图 -->
      <div v-if="view === 'card'" class="cards">
        <div v-for="row in rows" :key="row.id" class="pbc-card">
          <div class="card-head">
            <span class="mono">{{ row.id }}</span>
            <NTag size="small" :bordered="false" :type="statusTagType(row.status)">
              {{ PBC_STATUS_MAP[row.status] }}
            </NTag>
          </div>
          <div class="card-name">{{ row.name }}</div>
          <div class="card-meta">
            <span>要求提交：{{ row.requiredDate }}</span>
            <span>附件：{{ row.attachCount }} 份</span>
          </div>
          <div v-if="row.returnReason" class="card-return">退回原因：{{ row.returnReason }}</div>
          <div v-if="row.fillNote" class="card-note">填报说明：{{ row.fillNote }}</div>
          <div class="card-ops">
            <NButton v-if="row.status !== 'CONFIRMED'" size="small" type="primary" @click="openSubmit(row)">
              {{ row.status === 'SUBMITTED' ? '修改并重新提交' : '在线填报' }}
            </NButton>
            <NButton v-if="row.status === 'SUBMITTED'" size="small" @click="withdraw(row)">撤回</NButton>
          </div>
        </div>
        <div v-if="!rows.length && !loading" class="cards-empty">
          <NEmpty description="当前单位暂无资料需求" size="small" />
        </div>
      </div>

      <!-- 列表视图 -->
      <div v-else class="card">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(row: PbcRequest) => row.id"
        >
          <template #empty>
            <NEmpty description="当前单位暂无资料需求" size="small" />
          </template>
        </NDataTable>
      </div>
    </NSpin>

    <!-- 填报弹窗 -->
    <NDrawer v-model:show="modal.show" :width="520" placement="right">
      <NDrawerContent title="在线填报资料" closable>
        <div class="f-row span2">
          <label>填报说明</label>
          <NInput
            v-model:value="modal.fillNote"
            type="textarea"
            size="small"
            :rows="4"
            placeholder="填写资料口径、覆盖范围、口径差异等说明"
          />
        </div>
        <div class="f-row span2">
          <label>附件清单</label>
          <div class="upload-box">
            <div class="upload-line">
              历史附件 {{ modal.existingCount }} 份；本次新选 {{ modal.files.length }} 份，提交后共
              {{ modal.existingCount + modal.files.length }} 份
            </div>
            <input
              ref="fileInput"
              type="file"
              multiple
              class="hidden-file"
              :accept="ACCEPT_EXT.map(e => `.${e}`).join(',')"
              @change="onPickFiles"
            />
            <div class="upload-actions">
              <NButton size="small" @click="fileInput?.click()">选择附件</NButton>
              <span class="upload-hint">支持 PDF / Office / 压缩包 / 图片，单个不超过 20MB</span>
            </div>
            <ul v-if="modal.files.length" class="file-list">
              <li v-for="(f, idx) in modal.files" :key="`${f.name}-${f.size}-${idx}`" class="file-item">
                <span class="file-name" :title="f.name">{{ f.name }}</span>
                <span class="file-size">{{ formatFileSize(f.size) }}</span>
                <NButton size="tiny" text type="error" @click="removeFile(idx)">移除</NButton>
              </li>
            </ul>
            <div v-else class="upload-empty">暂未选择新附件（历史附件以审计方台账为准）</div>
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" :disabled="modal.saving" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">提交资料</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.head-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.view-switch {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 16px;
}
.pbc-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.card-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
}
.card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.card-return {
  padding: 8px 12px;
  border: 1px solid var(--pv-warning);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text-2);
}
.card-note {
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.card-ops {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.cards-empty {
  grid-column: 1 / -1;
  display: flex;
  justify-content: center;
  padding: 24px 0;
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
.upload-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hidden-file {
  display: none;
}
.upload-line {
  font-size: 12px;
  color: var(--pv-text-2);
}
.upload-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.upload-hint {
  font-size: 11px;
  color: var(--pv-muted);
}
.upload-empty {
  font-size: 12px;
  color: var(--pv-muted);
  padding: 8px 10px;
  border: 1px dashed var(--pv-border);
  border-radius: var(--pv-radius-sm);
}
.file-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.file-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
}
.file-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--pv-text);
}
.file-size {
  flex: 0 0 auto;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

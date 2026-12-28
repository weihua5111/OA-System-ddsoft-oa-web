<script setup lang="ts">
// 20261225-chenweihua：G2-PBC 被审计单位填报门户。
// 顶部单位切换（≥3 个单位）+ 提交进度概览；卡片 / 列表双视图；在线填写说明、本地选择附件（校验类型/大小）、提交 / 撤回、查看退回原因重提。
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
import { PBC_STATUS_MAP } from '../demo/ext/finding-report';
import type { PbcRequest, PortalUnit } from '../demo/ext/finding-report';
import GapAReadonlyBadge from '../components/gap/GapAReadonlyBadge.vue';
import { c05Advice, downloadCsv, fileStamp } from '../demo/ext/depth-C05';

defineOptions({ name: 'AuditPortalPbc' });

const aiAdvice = c05Advice('portal/pbc');
const router = useRouter();
const loading = ref(false);
const exporting = ref(false);
const err = ref('');
const units = ref<PortalUnit[]>([]);
const rows = ref<PbcRequest[]>([]);
const activeUnit = ref('');
const view = ref<'card' | 'list'>('card');

// 详情抽屉（含处理轨迹与快捷操作）
const detail = reactive({ show: false, item: null as PbcRequest | null });

async function openDetail(row: PbcRequest): Promise<void> {
  detail.item = null;
  detail.show = true;
  try {
    detail.item = await findingReportApi.pbc.get(row.id);
  } catch (e) {
    toastError(e);
  }
}

async function refreshDetail(id: string): Promise<void> {
  try {
    detail.item = await findingReportApi.pbc.get(id);
  } catch (e) {
    toastError(e);
  }
}

async function exportCsv(): Promise<void> {
  if (!rows.value.length) {
    toastError('当前单位暂无可导出的资料需求');
    return;
  }
  exporting.value = true;
  try {
    downloadCsv(
      `PBC填报清单-${activeUnit.value}-${fileStamp()}.csv`,
      [
        '需求编号',
        '资料名称',
        '需求部门',
        '对接人',
        '要求提交日',
        '实际提交日',
        '状态',
        '附件数',
        '填报说明',
        '退回原因'
      ],
      rows.value.map(r => [
        r.id,
        r.name,
        r.dept,
        r.contact,
        r.requiredDate,
        r.actualDate || '',
        PBC_STATUS_MAP[r.status],
        r.attachCount,
        r.fillNote,
        r.returnReason
      ])
    );
    toastOk(`已导出当前单位 ${rows.value.length} 条资料需求（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  } finally {
    exporting.value = false;
  }
}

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
    await findingReportApi.pbc
      .appendLog(modal.id, `被审计单位提交填报说明，附件 ${modal.existingCount + modal.files.length} 份`)
      .catch(() => undefined);
    toastOk('资料已提交，等待审计方确认接收');
    modal.show = false;
    await load();
    if (detail.item?.id === modal.id) await refreshDetail(modal.id);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function withdraw(row: PbcRequest): Promise<void> {
  try {
    await findingReportApi.portal.withdraw(row.id);
    await findingReportApi.pbc.appendLog(row.id, '被审计单位撤回填报，恢复为待提交').catch(() => undefined);
    toastOk('已撤回，可修改后重新提交');
    await load();
    if (detail.item?.id === row.id) await refreshDetail(row.id);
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
    width: 220,
    fixed: 'right' as const,
    render: (row: PbcRequest) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(row) }, () => '详情'),
        row.status !== 'CONFIRMED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openSubmit(row) }, () => '填报')
          : null,
        row.status === 'SUBMITTED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => withdraw(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'tiny' }, () => '撤回'),
                default: () => '撤回后资料恢复为待提交状态，可修改后重新提交，确认撤回？'
              }
            )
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
    <AiAdvice v-if="aiAdvice" :advice="aiAdvice" page-key="portal/pbc" />
    <!-- 20261227 L2-A：被审计单位填报门户，资料需求由审计方台账发起，本页不做新增/编辑/删除假表单 -->
    <GapAReadonlyBadge
      block
      label="单位填报门户"
      reason="本页为被审计单位 PBC 资料填报门户，仅支持查看资料需求、在线填报、上传附件与撤回（撤回已有二次确认）；资料需求的新增、编辑、删除由审计方在「审计方需求台账」统一办理，本门户不提供新增入口，避免越权造数。"
    />
    <template #actions>
      <NButton size="small" @click="router.push('/audit/pbc/list')">审计方需求台账</NButton>
      <NButton size="small" :loading="exporting" @click="exportCsv">导出本单位清单</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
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

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" text @click="load">重试</NButton>
    </div>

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
          <button type="button" class="card-name link-name" @click="openDetail(row)">{{ row.name }}</button>
          <div class="card-meta">
            <span>要求提交：{{ row.requiredDate }}</span>
            <span>附件：{{ row.attachCount }} 份</span>
          </div>
          <div v-if="row.returnReason" class="card-return">退回原因：{{ row.returnReason }}</div>
          <div v-if="row.fillNote" class="card-note">填报说明：{{ row.fillNote }}</div>
          <div class="card-ops">
            <NButton size="small" @click="openDetail(row)">详情</NButton>
            <NButton v-if="row.status !== 'CONFIRMED'" size="small" type="primary" @click="openSubmit(row)">
              {{ row.status === 'SUBMITTED' ? '修改并重新提交' : '在线填报' }}
            </NButton>
            <NPopconfirm v-if="row.status === 'SUBMITTED'" @positive-click="withdraw(row)">
              <template #trigger>
                <NButton size="small">撤回</NButton>
              </template>
              撤回后资料恢复为待提交状态，可修改后重新提交，确认撤回？
            </NPopconfirm>
          </div>
        </div>
        <div v-if="!rows.length && !loading" class="cards-empty">
          <NEmpty description="当前单位暂无资料需求" size="small">
            <template #extra>
              <NButton size="small" @click="load">刷新列表</NButton>
              <NButton size="small" type="primary" @click="router.push('/audit/pbc/list')">前往审计方台账</NButton>
            </template>
          </NEmpty>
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
            <NEmpty description="当前单位暂无资料需求" size="small">
              <template #extra>
                <NButton size="small" @click="load">刷新列表</NButton>
              </template>
            </NEmpty>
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

    <!-- 资料详情与轨迹 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ PBC_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.id }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>所属项目</label>
            {{ detail.item.projectName }}
          </div>
          <div>
            <label>需求部门</label>
            {{ detail.item.dept }}
          </div>
          <div>
            <label>对接人</label>
            {{ detail.item.contact }}
          </div>
          <div>
            <label>要求提交日</label>
            {{ detail.item.requiredDate }}
          </div>
          <div>
            <label>实际提交日</label>
            {{ detail.item.actualDate || '-' }}
          </div>
          <div>
            <label>附件数量</label>
            {{ detail.item.attachCount }} 份
          </div>
        </div>
        <div v-if="detail.item.returnReason" class="d-block">
          <label>退回原因</label>
          <p class="return-text">{{ detail.item.returnReason }}</p>
        </div>
        <div v-if="detail.item.fillNote" class="d-block">
          <label>填报说明</label>
          <p>{{ detail.item.fillNote }}</p>
        </div>
        <div class="d-block">
          <label>处理轨迹</label>
          <ul v-if="detail.item.timeline?.length" class="trail">
            <li v-for="(t, i) in detail.item.timeline" :key="i">
              <span class="trail-time">{{ t.time }}</span>
              <span class="trail-actor">{{ t.actor }}</span>
              <span class="trail-action">{{ t.action }}</span>
            </li>
          </ul>
          <p v-else class="muted-line">暂无处理轨迹，提交 / 撤回后自动留痕。</p>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton v-if="detail.item.status === 'SUBMITTED'" size="small" @click="withdraw(detail.item)">
              撤回
            </NButton>
            <NButton
              v-if="detail.item.status !== 'CONFIRMED'"
              size="small"
              type="primary"
              @click="openSubmit(detail.item)"
            >
              {{ detail.item.status === 'SUBMITTED' ? '修改并重新提交' : '在线填报' }}
            </NButton>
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
  flex-wrap: wrap;
}
.link-name {
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
  text-align: left;
  cursor: pointer;
}
.link-name:hover {
  color: var(--pv-primary);
  text-decoration: underline;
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
.return-text {
  color: var(--pv-warning);
}
.trail {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.trail li {
  display: grid;
  grid-template-columns: 132px 88px 1fr;
  gap: 8px;
  font-size: 12px;
  line-height: 1.5;
  padding-left: 10px;
  border-left: 1px solid var(--pv-border);
}
.trail-time {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.trail-actor {
  color: var(--pv-text-2);
}
.trail-action {
  color: var(--pv-text);
}
.muted-line {
  margin: 0;
  color: var(--pv-muted);
  font-size: 12px;
}
</style>

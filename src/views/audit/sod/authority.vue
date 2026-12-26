<script setup lang="ts">
// 20261225-chenweihua：授权矩阵（FE-W01-06）。版本选择 + 事项×金额区间×组织层级×审批岗位×会签×审批天数矩阵；矩阵版本与条目的新增/编辑/删除。
// 数据流：/audit/v1/authority/**；演示态走本地内存库。
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import { processSodApi } from '../api/process-sod-api';
import { errText, toastError, toastOk } from '../feedback';
import type {
  AuthorityItem,
  AuthorityItemCmd,
  AuthorityMatrix,
  AuthorityMatrixCmd,
  AuthorityMatrixDetail
} from '../types/process-sod';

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
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'ACTIVE', label: '生效' },
  { value: 'ARCHIVED', label: '归档' }
];
const STATUS_MAP: Record<string, string> = Object.fromEntries(STATUS_OPTIONS.map(o => [o.value, o.label]));

const loading = ref(false);
const err = ref('');
const matrices = ref<AuthorityMatrix[]>([]);
const currentId = ref('');
const detail = ref<AuthorityMatrixDetail | null>(null);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await processSodApi.authority.matrixPage({ pageNum: 1, pageSize: 50 });
    matrices.value = page.rows || [];
    if (!currentId.value && matrices.value.length) currentId.value = matrices.value[0].id;
    if (currentId.value) await loadDetail(currentId.value);
  } catch (e) {
    err.value = errText(e);
    matrices.value = [];
  } finally {
    loading.value = false;
  }
}

async function loadDetail(id: string): Promise<void> {
  try {
    detail.value = await processSodApi.authority.matrixDetail(id);
  } catch (e) {
    err.value = errText(e);
    detail.value = null;
  }
}

onMounted(load);

function selectMatrix(m: AuthorityMatrix): void {
  currentId.value = m.id;
  loadDetail(m.id);
}

function fmtAmount(v: number | null | undefined): string {
  if (v === null || v === undefined) return '';
  if (v === 0) return '0';
  if (v >= 10000) return `${Math.round(v / 10000)} 万`;
  return `${v} 元`;
}

function amountRange(it: AuthorityItem): string {
  const min = fmtAmount(it.amountMin);
  const max = it.amountMax === null || it.amountMax === undefined ? '以上' : fmtAmount(it.amountMax);
  return `${min} – ${max}`;
}

// ---------------- 矩阵版本 ----------------

const matrixModal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    code: '',
    name: '',
    versionNo: 1,
    effectiveDate: '',
    approvalLevel: '',
    status: 'DRAFT',
    ownerName: '',
    remark: ''
  }
});

function openCreateMatrix(): void {
  matrixModal.mode = 'create';
  matrixModal.id = '';
  matrixModal.form = {
    code: '',
    name: '',
    versionNo: 1,
    effectiveDate: '',
    approvalLevel: '',
    status: 'DRAFT',
    ownerName: '',
    remark: ''
  };
  matrixModal.show = true;
}

function openEditMatrix(m: AuthorityMatrix): void {
  matrixModal.mode = 'edit';
  matrixModal.id = m.id;
  matrixModal.form = {
    code: m.code,
    name: m.name,
    versionNo: m.versionNo,
    effectiveDate: m.effectiveDate || '',
    approvalLevel: m.approvalLevel || '',
    status: m.status,
    ownerName: m.ownerName || '',
    remark: m.remark || ''
  };
  matrixModal.show = true;
}

async function submitMatrix(): Promise<void> {
  const f = matrixModal.form;
  if (!f.name.trim()) {
    toastError('请填写矩阵名称');
    return;
  }
  if (f.effectiveDate && !dayjs(f.effectiveDate, 'YYYY-MM-DD', true).isValid()) {
    toastError('生效日格式不正确，请通过日期选择器选择');
    return;
  }
  const cmd: AuthorityMatrixCmd = {
    code: f.code.trim(),
    name: f.name.trim(),
    versionNo: Number(f.versionNo) || 1,
    effectiveDate: f.effectiveDate || null,
    approvalLevel: f.approvalLevel.trim() || null,
    status: f.status,
    ownerName: f.ownerName.trim() || null,
    remark: f.remark.trim() || null
  };
  matrixModal.saving = true;
  try {
    if (matrixModal.mode === 'create') {
      await processSodApi.authority.createMatrix(cmd);
      toastOk('矩阵版本已创建');
    } else {
      await processSodApi.authority.updateMatrix(matrixModal.id, cmd);
      toastOk('矩阵版本已保存');
    }
    matrixModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    matrixModal.saving = false;
  }
}

async function removeMatrix(m: AuthorityMatrix): Promise<void> {
  try {
    await processSodApi.authority.removeMatrix(m.id);
    toastOk('已删除矩阵');
    if (currentId.value === m.id) {
      currentId.value = '';
      detail.value = null;
    }
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 矩阵条目 ----------------

const itemModal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    itemName: '',
    amountMin: 0 as number | null,
    amountMax: null as number | null,
    orgLevel: '',
    approvalPost: '',
    countersign: false,
    countersignPost: '',
    approvalDays: 2,
    sort: 1,
    remark: ''
  }
});

function openCreateItem(): void {
  if (!currentId.value) return;
  itemModal.mode = 'create';
  itemModal.id = '';
  itemModal.form = {
    itemName: '',
    amountMin: 0,
    amountMax: null,
    orgLevel: '',
    approvalPost: '',
    countersign: false,
    countersignPost: '',
    approvalDays: 2,
    sort: (detail.value?.items.length || 0) + 1,
    remark: ''
  };
  itemModal.show = true;
}

function openEditItem(it: AuthorityItem): void {
  itemModal.mode = 'edit';
  itemModal.id = it.id;
  itemModal.form = {
    itemName: it.itemName,
    amountMin: it.amountMin,
    amountMax: it.amountMax,
    orgLevel: it.orgLevel,
    approvalPost: it.approvalPost,
    countersign: Number(it.countersign) === 1,
    countersignPost: it.countersignPost || '',
    approvalDays: it.approvalDays,
    sort: it.sort,
    remark: it.remark || ''
  };
  itemModal.show = true;
}

async function submitItem(): Promise<void> {
  if (!currentId.value) return;
  const f = itemModal.form;
  if (!f.itemName.trim()) {
    toastError('请填写事项名称');
    return;
  }
  if (!f.orgLevel.trim()) {
    toastError('请填写组织层级（部门级 / 公司级 / 集团级）');
    return;
  }
  if (!f.approvalPost.trim()) {
    toastError('请填写审批岗位');
    return;
  }
  if (f.amountMin !== null && f.amountMax !== null && f.amountMax < f.amountMin) {
    toastError('金额上限不能小于金额下限');
    return;
  }
  if (f.countersign && !f.countersignPost.trim()) {
    toastError('已启用会签，请填写会签岗位');
    return;
  }
  const cmd: AuthorityItemCmd = {
    id: itemModal.id || null,
    itemName: f.itemName.trim(),
    amountMin: f.amountMin,
    amountMax: f.amountMax,
    orgLevel: f.orgLevel.trim(),
    approvalPost: f.approvalPost.trim(),
    countersign: f.countersign ? 1 : 0,
    countersignPost: f.countersignPost.trim() || null,
    approvalDays: Number(f.approvalDays) || 1,
    sort: Number(f.sort) || 1,
    remark: f.remark.trim() || null
  };
  itemModal.saving = true;
  try {
    await processSodApi.authority.saveItem(currentId.value, cmd);
    toastOk('条目已保存');
    itemModal.show = false;
    await loadDetail(currentId.value);
  } catch (e) {
    toastError(e);
  } finally {
    itemModal.saving = false;
  }
}

async function removeItem(it: AuthorityItem): Promise<void> {
  try {
    await processSodApi.authority.removeItem(it.id);
    toastOk('已删除条目');
    if (currentId.value) await loadDetail(currentId.value);
  } catch (e) {
    toastError(e);
  }
}

const currentMatrix = computed(() => matrices.value.find(m => m.id === currentId.value) || null);

/** 导出当前矩阵条目 CSV（含金额区间、审批岗位、会签与时限） */
function exportCurrentItems(): void {
  const items = detail.value?.items || [];
  if (!items.length) {
    toastError('当前矩阵暂无条目可导出');
    return;
  }
  const header = [
    '事项',
    '金额下限(元)',
    '金额上限(元)',
    '组织层级',
    '审批岗位',
    '是否会签',
    '会签岗位',
    '审批天数',
    '排序',
    '备注'
  ];
  const lines = items.map(it =>
    [
      it.itemName,
      it.amountMin ?? '',
      it.amountMax ?? '',
      it.orgLevel,
      it.approvalPost,
      Number(it.countersign) === 1 ? '是' : '否',
      it.countersignPost || '',
      it.approvalDays,
      it.sort,
      it.remark || ''
    ]
      .map(csvCell)
      .join(',')
  );
  const name = currentMatrix.value?.name || currentId.value || '授权矩阵';
  downloadBlob(
    `授权矩阵条目-${name}-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
    `\uFEFF${header.join(',')}\n${lines.join('\n')}`,
    'text/csv;charset=utf-8'
  );
  toastOk(`已导出 ${items.length} 条授权条目（CSV）`);
}

const itemColumns = [
  { title: '事项', key: 'itemName', width: 150 },
  { title: '金额区间', key: 'amountRange', width: 150, render: (it: AuthorityItem) => amountRange(it) },
  { title: '组织层级', key: 'orgLevel', width: 100 },
  { title: '审批岗位', key: 'approvalPost', width: 130 },
  {
    title: '会签',
    key: 'countersign',
    width: 80,
    render: (it: AuthorityItem) => (Number(it.countersign) === 1 ? '是' : '否')
  },
  { title: '会签岗位', key: 'countersignPost', width: 120, render: (it: AuthorityItem) => it.countersignPost || '-' },
  { title: '审批天数', key: 'approvalDays', width: 90, render: (it: AuthorityItem) => `${it.approvalDays} 天` },
  {
    title: '操作',
    key: 'ops',
    width: 140,
    render: (it: AuthorityItem) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEditItem(it) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeItem(it) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除条目「${it.itemName}」？`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="授权矩阵" desc="事项 × 金额区间 × 组织层级 × 审批岗位 × 会签 × 审批时限；按版本维护分级授权规则">
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!currentId" @click="exportCurrentItems">导出当前矩阵（CSV）</NButton>
      <NButton size="small" type="primary" @click="openCreateMatrix">新增矩阵版本</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="matrix-list">
      <div
        v-for="m in matrices"
        :key="m.id"
        class="matrix-card"
        :class="{ active: m.id === currentId }"
        @click="selectMatrix(m)"
      >
        <div class="matrix-head">
          <span class="mono">{{ m.code }}</span>
          <span class="matrix-head-right">
            <NTag size="tiny" :bordered="false" :type="m.status === 'ACTIVE' ? 'success' : 'default'">
              {{ STATUS_MAP[m.status] || m.status }}
            </NTag>
            <span class="matrix-ops" @click.stop>
              <NButton text type="primary" size="tiny" @click="openEditMatrix(m)">编辑</NButton>
              <NPopconfirm @positive-click="removeMatrix(m)">
                <template #trigger><NButton text type="error" size="tiny">删除</NButton></template>
                确认删除矩阵「{{ m.name }}」及其全部条目？
              </NPopconfirm>
            </span>
          </span>
        </div>
        <div class="matrix-name">{{ m.name }}</div>
        <div class="matrix-meta">
          <span>v{{ m.versionNo }}</span>
          <span>{{ m.effectiveDate || '-' }}</span>
          <span>{{ m.ownerName || '-' }}</span>
        </div>
        <div class="matrix-level">{{ m.approvalLevel || '-' }}</div>
      </div>
      <div v-if="!matrices.length" class="empty-card">
        <NEmpty description="暂无授权矩阵" size="small" />
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">
          <template v-if="currentMatrix">
            {{ currentMatrix.name }} · {{ currentMatrix.approvalLevel || '分级授权' }}
          </template>
          <template v-else>矩阵条目</template>
        </div>
        <NButton :disabled="!currentId" size="small" type="primary" @click="openCreateItem">新增条目</NButton>
      </div>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="itemColumns"
          :data="detail?.items || []"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="960"
          :row-key="(r: AuthorityItem) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无条目，点击「新增条目」配置分级授权" size="small" />
          </template>
        </NDataTable>
      </NSpin>
    </div>

    <!-- 矩阵版本 -->
    <NModal
      v-model:show="matrixModal.show"
      preset="card"
      :title="matrixModal.mode === 'create' ? '新增矩阵版本' : '编辑矩阵版本'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>矩阵编码</label>
          <NInput v-model:value="matrixModal.form.code" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>
            矩阵名称
            <i>*</i>
          </label>
          <NInput v-model:value="matrixModal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>版本号</label>
          <NInputNumber v-model:value="matrixModal.form.versionNo" :min="1" size="small" />
        </div>
        <div class="f-row">
          <label>生效日</label>
          <NDatePicker
            v-model:formatted-value="matrixModal.form.effectiveDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            clearable
            style="width: 100%"
            placeholder="选择生效日期"
          />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="matrixModal.form.ownerName" size="small" placeholder="部门-姓名" />
        </div>
        <div class="f-row">
          <label>状态</label>
          <NSelect v-model:value="matrixModal.form.status" size="small" :options="STATUS_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>审批层级</label>
          <NInput
            v-model:value="matrixModal.form.approvalLevel"
            size="small"
            placeholder="部门负责人→财务经理→财务总监→总经理"
          />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="matrixModal.form.remark" size="small" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="matrixModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="matrixModal.saving" @click="submitMatrix">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 条目 -->
    <NModal
      v-model:show="itemModal.show"
      preset="card"
      :title="itemModal.mode === 'create' ? '新增授权条目' : '编辑授权条目'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            事项名称
            <i>*</i>
          </label>
          <NInput v-model:value="itemModal.form.itemName" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>金额下限（元）</label>
          <NInputNumber v-model:value="itemModal.form.amountMin" :min="0" size="small" />
        </div>
        <div class="f-row">
          <label>金额上限（元）</label>
          <NInputNumber v-model:value="itemModal.form.amountMax" :min="0" size="small" placeholder="留空表示以上" />
        </div>
        <div class="f-row">
          <label>组织层级</label>
          <NInput v-model:value="itemModal.form.orgLevel" size="small" placeholder="部门级 / 公司级 / 集团级" />
        </div>
        <div class="f-row">
          <label>审批岗位</label>
          <NInput v-model:value="itemModal.form.approvalPost" size="small" />
        </div>
        <div class="f-row">
          <label>是否会签</label>
          <NSwitch v-model:value="itemModal.form.countersign" size="small" />
        </div>
        <div class="f-row">
          <label>会签岗位</label>
          <NInput v-model:value="itemModal.form.countersignPost" size="small" :disabled="!itemModal.form.countersign" />
        </div>
        <div class="f-row">
          <label>审批天数</label>
          <NInputNumber v-model:value="itemModal.form.approvalDays" :min="1" size="small" />
        </div>
        <div class="f-row">
          <label>排序</label>
          <NInputNumber v-model:value="itemModal.form.sort" :min="1" size="small" />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="itemModal.form.remark" size="small" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="itemModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="itemModal.saving" @click="submitItem">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.matrix-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
}
.matrix-card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  cursor: pointer;
}
.matrix-card:hover {
  border-color: var(--pv-primary);
}
.matrix-card.active {
  border-color: var(--pv-primary);
  background: var(--pv-fill);
}
.matrix-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.matrix-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
}
.matrix-ops {
  display: inline-flex;
  gap: 4px;
}
.matrix-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 8px;
}
.matrix-meta {
  display: flex;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
  margin-bottom: 8px;
}
.matrix-level {
  font-size: 12px;
  color: var(--pv-text-2);
}
.empty-card {
  min-width: 0;
  padding: 24px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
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
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>

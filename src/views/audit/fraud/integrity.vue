<script setup lang="ts">
// 20261225-chenweihua：FE-W07-10 廉洁承诺签署。
// 承诺书版本列表 + 我的待签/已签清单；签署弹窗填写签名与方式，签署记录保留时间与方式。
// 数据出口：fraudIntegrityApi.commitment。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import PanelCard from '../components/PanelCard.vue';
import { fraudIntegrityApi } from '../api/fraud-integrity-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { downloadCsv, fileStamp } from '../demo/ext/depth-C07';
import type { CommitmentSign, CommitmentVersion } from '../demo/ext/fraud-integrity';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function dateToStr(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function parseDate(s?: string): number | null {
  if (!s) return null;
  const t = new Date(`${s}T00:00:00`).getTime();
  return Number.isNaN(t) ? null : t;
}

defineOptions({ name: 'FraudIntegrity' });

const loading = ref(false);
const err = ref('');
const versions = ref<CommitmentVersion[]>([]);
const signs = ref<CommitmentSign[]>([]);

const modal = reactive({
  show: false,
  saving: false,
  form: { versionId: '', signature: '', method: '电子签名' }
});

function signOf(versionId: string): CommitmentSign | undefined {
  return signs.value.find(s => s.versionId === versionId);
}

function versionState(v: CommitmentVersion): { label: string; type: 'success' | 'warning' | 'default' } {
  const s = signOf(v.id);
  if (s && s.status === 'SIGNED') return { label: '已签署', type: 'success' };
  if (s) return { label: '待签署', type: 'warning' };
  return { label: '未签署', type: 'default' };
}

const pendingVersions = computed(() =>
  versions.value.filter(v => {
    const s = signOf(v.id);
    return !s || s.status === 'PENDING';
  })
);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [v, s] = await Promise.all([fraudIntegrityApi.commitment.versions(), fraudIntegrityApi.commitment.mySigns()]);
    versions.value = v || [];
    signs.value = s || [];
  } catch (e) {
    err.value = errText(e);
    versions.value = [];
    signs.value = [];
  } finally {
    loading.value = false;
  }
}

function openSign(v: CommitmentVersion): void {
  modal.form = { versionId: v.id, signature: '', method: '电子签名' };
  modal.show = true;
}

async function submitSign(): Promise<void> {
  if (!modal.form.versionId) {
    toastError('请选择承诺书版本');
    return;
  }
  if (!modal.form.signature.trim()) {
    toastError('请填写签名');
    return;
  }
  modal.saving = true;
  try {
    await fraudIntegrityApi.commitment.sign({
      versionId: modal.form.versionId,
      signature: modal.form.signature,
      method: modal.form.method
    });
    toastOk('承诺书已签署');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

onMounted(load);

// ---------------- C07：承诺书版本维护 / 签署撤销 / 导出 ----------------

const versionModal = reactive({
  show: false,
  saving: false,
  editingId: null as string | null,
  form: { title: '', publishDate: dateToStr(Date.now()), content: '', required: true, publishTs: Date.now() }
});

function openVersionCreate(): void {
  versionModal.editingId = null;
  versionModal.form = {
    title: '',
    publishDate: dateToStr(Date.now()),
    content: '',
    required: true,
    publishTs: Date.now()
  };
  versionModal.show = true;
}

function openVersionEdit(v: CommitmentVersion): void {
  versionModal.editingId = v.id;
  versionModal.form = {
    title: v.title,
    publishDate: v.publishDate,
    content: v.content,
    required: v.required,
    publishTs: parseDate(v.publishDate) ?? Date.now()
  };
  versionModal.show = true;
}

async function submitVersion(): Promise<void> {
  if (!versionModal.form.title.trim()) {
    toastError('请填写承诺书标题');
    return;
  }
  if (!versionModal.form.publishDate) {
    toastError('请选择发布日期');
    return;
  }
  versionModal.saving = true;
  try {
    const cmd = {
      title: versionModal.form.title,
      publishDate: versionModal.form.publishDate,
      content: versionModal.form.content,
      required: Boolean(versionModal.form.required)
    };
    if (versionModal.editingId) {
      await fraudIntegrityApi.commitment.versionUpdate(versionModal.editingId, cmd);
      toastOk('承诺书版本已更新');
    } else {
      await fraudIntegrityApi.commitment.versionCreate(cmd);
      toastOk('承诺书版本已发布（演示内存态）');
    }
    versionModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    versionModal.saving = false;
  }
}

async function removeVersion(v: CommitmentVersion): Promise<void> {
  try {
    await fraudIntegrityApi.commitment.versionRemove(v.id);
    toastOk('承诺书版本已删除（演示内存态，刷新后复位）');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function removeSign(s: CommitmentSign): Promise<void> {
  try {
    await fraudIntegrityApi.commitment.signRemove(s.id);
    toastOk('签署记录已撤销，对应版本恢复待签状态');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportSigns(): Promise<void> {
  if (!signs.value.length) {
    toastError('暂无签署记录可导出');
    return;
  }
  downloadCsv(
    `廉洁承诺签署台账_${fileStamp()}.csv`,
    ['版本编号', '承诺书标题', '签署人', '签署时间', '签署方式', '签名', '状态'],
    signs.value.map(s => [
      s.version,
      versions.value.find(v => v.id === s.versionId)?.title || '—',
      s.applicant,
      s.signDate || '待签署',
      s.method,
      s.signature,
      s.status === 'SIGNED' ? '已签署' : '待签署'
    ])
  );
  toastOk(`已导出 ${signs.value.length} 条签署记录（CSV）`);
}

// ---------------- 承诺书版本表格列 ----------------

const versionColumns: DataTableColumns<CommitmentVersion> = [
  {
    title: '版本编号',
    key: 'code',
    width: 110,
    render: (v: CommitmentVersion) => h('span', { class: 'mono' }, v.code)
  },
  {
    title: '承诺书标题',
    key: 'title',
    render: (v: CommitmentVersion) =>
      h('div', {}, [h('div', { class: 'cell-main' }, v.title), h('div', { class: 'cell-sub' }, v.content)])
  },
  {
    title: '发布日期',
    key: 'publishDate',
    width: 110,
    render: (v: CommitmentVersion) => h('span', { class: 'num' }, v.publishDate)
  },
  {
    title: '适用要求',
    key: 'required',
    width: 100,
    render: (v: CommitmentVersion) =>
      h(NTag, { size: 'tiny', bordered: false, type: v.required ? 'warning' : 'default' }, () =>
        v.required ? '必填' : '可选'
      )
  },
  {
    title: '签署状态',
    key: 'state',
    width: 100,
    render: (v: CommitmentVersion) =>
      h(NTag, { size: 'tiny', bordered: false, type: versionState(v).type }, () => versionState(v).label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 250,
    fixed: 'right',
    render: (v: CommitmentVersion) =>
      h('div', { class: 'ops' }, [
        versionState(v).label !== '已签署'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openSign(v) }, () => '去签署')
          : h('span', { class: 'muted' }, '已签署'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openVersionEdit(v) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeVersion(v) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除版本「${v.code}」？已有签署记录的版本受保护不可删除。`
          }
        )
      ])
  }
];

// ---------------- 我的签署记录表格列 ----------------

const signColumns: DataTableColumns<CommitmentSign> = [
  {
    title: '版本编号',
    key: 'version',
    width: 120,
    render: (s: CommitmentSign) => h('span', { class: 'mono' }, s.version)
  },
  {
    title: '承诺书标题',
    key: 'title',
    render: (s: CommitmentSign) => versions.value.find(v => v.id === s.versionId)?.title || '—'
  },
  {
    title: '签署时间',
    key: 'signDate',
    width: 150,
    render: (s: CommitmentSign) => h('span', { class: 'num' }, s.signDate || '待签署')
  },
  { title: '签署方式', key: 'method', width: 110, render: (s: CommitmentSign) => s.method || '—' },
  { title: '签名', key: 'signature', width: 120, render: (s: CommitmentSign) => s.signature || '—' },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (s: CommitmentSign) =>
      h(NTag, { size: 'tiny', bordered: false, type: s.status === 'SIGNED' ? 'success' : 'warning' }, () =>
        s.status === 'SIGNED' ? '已签署' : '待签署'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 100,
    fixed: 'right',
    render: (s: CommitmentSign) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => removeSign(s) },
        {
          trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '撤销记录'),
          default: () => `确认撤销「${s.applicant}」对 ${s.version} 的签署记录？撤销后该版本恢复待签。`
        }
      )
  }
];
</script>

<template>
  <AuditPage title="廉洁承诺签署" desc="员工与领导干部按岗位要求签署廉洁从业、采购专项等承诺书，签署记录留痕可追溯">
    <PageAiAdvice page-key="fraud/integrity" />
    <template #actions>
      <NButton size="small" @click="exportSigns">导出签署台账 CSV</NButton>
      <NButton size="small" type="primary" @click="openVersionCreate">新增承诺书版本</NButton>
    </template>
    <NSpin :show="loading">
      <PanelCard title="承诺书版本" extra="版本发布、编辑与归档保护">
        <NDataTable
          class="dt"
          :columns="versionColumns"
          :data="versions"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无承诺书版本" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openVersionCreate">新增承诺书版本</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </PanelCard>

      <PanelCard title="我的签署记录" extra="撤销签署将恢复待签状态">
        <NDataTable
          class="dt"
          :columns="signColumns"
          :data="signs"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无签署记录，可在上方版本列表发起签署" size="small" />
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>

    <!-- 签署弹窗 -->
    <NModal v-model:show="modal.show" preset="card" title="签署廉洁承诺书" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>承诺书版本</label>
          <NSelect
            v-model:value="modal.form.versionId"
            size="small"
            :options="pendingVersions.map(v => ({ label: `${v.code} · ${v.title}`, value: v.id }))"
          />
        </div>
        <div class="f-row">
          <label>
            签署方式
            <i>*</i>
          </label>
          <NSelect
            v-model:value="modal.form.method"
            size="small"
            :options="['电子签名', '纸质签署'].map(m => ({ label: m, value: m }))"
          />
        </div>
        <div class="f-row">
          <label>
            签名
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.signature" size="small" placeholder="输入本人姓名作为签名" maxlength="30" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitSign">确认签署</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增 / 编辑承诺书版本 -->
    <NModal
      v-model:show="versionModal.show"
      preset="card"
      :title="versionModal.editingId ? '编辑承诺书版本' : '新增承诺书版本'"
      style="width: 680px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            <i>*</i>
            标题
          </label>
          <NInput
            v-model:value="versionModal.form.title"
            size="small"
            maxlength="80"
            placeholder="如：2026 年度廉洁从业承诺书"
          />
        </div>
        <div class="f-row">
          <label>
            <i>*</i>
            发布日期
          </label>
          <NDatePicker
            v-model:value="versionModal.form.publishTs"
            type="date"
            size="small"
            style="width: 100%"
            @update:value="(v: number | null) => (versionModal.form.publishDate = v ? dateToStr(v) : '')"
          />
        </div>
        <div class="f-row">
          <label>是否必填</label>
          <NSwitch v-model:value="versionModal.form.required" size="small" />
        </div>
        <div class="f-row span2">
          <label>承诺正文</label>
          <NInput
            v-model:value="versionModal.form.content"
            type="textarea"
            size="small"
            :rows="6"
            maxlength="2000"
            placeholder="承诺事项、回避要求、违约责任等正文"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="versionModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="versionModal.saving" @click="submitVersion">保存版本</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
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
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.cell-main) {
  color: var(--pv-text);
}
.dt :deep(.cell-sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  max-width: 420px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.muted) {
  font-size: 11px;
  color: var(--pv-muted);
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

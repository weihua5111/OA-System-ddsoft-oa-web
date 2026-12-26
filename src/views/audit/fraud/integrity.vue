<script setup lang="ts">
// 20261225-chenweihua：FE-W07-10 廉洁承诺签署。
// 承诺书版本列表 + 我的待签/已签清单；签署弹窗填写签名与方式，签署记录保留时间与方式。
// 数据出口：fraudIntegrityApi.commitment。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { fraudIntegrityApi } from '../api/fraud-integrity-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { CommitmentSign, CommitmentVersion } from '../demo/ext/fraud-integrity';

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

// ---------------- 承诺书版本表格列 ----------------

const versionColumns = [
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
    width: 130,
    render: (v: CommitmentVersion) =>
      versionState(v).label !== '已签署'
        ? h('div', { class: 'ops' }, [
            h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openSign(v) }, () => '去签署')
          ])
        : h('span', { class: 'muted' }, '已完成')
  }
];

// ---------------- 我的签署记录表格列 ----------------

const signColumns = [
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
  }
];
</script>

<template>
  <AuditPage title="廉洁承诺签署" desc="员工与领导干部按岗位要求签署廉洁从业、采购专项等承诺书，签署记录留痕可追溯">
    <NSpin :show="loading">
      <PanelCard title="承诺书版本">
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
            <NEmpty description="暂无承诺书版本" size="small" />
          </template>
        </NDataTable>
      </PanelCard>

      <PanelCard title="我的签署记录">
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
            <NEmpty description="暂无签署记录" size="small" />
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
  </AuditPage>
</template>

<style scoped>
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

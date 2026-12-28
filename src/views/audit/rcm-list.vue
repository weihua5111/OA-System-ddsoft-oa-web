<script setup lang="ts">
// 20261225-chenweihua：RCM 风险控制矩阵列表（W1）。年度矩阵台账 + 新建 + 发布/归档/删除 + 进入矩阵编辑。
// 接口：/audit/v1/rcm/{page,create,{id}/publish,{id}/archive,{id}}。
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PageAiAdvice from './components/PageAiAdvice.vue';
import './demo/ext/depth-advice-C03';
import { auditApi } from './api';
import { errText, toastError, toastOk } from './feedback';
import { RCM_STATUS_MAP, RCM_STATUS_OPTIONS, fmtTime } from './constants';
import type { Rcm, RcmCmd } from './types';
import { c03Csv } from './demo/ext/depth-C03';
import AuditFilterBar from './components/AuditFilterBar.vue';

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<Rcm[]>([]);
const total = ref(0);

const query = reactive({
  keyword: '',
  rcmYear: null as number | null,
  status: null as string | null,
  pageNum: 1,
  pageSize: 10
});

const yearOptions = computed(() => {
  const nowYear = new Date().getFullYear();
  return [nowYear + 1, nowYear, nowYear - 1, nowYear - 2].map(y => ({ label: `${y} 年`, value: y }));
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await auditApi.rcm.page({
      keyword: query.keyword.trim() || undefined,
      rcmYear: query.rcmYear || null,
      status: query.status || undefined,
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
  query.keyword = '';
  query.rcmYear = null;
  query.status = null;
  query.pageNum = 1;
  load();
}

function statusType(s: string): 'default' | 'info' | 'warning' | 'success' | 'error' {
  if (s === 'PUBLISHED') return 'success';
  if (s === 'ARCHIVED') return 'default';
  if (s === 'DRAFT') return 'info';
  if (s === 'REVIEWING') return 'warning';
  return 'success';
}

const modal = reactive({
  show: false,
  saving: false,
  form: { rcmYear: new Date().getFullYear() + 1, name: '', orgName: '集团总部', remark: '' }
});

function openCreate(): void {
  const y = new Date().getFullYear() + 1;
  modal.form = { rcmYear: y, name: `${y}年度集团总部内控风险控制矩阵`, orgName: '集团总部', remark: '' };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写矩阵名称');
    return;
  }
  const cmd: RcmCmd = {
    rcmYear: Number(modal.form.rcmYear),
    name: modal.form.name.trim(),
    orgId: 'org-hq',
    orgName: modal.form.orgName.trim() || '集团总部',
    remark: modal.form.remark
  };
  modal.saving = true;
  try {
    await auditApi.rcm.create(cmd);
    modal.show = false;
    toastOk('矩阵已创建');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function publish(r: Rcm): Promise<void> {
  try {
    await auditApi.rcm.publish(r.id);
    toastOk('已发布（版本号 +1）');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function archive(r: Rcm): Promise<void> {
  try {
    await auditApi.rcm.archive(r.id);
    toastOk('已归档');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// r3：台账批量勾选状态（须在 remove 前声明；已发布/被引用矩阵由守卫拒绝并逐条回报）
const checkedKeys = ref<string[]>([]);
const batchDeleting = ref(false);

async function remove(r: Rcm): Promise<void> {
  try {
    await auditApi.rcm.remove(r.id);
    checkedKeys.value = checkedKeys.value.filter(k => k !== r.id);
    toastOk('已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function onCheck(keys: Array<string | number>): void {
  checkedKeys.value = keys.map(String);
}
async function batchRemove(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length || batchDeleting.value) return;
  batchDeleting.value = true;
  try {
    const results = await Promise.allSettled(ids.map(id => auditApi.rcm.remove(id)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) {
      toastError(`批量删除完成：${ids.length - failed} 个成功，${failed} 个被守卫拒绝（已发布或含引用明细）`);
    } else {
      toastOk(`已删除选中的 ${ids.length} 个矩阵`);
    }
    checkedKeys.value = [];
    await load();
  } finally {
    batchDeleting.value = false;
  }
}

function open(r: Rcm): void {
  router.push(`/audit/rcm/${r.id}`);
}

/** 按当前筛选大页拉取全量矩阵台账导出 CSV */
async function exportRcms(): Promise<void> {
  try {
    const pg = await auditApi.rcm.page({
      keyword: query.keyword.trim() || undefined,
      rcmYear: query.rcmYear || null,
      status: query.status || undefined,
      pageNum: 1,
      pageSize: 1000
    });
    const all = pg.rows || [];
    if (!all.length) {
      toastError('当前筛选条件下没有可导出的矩阵');
      return;
    }
    c03Csv(
      'RCM风险控制矩阵台账',
      ['年度', '矩阵名称', '适用组织', '状态', '版本', '明细数', '覆盖风险数', '发布人', '发布时间', '备注'],
      all.map(r => [
        r.rcmYear,
        r.name,
        r.orgName || '',
        RCM_STATUS_MAP[r.status] || r.status,
        r.versionNo > 0 ? `V${r.versionNo}` : '',
        r.itemCount,
        r.riskCount,
        r.publishedBy || '',
        fmtTime(r.publishedAt),
        r.remark || ''
      ])
    );
    toastOk(
      `已导出 ${all.length} 个矩阵（当前筛选全量${pg.total && pg.total > all.length ? `，服务端共 ${pg.total} 条，本次导出前 ${all.length} 条` : ''}）`
    );
  } catch (e) {
    toastError(e);
  }
}

/** 发布 / 归档关键操作二次确认 */
function confirmBtn(r: Rcm, opts: { action: 'publish' | 'archive'; label: string; type: 'success' | 'warning' }) {
  const { action, label, type } = opts;
  return h(
    NPopconfirm,
    { onPositiveClick: () => (action === 'publish' ? publish(r) : archive(r)) },
    {
      trigger: () => h(NButton, { text: true, type, size: 'tiny' }, () => label),
      default: () =>
        action === 'publish'
          ? `确认发布矩阵「${r.name}」？发布后固化为新版本，后续修改明细将回退为草稿并需重新发布。`
          : `确认归档矩阵「${r.name}」？归档后只读，不可再编辑或发布。`
    }
  );
}

const columns: DataTableColumns<Rcm> = [
  { type: 'selection', width: 40, fixed: 'left' },
  { title: '年度', key: 'rcmYear', width: 72, render: (r: Rcm) => h('span', { class: 'num' }, String(r.rcmYear)) },
  {
    title: '矩阵名称',
    key: 'name',
    minWidth: 200,
    render: (r: Rcm) => h('button', { class: 'link', type: 'button', onClick: () => open(r) }, () => r.name)
  },
  { title: '组织', key: 'orgName', width: 110, render: (r: Rcm) => r.orgName || '-' },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: Rcm) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: statusType(r.status) },
        () => RCM_STATUS_MAP[r.status] || r.status
      )
  },
  {
    title: '版本',
    key: 'versionNo',
    width: 70,
    render: (r: Rcm) => h('span', { class: 'num' }, r.versionNo > 0 ? `V${r.versionNo}` : '-')
  },
  {
    title: '明细/风险',
    key: 'counts',
    width: 100,
    render: (r: Rcm) => h('span', { class: 'num' }, `${r.itemCount} / ${r.riskCount}`)
  },
  { title: '最近发布', key: 'publishedAt', width: 150, render: (r: Rcm) => fmtTime(r.publishedAt) },
  {
    title: '操作',
    key: 'ops',
    width: 220,
    render: (r: Rcm) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => open(r) }, () => '打开矩阵'),
        r.status !== 'ARCHIVED' ? confirmBtn(r, { action: 'publish', label: '发布', type: 'success' }) : null,
        r.status === 'PUBLISHED' ? confirmBtn(r, { action: 'archive', label: '归档', type: 'warning' }) : null,
        r.status !== 'PUBLISHED' && r.status !== 'ARCHIVED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => remove(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除矩阵「${r.name}」及其全部明细？`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage
    title="RCM 风险控制矩阵"
    desc="风险 → 控制 → 测试程序的风险控制矩阵台账；发布即固化版本，已发布后修改明细回草稿并需重新发布"
  >
    <PageAiAdvice page-key="rcm/list" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="矩阵名称 / 组织"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.rcmYear"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          style="width: 120px"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="RCM_STATUS_OPTIONS.map(o => ({ label: o.label, value: o.value }))"
          style="width: 120px"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportRcms">导出</NButton>
      <NPopconfirm @positive-click="batchRemove">
        <template #trigger>
          <NButton size="small" type="error" :disabled="!checkedKeys.length" :loading="batchDeleting">
            批量删除
            <template v-if="checkedKeys.length">（{{ checkedKeys.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ checkedKeys.length }} 个矩阵及其明细？已发布或被引用的矩阵将被守卫拒绝。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新建矩阵</NButton>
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
          :row-key="(r: Rcm) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onCheck"
        >
          <template #empty>
            <NEmpty description="暂无控制矩阵，点击右上角「新建矩阵」开始编制" size="small">
              <template #extra>
                <NButton size="tiny" type="primary" @click="openCreate">新建矩阵</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>
    </div>

    <NModal v-model:show="modal.show" preset="card" title="新建 RCM 矩阵" style="width: 540px">
      <div class="form">
        <div class="f-row">
          <label>
            年度
            <i>*</i>
          </label>
          <NInputNumber v-model:value="modal.form.rcmYear" size="small" :min="2000" :max="2100" style="width: 140px" />
        </div>
        <div class="f-row">
          <label>
            矩阵名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>适用组织</label>
          <NInput v-model:value="modal.form.orgName" size="small" maxlength="60" />
        </div>
        <div class="f-row">
          <label>说明</label>
          <NInput v-model:value="modal.form.remark" type="textarea" size="small" :rows="2" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">创建</NButton>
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
  gap: 8px;
  margin-bottom: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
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
  gap: 8px;
  white-space: nowrap;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  font-size: 12px;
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
  gap: 8px;
}
</style>

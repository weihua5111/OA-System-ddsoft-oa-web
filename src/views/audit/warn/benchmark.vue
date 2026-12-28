<script setup lang="ts">
// 20261225-chenweihua：FE-W28-09 预警对标管理。
// 内部 / 外部对标方案筛选；差距表（本组织值 / 标杆值 / 差距 / 排名）；红榜 TOP3 与黑榜后 3。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import { warnOpsApi } from '../api/warn-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { type C08Trace, c08Now, useC08Selection } from '../demo/ext/depth-C08';
import type { WarnBenchmarkRow } from '../demo/ext/warn-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditWarnBenchmark' });

type LogRow = C08Trace & { target: string };

const MODE_MAP: Record<string, string> = { INTERNAL: '内部对标', EXTERNAL: '外部对标' };
const MODE_OPTIONS = Object.entries(MODE_MAP).map(([value, label]) => ({ label, value }));
const BADGE_MAP: Record<string, string> = { RED: '红榜', BLACK: '黑榜', NONE: '—' };

const loading = ref(false);
const err = ref('');
const rows = ref<WarnBenchmarkRow[]>([]);
const red = ref<WarnBenchmarkRow[]>([]);
const black = ref<WarnBenchmarkRow[]>([]);

const query = reactive({
  keyword: '',
  mode: null as string | null
});

const logs = ref<LogRow[]>([]);
const removingId = ref('');
const batchRemoving = ref(false);
const { checkedKeys, onChecked, clear: clearChecked } = useC08Selection<WarnBenchmarkRow>();
const editModal = reactive({
  show: false,
  saving: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: {
    code: '',
    name: '',
    mode: 'INTERNAL' as WarnBenchmarkRow['mode'],
    orgName: '',
    metricName: '',
    selfValue: 0,
    benchmarkValue: 0,
    unit: '%',
    rank: 0,
    total: 0,
    note: ''
  }
});

function pushLog(target: string, action: string, note?: string): void {
  logs.value.unshift({ at: c08Now(), operator: '审计管理员（演示）', action, note, target });
}

function openCreate(): void {
  editModal.mode = 'create';
  editModal.id = '';
  editModal.form = {
    code: '',
    name: '',
    mode: 'INTERNAL',
    orgName: '',
    metricName: '',
    selfValue: 0,
    benchmarkValue: 0,
    unit: '%',
    rank: 0,
    total: 0,
    note: ''
  };
  editModal.show = true;
}

function openEdit(r: WarnBenchmarkRow): void {
  editModal.mode = 'edit';
  editModal.id = r.id;
  editModal.form = {
    code: r.code,
    name: r.name,
    mode: r.mode,
    orgName: r.orgName,
    metricName: r.metricName,
    selfValue: r.selfValue,
    benchmarkValue: r.benchmarkValue,
    unit: r.unit,
    rank: r.rank,
    total: r.total,
    note: r.note
  };
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  const f = editModal.form;
  if (!f.code.trim() || !f.name.trim() || !f.metricName.trim()) {
    toastError('编号、对标名称、指标名称为必填项');
    return;
  }
  editModal.saving = true;
  try {
    if (editModal.mode === 'create') {
      await warnOpsApi.benchmark.create({ ...f });
      pushLog(f.name, '新增对标记录', `${f.metricName}：${f.selfValue}/${f.benchmarkValue}`);
      toastOk('对标记录已新增（演示内存态，刷新复位）');
    } else {
      await warnOpsApi.benchmark.update(editModal.id, { ...f });
      pushLog(f.name, '编辑对标记录', `${f.metricName}（${editModal.id}）`);
      toastOk('对标记录已保存');
    }
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

async function removeRow(r: WarnBenchmarkRow): Promise<void> {
  removingId.value = r.id;
  try {
    await warnOpsApi.benchmark.remove(r.id);
    pushLog(r.name, '删除对标记录', r.metricName);
    toastOk('对标记录已删除（演示内存态）');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    removingId.value = '';
  }
}

async function batchRemove(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length) {
    toastError('请先勾选要删除的对标记录');
    return;
  }
  batchRemoving.value = true;
  try {
    const results = await Promise.allSettled(ids.map(id => warnOpsApi.benchmark.remove(id)));
    const ok = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.length - ok;
    pushLog('批量删除对标记录', '批量删除', `${ok} 条成功${failed ? `，${failed} 条失败` : ''}`);
    toastOk(failed ? `已删除 ${ok} 条，${failed} 条失败（演示内存态）` : `已批量删除 ${ok} 条对标记录（演示内存态）`);
    clearChecked();
    await load();
  } finally {
    batchRemoving.value = false;
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, rb] = await Promise.all([
      warnOpsApi.benchmark.list({
        keyword: query.keyword.trim() || undefined,
        mode: query.mode || undefined,
        pageNum: 1,
        pageSize: 50
      }),
      warnOpsApi.benchmark.redBlack()
    ]);
    rows.value = page.rows || [];
    red.value = rb.red || [];
    black.value = rb.black || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    red.value = [];
    black.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  load();
}

function reset(): void {
  query.keyword = '';
  query.mode = null;
  load();
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 按当前筛选导出对标差距 CSV（最多 500 条） */
async function exportRows(): Promise<void> {
  try {
    const page = await warnOpsApi.benchmark.list({
      keyword: query.keyword.trim() || undefined,
      mode: query.mode || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的对标记录');
      return;
    }
    const lines = [
      ['编号', '对标方案', '对象单位', '类型', '指标', '本组织值', '标杆值', '单位', '差距', '排名', '总样本', '榜单']
        .map(csvCell)
        .join(','),
      ...list.map(r =>
        [
          r.code,
          r.name,
          r.orgName,
          MODE_MAP[r.mode] || r.mode,
          r.metricName,
          r.selfValue,
          r.benchmarkValue,
          r.unit,
          r.gap,
          r.rank,
          r.total,
          BADGE_MAP[r.badge] || r.badge
        ]
          .map(csvCell)
          .join(',')
      )
    ];
    const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `预警对标差距-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastOk(`已导出 ${list.length} 条对标记录`);
  } catch (e) {
    toastError(e);
  }
}

const gapText = computed(() => (row: WarnBenchmarkRow): string => {
  const sign = row.gap > 0 ? '+' : '';
  return `${sign}${row.gap} ${row.unit}`;
});

function badgeTagType(badge: string): 'success' | 'error' | 'default' {
  if (badge === 'RED') return 'success';
  if (badge === 'BLACK') return 'error';
  return 'default';
}

const columns = [
  { type: 'selection' as const, width: 44 },
  { title: '编号', key: 'code', width: 128, render: (r: WarnBenchmarkRow) => h('span', { class: 'mono' }, r.code) },
  {
    title: '对标方案 / 对象',
    key: 'name',
    minWidth: 200,
    render: (r: WarnBenchmarkRow) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'row-name' }, r.name),
        h('div', { class: 'sub-text' }, r.orgName)
      ])
  },
  { title: '指标', key: 'metricName', minWidth: 140 },
  {
    title: '本组织值',
    key: 'selfValue',
    width: 110,
    render: (r: WarnBenchmarkRow) => h('span', { class: 'num' }, `${r.selfValue} ${r.unit}`)
  },
  {
    title: '标杆值',
    key: 'benchmarkValue',
    width: 110,
    render: (r: WarnBenchmarkRow) => h('span', { class: 'num' }, `${r.benchmarkValue} ${r.unit}`)
  },
  {
    title: '差距',
    key: 'gap',
    width: 110,
    render: (r: WarnBenchmarkRow) => h('span', { class: ['num', { neg: r.gap < 0 }] }, gapText.value(r))
  },
  {
    title: '排名',
    key: 'rank',
    width: 80,
    render: (r: WarnBenchmarkRow) => h('span', { class: 'num' }, `${r.rank} / ${r.total}`)
  },
  {
    title: '榜单',
    key: 'badge',
    width: 80,
    render: (r: WarnBenchmarkRow) =>
      h(NTag, { size: 'tiny', bordered: false, type: badgeTagType(r.badge) }, () => BADGE_MAP[r.badge])
  },
  {
    title: '操作',
    key: 'ops',
    width: 130,
    fixed: 'right' as const,
    render: (r: WarnBenchmarkRow) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRow(r) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', loading: removingId.value === r.id }, () => '删除'),
            default: () => `确认删除对标记录「${r.name} · ${r.metricName}」？`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="预警对标管理" desc="内部 / 外部预警指标对标：本组织值与标杆值差距、排名及红黑榜">
    <PageAiAdvice page-key="warn/benchmark" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="方案 / 对象 / 指标"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.mode"
          size="small"
          placeholder="对标类型"
          clearable
          class="f-mode"
          :options="MODE_OPTIONS"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
        <NButton size="small" ghost type="primary" @click="exportRows">导出 CSV</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增对标</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="layout">
      <div class="card">
        <div v-if="checkedKeys.length" class="batch-bar">
          <span>已勾选 {{ checkedKeys.length }} 条对标记录</span>
          <NPopconfirm @positive-click="batchRemove">
            <template #trigger>
              <NButton size="tiny" type="error" ghost :loading="batchRemoving">批量删除</NButton>
            </template>
            确认删除勾选的对标记录？删除后当前会话不可恢复（刷新复位）。
          </NPopconfirm>
        </div>
        <NSpin :show="loading">
          <NDataTable
            class="dt"
            :columns="columns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: WarnBenchmarkRow) => r.id"
            :checked-row-keys="checkedKeys"
            @update:checked-row-keys="onChecked"
          >
            <template #empty>
              <NEmpty description="暂无对标方案，可新增内部/外部对标记录" size="small">
                <NButton size="small" type="primary" @click="openCreate">新增对标</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </NSpin>
      </div>

      <div class="side">
        <div class="card">
          <div class="panel-head">
            <span class="panel-title">红榜 · TOP3</span>
            <span class="panel-hint">对标表现领先</span>
          </div>
          <div class="rank-list">
            <div v-for="(b, i) in red" :key="b.id" class="rank-item">
              <span class="rank-no">{{ i + 1 }}</span>
              <div class="rank-main">
                <div class="rank-name">{{ b.metricName }}</div>
                <div class="rank-meta">{{ b.orgName }} · {{ MODE_MAP[b.mode] }}</div>
              </div>
              <span class="rank-val">{{ gapText(b) }}</span>
            </div>
            <div v-if="!red.length"><NEmpty description="暂无红榜记录" size="small" /></div>
          </div>
        </div>

        <div class="card">
          <div class="panel-head">
            <span class="panel-title">黑榜 · 后 3</span>
            <span class="panel-hint">对标差距待改进</span>
          </div>
          <div class="rank-list">
            <div v-for="(b, i) in black" :key="b.id" class="rank-item">
              <span class="rank-no is-black">{{ black.length - i }}</span>
              <div class="rank-main">
                <div class="rank-name">{{ b.metricName }}</div>
                <div class="rank-meta">{{ b.orgName }} · {{ MODE_MAP[b.mode] }}</div>
              </div>
              <span class="rank-val">{{ gapText(b) }}</span>
            </div>
            <div v-if="!black.length"><NEmpty description="暂无黑榜记录" size="small" /></div>
          </div>
        </div>

        <div class="card">
          <div class="panel-head">
            <span class="panel-title">本次操作留痕</span>
            <span class="panel-hint">演示内存态 · 刷新复位</span>
          </div>
          <div v-for="(l, i) in logs" :key="i" class="log-row">
            <span class="log-time">{{ l.at }}</span>
            <NTag size="tiny" :bordered="false" type="success">{{ l.action }}</NTag>
            <span class="log-target">{{ l.target }}</span>
            <span v-if="l.note" class="log-note">{{ l.note }}</span>
          </div>
          <NEmpty v-if="!logs.length" description="暂无新增 / 编辑 / 删除操作" size="small" />
        </div>
      </div>
    </div>

    <NModal
      v-model:show="editModal.show"
      preset="card"
      class="edit-modal"
      :title="editModal.mode === 'create' ? '新增对标记录' : '编辑对标记录'"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>
            编号
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.code" size="small" maxlength="40" placeholder="如 BM-2026-01" />
        </div>
        <div class="f-row">
          <label>类型</label>
          <NSelect v-model:value="editModal.form.mode" size="small" :options="MODE_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>
            对标名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="editModal.form.name"
            size="small"
            maxlength="60"
            placeholder="如：应收账款周转效率对标"
          />
        </div>
        <div class="f-row">
          <label>对象单位</label>
          <NInput v-model:value="editModal.form.orgName" size="small" maxlength="40" />
        </div>
        <div class="f-row">
          <label>
            指标名称
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.metricName" size="small" maxlength="40" />
        </div>
        <div class="f-row">
          <label>本组织值</label>
          <NInputNumber v-model:value="editModal.form.selfValue" size="small" :show-button="false" class="full" />
        </div>
        <div class="f-row">
          <label>标杆值</label>
          <NInputNumber v-model:value="editModal.form.benchmarkValue" size="small" :show-button="false" class="full" />
        </div>
        <div class="f-row">
          <label>单位</label>
          <NInput v-model:value="editModal.form.unit" size="small" maxlength="10" />
        </div>
        <div class="f-row">
          <label>排名 / 样本</label>
          <div class="rank-inputs">
            <NInputNumber v-model:value="editModal.form.rank" size="small" :show-button="false" class="full" />
            <NInputNumber v-model:value="editModal.form.total" size="small" :show-button="false" class="full" />
          </div>
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="editModal.form.note" type="textarea" size="small" :rows="2" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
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
.f-keyword {
  width: 220px;
}
.f-mode {
  width: 120px;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.side > .card {
  flex: 1 1 0;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-hint {
  font-size: 12px;
  color: var(--pv-muted);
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
.dt :deep(.neg) {
  color: var(--pv-success);
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.row-name) {
  color: var(--pv-text);
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.rank-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rank-item {
  display: flex;
  align-items: center;
  gap: 12px;
}
.rank-no {
  flex: 0 0 24px;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  color: var(--pv-text);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.rank-no.is-black {
  background: var(--pv-error);
  color: #fff;
}
.rank-main {
  flex: 1;
  min-width: 0;
}
.rank-name {
  color: var(--pv-text);
  font-size: 12px;
}
.rank-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.rank-val {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
  white-space: nowrap;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
.ops {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.log-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--pv-border-soft);
  font-size: 12px;
}
.log-time {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.log-target {
  color: var(--pv-text);
}
.log-note {
  flex-basis: 100%;
  color: var(--pv-text-2);
}
.edit-modal {
  width: 680px;
  max-width: calc(100vw - 32px);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.full {
  width: 100%;
}
.rank-inputs {
  display: flex;
  gap: 8px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

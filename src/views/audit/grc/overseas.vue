<script setup lang="ts">
// 20261225-chenweihua：FE-W31-12 GRC 境外拓展。
// 境外 GRC 覆盖台账（地区 / 等级 + 分页）+ 覆盖热力小矩阵（纯 CSS）+ 详情抽屉 + 新增境外机构弹窗。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcArchExtendApi } from '../api/grc-arch-extend-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { OverseasEntity, OverseasModuleStatus } from '../demo/ext/grc-arch-extend';
import { OVERSEAS_MODULE_MAP } from '../demo/ext/grc-arch-extend';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcOverseas' });

const loading = ref(false);
const err = ref('');
const rows = ref<OverseasEntity[]>([]);
const total = ref(0);

const REGION_OPTIONS = ['东南亚', '欧洲', '中东', '拉美', '非洲'].map(r => ({ label: r, value: r }));
const LEVEL_OPTIONS = [1, 2, 3, 4, 5].map(n => ({ label: `等级 ${n}`, value: String(n) }));

const MODULE_COLS: Array<{ key: keyof OverseasEntity['modules']; label: string }> = [
  { key: 'risk', label: '风险' },
  { key: 'compliance', label: '合规' },
  { key: 'control', label: '内控' },
  { key: 'audit', label: '审计' }
];

const query = reactive({
  region: null as string | null,
  level: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const moduleTag: Record<OverseasModuleStatus, 'success' | 'warning' | 'default'> = {
  COVERED: 'success',
  PARTIAL: 'warning',
  MISSING: 'default'
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcArchExtendApi.overseas.page({
      region: query.region || undefined,
      level: query.level || undefined,
      keyword: query.keyword.trim() || undefined,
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

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.region = null;
  query.level = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detailShow = ref(false);
const detail = ref<OverseasEntity | null>(null);

async function openDetail(item: OverseasEntity): Promise<void> {
  try {
    detail.value = await grcArchExtendApi.overseas.detail(item.id);
    detailShow.value = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增境外机构 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { region: '东南亚', country: '', orgName: '', note: '' }
});

function openCreate(): void {
  modal.form = { region: '东南亚', country: '', orgName: '', note: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.country.trim()) {
    toastError('请填写国家/地区');
    return;
  }
  if (!modal.form.orgName.trim()) {
    toastError('请填写机构名称');
    return;
  }
  modal.saving = true;
  try {
    await grcArchExtendApi.overseas.create({
      region: modal.form.region,
      country: modal.form.country.trim(),
      orgName: modal.form.orgName.trim(),
      note: modal.form.note.trim()
    });
    toastOk('境外机构已登记');
    modal.show = false;
    search();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const heatColumns = [
  {
    title: '境外机构',
    key: 'orgName',
    minWidth: 180,
    render: (item: OverseasEntity) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(item) }, () => item.orgName),
        h('div', { class: 'sub-text' }, `${item.region} · ${item.country}`)
      ])
  },
  ...MODULE_COLS.map(c => ({
    title: c.label,
    key: c.key,
    align: 'center' as const,
    width: 90,
    render: (item: OverseasEntity) =>
      h(
        'span',
        { class: ['heat-cell', item.modules[c.key].toLowerCase()] },
        () => OVERSEAS_MODULE_MAP[item.modules[c.key]]
      )
  }))
];

const ledgerColumns = [
  { title: '编号', key: 'code', width: 90, render: (item: OverseasEntity) => h('span', { class: 'mono' }, item.code) },
  {
    title: '机构 / 国家',
    key: 'orgName',
    minWidth: 180,
    render: (item: OverseasEntity) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(item) }, () => item.orgName),
        h('div', { class: 'sub-text' }, item.country)
      ])
  },
  { title: '地区', key: 'region', width: 100 },
  {
    title: '模块覆盖',
    key: 'modules',
    minWidth: 260,
    render: (item: OverseasEntity) =>
      h(
        'div',
        { class: 'fn-chips' },
        MODULE_COLS.map(c =>
          h(
            NTag,
            { size: 'tiny', bordered: false, type: moduleTag[item.modules[c.key]] },
            () => `${c.label} ${OVERSEAS_MODULE_MAP[item.modules[c.key]]}`
          )
        )
      )
  },
  {
    title: '成熟度',
    key: 'maturity',
    width: 90,
    render: (item: OverseasEntity) => h('span', { class: 'num' }, `等级 ${item.maturity}`)
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (item: OverseasEntity) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage title="GRC 境外拓展" desc="境外机构风险、合规、内控、审计模块覆盖情况与成熟度等级台账">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.region"
          size="small"
          placeholder="地区"
          clearable
          :options="REGION_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="成熟度等级"
          clearable
          :options="LEVEL_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="机构 / 国家 / 编号"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增境外机构</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard title="覆盖热力矩阵" extra="绿=已覆盖 黄=部分覆盖 灰=未覆盖">
        <NDataTable
          class="dt heat-tbl"
          :columns="heatColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="560"
          :row-key="(r: OverseasEntity) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无覆盖矩阵数据" size="small" />
          </template>
        </NDataTable>
      </PanelCard>

      <div class="card">
        <NDataTable
          class="dt"
          :columns="ledgerColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="900"
          :row-key="(r: OverseasEntity) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无境外机构台账" size="small" />
          </template>
        </NDataTable>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </div>
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="600" placement="right">
      <NDrawerContent v-if="detail" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.orgName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="info">{{ detail.region }}</NTag>
            <span>{{ detail.country }}</span>
            <span>成熟度 等级 {{ detail.maturity }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>模块覆盖情况</label>
          <div class="fn-chips">
            <NTag
              v-for="c in MODULE_COLS"
              :key="c.key"
              size="small"
              :bordered="false"
              :type="moduleTag[detail.modules[c.key]]"
            >
              {{ c.label }}：{{ OVERSEAS_MODULE_MAP[detail.modules[c.key]] }}
            </NTag>
          </div>
        </div>
        <div class="d-block">
          <label>台账说明</label>
          <p>{{ detail.note || '—' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="modal.show" preset="card" :style="{ width: '520px' }" title="新增境外机构">
      <div class="form-grid">
        <div class="f-row">
          <label>地区</label>
          <NSelect v-model:value="modal.form.region" size="small" :options="REGION_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            国家/地区
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.country" size="small" placeholder="如：新加坡" />
        </div>
        <div class="f-row span2">
          <label>
            机构名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.orgName" size="small" maxlength="60" />
        </div>
        <div class="f-row span2">
          <label>台账说明</label>
          <NInput v-model:value="modal.form.note" type="textarea" size="small" :rows="3" />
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
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.tbl th {
  padding: 10px 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.tbl td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
}
.tbl .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.center {
  text-align: center;
}
.heat-tbl td {
  white-space: nowrap;
}
.heat-cell {
  display: inline-block;
  padding: 4px 10px;
  border-radius: var(--pv-radius-sm);
  font-size: 11px;
}
.heat-cell.covered {
  background: rgb(var(--success-color) / 0.12);
  color: var(--pv-success);
}
.heat-cell.partial {
  background: rgb(var(--warning-color) / 0.12);
  color: var(--pv-warning);
}
.heat-cell.missing {
  background: var(--pv-fill);
  color: var(--pv-muted);
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.fn-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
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
  line-height: 1.6;
  white-space: pre-wrap;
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
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.heat-cell) {
  display: inline-block;
  padding: 4px 10px;
  border-radius: var(--pv-radius-sm);
  font-size: 11px;
  white-space: nowrap;
}
</style>

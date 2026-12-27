<script setup lang="ts">
// 20261225-chenweihua：FE-W31-08 GRC 环境扫描。
// 环境要素扫描卡（趋势箭头 + 影响度条）+ 扫描记录列表（要素 / 影响评级 + 分页）+ 详情抽屉 + 发起扫描弹窗。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcArchExtendApi } from '../api/grc-arch-extend-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { EnvFactorType, EnvImpact, EnvRecord, EnvTrend } from '../demo/ext/grc-arch-extend';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  ENV_FACTOR_MAP,
  ENV_FACTOR_OPTIONS,
  ENV_IMPACT_MAP,
  ENV_IMPACT_OPTIONS,
  ENV_TREND_MAP
} from '../demo/ext/grc-arch-extend';

defineOptions({ name: 'AuditGrcEnv' });

const loading = ref(false);
const err = ref('');
const rows = ref<EnvRecord[]>([]);
const total = ref(0);

const query = reactive({
  factor: null as EnvFactorType | null,
  impact: null as EnvImpact | null,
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

const IMPACT_LEVEL: Record<EnvImpact, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
const impactTag: Record<EnvImpact, 'error' | 'warning' | 'success'> = {
  HIGH: 'error',
  MEDIUM: 'warning',
  LOW: 'success'
};
const trendIcon: Record<EnvTrend, string> = { UP: '↑', FLAT: '→', DOWN: '↓' };

const factorCards = computed(() => {
  const seen = new Map<EnvFactorType, EnvRecord>();
  rows.value.forEach(r => {
    if (!seen.has(r.factor)) seen.set(r.factor, r);
  });
  return (Object.keys(ENV_FACTOR_MAP) as EnvFactorType[])
    .map(k => seen.get(k))
    .filter((x): x is EnvRecord => Boolean(x));
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcArchExtendApi.env.page({
      factor: query.factor || undefined,
      impact: query.impact || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 100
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

// 记录分页在前端切片（记录总量 ≤ 12 条）
const pagedRows = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return rows.value.slice(start, start + query.pageSize);
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.factor = null;
  query.impact = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detailShow = ref(false);
const detail = ref<EnvRecord | null>(null);

async function openDetail(item: EnvRecord): Promise<void> {
  try {
    detail.value = await grcArchExtendApi.env.detail(item.id);
    detailShow.value = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 发起扫描 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { factor: 'REGULATION' as EnvFactorType, name: '', changeNote: '', impact: 'MEDIUM' as EnvImpact }
});

function openCreate(): void {
  modal.form = { factor: 'REGULATION', name: '', changeNote: '', impact: 'MEDIUM' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写要素名称');
    return;
  }
  if (!modal.form.changeNote.trim()) {
    toastError('请填写变化说明');
    return;
  }
  modal.saving = true;
  try {
    await grcArchExtendApi.env.scan({
      factor: modal.form.factor,
      name: modal.form.name.trim(),
      changeNote: modal.form.changeNote.trim(),
      impact: modal.form.impact
    });
    toastOk('环境扫描记录已登记');
    modal.show = false;
    search();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 90, render: (item: EnvRecord) => h('span', { class: 'mono' }, item.code) },
  {
    title: '环境要素',
    key: 'name',
    minWidth: 150,
    render: (item: EnvRecord) =>
      h('div', {}, [
        h('div', { class: 'ctl-name' }, item.name),
        h('div', { class: 'sub-text' }, ENV_FACTOR_MAP[item.factor])
      ])
  },
  {
    title: '变化说明',
    key: 'changeNote',
    minWidth: 220,
    render: (item: EnvRecord) => h('span', { class: 'ellipsis', title: item.changeNote }, item.changeNote)
  },
  {
    title: '影响评级',
    key: 'impact',
    width: 100,
    render: (item: EnvRecord) =>
      h(NTag, { size: 'small', bordered: false, type: impactTag[item.impact] }, () => ENV_IMPACT_MAP[item.impact])
  },
  {
    title: '扫描时间',
    key: 'scannedAt',
    width: 150,
    render: (item: EnvRecord) => h('span', { class: 'sub-text' }, item.scannedAt)
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (item: EnvRecord) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage title="GRC 环境扫描" desc="监管政策、市场、技术、地缘政治、社会期望与供应链等外部环境要素变化跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.factor"
          size="small"
          placeholder="环境要素"
          clearable
          :options="ENV_FACTOR_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.impact"
          size="small"
          placeholder="影响评级"
          clearable
          :options="ENV_IMPACT_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="要素 / 变化说明"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">发起扫描</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="factor-grid">
        <PanelCard v-for="card in factorCards" :key="card.factor" :title="ENV_FACTOR_MAP[card.factor]">
          <template #default>
            <div class="card-top">
              <span class="card-name">{{ card.name }}</span>
              <NTag size="small" :bordered="false" :type="impactTag[card.impact]">
                {{ ENV_TREND_MAP[card.trend] }} {{ trendIcon[card.trend] }}
              </NTag>
            </div>
            <div class="impact-row">
              <span class="impact-label">影响度</span>
              <div class="impact-bar">
                <span class="impact-fill" :style="{ width: (IMPACT_LEVEL[card.impact] / 3) * 100 + '%' }"></span>
              </div>
              <span class="num">{{ ENV_IMPACT_MAP[card.impact] }}</span>
            </div>
          </template>
        </PanelCard>
      </div>
      <NEmpty v-if="!factorCards.length" description="暂无环境要素卡片" size="small" />

      <div class="card">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="pagedRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: EnvRecord) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无环境扫描记录" size="small" />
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

    <NDrawer v-model:show="detailShow" :width="560" placement="right">
      <NDrawerContent v-if="detail" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="info">{{ ENV_FACTOR_MAP[detail.factor] }}</NTag>
            <NTag size="small" :bordered="false" :type="impactTag[detail.impact]">
              {{ ENV_IMPACT_MAP[detail.impact] }}
            </NTag>
            <span>{{ detail.scannedAt }}</span>
          </div>
        </div>
        <div class="d-block">
          <label>变化趋势</label>
          {{ ENV_TREND_MAP[detail.trend] }}（{{ trendIcon[detail.trend] }}）
        </div>
        <div class="d-block">
          <label>变化说明</label>
          <p>{{ detail.changeNote }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="modal.show" preset="card" :style="{ width: '520px' }" title="发起环境扫描">
      <div class="form-grid">
        <div class="f-row">
          <label>
            环境要素
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.factor" size="small" :options="ENV_FACTOR_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            影响评级
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.impact" size="small" :options="ENV_IMPACT_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>
            要素名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="60" />
        </div>
        <div class="f-row span2">
          <label>
            变化说明
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.changeNote" type="textarea" size="small" :rows="3" />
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
.factor-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
}
.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.card-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  min-width: 0;
}
.impact-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.impact-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.impact-bar {
  flex: 1;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.impact-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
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
.ctl-name {
  font-size: 12px;
  color: var(--pv-text);
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.ellipsis {
  max-width: 320px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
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
</style>

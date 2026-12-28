<script setup lang="ts">
// 20261225-chenweihua：FE-W06-04 审计指标库。指标口径、计算公式、数据来源与参考阈值；新增/编辑弹窗、
// 启用停用、详情抽屉（公式与口径）、业务域/状态/关键词筛选 + 分页；互链预警指标字典。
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
import PanelCard from '../components/PanelCard.vue';
import { analyticsCoreApi } from '../api/analytics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c08FilterDeleted, useC08Delete, useC08Traces } from '../demo/ext/depth-C08';
import {
  INDICATOR_DOMAIN_MAP,
  INDICATOR_DOMAIN_OPTIONS,
  INDICATOR_STATUS_MAP,
  INDICATOR_STATUS_OPTIONS
} from '../demo/ext/analytics-core';
import type { AuditIndicator, IndicatorDomain, IndicatorStatus } from '../demo/ext/analytics-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAnalyticsIndicator' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<AuditIndicator[]>([]);
const total = ref(0);

const query = reactive({
  keyword: '',
  domain: null as string | null,
  status: null as string | null,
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

function statusTagType(status: IndicatorStatus): 'success' | 'warning' | 'default' {
  switch (status) {
    case 'ENABLED':
      return 'success';
    case 'DISABLED':
      return 'warning';
    default:
      return 'default';
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await analyticsCoreApi.indicator.page({
      keyword: query.keyword.trim() || undefined,
      domain: query.domain || undefined,
      status: query.status || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = c08FilterDeleted('analytics.indicator', page.rows || []);
    total.value = page.total;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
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

function resetQuery(): void {
  query.keyword = '';
  query.domain = null;
  query.status = null;
  search();
}

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    name: '',
    domain: 'FINANCE' as IndicatorDomain,
    caliber: '',
    formula: '',
    source: '',
    threshold: ''
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = { name: '', domain: 'FINANCE', caliber: '', formula: '', source: '', threshold: '' };
  modal.show = true;
}

function openEdit(item: AuditIndicator): void {
  modal.mode = 'edit';
  modal.id = item.id;
  modal.form = {
    name: item.name,
    domain: item.domain,
    caliber: item.caliber,
    formula: item.formula,
    source: item.source,
    threshold: item.threshold
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写指标名称');
    return;
  }
  if (!f.caliber.trim()) {
    toastError('请填写指标口径说明');
    return;
  }
  if (!f.formula.trim()) {
    toastError('请填写计算公式');
    return;
  }
  if (!f.source.trim()) {
    toastError('请填写数据来源');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await analyticsCoreApi.indicator.create(f);
      toastOk('指标已创建');
    } else {
      await analyticsCoreApi.indicator.update(modal.id, f);
      toastOk('指标已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const toggleId = ref('');

async function toggle(item: AuditIndicator): Promise<void> {
  toggleId.value = item.id;
  try {
    await analyticsCoreApi.indicator.toggle(item.id);
    toastOk(item.status === 'ENABLED' ? `指标「${item.name}」已停用` : `指标「${item.name}」已启用`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    toggleId.value = '';
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出当前筛选条件下的全部指标（最多 500 条）为 CSV */
async function exportIndicators(): Promise<void> {
  try {
    const page = await analyticsCoreApi.indicator.page({
      keyword: query.keyword.trim() || undefined,
      domain: query.domain || undefined,
      status: query.status || undefined,
      pageNum: 1,
      pageSize: 500
    });
    if (!page.rows.length) {
      toastError('当前筛选条件下没有可导出的指标');
      return;
    }
    const header = [
      '指标编号',
      '指标名称',
      '业务域',
      '口径说明',
      '计算公式',
      '数据来源',
      '参考阈值',
      '状态',
      '关联模型数'
    ];
    const lines = [
      header.map(csvCell).join(','),
      ...page.rows.map(r =>
        [
          r.code,
          r.name,
          INDICATOR_DOMAIN_MAP[r.domain],
          r.caliber,
          r.formula,
          r.source,
          r.threshold,
          INDICATOR_STATUS_MAP[r.status],
          r.modelCount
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
    a.download = `审计指标库-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastOk(`已导出 ${page.rows.length} 条指标`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as AuditIndicator | null });

const { removingId, removeOne } = useC08Delete('analytics.indicator', load, {
  entityLabel: '审计指标',
  closeDetail: () => {
    detail.show = false;
  }
});
const { traces: detailTraces, refresh: refreshTraces } = useC08Traces('analytics.indicator');

async function openDetail(item: AuditIndicator): Promise<void> {
  try {
    detail.item = await analyticsCoreApi.indicator.detail(item.id);
    detail.show = true;
    refreshTraces(item.id);
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (r: AuditIndicator) => h('span', { class: 'mono' }, r.code) },
  {
    title: '指标名称',
    key: 'name',
    minWidth: 150,
    render: (r: AuditIndicator) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  { title: '业务域', key: 'domain', width: 90, render: (r: AuditIndicator) => INDICATOR_DOMAIN_MAP[r.domain] },
  {
    title: '口径说明',
    key: 'caliber',
    minWidth: 180,
    render: (r: AuditIndicator) => h('span', { class: 'ellipsis', title: r.caliber }, r.caliber)
  },
  {
    title: '计算公式',
    key: 'formula',
    minWidth: 180,
    render: (r: AuditIndicator) => h('span', { class: ['ellipsis', 'mono'], title: r.formula }, r.formula)
  },
  {
    title: '关联模型数',
    key: 'modelCount',
    width: 100,
    render: (r: AuditIndicator) => h('span', { class: 'num' }, String(r.modelCount))
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: (r: AuditIndicator) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => INDICATOR_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 268,
    fixed: 'right' as const,
    render: (r: AuditIndicator) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeOne(r.id, r.name) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', loading: removingId.value === r.id }, () => '删除'),
            default: () => `确认删除指标「${r.name}」？演示内存态，刷新复位。`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => toggle(r) },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: r.status === 'ENABLED' ? 'warning' : 'success',
                  size: 'tiny',
                  loading: toggleId.value === r.id
                },
                () => (r.status === 'ENABLED' ? '停用' : '启用')
              ),
            default: () => `确认${r.status === 'ENABLED' ? '停用' : '启用'}指标「${r.name}」？`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="审计指标库" desc="审计分析指标的业务口径、计算公式、数据来源与参考阈值，供模型设计与预警规则引用">
    <PageAiAdvice page-key="analytics/indicator" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="指标名称 / 口径 / 公式 / 编号"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.domain"
          size="small"
          placeholder="业务域"
          clearable
          class="f-select"
          :options="INDICATOR_DOMAIN_OPTIONS"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          class="f-select"
          :options="INDICATOR_STATUS_OPTIONS"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="resetQuery">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增指标</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <PanelCard title="指标清单">
      <template #extra>
        <span class="pc-note">口径 / 公式详情见抽屉，可跳转预警指标字典</span>
        <NButton size="tiny" type="primary" ghost :loading="loading" @click="exportIndicators">导出 CSV</NButton>
      </template>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: AuditIndicator) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的指标，可新增审计指标" size="small">
              <NButton size="small" type="primary" @click="openCreate">新增指标</NButton>
            </NEmpty>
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
    </PanelCard>

    <!-- 新增 / 编辑 -->
    <NDrawer v-model:show="modal.show" :width="640" placement="right">
      <NDrawerContent :title="modal.mode === 'create' ? '新增指标' : '编辑指标'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              指标名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="80" />
          </div>
          <div class="f-row">
            <label>业务域</label>
            <NSelect v-model:value="modal.form.domain" size="small" :options="INDICATOR_DOMAIN_OPTIONS" />
          </div>
          <div class="f-row">
            <label>
              数据来源
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.source" size="small" placeholder="如 总账凭证 / 合同台账" />
          </div>
          <div class="f-row span2">
            <label>
              口径说明
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.caliber" type="textarea" size="small" :rows="3" />
          </div>
          <div class="f-row span2">
            <label>
              计算公式
              <i>*</i>
            </label>
            <NInput
              v-model:value="modal.form.formula"
              type="textarea"
              size="small"
              :rows="2"
              placeholder="如 应付账款余额 / 采购总额 × 100%"
            />
          </div>
          <div class="f-row span2">
            <label>参考阈值</label>
            <NInput v-model:value="modal.form.threshold" size="small" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ INDICATOR_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ INDICATOR_DOMAIN_MAP[detail.item.domain] }}</span>
          </div>
        </div>
        <div class="d-block">
          <label>口径说明</label>
          <p>{{ detail.item.caliber || '-' }}</p>
        </div>
        <div class="d-block">
          <label>计算公式</label>
          <p class="mono">{{ detail.item.formula || '-' }}</p>
        </div>
        <div class="d-grid">
          <div>
            <label>数据来源</label>
            {{ detail.item.source || '-' }}
          </div>
          <div>
            <label>关联模型数</label>
            {{ detail.item.modelCount }}
          </div>
          <div>
            <label>参考阈值</label>
            {{ detail.item.threshold || '-' }}
          </div>
        </div>
        <div class="d-block link-row">
          <NButton text type="primary" size="tiny" @click="router.push('/audit/warn/indicator')">
            前往预警指标字典
          </NButton>
        </div>
        <div class="d-block">
          <div class="sub-head"><span>操作留痕</span></div>
          <div v-if="!detailTraces.length" class="trace-empty">暂无本会话操作留痕</div>
          <div v-for="t in detailTraces" :key="t.at + t.action" class="trace-row">
            <span class="trace-time">{{ t.at }}</span>
            <span class="trace-action">{{ t.action }}</span>
            <span class="trace-note">{{ t.note }}</span>
            <span class="trace-operator">{{ t.operator }}</span>
          </div>
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NPopconfirm @positive-click="detail.item && removeOne(detail.item.id, detail.item.name)">
              <template #trigger>
                <NButton size="small" type="error" ghost :disabled="!detail.item">删除</NButton>
              </template>
              确认删除该指标？演示内存态，刷新复位。
            </NPopconfirm>
            <NButton size="small" type="primary" :disabled="!detail.item" @click="detail.item && openEdit(detail.item)">
              编辑
            </NButton>
            <NButton size="small" @click="detail.show = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.f-keyword {
  width: 240px;
}
.pc-note {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.f-select {
  width: 140px;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  display: block;
  max-width: 240px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
.link-row {
  padding-top: 8px;
  border-top: 1px solid var(--pv-border-soft);
}
@media (max-width: 1280px) {
  .d-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>

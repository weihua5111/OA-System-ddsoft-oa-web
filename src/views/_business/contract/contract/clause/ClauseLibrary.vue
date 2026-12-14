<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NPagination,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NText,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { PlusOutlined, SearchOutlined } from '@vicons/antd';
import PageBar from '../demo/PageBar.vue';
import {
  getClauseList,
  getClauseSummary,
  getClauseUsage,
  getTemplateList,
  saveClause,
  toggleClauseStatus
} from '../demo/api';
import {
  CLAUSE_CATEGORY_MAP,
  CLAUSE_STATUS_MAP,
  CLAUSE_TYPE_MAP,
  DEVIATION_MAP,
  RISK_LEVEL_MAP
} from '../demo/constants';
import type { Clause, ClauseCategory, ClauseType } from '../demo/types';

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

/* ------------------------------ 列表 ------------------------------ */
const query = reactive({
  keyword: '',
  category: '' as ClauseCategory | '',
  type: '' as ClauseType | '',
  status: '' as 'enabled' | 'disabled' | '',
  page: 1,
  pageSize: 10
});

const loading = ref(false);
const list = ref<Clause[]>([]);
const total = ref(0);

const summary = ref({
  total: 0,
  standard: 0,
  optional: 0,
  restricted: 0,
  disabled: 0,
  usageTotal: 0,
  majorDeviations: 0
});

async function load() {
  loading.value = true;
  try {
    const r = await getClauseList({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
      category: query.category || undefined,
      type: query.type || undefined,
      status: query.status || undefined
    });
    list.value = r.list;
    total.value = r.total;
    summary.value = await getClauseSummary();
  } finally {
    loading.value = false;
  }
}

function search() {
  query.page = 1;
  load();
}

function resetQuery() {
  Object.assign(query, { keyword: '', category: '', type: '', status: '', page: 1 });
  load();
}

const categoryOptions = [
  { label: '全部分类', value: '' },
  ...Object.entries(CLAUSE_CATEGORY_MAP).map(([value, v]) => ({ label: v.label, value }))
];
const typeOptions = [
  { label: '全部属性', value: '' },
  ...Object.entries(CLAUSE_TYPE_MAP).map(([value, v]) => ({ label: v.label, value }))
];
const statusOptions = [
  { label: '全部状态', value: '' },
  { label: '已启用', value: 'enabled' },
  { label: '已停用', value: 'disabled' }
];

/* ------------------------------ 表格 ------------------------------ */
const columns: DataTableColumns<Clause> = [
  {
    title: '条款编码',
    key: 'code',
    width: 108,
    render: row => h('span', { class: 'mono clause-code' }, row.code)
  },
  {
    title: '条款标题',
    key: 'title',
    minWidth: 280,
    render: row =>
      h('div', { class: 'clause-title-cell' }, [
        h('div', { class: 'clause-title' }, row.title),
        h('div', { class: 'clause-scenario' }, row.scenario)
      ])
  },
  {
    title: '分类',
    key: 'category',
    width: 116,
    render: row => {
      const m = CLAUSE_CATEGORY_MAP[row.category];
      return h('span', { class: 'cat-chip', style: { color: m.color, background: `${m.color}14` } }, m.label);
    }
  },
  {
    title: '属性',
    key: 'type',
    width: 104,
    render: row => {
      const m = CLAUSE_TYPE_MAP[row.type];
      return h(
        NTag,
        { size: 'small', bordered: false, color: { color: `${m.color}14`, textColor: m.color } },
        { default: () => m.label }
      );
    }
  },
  {
    title: '风险',
    key: 'riskLevel',
    width: 96,
    render: row => {
      const m = RISK_LEVEL_MAP[row.riskLevel];
      return h(
        NTag,
        { size: 'small', bordered: false, color: { color: `${m.color}14`, textColor: m.color } },
        { default: () => m.label }
      );
    }
  },
  {
    title: '引用',
    key: 'usageCount',
    width: 84,
    align: 'right',
    sorter: (a, b) => a.usageCount - b.usageCount,
    render: row => h('span', { class: 'numeric usage-count' }, `${row.usageCount} 次`)
  },
  { title: '更新时间', key: 'updatedAt', width: 112 },
  {
    title: '状态',
    key: 'status',
    width: 92,
    render: row => {
      const m = CLAUSE_STATUS_MAP[row.status];
      return h('span', { class: 'status-chip', style: { color: m.color } }, [
        h('i', { class: 'dot', style: { background: m.color } }),
        m.label
      ]);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 168,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 10, wrap: false }, () => [
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => openDetail(row) }, { default: () => '查看' }),
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => openEdit(row) }, { default: () => '编辑' }),
        h(
          NButton,
          { size: 'tiny', quaternary: true, onClick: () => handleToggle(row) },
          { default: () => (row.status === 'enabled' ? '停用' : '启用') }
        )
      ])
  }
];

/* ------------------------------ 详情 ------------------------------ */
const detailOpen = ref(false);
const detail = ref<Clause | null>(null);
const detailUsage = ref<
  Array<{ contractId: string; contractNo: string; contractName: string; deviation: 'none' | 'minor' | 'major' }>
>([]);
const detailTemplates = ref<string[]>([]);

async function openDetail(row: Clause) {
  detail.value = row;
  detailOpen.value = true;
  detailUsage.value = [];
  detailTemplates.value = [];
  const [usage, tpl] = await Promise.all([getClauseUsage(row.id), getTemplateList({ page: 1, pageSize: 100 })]);
  detailUsage.value = usage;
  detailTemplates.value = tpl.list.filter(t => row.templateIds.includes(t.id)).map(t => t.name);
}

function goContract(id: string) {
  detailOpen.value = false;
  router.push({ path: '/oa/contract/homes/text', query: { contractId: id } });
}

/* ------------------------------ 新增 / 编辑 ------------------------------ */
const editOpen = ref(false);
const editingId = ref('');
const saving = ref(false);
const form = reactive({
  code: '',
  title: '',
  category: 'payment' as ClauseCategory,
  type: 'standard' as ClauseType,
  riskLevel: 'low' as 'low' | 'medium' | 'high',
  content: '',
  scenario: '',
  variantsText: ''
});

function resetForm() {
  Object.assign(form, {
    code: '',
    title: '',
    category: 'payment' as ClauseCategory,
    type: 'standard' as ClauseType,
    riskLevel: 'low' as 'low' | 'medium' | 'high',
    content: '',
    scenario: '',
    variantsText: ''
  });
}

function openCreate() {
  editingId.value = '';
  resetForm();
  editOpen.value = true;
}

function openEdit(row: Clause) {
  editingId.value = row.id;
  Object.assign(form, {
    code: row.code,
    title: row.title,
    category: row.category,
    type: row.type,
    riskLevel: row.riskLevel,
    content: row.content,
    scenario: row.scenario,
    variantsText: row.variants.join('\n')
  });
  editOpen.value = true;
}

async function submitForm() {
  if (!form.title.trim()) {
    message.warning('请填写条款标题');
    return;
  }
  if (!form.content.trim()) {
    message.warning('请填写条款正文');
    return;
  }
  saving.value = true;
  try {
    await saveClause({
      id: editingId.value || undefined,
      code: form.code.trim() || undefined,
      title: form.title.trim(),
      category: form.category,
      type: form.type,
      riskLevel: form.riskLevel,
      content: form.content.trim(),
      scenario: form.scenario.trim(),
      variants: form.variantsText
        .split('\n')
        .map(v => v.trim())
        .filter(Boolean)
    });
    message.success(editingId.value ? '条款已更新' : '条款已新增');
    editOpen.value = false;
    await load();
  } finally {
    saving.value = false;
  }
}

function handleToggle(row: Clause) {
  const enabling = row.status === 'disabled';
  dialog.warning({
    title: enabling ? '启用条款' : '停用条款',
    content: enabling
      ? `启用后「${row.title}」可重新被合同引用，确认继续？`
      : `停用后「${row.title}」将不再出现在起草可选条款中，已引用的合同不受影响。`,
    positiveText: enabling ? '确认启用' : '确认停用',
    negativeText: '取消',
    onPositiveClick: async () => {
      await toggleClauseStatus(row.id);
      message.success(enabling ? '已启用' : '已停用');
      await load();
    }
  });
}

const activeCount = computed(() => summary.value.total - summary.value.disabled);

onMounted(load);
</script>

<template>
  <div class="clause-page ct-demo-page">
    <PageBar
      kicker="CLAUSE LIBRARY"
      title="条款库"
      subtitle="标准条款集中维护，起草时按条款引用，偏离自动标记并进入风险扫描"
    >
      <NButton type="primary" size="small" @click="openCreate">
        <template #icon><NIcon :component="PlusOutlined" /></template>
        新建条款
      </NButton>
    </PageBar>

    <!-- 指标条 -->
    <div class="stat-strip">
      <div class="stat-tile">
        <span class="stat-label">条款总数</span>
        <span class="stat-value">{{ summary.total }}</span>
        <span class="stat-extra">启用 {{ activeCount }} 条 · 停用 {{ summary.disabled }} 条</span>
      </div>
      <div class="stat-tile">
        <span class="stat-label">标准条款</span>
        <span class="stat-value">{{ summary.standard }}</span>
        <span class="stat-extra">可直接引用，无需额外审批</span>
      </div>
      <div class="stat-tile">
        <span class="stat-label">受限条款</span>
        <span class="stat-value" style="color: #dc2626">{{ summary.restricted }}</span>
        <span class="stat-extra">引用须法务与分管领导双重审批</span>
      </div>
      <div class="stat-tile">
        <span class="stat-label">累计引用</span>
        <span class="stat-value">{{ summary.usageTotal }}</span>
        <span class="stat-extra">全部合同条款引用次数</span>
      </div>
      <div class="stat-tile">
        <span class="stat-label">重大偏离</span>
        <span class="stat-value" style="color: #d97706">{{ summary.majorDeviations }}</span>
        <span class="stat-extra">合同文本与标准条款的重大差异处</span>
      </div>
    </div>

    <!-- 筛选 -->
    <NCard :bordered="false" class="filter-card mb-3">
      <div class="filter-row">
        <NInput
          v-model:value="query.keyword"
          placeholder="搜索条款编码、标题、正文关键词"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        >
          <template #prefix><NIcon :component="SearchOutlined" /></template>
        </NInput>
        <NSelect v-model:value="query.category" :options="categoryOptions" class="f-select" />
        <NSelect v-model:value="query.type" :options="typeOptions" class="f-select" />
        <NSelect v-model:value="query.status" :options="statusOptions" class="f-select-narrow" />
        <NButton type="primary" @click="search">查询</NButton>
        <NButton @click="resetQuery">重置</NButton>
      </div>
    </NCard>

    <!-- 列表 -->
    <NCard :bordered="false" class="table-card">
      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="list"
          :row-key="(r: Clause) => r.id"
          :scroll-x="1180"
          :bordered="false"
          size="small"
        />
        <div class="table-footer">
          <NText depth="3" class="text-12px">共 {{ total }} 条条款</NText>
          <NPagination
            v-model:page="query.page"
            v-model:page-size="query.pageSize"
            :item-count="total"
            :page-sizes="[10, 20, 50]"
            show-size-picker
            @update:page="load"
            @update:page-size="
              () => {
                query.page = 1;
                load();
              }
            "
          />
        </div>
      </NSpin>
    </NCard>

    <!-- 条款详情 -->
    <NDrawer v-model:show="detailOpen" :width="580" placement="right">
      <NDrawerContent v-if="detail" closable>
        <template #header>
          <div class="drawer-head">
            <span class="mono drawer-code">{{ detail.code }}</span>
            <span class="drawer-title">{{ detail.title }}</span>
          </div>
        </template>

        <div class="detail-tags">
          <span
            class="cat-chip"
            :style="{
              color: CLAUSE_CATEGORY_MAP[detail.category].color,
              background: `${CLAUSE_CATEGORY_MAP[detail.category].color}14`
            }"
          >
            {{ CLAUSE_CATEGORY_MAP[detail.category].label }}
          </span>
          <NTag
            size="small"
            :bordered="false"
            :color="{ color: `${CLAUSE_TYPE_MAP[detail.type].color}14`, textColor: CLAUSE_TYPE_MAP[detail.type].color }"
          >
            {{ CLAUSE_TYPE_MAP[detail.type].label }}
          </NTag>
          <NTag
            size="small"
            :bordered="false"
            :color="{
              color: `${RISK_LEVEL_MAP[detail.riskLevel].color}14`,
              textColor: RISK_LEVEL_MAP[detail.riskLevel].color
            }"
          >
            {{ RISK_LEVEL_MAP[detail.riskLevel].label }}
          </NTag>
          <NTag
            size="small"
            :bordered="false"
            :color="{
              color: `${CLAUSE_STATUS_MAP[detail.status].color}14`,
              textColor: CLAUSE_STATUS_MAP[detail.status].color
            }"
          >
            {{ CLAUSE_STATUS_MAP[detail.status].label }}
          </NTag>
        </div>

        <div class="detail-block">
          <div class="block-label">条款正文</div>
          <div class="clause-content">{{ detail.content }}</div>
        </div>

        <div class="detail-block">
          <div class="block-label">适用场景</div>
          <div class="block-text">{{ detail.scenario || '-' }}</div>
        </div>

        <div v-if="detail.variants.length" class="detail-block">
          <div class="block-label">备选表述（{{ detail.variants.length }}）</div>
          <ul class="variant-list">
            <li v-for="(v, i) in detail.variants" :key="i">{{ v }}</li>
          </ul>
        </div>

        <div class="detail-block">
          <div class="block-label">关联模板</div>
          <div v-if="detailTemplates.length" class="chip-row">
            <NTag v-for="t in detailTemplates" :key="t" size="small" :bordered="false" type="info">{{ t }}</NTag>
          </div>
          <div v-else class="block-text muted">未关联模板</div>
        </div>

        <div class="detail-block">
          <div class="block-label">引用合同（{{ detailUsage.length }}）</div>
          <div v-if="detailUsage.length" class="usage-list">
            <div v-for="u in detailUsage" :key="u.contractId" class="usage-row" @click="goContract(u.contractId)">
              <div class="usage-main">
                <span class="mono usage-no">{{ u.contractNo }}</span>
                <span class="usage-name">{{ u.contractName }}</span>
              </div>
              <NTag
                size="tiny"
                :bordered="false"
                :color="{ color: `${DEVIATION_MAP[u.deviation].color}14`, textColor: DEVIATION_MAP[u.deviation].color }"
              >
                {{ DEVIATION_MAP[u.deviation].label }}
              </NTag>
            </div>
          </div>
          <div v-else class="block-text muted">暂未被合同引用</div>
        </div>

        <template #footer>
          <div class="flex justify-end gap-2">
            <NButton @click="openEdit(detail)">编辑条款</NButton>
            <NButton type="primary" @click="detailOpen = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑 -->
    <NModal v-model:show="editOpen" preset="card" :title="editingId ? '编辑条款' : '新建条款'" style="width: 680px">
      <NForm label-placement="top">
        <div class="form-grid">
          <NFormItem label="条款编码">
            <NInput v-model:value="form.code" placeholder="如 PAY-006，留空自动生成" />
          </NFormItem>
          <NFormItem label="条款标题" required>
            <NInput v-model:value="form.title" placeholder="如 分期付款（30/60/10）" />
          </NFormItem>
          <NFormItem label="分类">
            <NSelect
              v-model:value="form.category"
              :options="Object.entries(CLAUSE_CATEGORY_MAP).map(([value, v]) => ({ label: v.label, value }))"
            />
          </NFormItem>
          <NFormItem label="条款属性">
            <NSelect
              v-model:value="form.type"
              :options="Object.entries(CLAUSE_TYPE_MAP).map(([value, v]) => ({ label: v.label, value }))"
            />
          </NFormItem>
          <NFormItem label="风险等级">
            <NSelect
              v-model:value="form.riskLevel"
              :options="Object.entries(RISK_LEVEL_MAP).map(([value, v]) => ({ label: v.label, value }))"
            />
          </NFormItem>
          <NFormItem label="适用场景">
            <NInput v-model:value="form.scenario" placeholder="说明该条款的适用范围" />
          </NFormItem>
        </div>
        <NFormItem label="条款正文" required>
          <NInput
            v-model:value="form.content"
            type="textarea"
            :rows="5"
            placeholder="填写标准表述全文，起草引用时直接带入合同"
          />
        </NFormItem>
        <NFormItem label="备选表述（每行一条，选填）">
          <NInput
            v-model:value="form.variantsText"
            type="textarea"
            :rows="2"
            placeholder="如：预付款比例可下调至 20%"
          />
        </NFormItem>
        <div class="form-tip">
          <NText depth="3" class="text-12px">
            「{{ CLAUSE_TYPE_MAP[form.type].label }}」：{{ CLAUSE_TYPE_MAP[form.type].desc }}
          </NText>
        </div>
      </NForm>

      <template #footer>
        <div class="flex justify-end gap-2">
          <NButton @click="editOpen = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="submitForm">保存</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
/* 20261204-chenweihua：演示页沿用 contract-demo 的 CSS 变量名，
   在此映射到系统主题令牌，明暗主题跟随系统，不改动全局样式 */
.clause-page {
  --brand: rgb(var(--primary-color));
  --brand-deep: rgb(var(--primary-color));
  --brand-soft: rgb(var(--primary-color) / 0.1);
  --ink: rgb(var(--base-text-color));
  --ink-secondary: rgb(var(--base-text-color) / 0.72);
  --ink-muted: rgb(var(--base-text-color) / 0.5);
  --line: rgb(var(--base-text-color) / 0.1);
  --surface: rgb(var(--container-bg-color));
  --surface-subtle: rgb(var(--base-text-color) / 0.04);
  --shadow: none;
  --success: #16a34a;
  --warning: #d97706;
  max-width: 1560px;
  margin: 0 auto;
  padding: 2px 0 20px;
}

.stat-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(168px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.stat-tile {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 13px 16px 14px;
  min-width: 0;
}
.stat-label {
  display: block;
  font-size: 12.5px;
  color: var(--ink-muted);
  margin-bottom: 5px;
}
.stat-value {
  display: block;
  font-size: 19px;
  font-weight: 700;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}
.stat-extra {
  display: block;
  font-size: 11.5px;
  color: var(--ink-muted);
  margin-top: 4px;
}
.enterprise-card {
  border-radius: 10px;
}

.filter-card {
  border-radius: 10px;
}
.filter-card :deep(.n-card__content) {
  padding: 12px 16px;
}
.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.f-keyword {
  flex: 1 1 260px;
  min-width: 200px;
  max-width: 360px;
}
.f-select {
  width: 150px;
}
.f-select-narrow {
  width: 120px;
}

.table-card {
  border-radius: 10px;
}
.table-card :deep(.n-card__content) {
  padding: 4px 4px 8px;
}
.table-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px 4px;
}

.clause-code {
  font-size: 12px;
  color: var(--ink-muted);
}
.clause-title-cell {
  min-width: 0;
}
.clause-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ink);
}
.clause-scenario {
  font-size: 11.5px;
  color: var(--ink-muted);
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cat-chip {
  display: inline-block;
  padding: 1px 7px;
  border-radius: 5px;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 18px;
}
.usage-count {
  font-size: 12.5px;
  color: var(--ink-secondary);
}
.status-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
}
.status-chip .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;
}

.drawer-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.drawer-code {
  font-size: 12px;
  color: var(--ink-muted);
  flex-shrink: 0;
}
.drawer-title {
  font-size: 15px;
  font-weight: 650;
  color: var(--ink);
}
.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 4px;
}
.detail-block {
  margin-top: 18px;
}
.block-label {
  font-size: 12px;
  font-weight: 650;
  color: var(--ink-muted);
  letter-spacing: 0.04em;
  margin-bottom: 7px;
}
.block-text {
  font-size: 13px;
  color: var(--ink);
  line-height: 1.7;
}
.block-text.muted {
  color: var(--ink-muted);
}
.clause-content {
  font-size: 13px;
  line-height: 1.85;
  color: var(--ink);
  background: var(--surface-subtle);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 12px 14px;
  text-align: justify;
}
.variant-list {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.8;
  color: var(--ink-secondary);
}
.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.usage-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.usage-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
  cursor: pointer;
  transition:
    background 0.15s,
    border-color 0.15s;
}
.usage-row:hover {
  background: var(--surface-subtle);
  border-color: var(--brand);
}
.usage-main {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.usage-no {
  font-size: 11.5px;
  color: var(--ink-muted);
  flex-shrink: 0;
}
.usage-name {
  font-size: 12.5px;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}
.form-tip {
  margin-top: -4px;
}
@media (max-width: 720px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
  .f-select,
  .f-select-narrow {
    width: 100%;
  }
}
</style>

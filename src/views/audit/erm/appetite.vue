<script setup lang="ts">
// 20261225-chenweihua：FE-ERM-01 风险偏好管理。
// 一级/二级风险类别偏好声明、风险容忍度、偏好指标与阈值、年度偏好审批状态；
// 支持新增/编辑/提交审批/批准/发布；详情抽屉展示全字段与审批轨迹。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { ermApi } from '../api/erm-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AppetiteStatus, ErmAppetite } from '../demo/ext/erm';
import PageAiAdvice from '../components/PageAiAdvice.vue';

defineOptions({ name: 'ErmAppetite' });

const STATUS_MAP: Record<AppetiteStatus, string> = {
  DRAFT: '草稿',
  SUBMITTED: '待审批',
  APPROVED: '已批准',
  PUBLISHED: '已发布'
};

function statusTagType(s: AppetiteStatus): 'default' | 'info' | 'warning' | 'success' {
  if (s === 'SUBMITTED') return 'info';
  if (s === 'APPROVED') return 'warning';
  if (s === 'PUBLISHED') return 'success';
  return 'default';
}

const loading = ref(false);
const err = ref('');
const rows = ref<ErmAppetite[]>([]);
const total = ref(0);
const categories = ref<string[]>([]);

const query = reactive({
  keyword: '',
  level1Category: null as string | null,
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

const stats = ref({ submitted: 0, approved: 0, published: 0 });

async function loadStats(): Promise<void> {
  const page = await ermApi.appetite.page({ pageNum: 1, pageSize: 500 });
  const list = page.rows || [];
  stats.value = {
    submitted: list.filter(a => a.status === 'SUBMITTED').length,
    approved: list.filter(a => a.status === 'APPROVED').length,
    published: list.filter(a => a.status === 'PUBLISHED').length
  };
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await ermApi.appetite.page({
      keyword: query.keyword.trim() || undefined,
      level1Category: query.level1Category || undefined,
      status: query.status || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
    await loadStats();
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadCategories(): Promise<void> {
  try {
    categories.value = await ermApi.appetite.categories();
  } catch {
    categories.value = [];
  }
}

onMounted(async () => {
  await loadCategories();
  await load();
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.level1Category = null;
  query.status = null;
  query.pageNum = 1;
  load();
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (r: ErmAppetite) => h('span', { class: 'mono' }, r.code) },
  {
    title: '风险类别',
    key: 'level1Category',
    minWidth: 150,
    render: (r: ErmAppetite) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, r.level1Category), h('div', { class: 'sub' }, r.level2Category)])
  },
  {
    title: '偏好指标与阈值',
    key: 'indicatorName',
    minWidth: 180,
    render: (r: ErmAppetite) =>
      h('div', { class: 'cell-stack' }, [
        h('div', {}, r.indicatorName),
        h('div', { class: 'sub' }, `${r.thresholdOp} ${r.thresholdValue}${r.thresholdUnit}`)
      ])
  },
  { title: '偏好声明', key: 'statement', minWidth: 220, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: ErmAppetite) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    render: (r: ErmAppetite) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ];
      if (r.status !== 'PUBLISHED') {
        btns.push(h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'));
      }
      if (r.status === 'DRAFT') {
        btns.push(
          h(
            NButton,
            { text: true, type: 'info', size: 'tiny', onClick: () => runAction(r, 'submit') },
            () => '提交审批'
          )
        );
      }
      if (r.status === 'SUBMITTED') {
        btns.push(
          h(
            NButton,
            { text: true, type: 'warning', size: 'tiny', onClick: () => runAction(r, 'approve') },
            () => '批准'
          )
        );
      }
      if (r.status === 'APPROVED') {
        btns.push(
          h(
            NButton,
            { text: true, type: 'success', size: 'tiny', onClick: () => runAction(r, 'publish') },
            () => '发布'
          )
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    level1Category: '',
    level2Category: '',
    statement: '',
    toleranceDesc: '',
    indicatorName: '',
    thresholdOp: '<=' as '<=' | '>=',
    thresholdValue: 0,
    thresholdUnit: '',
    ownerDept: '',
    ownerName: ''
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = {
    level1Category: '',
    level2Category: '',
    statement: '',
    toleranceDesc: '',
    indicatorName: '',
    thresholdOp: '<=',
    thresholdValue: 1,
    thresholdUnit: '',
    ownerDept: '',
    ownerName: ''
  };
  modal.show = true;
}

function openEdit(item: ErmAppetite): void {
  modal.mode = 'edit';
  modal.id = item.id;
  modal.form = {
    level1Category: item.level1Category,
    level2Category: item.level2Category,
    statement: item.statement,
    toleranceDesc: item.toleranceDesc,
    indicatorName: item.indicatorName,
    thresholdOp: item.thresholdOp,
    thresholdValue: item.thresholdValue,
    thresholdUnit: item.thresholdUnit,
    ownerDept: item.ownerDept,
    ownerName: item.ownerName
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.level1Category) {
    toastError('请选择一级风险类别');
    return;
  }
  if (!f.level2Category.trim()) {
    toastError('请填写二级风险类别');
    return;
  }
  if (!f.statement.trim()) {
    toastError('请填写偏好声明内容');
    return;
  }
  if (!f.indicatorName.trim()) {
    toastError('请填写偏好指标名称');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await ermApi.appetite.create(f);
      toastOk('偏好声明已创建为草稿');
    } else {
      await ermApi.appetite.update(modal.id, f);
      toastOk('偏好声明已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 状态流转 ----------------

async function runAction(item: ErmAppetite, action: 'submit' | 'approve' | 'publish'): Promise<void> {
  try {
    if (action === 'submit') await ermApi.appetite.submit(item.id);
    if (action === 'approve') await ermApi.appetite.approve(item.id);
    if (action === 'publish') await ermApi.appetite.publish(item.id);
    toastOk('操作已完成');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as ErmAppetite | null });

async function openDetail(item: ErmAppetite): Promise<void> {
  try {
    detail.item = await ermApi.appetite.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}
</script>

<template>
  <AuditPage title="风险偏好管理" desc="风险偏好声明、容忍度、偏好指标与阈值及年度审批发布状态">
    <PageAiAdvice page-key="erm/appetite" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.level1Category"
          size="small"
          placeholder="一级风险类别"
          clearable
          :options="categories.map(c => ({ label: c, value: c }))"
          style="width: 180px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="审批状态"
          clearable
          :options="Object.entries(STATUS_MAP).map(([value, label]) => ({ label, value }))"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 类别 / 指标 / 声明"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增偏好声明</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ total }}</span>
        <span class="stat-label">偏好声明总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.submitted }}</span>
        <span class="stat-label">待审批</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.approved }}</span>
        <span class="stat-label">已批准</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.published }}</span>
        <span class="stat-label">已发布</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ categories.length }}</span>
        <span class="stat-label">覆盖风险类别</span>
      </div>
    </div>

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
          :row-key="(r: ErmAppetite) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无偏好声明记录" size="small" />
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
    </div>

    <!-- 新增 / 编辑 -->
    <NDrawer v-model:show="modal.show" :width="680" placement="right">
      <NDrawerContent :title="modal.mode === 'create' ? '新增风险偏好声明' : '编辑风险偏好声明'" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>一级类别</label>
            <NSelect
              v-model:value="modal.form.level1Category"
              size="small"
              :options="categories.map(c => ({ label: c, value: c }))"
            />
          </div>
          <div class="f-row">
            <label>二级类别</label>
            <NInput v-model:value="modal.form.level2Category" size="small" placeholder="如：信用风险" />
          </div>
          <div class="f-row span2">
            <label>偏好指标</label>
            <NInput v-model:value="modal.form.indicatorName" size="small" placeholder="如：年度汇兑损失率" />
          </div>
          <div class="f-row">
            <label>阈值方向</label>
            <NSelect
              v-model:value="modal.form.thresholdOp"
              size="small"
              :options="[
                { label: '不超过（≤）', value: '<=' },
                { label: '不低于（≥）', value: '>=' }
              ]"
            />
          </div>
          <div class="f-row">
            <label>阈值数值</label>
            <NInput v-model:value="modal.form.thresholdValue" type="number" size="small" />
          </div>
          <div class="f-row">
            <label>单位</label>
            <NInput v-model:value="modal.form.thresholdUnit" size="small" placeholder="如：% / 次" />
          </div>
          <div class="f-row">
            <label>责任部门</label>
            <NInput v-model:value="modal.form.ownerDept" size="small" />
          </div>
          <div class="f-row">
            <label>责任人</label>
            <NInput v-model:value="modal.form.ownerName" size="small" />
          </div>
          <div class="f-row span2">
            <label>偏好声明</label>
            <NInput v-model:value="modal.form.statement" type="textarea" size="small" :rows="3" />
          </div>
          <div class="f-row span2">
            <label>容忍度说明</label>
            <NInput v-model:value="modal.form.toleranceDesc" type="textarea" size="small" :rows="3" />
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
          <div class="d-name">{{ detail.item.level1Category }} · {{ detail.item.level2Category }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>偏好指标</label>
            {{ detail.item.indicatorName }}
          </div>
          <div>
            <label>阈值</label>
            {{ detail.item.thresholdOp }} {{ detail.item.thresholdValue }}{{ detail.item.thresholdUnit }}
          </div>
          <div>
            <label>年度</label>
            {{ detail.item.year }} 年
          </div>
        </div>

        <div class="d-block">
          <label>偏好声明</label>
          <p>{{ detail.item.statement }}</p>
        </div>
        <div class="d-block">
          <label>风险容忍度说明</label>
          <p>{{ detail.item.toleranceDesc || '-' }}</p>
        </div>

        <div class="d-grid">
          <div>
            <label>责任部门</label>
            {{ detail.item.ownerDept }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.ownerName || '-' }}
          </div>
          <div>
            <label>审批人</label>
            {{ detail.item.approver || '待审批' }}
          </div>
        </div>

        <div class="d-block">
          <label>更新时间</label>
          <p>{{ detail.item.updatedAt }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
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
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub) {
  font-size: 11px;
  color: var(--pv-muted);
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
</style>

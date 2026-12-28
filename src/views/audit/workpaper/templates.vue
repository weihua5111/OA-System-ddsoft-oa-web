<script setup lang="ts">
// 20261226：需求追溯 FE-W04-03（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-H01 底稿模板库。
// 模板编号 / 名称 / 适用业务循环 / 底稿类型 / 版本 / 使用次数 / 状态；筛选 + 分页；新建模板、启用停用、复制版本、详情抽屉（结构与字段清单）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { workpaperApi } from '../api/workpaper-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  CYCLE_OPTIONS,
  TEMPLATE_STATUS_MAP,
  TEMPLATE_STATUS_OPTIONS,
  TEMPLATE_TYPE_OPTIONS
} from '../demo/ext/workpaper-ext';
import { c04Advice, downloadCsv, useBatchDelete } from '../demo/ext/depth-C04';
import type { TemplateStatus, WorkpaperTemplate } from '../demo/ext/workpaper-ext';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditWorkpaperTemplates' });

const loading = ref(false);
const err = ref('');
const rows = ref<WorkpaperTemplate[]>([]);
const total = ref(0);

const query = reactive({
  keyword: '',
  cycle: null as string | null,
  wpType: null as string | null,
  status: null as string | null,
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

const stats = reactive({ total: 0, enabled: 0, draft: 0, useCount: 0 });

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await workpaperApi.template.page({ ...query });
    rows.value = page.rows;
    total.value = page.total;
    const all = await workpaperApi.template.page({ pageNum: 1, pageSize: 500 });
    stats.total = all.total;
    stats.enabled = all.rows.filter(t => t.status === 'ENABLED').length;
    stats.draft = all.rows.filter(t => t.status === 'DRAFT').length;
    stats.useCount = all.rows.reduce((acc, t) => acc + t.useCount, 0);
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
  query.cycle = null;
  query.wpType = null;
  query.status = null;
  query.pageNum = 1;
  load();
}

// ---------------- 新建 / 编辑弹窗 ----------------

const modal = reactive({
  show: false,
  saving: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: { name: '', cycle: CYCLE_OPTIONS[0], wpType: TEMPLATE_TYPE_OPTIONS[0], desc: '' }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = { name: '', cycle: CYCLE_OPTIONS[0], wpType: TEMPLATE_TYPE_OPTIONS[0], desc: '' };
  modal.show = true;
}

function openEdit(t: WorkpaperTemplate): void {
  modal.mode = 'edit';
  modal.id = t.id;
  modal.form = { name: t.name, cycle: t.cycle, wpType: t.wpType, desc: t.desc };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写模板名称');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await workpaperApi.template.create(modal.form);
      toastOk('模板已创建');
    } else {
      await workpaperApi.template.update(modal.id, modal.form);
      toastOk('模板信息已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const detail = reactive({ show: false, item: null as WorkpaperTemplate | null });

async function removeTemplate(t: WorkpaperTemplate): Promise<void> {
  try {
    await workpaperApi.template.remove(t.id);
    toastOk('草稿模板已删除');
    if (detail.item?.id === t.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// r3：批量勾选删除（仅未使用草稿，复用带守卫 template.remove）
const batch = useBatchDelete<WorkpaperTemplate>(
  id => workpaperApi.template.remove(id),
  () => rows.value,
  {
    reload: load,
    canRemove: t => t.status === 'DRAFT' && t.useCount === 0,
    nameOf: t => t.name
  }
);

async function onBatchRemove(): Promise<void> {
  const result = await batch.runBatchDelete();
  if (result.ok) toastOk(`已批量删除 ${result.ok} 个草稿模板`);
  if (result.failed.length) toastError(result.failed.join('；'));
}

async function exportCsv(): Promise<void> {
  try {
    const page = await workpaperApi.template.page({ pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前没有可导出的模板');
      return;
    }
    downloadCsv(
      '底稿模板库导出.csv',
      ['模板编号', '模板名称', '业务循环', '底稿类型', '版本', '使用次数', '状态', '说明'],
      list.map(t => [t.code, t.name, t.cycle, t.wpType, t.version, t.useCount, TEMPLATE_STATUS_MAP[t.status], t.desc])
    );
    toastOk(`已导出 ${list.length} 个模板（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

// ---------------- 状态 / 复制 ----------------

async function toggleStatus(t: WorkpaperTemplate): Promise<void> {
  const next: TemplateStatus = t.status === 'ENABLED' ? 'DISABLED' : 'ENABLED';
  try {
    await workpaperApi.template.toggleStatus(t.id, next);
    toastOk(next === 'ENABLED' ? '模板已启用' : '模板已停用');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function copyVersion(t: WorkpaperTemplate): Promise<void> {
  try {
    await workpaperApi.template.copyVersion(t.id);
    toastOk('已复制为新版本模板');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情抽屉 ----------------

async function openDetail(t: WorkpaperTemplate): Promise<void> {
  try {
    detail.item = await workpaperApi.template.get(t.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

function statusTagType(s: TemplateStatus): 'success' | 'default' | 'warning' {
  if (s === 'ENABLED') return 'success';
  if (s === 'DRAFT') return 'warning';
  return 'default';
}

type TemplateField = WorkpaperTemplate['fields'][number];

const columns = [
  { type: 'selection' as const, width: 40 },
  { title: '模板编号', key: 'code', width: 90, render: (r: WorkpaperTemplate) => h('span', { class: 'mono' }, r.code) },
  {
    title: '模板名称',
    key: 'name',
    minWidth: 200,
    render: (r: WorkpaperTemplate) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  { title: '业务循环', key: 'cycle', width: 110 },
  { title: '底稿类型', key: 'wpType', width: 90 },
  {
    title: '版本',
    key: 'version',
    width: 80,
    render: (r: WorkpaperTemplate) => h('span', { class: 'mono' }, r.version)
  },
  {
    title: '使用次数',
    key: 'useCount',
    width: 90,
    render: (r: WorkpaperTemplate) => h('span', { class: 'num' }, String(r.useCount))
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: WorkpaperTemplate) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => TEMPLATE_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 220,
    render: (r: WorkpaperTemplate) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => copyVersion(r) }, () => '复制版本'),
        h(
          NButton,
          {
            text: true,
            type: r.status === 'ENABLED' ? 'warning' : 'success',
            size: 'tiny',
            onClick: () => toggleStatus(r)
          },
          () => (r.status === 'ENABLED' ? '停用' : '启用')
        ),
        r.status === 'DRAFT' && r.useCount === 0
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeTemplate(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除未使用草稿模板「${r.name}」？`
              }
            )
          : null
      ])
  }
];

const fieldColumns = [
  { title: '字段名称', key: 'label', minWidth: 180 },
  { title: '字段类型', key: 'type', width: 140, render: (r: TemplateField) => h('span', { class: 'mono' }, r.type) }
];
</script>

<template>
  <AuditPage title="底稿模板库" desc="标准化底稿模板：适用业务循环、底稿类型、版本与字段结构，可复制复用">
    <AiAdvice :advice="c04Advice('workpaper/templates')" page-key="workpaper/templates" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="模板编号 / 名称"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.cycle"
          size="small"
          placeholder="业务循环"
          clearable
          :options="CYCLE_OPTIONS.map(v => ({ label: v, value: v }))"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.wpType"
          size="small"
          placeholder="底稿类型"
          clearable
          :options="TEMPLATE_TYPE_OPTIONS.map(v => ({ label: v, value: v }))"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="TEMPLATE_STATUS_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NPopconfirm @positive-click="onBatchRemove">
        <template #trigger>
          <NButton
            size="small"
            type="error"
            :disabled="!batch.checkedKeys.value.length"
            :loading="batch.batchLoading.value"
          >
            批量删除<template v-if="batch.checkedKeys.value.length">（{{ batch.checkedKeys.value.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ batch.checkedKeys.value.length }} 个模板？仅未被使用的草稿可删除，启用模板保留版本轨迹。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新建模板</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">模板总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.enabled }}</span>
        <span class="stat-label">启用中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.draft }}</span>
        <span class="stat-label">草稿</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.useCount }}</span>
        <span class="stat-label">累计使用次数</span>
      </div>
    </div>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <PanelCard title="模板清单" :extra="`共 ${total} 个模板`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: WorkpaperTemplate) => r.id"
          :checked-row-keys="batch.checkedKeys.value"
          @update:checked-row-keys="batch.onCheckedRowKeys"
        >
          <template #empty>
            <NEmpty description="暂无底稿模板" size="small" />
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

    <!-- 新建 / 编辑模板 -->
    <NDrawer v-model:show="modal.show" :width="620" placement="right">
      <NDrawerContent :title="modal.mode === 'create' ? '新建底稿模板' : '编辑底稿模板'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              模板名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" placeholder="如：货币资金实质性程序底稿" />
          </div>
          <div class="f-row">
            <label>业务循环</label>
            <NSelect
              v-model:value="modal.form.cycle"
              size="small"
              :options="CYCLE_OPTIONS.map(v => ({ label: v, value: v }))"
            />
          </div>
          <div class="f-row">
            <label>底稿类型</label>
            <NSelect
              v-model:value="modal.form.wpType"
              size="small"
              :options="TEMPLATE_TYPE_OPTIONS.map(v => ({ label: v, value: v }))"
            />
          </div>
          <div class="f-row span2">
            <label>模板说明</label>
            <NInput
              v-model:value="modal.form.desc"
              type="textarea"
              size="small"
              :rows="3"
              placeholder="适用范围与编制要点"
            />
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

    <!-- 模板详情 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ TEMPLATE_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
            <span>版本 {{ detail.item.version }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>业务循环</label>
            {{ detail.item.cycle }}
          </div>
          <div>
            <label>底稿类型</label>
            {{ detail.item.wpType }}
          </div>
          <div>
            <label>使用次数</label>
            {{ detail.item.useCount }}
          </div>
        </div>
        <div class="d-block">
          <label>模板说明</label>
          <p>{{ detail.item.desc || '-' }}</p>
        </div>
        <div class="d-block">
          <label>模板结构与字段清单</label>
          <NDataTable
            class="dt"
            :columns="fieldColumns"
            :data="detail.item.fields"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: TemplateField) => r.key"
          >
            <template #empty>
              <NEmpty description="暂无字段清单" size="small" />
            </template>
          </NDataTable>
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
.dt :deep(.num),
.num {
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
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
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
</style>

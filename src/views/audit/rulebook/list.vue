<script setup lang="ts">
// 20261225-chenweihua：FE-W27-01 实施细则领域库。
// 领域卡片网格：条目数 / 关键控制点 / 风险数 / 授权事项 / 检查表题数；领域 / 关键词 / 状态筛选 + 分页；点击卡片进入领域详情；支持新增领域（内存）。
// 数据出口：rulebookApi.domain。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { rulebookApi } from '../api/rulebook-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  type C11ExportColumn,
  type C11Field,
  C11FormModal,
  applyOverlay,
  exportRowsCsv,
  overlayRemove,
  overlayUpdate
} from '../demo/ext/depth-C11';
import type { RulebookDomain } from '../demo/ext/rulebook-ext';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditRulebookList' });

const OV_KEY = 'c11-rb-domain';
const EDIT_FIELDS: C11Field[] = [
  { key: 'name', label: '领域名称', required: true, span: true },
  { key: 'ownerDept', label: '归口部门' },
  { key: 'ownerName', label: '责任人' },
  {
    key: 'status',
    label: '状态',
    type: 'select',
    options: [
      { label: '启用', value: 'ENABLE' },
      { label: '停用', value: 'DISABLE' }
    ]
  }
];

const router = useRouter();

const loading = ref(false);
const err = ref('');
const rows = ref<RulebookDomain[]>([]);
const total = ref(0);

const query = reactive({
  keyword: '',
  status: null as 'ENABLE' | 'DISABLE' | null,
  pageNum: 1,
  pageSize: 8
});

const STATUS_OPTIONS = [
  { label: '启用', value: 'ENABLE' },
  { label: '停用', value: 'DISABLE' }
];

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await rulebookApi.domain.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = applyOverlay(OV_KEY, page.rows || []);
    total.value = page.total || 0;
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

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.status = null;
  query.pageNum = 1;
  load();
}

function openDetail(d: RulebookDomain): void {
  router.push(`/audit/rulebook/detail/${d.code}`);
}

// ---------------- 新增领域 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { name: '', ownerDept: '', ownerName: '' }
});

function openCreate(): void {
  createModal.form = { name: '', ownerDept: '', ownerName: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.name.trim()) {
    toastError('请填写领域名称');
    return;
  }
  createModal.saving = true;
  try {
    await rulebookApi.domain.create({
      name: createModal.form.name.trim(),
      ownerDept: createModal.form.ownerDept.trim(),
      ownerName: createModal.form.ownerName.trim()
    });
    toastOk('领域已创建');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 编辑 / 停用 / 删除 / 导出（演示内存态） ----------------

const editModal = reactive({ show: false, saving: false, id: '', form: {} as Record<string, unknown> });
function openEdit(d: RulebookDomain): void {
  editModal.id = d.id;
  editModal.form = { name: d.name, ownerDept: d.ownerDept, ownerName: d.ownerName, status: d.status };
  editModal.show = true;
}
async function submitEdit(): Promise<void> {
  const f = editModal.form;
  if (!String(f.name || '').trim()) {
    toastError('请填写领域名称');
    return;
  }
  editModal.saving = true;
  try {
    overlayUpdate(OV_KEY, editModal.id, { patch: { ...f }, action: '编辑实施细则领域', detail: String(f.name) });
    editModal.show = false;
    toastOk('领域已保存（演示内存态，刷新还原）');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}
function toggleStatus(d: RulebookDomain): void {
  const status = d.status === 'ENABLE' ? 'DISABLE' : 'ENABLE';
  overlayUpdate(OV_KEY, d.id, {
    patch: { status },
    action: status === 'ENABLE' ? '启用领域' : '停用领域',
    detail: d.name
  });
  toastOk(status === 'ENABLE' ? '已启用（演示态）' : '已停用（演示态）');
  load();
}
async function removeDomain(d: RulebookDomain): Promise<void> {
  overlayRemove(OV_KEY, d.id, { action: '删除实施细则领域', detail: d.name });
  toastOk('已删除（演示内存态）');
  await load();
}
async function exportCsv(): Promise<void> {
  try {
    const page = await rulebookApi.domain.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      pageNum: 1,
      pageSize: 5000
    });
    const data = applyOverlay(OV_KEY, page.rows || []);
    const columns: C11ExportColumn<RulebookDomain>[] = [
      { title: '编号', key: 'code' },
      { title: '领域名称', key: 'name' },
      { title: '归口部门', key: 'ownerDept' },
      { title: '责任人', key: 'ownerName' },
      { title: '状态', format: r => (r.status === 'ENABLE' ? '启用' : '停用') },
      { title: '细则条目', key: 'itemCount' },
      { title: '控制点', key: 'controlCount' },
      { title: '风险数', key: 'riskCount' },
      { title: '授权事项', key: 'authCount' },
      { title: '检查表题', key: 'checklistCount' }
    ];
    exportRowsCsv({ fileBase: '实施细则领域库', title: '实施细则领域库', columns, rows: data });
    toastOk(`已导出 ${data.length} 个领域（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

onMounted(load);
</script>

<template>
  <AuditPage
    title="实施细则领域库"
    desc="按业务领域归集的内控实施细则：业务目标、风险、流程、控制点、授权矩阵与检查表题；点击卡片进入领域详情"
  >
    <PageAiAdvice page-key="rulebook/list" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="领域名称 / 编号 / 部门 / 责任人"
          clearable
          style="width: 260px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增领域</NButton>
    </template>

    <NSpin :show="loading">
      <PanelCard title="">
        <div v-if="err" class="err">加载失败：{{ err }}</div>

        <div class="cards">
          <div v-for="d in rows" :key="d.id" class="card" @click="openDetail(d)">
            <div class="card-head">
              <div class="card-title">
                <span class="mono">{{ d.code }}</span>
                <span class="name">{{ d.name }}</span>
              </div>
              <NTag size="small" :bordered="false" :type="d.status === 'ENABLE' ? 'success' : 'default'">
                {{ d.status === 'ENABLE' ? '启用' : '停用' }}
              </NTag>
            </div>
            <div class="card-owner">归口部门：{{ d.ownerDept }} · 责任人：{{ d.ownerName }}</div>
            <div class="card-metrics">
              <div class="metric">
                <span class="metric-num">{{ d.itemCount }}</span>
                <span class="metric-label">细则条目</span>
              </div>
              <div class="metric">
                <span class="metric-num">{{ d.controlCount }}</span>
                <span class="metric-label">关键控制点</span>
              </div>
              <div class="metric">
                <span class="metric-num">{{ d.riskCount }}</span>
                <span class="metric-label">风险数</span>
              </div>
              <div class="metric">
                <span class="metric-num">{{ d.authCount }}</span>
                <span class="metric-label">授权事项</span>
              </div>
              <div class="metric">
                <span class="metric-num">{{ d.checklistCount }}</span>
                <span class="metric-label">检查表题</span>
              </div>
            </div>
            <div class="card-ops" @click.stop>
              <NButton text type="primary" size="tiny" @click="openDetail(d)">进入详情</NButton>
              <NButton text type="primary" size="tiny" @click="openEdit(d)">编辑</NButton>
              <NButton text :type="d.status === 'ENABLE' ? 'warning' : 'success'" size="tiny" @click="toggleStatus(d)">
                {{ d.status === 'ENABLE' ? '停用' : '启用' }}
              </NButton>
              <NPopconfirm @positive-click="removeDomain(d)">
                <template #trigger>
                  <NButton text type="error" size="tiny">删除</NButton>
                </template>
                确认删除领域「{{ d.name }}」？演示态刷新后还原。
              </NPopconfirm>
            </div>
          </div>
          <div v-if="!rows.length && !loading"><NEmpty description="暂无符合条件的业务领域" size="small" /></div>
        </div>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 新增领域弹窗 -->
    <NModal v-model:show="createModal.show" preset="card" :style="{ width: '480px' }" title="新增实施细则领域">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            领域名称
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.name" size="small" maxlength="60" />
        </div>
        <div class="f-row">
          <label>归口部门</label>
          <NInput v-model:value="createModal.form.ownerDept" size="small" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="createModal.form.ownerName" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>

    <C11FormModal
      v-model:show="editModal.show"
      title="编辑实施细则领域"
      :fields="EDIT_FIELDS"
      :model="editModal.form"
      :saving="editModal.saving"
      @save="submitEdit"
    />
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
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
}
.card {
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
  cursor: pointer;
  min-width: 0;
  transition: border-color 0.15s ease;
}
.card:hover {
  border-color: var(--pv-primary);
}
.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.card-title {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.card-title .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.card-title .name {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.card-owner {
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.card-metrics {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.metric {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 0;
}
.metric-num {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.metric-label {
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.err {
  margin-bottom: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 90px minmax(0, 1fr);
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
.card-ops {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--pv-border-soft);
}
</style>

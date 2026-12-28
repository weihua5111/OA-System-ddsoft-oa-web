<script setup lang="ts">
// 20261225-chenweihua：FE-W31-09 GRC 能力模型。
// 能力域卡片（等级 + 得分条）+ 能力清单表（能力域 / 等级 + 分页）+ 详情抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcArchExtendApi } from '../api/grc-arch-extend-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayNewId,
  overlayPage,
  overlayRemove,
  overlayUpsert,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
import type { CapDomain, CapLevel, CapabilityItem } from '../demo/ext/grc-arch-extend';
import { CAP_LEVEL_MAP, CAP_LEVEL_OPTIONS } from '../demo/ext/grc-arch-extend';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcCapability' });

const loading = ref(false);
const err = ref('');
const domains = ref<CapDomain[]>([]);
const rows = ref<CapabilityItem[]>([]);
const total = ref(0);

const query = reactive({
  domain: null as string | null,
  level: null as CapLevel | null,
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

const domainOptions = computed(() => domains.value.map(d => ({ label: d.name, value: d.id })));

const levelTag: Record<CapLevel, 'default' | 'info' | 'success' | 'warning'> = {
  L1: 'default',
  L2: 'warning',
  L3: 'info',
  L4: 'success',
  L5: 'success'
};

function domainName(id: string): string {
  return domains.value.find(d => d.id === id)?.name || id;
}

async function loadDomains(): Promise<void> {
  domains.value = await grcArchExtendApi.capability.domains();
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcArchExtendApi.capability.itemPage({
      domain: query.domain || undefined,
      level: query.level || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    const mergedPage = overlayPage('c01-capability', page.rows || [], page.total || 0);
    rows.value = mergedPage.rows;
    total.value = mergedPage.total;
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
  query.domain = null;
  query.level = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  await loadDomains();
  await load();
});

// ---------------- 详情抽屉 ----------------

const detailShow = ref(false);
const detail = ref<CapabilityItem | null>(null);

async function openDetail(item: CapabilityItem): Promise<void> {
  try {
    const fetched = await grcArchExtendApi.capability.detail(item.id);
    const [merged] = overlayList('c01-capability', [fetched]);
    detail.value = merged ?? fetched;
    detailShow.value = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 能力项新增 / 编辑 / 删除 / 导出 ----------------

const editModal = reactive({
  show: false,
  editId: '',
  form: { code: '', name: '', domain: '', level: 'L1' as CapLevel, ownerName: '', gap: '', plan: '' }
});

function openCreate(): void {
  editModal.editId = '';
  editModal.form = {
    code: `CAP-LOCAL-${Date.now().toString(36).toUpperCase()}`,
    name: '',
    domain: domains.value[0]?.id ?? '',
    level: 'L1',
    ownerName: '',
    gap: '',
    plan: ''
  };
  editModal.show = true;
}

function openEdit(item: CapabilityItem): void {
  editModal.editId = item.id;
  editModal.form = {
    code: item.code,
    name: item.name,
    domain: item.domain,
    level: item.level,
    ownerName: item.ownerName,
    gap: item.gap,
    plan: item.plan
  };
  editModal.show = true;
}

function submitEdit(): void {
  const f = editModal.form;
  if (!f.name.trim()) {
    toastError('请填写能力项名称');
    return;
  }
  if (!f.domain) {
    toastError('请选择能力域');
    return;
  }
  if (!f.ownerName.trim()) {
    toastError('请填写责任人');
    return;
  }
  const existed = Boolean(editModal.editId);
  const origin = rows.value.find(r => r.id === editModal.editId) ?? detail.value;
  const item: CapabilityItem = {
    id: editModal.editId || overlayNewId('C01CAP'),
    code: f.code.trim(),
    name: f.name.trim(),
    domain: f.domain,
    level: f.level,
    ownerName: f.ownerName.trim(),
    gap: f.gap.trim(),
    plan: f.plan.trim()
  };
  if (existed && origin) {
    Object.assign(item, { id: origin.id });
  }
  overlayUpsert('c01-capability', item, existed);
  addTrace(
    traceScope('grc-capability', item.id),
    existed ? '编辑能力项' : '新增能力项',
    `${item.name}（${CAP_LEVEL_MAP[item.level]}）`
  );
  if (detail.value?.id === item.id) detail.value = item;
  editModal.show = false;
  toastOk(existed ? '能力项已更新（演示内存态）' : '能力项已登记（演示内存态，刷新复位）');
  load();
}

async function removeItem(item: CapabilityItem): Promise<void> {
  overlayRemove('c01-capability', item.id);
  addTrace(traceScope('grc-capability', item.id), '删除能力项', item.name);
  toastOk('能力项已删除（演示内存态，刷新复位）');
  if (detail.value?.id === item.id) detailShow.value = false;
  await load();
}

// ---------------- 批量勾选删除 ----------------

const checkedKeys = ref<string[]>([]);
const batchRemoving = ref(false);

async function batchRemove(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length || batchRemoving.value) return;
  batchRemoving.value = true;
  let removed = 0;
  let skipped = 0;
  try {
    for (const id of ids) {
      const row = rows.value.find(r => r.id === id);
      if (row) {
        overlayRemove('c01-capability', id);
        addTrace(traceScope('grc-capability', id), '批量删除能力项', row.name);
        removed += 1;
      } else {
        skipped += 1;
      }
    }
    checkedKeys.value = [];
    toastOk(
      `批量删除完成：成功 ${removed} 条${skipped ? `，跳过 ${skipped} 条（当前列表未找到）` : ''}（演示内存态，刷新复位）`
    );
    await load();
  } finally {
    batchRemoving.value = false;
  }
}

const exportColumns: C01Column<CapabilityItem>[] = [
  { title: '编号', key: 'code' },
  { title: '能力项', key: 'name' },
  { title: '能力域', key: 'domain', format: r => domainName(r.domain) },
  { title: '等级', key: 'level', format: r => CAP_LEVEL_MAP[r.level] },
  { title: '责任人', key: 'ownerName' },
  { title: '当前差距', key: 'gap' },
  { title: '提升计划', key: 'plan' }
];

async function exportItems(): Promise<void> {
  try {
    const page = await grcArchExtendApi.capability.itemPage({
      domain: query.domain || undefined,
      level: query.level || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const exportRows = overlayList('c01-capability', page.rows || []);
    const count = exportCsv(`GRC能力模型台账-${fileStamp()}`, exportColumns, exportRows);
    toastOk(`已按当前筛选导出 ${count} 个能力项（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { type: 'selection' as const },
  { title: '编号', key: 'code', width: 80, render: (item: CapabilityItem) => h('span', { class: 'mono' }, item.code) },
  {
    title: '能力项',
    key: 'name',
    minWidth: 180,
    render: (item: CapabilityItem) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(item) }, () => item.name)
  },
  { title: '能力域', key: 'domain', width: 120, render: (item: CapabilityItem) => domainName(item.domain) },
  {
    title: '等级',
    key: 'level',
    width: 100,
    render: (item: CapabilityItem) =>
      h(NTag, { size: 'small', bordered: false, type: levelTag[item.level] }, () => CAP_LEVEL_MAP[item.level])
  },
  { title: '责任人', key: 'ownerName', width: 100 },
  {
    title: '当前差距',
    key: 'gap',
    minWidth: 200,
    render: (item: CapabilityItem) => h('span', { class: 'ellipsis', title: item.gap }, item.gap)
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    fixed: 'right' as const,
    render: (item: CapabilityItem) =>
      h('div', { class: 'row-ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(item) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeItem(item) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除能力项「${item.name}」？`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="GRC 能力模型"
    desc="风险识别、控制设计、合规管理、审计监督、数据洞察、协同治理六大能力域与能力项等级差距"
  >
    <PageAiAdvice page-key="grc/capability" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.domain"
          size="small"
          placeholder="能力域"
          clearable
          :options="domainOptions"
          style="width: 160px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="能力等级"
          clearable
          :options="CAP_LEVEL_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="能力项 / 责任人"
          clearable
          style="width: 180px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportItems">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增能力项</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="domain-grid">
        <PanelCard v-for="d in domains" :key="d.id" :title="d.name" :extra="CAP_LEVEL_MAP[d.level]">
          <template #default>
            <div class="score-row">
              <div class="score-bar">
                <span class="score-fill" :style="{ width: d.score + '%' }"></span>
              </div>
              <span class="num">{{ d.score }}</span>
            </div>
            <p class="dim-desc">{{ d.desc }}</p>
          </template>
        </PanelCard>
      </div>
      <NEmpty v-if="!domains.length" description="暂无能力域" size="small" />

      <div class="card">
        <div class="batch-bar">
          <NPopconfirm @positive-click="batchRemove">
            <template #trigger>
              <NButton size="small" type="error" ghost :disabled="!checkedKeys.length" :loading="batchRemoving">
                批量删除
                <template v-if="checkedKeys.length">（已选 {{ checkedKeys.length }} 项）</template>
              </NButton>
            </template>
            确认删除勾选的 {{ checkedKeys.length }} 个能力项？删除后演示内存态刷新复位。
          </NPopconfirm>
          <span v-if="checkedKeys.length" class="batch-hint">仅删除当前勾选行，勾选状态在删除后清空</span>
        </div>
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: CapabilityItem) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="(keys: Array<string | number>) => (checkedKeys = keys.map(String))"
        >
          <template #empty>
            <NEmpty description="暂无能力项记录" size="small" />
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
          <div class="d-name">{{ detail.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="levelTag[detail.level]">{{ CAP_LEVEL_MAP[detail.level] }}</NTag>
            <span>{{ domainName(detail.domain) }}</span>
            <span>责任人 {{ detail.ownerName }}</span>
          </div>
        </div>
        <div class="d-block">
          <label>当前差距</label>
          <p>{{ detail.gap }}</p>
        </div>
        <div class="d-block">
          <label>提升计划</label>
          <p>{{ detail.plan || '—' }}</p>
        </div>
        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.id" entity="grc-capability" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detailShow = false">关闭</NButton>
            <NButton size="small" @click="exportItems">导出</NButton>
            <NButton size="small" type="primary" @click="openEdit(detail)">编辑能力项</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="editModal.show"
      preset="card"
      :title="editModal.editId ? '编辑能力项' : '新增能力项'"
      :style="{ width: '600px' }"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>编号</label>
          <NInput v-model:value="editModal.form.code" size="small" />
        </div>
        <div class="f-row">
          <label>
            能力域
            <i>*</i>
          </label>
          <NSelect v-model:value="editModal.form.domain" size="small" :options="domainOptions" />
        </div>
        <div class="f-row span2">
          <label>
            能力项名称
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.name" size="small" maxlength="80" />
        </div>
        <div class="f-row">
          <label>成熟度等级</label>
          <NSelect v-model:value="editModal.form.level" size="small" :options="CAP_LEVEL_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            责任人
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.ownerName" size="small" />
        </div>
        <div class="f-row span2">
          <label>当前差距</label>
          <NInput v-model:value="editModal.form.gap" type="textarea" :rows="2" size="small" />
        </div>
        <div class="f-row span2">
          <label>提升计划</label>
          <NInput v-model:value="editModal.form.plan" type="textarea" :rows="3" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.domain-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
}
.score-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}
.score-bar {
  flex: 1;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.score-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.dim-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.row-ops {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.drawer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 12px;
}
.f-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.f-row.span2 {
  grid-column: span 2;
}
.f-row label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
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
.ellipsis {
  max-width: 260px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
.batch-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.batch-hint {
  font-size: 12px;
  color: var(--pv-muted);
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

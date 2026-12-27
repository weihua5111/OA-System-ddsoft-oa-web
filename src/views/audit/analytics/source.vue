<script setup lang="ts">
// 20261225-chenweihua：FE-W06-01 数据源登记。数据源类型 / 连接方式 / 责任部门与同步频率；
// 新增编辑弹窗、测试连接（内存模拟成功/失败并更新状态与提示）、启用停用、详情抽屉、类型/状态/关键词筛选 + 分页。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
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
import {
  CONNECT_MODE_MAP,
  CONNECT_MODE_OPTIONS,
  SOURCE_STATUS_MAP,
  SOURCE_STATUS_OPTIONS,
  SOURCE_TYPE_MAP,
  SOURCE_TYPE_OPTIONS
} from '../demo/ext/analytics-core';
import type { AuditSource, SourceStatus, SourceType } from '../demo/ext/analytics-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAnalyticsSource' });

const loading = ref(false);
const err = ref('');
const rows = ref<AuditSource[]>([]);
const total = ref(0);
/** 全量数据源（最多 500 条），仅用于顶部 KPI 全局派生，避免只统计当前页 */
const statsRows = ref<AuditSource[]>([]);
const globalTotal = ref(0);

const query = reactive({
  keyword: '',
  type: null as string | null,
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

const stats = computed(() => ({
  total: globalTotal.value,
  connected: statsRows.value.filter(r => r.status === 'CONNECTED').length,
  error: statsRows.value.filter(r => r.status === 'ERROR').length,
  pending: statsRows.value.filter(r => r.status === 'PENDING').length,
  disabled: statsRows.value.filter(r => r.status === 'DISABLED').length
}));

function statusTagType(status: SourceStatus): 'success' | 'error' | 'warning' | 'default' {
  switch (status) {
    case 'CONNECTED':
      return 'success';
    case 'ERROR':
      return 'error';
    case 'PENDING':
      return 'warning';
    default:
      return 'default';
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, allPage] = await Promise.all([
      analyticsCoreApi.source.page({
        keyword: query.keyword.trim() || undefined,
        type: query.type || undefined,
        status: query.status || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      analyticsCoreApi.source.page({ pageNum: 1, pageSize: 500 })
    ]);
    rows.value = page.rows;
    total.value = page.total;
    statsRows.value = allPage.rows;
    globalTotal.value = allPage.total;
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
  query.type = null;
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
    type: 'FINANCE' as SourceType,
    connectMode: 'DB' as AuditSource['connectMode'],
    system: '',
    dept: '',
    owner: '',
    syncFrequency: '每日 02:00',
    remark: ''
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = {
    name: '',
    type: 'FINANCE',
    connectMode: 'DB',
    system: '',
    dept: '',
    owner: '',
    syncFrequency: '每日 02:00',
    remark: ''
  };
  modal.show = true;
}

function openEdit(item: AuditSource): void {
  modal.mode = 'edit';
  modal.id = item.id;
  modal.form = {
    name: item.name,
    type: item.type,
    connectMode: item.connectMode,
    system: item.system,
    dept: item.dept,
    owner: item.owner,
    syncFrequency: item.syncFrequency,
    remark: item.remark
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写数据源名称');
    return;
  }
  if (!f.system.trim()) {
    toastError('请填写所属系统');
    return;
  }
  if (!f.owner.trim()) {
    toastError('请填写负责人');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await analyticsCoreApi.source.create(f);
      toastOk('数据源已登记');
    } else {
      await analyticsCoreApi.source.update(modal.id, f);
      toastOk('数据源已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 测试连接 / 启停 ----------------

const testingId = ref('');
const toggleId = ref('');

async function testConnection(item: AuditSource): Promise<void> {
  testingId.value = item.id;
  try {
    const res = await analyticsCoreApi.source.testConnection(item.id);
    if (res.ok) {
      toastOk(res.message);
    } else {
      toastError(res.message);
    }
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    testingId.value = '';
  }
}

async function toggle(item: AuditSource): Promise<void> {
  toggleId.value = item.id;
  try {
    await analyticsCoreApi.source.toggle(item.id);
    toastOk(item.status === 'DISABLED' ? `数据源「${item.name}」已启用` : `数据源「${item.name}」已停用`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    toggleId.value = '';
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as AuditSource | null });

async function openDetail(item: AuditSource): Promise<void> {
  try {
    detail.item = await analyticsCoreApi.source.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (r: AuditSource) => h('span', { class: 'mono' }, r.code) },
  {
    title: '数据源名称',
    key: 'name',
    minWidth: 150,
    render: (r: AuditSource) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  { title: '类型', key: 'type', width: 90, render: (r: AuditSource) => SOURCE_TYPE_MAP[r.type] },
  { title: '连接方式', key: 'connectMode', width: 100, render: (r: AuditSource) => CONNECT_MODE_MAP[r.connectMode] },
  {
    title: '所属系统',
    key: 'system',
    minWidth: 140,
    render: (r: AuditSource) => h('span', { class: 'ellipsis', title: r.system }, r.system)
  },
  { title: '责任部门', key: 'dept', width: 90 },
  { title: '负责人', key: 'owner', width: 80 },
  {
    title: '最近同步',
    key: 'lastSyncAt',
    width: 120,
    render: (r: AuditSource) => h('span', { class: 'num' }, r.lastSyncAt)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: AuditSource) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => SOURCE_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    render: (r: AuditSource) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NButton,
          {
            text: true,
            type: 'info',
            size: 'tiny',
            loading: testingId.value === r.id,
            onClick: () => testConnection(r)
          },
          () => '测试连接'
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
                  type: r.status === 'DISABLED' ? 'success' : 'warning',
                  size: 'tiny',
                  loading: toggleId.value === r.id
                },
                () => (r.status === 'DISABLED' ? '启用' : '停用')
              ),
            default: () => `确认${r.status === 'DISABLED' ? '启用' : '停用'}数据源「${r.name}」？`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="数据源登记"
    desc="接入财务、ERP、合同、采购、HR、资金、影像与外部数据源，统一管理连接方式、责任部门与同步状态"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="名称 / 系统 / 负责人 / 编号"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="数据源类型"
          clearable
          class="f-select"
          :options="SOURCE_TYPE_OPTIONS"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          class="f-select"
          :options="SOURCE_STATUS_OPTIONS"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="resetQuery">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增数据源</NButton>
    </template>

    <section class="kpi-row">
      <div class="kpi">
        <div class="kpi-label">数据源总数</div>
        <div class="kpi-value">{{ stats.total }}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">已连接</div>
        <div class="kpi-value kpi-ok">{{ stats.connected }}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">连接异常</div>
        <div class="kpi-value kpi-err">{{ stats.error }}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">待配置</div>
        <div class="kpi-value kpi-warn">{{ stats.pending }}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">已停用</div>
        <div class="kpi-value">{{ stats.disabled }}</div>
      </div>
    </section>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <PanelCard title="数据源清单" extra="测试连接仅校验链路与只读账号权限，不执行写入操作">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: AuditSource) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的数据源" size="small" />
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
    <NDrawer v-model:show="modal.show" :width="680" placement="right">
      <NDrawerContent :title="modal.mode === 'create' ? '新增数据源' : '编辑数据源'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              数据源名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="80" />
          </div>
          <div class="f-row">
            <label>类型</label>
            <NSelect v-model:value="modal.form.type" size="small" :options="SOURCE_TYPE_OPTIONS" />
          </div>
          <div class="f-row">
            <label>连接方式</label>
            <NSelect v-model:value="modal.form.connectMode" size="small" :options="CONNECT_MODE_OPTIONS" />
          </div>
          <div class="f-row">
            <label>
              所属系统
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.system" size="small" placeholder="如 财务总账系统" />
          </div>
          <div class="f-row">
            <label>责任部门</label>
            <NInput v-model:value="modal.form.dept" size="small" />
          </div>
          <div class="f-row">
            <label>
              负责人
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.owner" size="small" />
          </div>
          <div class="f-row">
            <label>同步频率</label>
            <NInput v-model:value="modal.form.syncFrequency" size="small" />
          </div>
          <div class="f-row span2">
            <label>备注</label>
            <NInput v-model:value="modal.form.remark" type="textarea" size="small" :rows="2" />
          </div>
        </div>
        <p class="form-note">数据源按只读账号接入：测试连接仅校验链路连通性与账号权限，不执行任何写入操作。</p>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ SOURCE_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>类型</label>
            {{ SOURCE_TYPE_MAP[detail.item.type] }}
          </div>
          <div>
            <label>连接方式</label>
            {{ CONNECT_MODE_MAP[detail.item.connectMode] }}
          </div>
          <div>
            <label>所属系统</label>
            {{ detail.item.system || '-' }}
          </div>
          <div>
            <label>责任部门</label>
            {{ detail.item.dept || '-' }}
          </div>
          <div>
            <label>负责人</label>
            {{ detail.item.owner || '-' }}
          </div>
          <div>
            <label>同步频率</label>
            {{ detail.item.syncFrequency }}
          </div>
        </div>
        <div class="d-block">
          <label>最近同步时间</label>
          <p>{{ detail.item.lastSyncAt }}</p>
        </div>
        <div class="d-block">
          <label>备注</label>
          <p>{{ detail.item.remark || '-' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.kpi-value {
  margin-top: 4px;
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-ok {
  color: var(--pv-success, #2f9e6e);
}
.kpi-err {
  color: var(--pv-error);
}
.kpi-warn {
  color: var(--pv-warning, #d99a1c);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.f-keyword {
  width: 230px;
}
.f-select {
  width: 150px;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  display: block;
  max-width: 220px;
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
.form-note {
  margin: 12px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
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
@media (max-width: 1280px) {
  .d-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>

<script setup lang="ts">
// 20261225-chenweihua：FE-W17-06 连接器管理。
// 连接器列表（名称 / 类型 / 目标系统 / 状态 / 最近同步）；类型与状态筛选 + 分页；
// 测试连接、同步内存操作；同步日志抽屉；新增连接器弹窗。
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
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { procAiApi } from '../api/proc-ai-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ConnLog, ConnStatus, ConnType, Connector } from '../demo/ext/proc-ai';

defineOptions({ name: 'AuditProcConnector' });

const STATUS_MAP: Record<ConnStatus, string> = { CONNECTED: '已连接', DISCONNECTED: '已停用', ERROR: '异常' };
const STATUS_TAG: Record<ConnStatus, 'success' | 'default' | 'error'> = {
  CONNECTED: 'success',
  DISCONNECTED: 'default',
  ERROR: 'error'
};
const CONN_TYPES: ConnType[] = ['数据库', 'API', '文件', '消息队列'];

const loading = ref(false);
const err = ref('');
const conns = ref<Connector[]>([]);

const query = reactive({
  type: null as string | null,
  status: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return conns.value.filter(c => {
    if (query.type && c.type !== query.type) return false;
    if (query.status && c.status !== query.status) return false;
    if (text && !c.name.toLowerCase().includes(text) && !c.targetSystem.toLowerCase().includes(text)) return false;
    return true;
  });
});
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const rows = computed(() => filtered.value.slice((query.pageNum - 1) * query.pageSize, query.pageNum * query.pageSize));

const stats = computed(() => ({
  total: conns.value.length,
  connected: conns.value.filter(c => c.status === 'CONNECTED').length,
  error: conns.value.filter(c => c.status === 'ERROR').length,
  stopped: conns.value.filter(c => c.status === 'DISCONNECTED').length
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    conns.value = await procAiApi.conn.list({ type: query.type, status: query.status, keyword: query.keyword.trim() });
  } catch (e) {
    err.value = errText(e);
    conns.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, conn: null as Connector | null, logs: [] as ConnLog[] });

async function testConn(c: Connector): Promise<void> {
  try {
    const res = await procAiApi.conn.test(c.id);
    toastOk(res.message);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function syncConn(c: Connector): Promise<void> {
  try {
    await procAiApi.conn.sync(c.id);
    toastOk('同步完成，同步日志已更新');
    await load();
    if (detail.show && detail.conn && detail.conn.id === c.id) {
      const full = await procAiApi.conn.get(c.id);
      detail.conn = full;
      detail.logs = full.logs;
    }
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 日志抽屉 ----------------

async function openLogs(c: Connector): Promise<void> {
  try {
    const full = await procAiApi.conn.get(c.id);
    detail.conn = full;
    detail.logs = full.logs;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增连接器 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', type: 'API' as ConnType, targetSystem: '', owner: '' }
});

function openCreate(): void {
  modal.form = { name: '', type: 'API', targetSystem: '', owner: '' };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写连接器名称');
    return;
  }
  if (!modal.form.targetSystem.trim()) {
    toastError('请填写目标系统');
    return;
  }
  if (!modal.form.owner.trim()) {
    toastError('请填写责任人');
    return;
  }
  modal.saving = true;
  try {
    await procAiApi.conn.create({ ...modal.form, name: modal.form.name.trim() });
    toastOk('连接器已建档');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const connColumns = [
  { title: '编号', key: 'id', width: 110, render: (c: Connector) => h('span', { class: 'mono' }, c.id) },
  {
    title: '连接器名称',
    key: 'name',
    minWidth: 180,
    render: (c: Connector) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', onClick: () => openLogs(c) }, () => c.name),
        h('div', { class: 'sub-text' }, `责任人：${c.owner}`)
      ])
  },
  { title: '类型', key: 'type', width: 100 },
  { title: '目标系统', key: 'targetSystem', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (c: Connector) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_TAG[c.status] }, () => STATUS_MAP[c.status])
  },
  {
    title: '最近同步',
    key: 'lastSync',
    width: 150,
    render: (c: Connector) => h('span', { class: 'sub-text' }, c.lastSync)
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (c: Connector) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openLogs(c) }, () => '日志'),
        h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => testConn(c) }, () => '测试连接'),
        h(
          NPopconfirm,
          { onPositiveClick: () => syncConn(c) },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: 'warning',
                  size: 'tiny',
                  disabled: c.status === 'DISCONNECTED'
                },
                () => '同步'
              ),
            default: () => `确认立即从「${c.targetSystem}」同步数据？同步过程将写入同步日志。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="连接器管理" desc="数据库 / API / 文件 / 消息队列连接通道：连接状态、最近同步与同步日志跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="类型"
          clearable
          :options="CONN_TYPES.map(t => ({ label: t, value: t }))"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="
            (
              [
                ['CONNECTED', '已连接'],
                ['DISCONNECTED', '已停用'],
                ['ERROR', '异常']
              ] as const
            ).map(([v, l]) => ({ label: l, value: v }))
          "
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="名称 / 目标系统"
          clearable
          style="width: 180px"
          @keyup.enter="search"
        />
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增连接器</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">连接器总数</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.connected }}</span>
        <span class="kpi-label">已连接</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.error }}</span>
        <span class="kpi-label">异常</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.stopped }}</span>
        <span class="kpi-label">已停用</span>
      </div>
    </div>

    <PanelCard title="连接器列表" :extra="`共 ${filtered.length} 条`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="connColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(c: Connector) => c.id"
        >
          <template #empty>
            <NEmpty description="暂无连接器" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页 · 共 {{ filtered.length }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load)">上一页</NButton>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load)">
          下一页
        </NButton>
      </div>
    </PanelCard>

    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.conn" :title="detail.conn.name" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.conn.status]">
            {{ STATUS_MAP[detail.conn.status] }}
          </NTag>
          <span>{{ detail.conn.type }}</span>
          <span>{{ detail.conn.targetSystem }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>连接器编号</label>
            {{ detail.conn.id }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.conn.owner }}
          </div>
          <div>
            <label>最近同步</label>
            {{ detail.conn.lastSync }}
          </div>
        </div>
        <div class="d-block">
          <label>同步日志</label>
          <div class="log-list">
            <div v-for="(l, i) in detail.logs" :key="i" class="log-row">
              <div class="log-head">
                <span class="log-time">{{ l.time }}</span>
                <NTag
                  size="tiny"
                  :bordered="false"
                  :type="l.status === '成功' ? 'success' : l.status === '失败' ? 'error' : 'default'"
                >
                  {{ l.status }}
                </NTag>
                <span class="log-stage">{{ l.direction }}</span>
              </div>
              <p class="log-msg">{{ l.message }}</p>
            </div>
            <NEmpty v-if="!detail.logs.length" description="暂无同步日志" size="small" />
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="modal.show" preset="card" :width="520" title="新增连接器" closable>
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            连接器名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" placeholder="如：合同审批消息队列" />
        </div>
        <div class="f-row">
          <label>
            类型
            <i>*</i>
          </label>
          <NSelect
            v-model:value="modal.form.type"
            size="small"
            :options="CONN_TYPES.map(t => ({ label: t, value: t }))"
          />
        </div>
        <div class="f-row">
          <label>
            责任人
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.owner" size="small" placeholder="责任人姓名" />
        </div>
        <div class="f-row span2">
          <label>
            目标系统
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.targetSystem" size="small" placeholder="如：财务管理部 ERP 接口" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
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
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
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
.log-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.log-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.log-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
}
.log-time {
  font-variant-numeric: tabular-nums;
  color: var(--pv-muted);
}
.log-stage {
  color: var(--pv-text);
  font-weight: 600;
}
.log-msg {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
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
</style>

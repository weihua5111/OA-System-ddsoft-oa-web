<script setup lang="ts">
// 20261226：需求追溯 FE-W11-02（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：W11 流程绑定。审批流表格（流程名 / workflow key / 业务对象 / 回调状态 / 启用开关），
// 业务域 + 状态 + 关键词筛选 + 分页；测试回调、启停操作；详情抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { cfgDesignApi } from '../api/cfg-design-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { FlowBinding } from '../demo/ext/cfg-design';

defineOptions({ name: 'AuditConfigFlow' });

const loading = ref(false);
const err = ref('');
const rows = ref<FlowBinding[]>([]);
const total = ref(0);
const detail = ref<FlowBinding | null>(null);

const query = reactive({
  domain: null as string | null,
  status: null as string | null,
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

const DOMAIN_MAP: Record<string, string> = {
  RISK: '风险',
  CONTROL: '控制',
  PROJECT: '项目',
  REPORT: '报告',
  COMPLIANCE: '合规',
  SYSTEM: '系统'
};
const CB_MAP: Record<string, { label: string; type: 'success' | 'error' | 'warning' }> = {
  SUCCESS: { label: '回调成功', type: 'success' },
  FAILED: { label: '回调失败', type: 'error' },
  PENDING: { label: '待回调', type: 'warning' }
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await cfgDesignApi.flow.page({
      domain: query.domain || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = p.rows;
    total.value = p.total;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

async function toggle(f: FlowBinding): Promise<void> {
  try {
    await cfgDesignApi.flow.toggle(f.id);
    toastOk(f.enabled ? '流程已停用' : '流程已启用');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function testCallback(f: FlowBinding): Promise<void> {
  try {
    const res = await cfgDesignApi.flow.testCallback(f.id);
    toastOk(res.message);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function openDetail(f: FlowBinding): Promise<void> {
  try {
    detail.value = await cfgDesignApi.flow.detail(f.id);
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  {
    title: '流程名称',
    key: 'name',
    minWidth: 160,
    render: (f: FlowBinding) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(f) }, () => f.name)
  },
  {
    title: 'Workflow Key',
    key: 'workflowKey',
    width: 180,
    render: (f: FlowBinding) => h('span', { class: 'mono' }, f.workflowKey)
  },
  { title: '业务对象', key: 'bizObject', minWidth: 120 },
  { title: '业务域', key: 'domain', width: 100, render: (f: FlowBinding) => DOMAIN_MAP[f.domain] || f.domain },
  {
    title: '回调状态',
    key: 'callbackStatus',
    width: 110,
    render: (f: FlowBinding) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: CB_MAP[f.callbackStatus].type },
        () => CB_MAP[f.callbackStatus].label
      )
  },
  { title: '最近回调', key: 'lastCallbackAt', width: 150 },
  {
    title: '启用',
    key: 'enabled',
    width: 90,
    render: (f: FlowBinding) => h(NSwitch, { value: f.enabled, size: 'small', 'onUpdate:value': () => toggle(f) })
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (f: FlowBinding) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => testCallback(f) }, () => '测试回调'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(f) }, () => '详情')
      ])
  }
];
</script>

<template>
  <AuditPage title="流程绑定" desc="审批流与业务对象绑定关系、回调状态与启用开关；停用流程不参与审批路由与回调回写">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.domain"
          size="small"
          clearable
          placeholder="业务域"
          style="width: 130px"
          :options="[
            { label: '风险', value: 'RISK' },
            { label: '控制', value: 'CONTROL' },
            { label: '项目', value: 'PROJECT' },
            { label: '报告', value: 'REPORT' },
            { label: '合规', value: 'COMPLIANCE' },
            { label: '系统', value: 'SYSTEM' }
          ]"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          clearable
          placeholder="启用状态"
          style="width: 130px"
          :options="[
            { label: '启用', value: 'true' },
            { label: '停用', value: 'false' }
          ]"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          placeholder="流程名 / workflow key / 业务对象"
          style="width: 260px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="card">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: FlowBinding) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无流程绑定" size="small" />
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

    <NDrawer :show="detail !== null" :width="560" placement="right" @update:show="detail = null">
      <NDrawerContent v-if="detail" title="流程绑定详情" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="info">{{ DOMAIN_MAP[detail.domain] || detail.domain }}</NTag>
            <NTag size="small" :bordered="false" :type="CB_MAP[detail.callbackStatus].type">
              {{ CB_MAP[detail.callbackStatus].label }}
            </NTag>
            <NTag size="small" :bordered="false" :type="detail.enabled ? 'success' : 'default'">
              {{ detail.enabled ? '启用' : '停用' }}
            </NTag>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>Workflow Key</label>
            <span class="mono">{{ detail.workflowKey }}</span>
          </div>
          <div>
            <label>业务对象</label>
            <span>{{ detail.bizObject }}</span>
          </div>
          <div>
            <label>责任人</label>
            <span>{{ detail.ownerName }}</span>
          </div>
          <div>
            <label>最近回调时间</label>
            <span>{{ detail.lastCallbackAt }}</span>
          </div>
        </div>
        <div class="d-block">
          <label>绑定说明</label>
          <p>
            该流程在业务对象进入对应节点时触发审批路由；审批结果经回调接口回写业务单据，回调失败将在流程列表标红并由运维排查。
          </p>
        </div>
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
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin: 12px 0;
  font-size: 12px;
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-grid span {
  color: var(--pv-text);
}
.d-block {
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
}
</style>

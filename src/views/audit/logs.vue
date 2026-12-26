<script setup lang="ts">
// 20261225-chenweihua：操作留痕（W1 治理页）。分页查看风险/控制/矩阵/分类的关键写操作审计流水。
// 接口：GET /audit/v1/dashboard/logs?pageNum&pageSize。
import { computed, h, onMounted, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NSpin, NTag } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import { auditApi } from './api';
import { errText } from './feedback';
import { LOG_MODULE_OPTIONS, fmtTime } from './constants';
import type { AuditOperationLog } from './types';
import PageAiAdvice from './components/PageAiAdvice.vue';

const loading = ref(false);
const err = ref('');
const rows = ref<AuditOperationLog[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(15);

const modMap = computed(() => Object.fromEntries(LOG_MODULE_OPTIONS.map(o => [o.value, o.label])));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await auditApi.dashboard.logs(pageNum.value, pageSize.value);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && pageNum.value > 1) {
      pageNum.value -= 1;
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

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)));

function modType(m: string): 'error' | 'success' | 'info' | 'warning' | 'default' {
  if (m === 'RISK') return 'error';
  if (m === 'CONTROL') return 'success';
  if (m === 'RCM') return 'info';
  if (m === 'CATEGORY') return 'warning';
  return 'default';
}

const columns = [
  {
    title: '时间',
    key: 'createdAt',
    width: 150,
    render: (r: AuditOperationLog) => h('span', { class: 'mono' }, fmtTime(r.createdAt))
  },
  {
    title: '模块',
    key: 'module',
    width: 90,
    render: (r: AuditOperationLog) =>
      h(NTag, { size: 'small', bordered: false, type: modType(r.module) }, () => modMap.value[r.module] || r.module)
  },
  { title: '动作', key: 'action', width: 110 },
  {
    title: '业务对象',
    key: 'bizCode',
    width: 150,
    render: (r: AuditOperationLog) => h('span', { class: 'mono' }, r.bizCode || '-')
  },
  { title: '摘要', key: 'summary', minWidth: 180, ellipsis: { tooltip: true }, render: (r: AuditOperationLog) => r.summary || '-' },
  {
    title: '操作人',
    key: 'operatorName',
    width: 110,
    render: (r: AuditOperationLog) => r.operatorName || r.operator || '-'
  }
];
</script>

<template>
  <AuditPage title="操作留痕" desc="风险 / 评估 / 控制 / 矩阵 / 分类的写操作流水，按时间倒序（最多保留最新 2000 条）">
    <PageAiAdvice page-key="logs" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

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
          :row-key="(r: AuditOperationLog) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无操作记录" size="small" />
          </template>
        </NDataTable>
      </NSpin>
      <div class="pager">
        <span class="pager-text">共 {{ total }} 条</span>
        <NButton size="tiny" :disabled="pageNum <= 1" @click="((pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="pageNum >= pageCount" @click="((pageNum += 1), load())">下一页</NButton>
      </div>
    </div>
  </AuditPage>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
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
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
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
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>

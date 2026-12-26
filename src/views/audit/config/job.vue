<script setup lang="ts">
// 20261225-chenweihua：W11 定时任务。任务列表（任务名 / cron / 上次下次执行 / 状态 / 耗时），
// 状态 + 关键词筛选 + 分页；启停开关、手动触发、执行日志抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { cfgOpsApi } from '../api/cfg-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { JobLog, ScheduledJob } from '../demo/ext/cfg-ops';

defineOptions({ name: 'AuditConfigJob' });

const loading = ref(false);
const err = ref('');
const rows = ref<ScheduledJob[]>([]);
const total = ref(0);
const logJob = ref<ScheduledJob | null>(null);
const logs = ref<JobLog[]>([]);
const logsLoading = ref(false);

const query = reactive({ status: null as string | null, keyword: '', pageNum: 1, pageSize: 8 });

const STATUS_MAP: Record<string, { label: string; type: 'success' | 'default' | 'error' }> = {
  RUNNING: { label: '运行中', type: 'success' },
  PAUSED: { label: '已暂停', type: 'default' },
  ERROR: { label: '异常', type: 'error' }
};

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
    const p = await cfgOpsApi.job.page({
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

async function toggle(j: ScheduledJob): Promise<void> {
  try {
    await cfgOpsApi.job.toggle(j.id);
    toastOk(j.status === 'PAUSED' ? '任务已启用' : '任务已暂停');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function trigger(j: ScheduledJob): Promise<void> {
  try {
    const res = await cfgOpsApi.job.trigger(j.id);
    toastOk(res.message);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function openLogs(j: ScheduledJob): Promise<void> {
  logJob.value = j;
  logs.value = [];
  logsLoading.value = true;
  try {
    logs.value = await cfgOpsApi.job.logs(j.id);
  } catch (e) {
    toastError(e);
  } finally {
    logsLoading.value = false;
  }
}

const columns = [
  {
    title: '任务名称',
    key: 'name',
    minWidth: 200,
    render: (j: ScheduledJob) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openLogs(j) }, () => j.name),
        h('div', { class: 'sub', title: j.description }, j.description)
      ])
  },
  { title: 'Cron 表达式', key: 'cron', width: 130, render: (j: ScheduledJob) => h('span', { class: 'mono' }, j.cron) },
  { title: '上次执行', key: 'lastRun', width: 150 },
  { title: '下次执行', key: 'nextRun', width: 150 },
  {
    title: '最近耗时',
    key: 'duration',
    width: 100,
    render: (j: ScheduledJob) => h('span', { class: 'tabular' }, j.duration)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (j: ScheduledJob) =>
      h(NTag, { size: 'tiny', bordered: false, type: STATUS_MAP[j.status].type }, () => STATUS_MAP[j.status].label)
  },
  {
    title: '启用',
    key: 'enabled',
    width: 90,
    render: (j: ScheduledJob) =>
      h(NSwitch, { value: j.status !== 'PAUSED', size: 'small', 'onUpdate:value': () => toggle(j) })
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (j: ScheduledJob) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', disabled: j.status === 'PAUSED', onClick: () => trigger(j) },
          () => '手动触发'
        ),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openLogs(j) }, () => '日志')
      ])
  }
];
</script>

<template>
  <AuditPage
    title="定时任务"
    desc="批量采集、完整性校验、超期扫描等后台任务的 cron 配置、启停与执行记录；暂停任务不可手动触发"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.status"
          size="small"
          clearable
          placeholder="任务状态"
          style="width: 130px"
          :options="[
            { label: '运行中', value: 'RUNNING' },
            { label: '已暂停', value: 'PAUSED' },
            { label: '异常', value: 'ERROR' }
          ]"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          placeholder="任务名 / cron 表达式"
          style="width: 240px"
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
          :row-key="(r: ScheduledJob) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无定时任务" size="small" />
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

    <NDrawer :show="logJob !== null" :width="600" placement="right" @update:show="logJob = null">
      <NDrawerContent v-if="logJob" :title="`执行日志 · ${logJob.name}`" closable>
        <NSpin :show="logsLoading">
          <div class="log-list">
            <div v-for="l in logs" :key="l.id" class="log-row">
              <div class="log-head">
                <NTag size="tiny" :bordered="false" :type="l.result === '成功' ? 'success' : 'error'">
                  {{ l.result }}
                </NTag>
                <span class="mono">{{ l.startedAt }}</span>
                <span class="log-dur">{{ l.duration }}</span>
              </div>
              <p class="log-msg">{{ l.message }}</p>
            </div>
            <div v-if="!logs.length && !logsLoading"><NEmpty description="暂无执行日志" size="small" /></div>
          </div>
        </NSpin>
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub) {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 260px;
}
.dt :deep(.tabular) {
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
.log-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.log-row {
  border-bottom: 1px solid var(--pv-border-soft);
  padding-bottom: 12px;
}
.log-row:last-child {
  border-bottom: 0;
}
.log-head {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.log-dur {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
.log-msg {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.55;
}
</style>

<script setup lang="ts">
// 20261225-chenweihua：FE-W10-04 操作日志检索。
// 操作人 / 动作 / 对象类型 / 结果筛选 + 关键词 + 分页；日志详情抽屉；链校验（内存哈希链重算并展示链哈希）。
// 数据出口：qaCoreApi.log。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import GapBReadonlyBadge from '../components/gap/gapB-ReadonlyBadge.vue';
import { qaCoreApi } from '../api/qa-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { type C11ExportColumn, exportRowsCsv } from '../demo/ext/depth-C11';
import type { AuditLog } from '../demo/ext/qa-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditQualityLog' });

const loading = ref(false);
const err = ref('');
const rows = ref<AuditLog[]>([]);
const total = ref(0);
const query = reactive({
  operator: '',
  action: null as string | null,
  objectType: null as string | null,
  result: null as 'SUCCESS' | 'FAIL' | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const detail = ref<AuditLog | null>(null);
const detailDrawer = ref(false);
const verify = reactive({ show: false, hash: '', count: 0, ok: false, at: '' });

const ACTION_OPTIONS = ['查看', '编辑', '导出', '删除', '登录', '签发', '审批', '下载', '配置'].map(a => ({
  label: a,
  value: a
}));
const OBJECT_OPTIONS = [
  '审计报告',
  '检查底稿',
  '问题清单',
  '账号',
  '涉密卷宗',
  '要情专报',
  '借阅申请',
  '质量发现',
  '审计档案',
  '权限角色'
].map(o => ({ label: o, value: o }));
const RESULT_OPTIONS = [
  { label: '成功', value: 'SUCCESS' },
  { label: '失败', value: 'FAIL' }
];

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await qaCoreApi.log.page({
      operator: query.operator || undefined,
      action: query.action || undefined,
      objectType: query.objectType || undefined,
      result: query.result,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows;
    total.value = page.total;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

async function openDetail(l: AuditLog): Promise<void> {
  try {
    detail.value = await qaCoreApi.log.detail(l.id);
    detailDrawer.value = true;
  } catch (e) {
    toastError(e);
  }
}

async function runVerify(): Promise<void> {
  try {
    const res = await qaCoreApi.log.verify();
    verify.hash = res.hash;
    verify.count = res.count;
    verify.ok = res.ok;
    verify.at = dayjs().format('YYYY-MM-DD HH:mm:ss');
    verify.show = true;
    if (res.ok) toastOk('日志链校验通过，未发现断链或篡改');
    else toastError('日志链校验未通过，存在断链或篡改痕迹');
  } catch (e) {
    toastError(e);
  }
}

function resultType(r: 'SUCCESS' | 'FAIL'): 'success' | 'error' {
  return r === 'SUCCESS' ? 'success' : 'error';
}

async function exportCsv(): Promise<void> {
  try {
    const page = await qaCoreApi.log.page({
      operator: query.operator || undefined,
      action: query.action || undefined,
      objectType: query.objectType || undefined,
      result: query.result,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 5000
    });
    const data = page.rows || [];
    const columns: C11ExportColumn<AuditLog>[] = [
      { title: '时间', key: 'time' },
      { title: '操作人', key: 'operator' },
      { title: '操作人姓名', key: 'operatorName' },
      { title: '动作', key: 'action' },
      { title: '对象类型', key: 'objectType' },
      { title: '对象编号', key: 'objectCode' },
      { title: 'IP', key: 'ip' },
      { title: '结果', format: r => (r.result === 'SUCCESS' ? '成功' : '失败') },
      { title: '操作详情', key: 'detail' },
      { title: '链哈希', key: 'hash' }
    ];
    exportRowsCsv({ fileBase: '审计操作日志', title: '审计操作日志（当前筛选全量）', columns, rows: data });
    toastOk(`已导出 ${data.length} 条日志（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

function exportDetail(): void {
  if (!detail.value) return;
  exportRowsCsv({
    fileBase: `操作日志-${detail.value.objectCode}`,
    title: '日志详情',
    columns: [
      { title: '时间', key: 'time' },
      { title: '操作人', key: 'operator' },
      { title: '动作', key: 'action' },
      { title: '详情', key: 'detail' },
      { title: '哈希', key: 'hash' }
    ],
    rows: [detail.value]
  });
}

const columns = [
  { title: '时间', key: 'time', width: 150, render: (l: AuditLog) => h('span', { class: 'num' }, l.time) },
  { title: '操作人', key: 'operator', width: 110 },
  {
    title: '动作',
    key: 'action',
    width: 90,
    render: (l: AuditLog) => h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => l.action)
  },
  { title: '对象类型', key: 'objectType', minWidth: 110 },
  {
    title: '对象编号',
    key: 'objectCode',
    width: 120,
    render: (l: AuditLog) => h('span', { class: 'mono' }, l.objectCode)
  },
  { title: 'IP', key: 'ip', width: 110, render: (l: AuditLog) => h('span', { class: 'num' }, l.ip) },
  {
    title: '结果',
    key: 'result',
    width: 80,
    render: (l: AuditLog) =>
      h(NTag, { size: 'tiny', bordered: false, type: resultType(l.result) }, () =>
        l.result === 'SUCCESS' ? '成功' : '失败'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (l: AuditLog) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(l) }, () => '详情')
  }
];

onMounted(load);
</script>

<template>
  <AuditPage title="操作日志检索" desc="审计系统操作留痕检索、结果追踪与日志链完整性校验">
    <PageAiAdvice page-key="quality/log" />
    <template #actions>
      <GapBReadonlyBadge
        reason="操作日志属于系统留痕与哈希链校验数据，本页仅支持检索、链校验与导出，不提供新增、编辑、删除等写入操作。"
      />
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.operator"
          size="small"
          clearable
          placeholder="操作人"
          style="width: 130px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.action"
          size="small"
          clearable
          placeholder="动作"
          :options="ACTION_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.objectType"
          size="small"
          clearable
          placeholder="对象类型"
          :options="OBJECT_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.result"
          size="small"
          clearable
          placeholder="结果"
          :options="RESULT_OPTIONS"
          style="width: 100px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          placeholder="对象编号 / 详情"
          style="width: 180px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" type="primary" @click="runVerify">链校验</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <section class="panel">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: AuditLog) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无匹配的操作日志" size="small" />
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">共 {{ total }} 条</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </section>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detailDrawer" :width="520" placement="right">
      <NDrawerContent v-if="detail" title="日志详情" closable>
        <div class="d-grid">
          <div class="d-item">
            <label>时间</label>
            <span>{{ detail.time }}</span>
          </div>
          <div class="d-item">
            <label>操作人</label>
            <span>{{ detail.operator }}（{{ detail.operatorName }}）</span>
          </div>
          <div class="d-item">
            <label>动作</label>
            <span>{{ detail.action }}</span>
          </div>
          <div class="d-item">
            <label>对象类型</label>
            <span>{{ detail.objectType }}</span>
          </div>
          <div class="d-item">
            <label>对象编号</label>
            <span class="mono">{{ detail.objectCode }}</span>
          </div>
          <div class="d-item">
            <label>IP 地址</label>
            <span class="num">{{ detail.ip }}</span>
          </div>
          <div class="d-item">
            <label>结果</label>
            <NTag size="tiny" :bordered="false" :type="resultType(detail.result)">
              {{ detail.result === 'SUCCESS' ? '成功' : '失败' }}
            </NTag>
          </div>
          <div class="d-item span2">
            <label>操作详情</label>
            <span>{{ detail.detail }}</span>
          </div>
          <div class="d-item span2">
            <label>链哈希</label>
            <span class="mono hash">{{ detail.hash }}</span>
          </div>
        </div>
        <template #footer>
          <div style="display: flex; justify-content: flex-end; gap: 8px">
            <NButton size="small" @click="detailDrawer = false">关闭</NButton>
            <NButton size="small" @click="exportDetail">导出本条</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 链校验结果 -->
    <NDrawer v-model:show="verify.show" :width="480" placement="right">
      <NDrawerContent title="日志链校验" closable>
        <div class="verify-result">
          <NTag size="small" :bordered="false" :type="verify.ok ? 'success' : 'error'">
            {{ verify.ok ? '校验通过' : '校验未通过' }}
          </NTag>
          <div class="verify-meta">纳入校验日志 {{ verify.count }} 条 · 校验时间 {{ verify.at || '—' }}</div>
          <div class="d-item span2">
            <label>最新链哈希</label>
            <span class="mono hash">{{ verify.hash }}</span>
          </div>
          <p class="verify-desc">
            日志按时间顺序串联哈希链，每条记录包含前序记录哈希；校验通过表示未发现断链、删除或篡改痕迹。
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
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.num {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.hash {
  word-break: break-all;
  color: var(--pv-text);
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
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.d-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.d-item {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 12px;
  font-size: 12px;
}
.d-item span {
  color: var(--pv-text);
}
.d-item label {
  color: var(--pv-muted);
}
.verify-result {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.verify-meta {
  font-size: 12px;
  color: var(--pv-muted);
}
.verify-desc {
  margin: 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>

<script setup lang="ts">
// 20261225-chenweihua：FE-W07-02 舞弊案例警示教育。
// 案例卡片/表格（行业/年份/密级 + 关键词筛选），详情抽屉展示案情、手法、处理结果与警示要点；
// 在线学习进度与考试入口为模拟操作。数据出口：fraudCoreApi.case。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { fraudCoreApi } from '../api/fraud-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { CaseSecrecy, FraudCase } from '../demo/ext/fraud-core';

defineOptions({ name: 'FraudCase' });

const loading = ref(false);
const err = ref('');
const rows = ref<FraudCase[]>([]);
const total = ref(0);
const industries = ref<string[]>([]);
const stats = reactive({ total: 0, learned: 0, learners: 0, avgPass: 0 });

const query = reactive({
  industry: null as string | null,
  year: null as number | null,
  secrecy: null as CaseSecrecy | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const SECRECY_MAP: Record<CaseSecrecy, { label: string; type: 'default' | 'warning' | 'error' }> = {
  PUBLIC: { label: '公开', type: 'default' },
  INTERNAL: { label: '内部', type: 'warning' },
  SECRET: { label: '机密', type: 'error' }
};
const SECRECY_OPTIONS = (Object.keys(SECRECY_MAP) as CaseSecrecy[]).map(v => ({
  label: SECRECY_MAP[v].label,
  value: v
}));

const years = computed(() => [...new Set(rows.value.map(c => c.year))].sort((a, b) => b - a));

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
    const page = await fraudCoreApi.case.page({
      industry: query.industry,
      year: query.year,
      secrecy: query.secrecy,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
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

async function loadStats(): Promise<void> {
  const p = await fraudCoreApi.case.page({ pageNum: 1, pageSize: 500 });
  const list = p.rows || [];
  stats.total = list.length;
  stats.learned = list.filter(c => c.learned).length;
  stats.learners = list.reduce((s, c) => s + c.learnedCount, 0);
  stats.avgPass = list.length ? Math.round((list.reduce((s, c) => s + c.passRate, 0) / list.length) * 10) / 10 : 0;
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.industry = null;
  query.year = null;
  query.secrecy = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  industries.value = await fraudCoreApi.case.industries();
  await Promise.all([load(), loadStats()]);
});

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as FraudCase | null });

async function openDetail(row: FraudCase): Promise<void> {
  try {
    detail.item = await fraudCoreApi.case.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function learn(row: FraudCase): Promise<void> {
  try {
    await fraudCoreApi.case.learn(row.id);
    row.learned = true;
    row.learnedCount += 1;
    toastOk('已完成本案例学习');
    await loadStats();
  } catch (e) {
    toastError(e);
  }
}

function enterExam(): void {
  toastOk('案例考试入口已开通（演示环境）');
}

// ---------------- 案例表格列 ----------------

const caseColumns = [
  { title: '编号', key: 'code', width: 110, render: (c: FraudCase) => h('span', { class: 'mono' }, c.code) },
  {
    title: '案例标题',
    key: 'title',
    render: (c: FraudCase) => h('div', { class: 'ellipsis', title: c.title }, c.title)
  },
  { title: '行业', key: 'industry', width: 100, render: (c: FraudCase) => c.industry },
  { title: '年份', key: 'year', width: 80, render: (c: FraudCase) => h('span', { class: 'num' }, c.year) },
  {
    title: '密级',
    key: 'secrecy',
    width: 90,
    render: (c: FraudCase) =>
      h(NTag, { size: 'tiny', bordered: false, type: SECRECY_MAP[c.secrecy].type }, () => SECRECY_MAP[c.secrecy].label)
  },
  {
    title: '学习人数',
    key: 'learnedCount',
    width: 100,
    render: (c: FraudCase) => h('span', { class: 'num' }, c.learnedCount.toLocaleString())
  },
  {
    title: '通过率',
    key: 'passRate',
    width: 90,
    render: (c: FraudCase) => h('span', { class: 'num' }, `${c.passRate}%`)
  },
  {
    title: '学习状态',
    key: 'learned',
    width: 90,
    render: (c: FraudCase) =>
      h(NTag, { size: 'tiny', bordered: false, type: c.learned ? 'success' : 'default' }, () =>
        c.learned ? '已学' : '未学'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (c: FraudCase) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(c) }, () => '详情'),
        !c.learned
          ? h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => learn(c) }, () => '在线学习')
          : null
      ])
  }
];
</script>

<template>
  <AuditPage
    title="舞弊案例警示教育"
    desc="归集工程建设、供应链、制造等领域真实案例，披露案情、舞弊手法与处理结果，配套在线学习与案例考试"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.industry"
          size="small"
          placeholder="行业"
          clearable
          :options="industries.map(i => ({ label: i, value: i }))"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年份"
          clearable
          :options="years.map(y => ({ label: String(y), value: y }))"
          style="width: 110px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.secrecy"
          size="small"
          placeholder="密级"
          clearable
          :options="SECRECY_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="标题 / 案情 / 手法 / 警示要点"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">案例总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.learned }}</span>
        <span class="stat-label">已学案例</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.learners.toLocaleString() }}</span>
        <span class="stat-label">累计学习人数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.avgPass }}%</span>
        <span class="stat-label">平均通过率</span>
      </div>
    </div>

    <PanelCard title="案例清单">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <NDataTable
        class="dt"
        :columns="caseColumns"
        :data="rows"
        :bordered="false"
        size="small"
        :pagination="false"
        :row-key="r => r.id"
      >
        <template #empty>
          <NEmpty description="暂无案例记录" size="small" />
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
    </PanelCard>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="SECRECY_MAP[detail.item.secrecy].type">
              {{ SECRECY_MAP[detail.item.secrecy].label }}
            </NTag>
            <span>{{ detail.item.industry }}</span>
            <span>{{ detail.item.year }} 年</span>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>案情</label>
          <p>{{ detail.item.summary }}</p>
        </div>
        <div class="d-block">
          <label>舞弊手法</label>
          <p>{{ detail.item.modus }}</p>
        </div>
        <div class="d-block">
          <label>处理结果</label>
          <p>{{ detail.item.result }}</p>
        </div>
        <div class="d-block">
          <label>警示要点</label>
          <p>{{ detail.item.lesson }}</p>
        </div>

        <div class="d-grid">
          <div>
            <label>学习人数</label>
            {{ detail.item.learnedCount.toLocaleString() }}
          </div>
          <div>
            <label>考试通过率</label>
            {{ detail.item.passRate }}%
          </div>
          <div>
            <label>学习状态</label>
            {{ detail.item.learned ? '已完成' : '未完成' }}
          </div>
        </div>

        <div class="d-foot">
          <NButton v-if="!detail.item.learned" size="small" type="primary" @click="learn(detail.item)">
            继续在线学习
          </NButton>
          <NButton size="small" @click="enterExam">进入案例考试</NButton>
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
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
  line-height: 1.55;
  white-space: pre-wrap;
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
.d-foot {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}
</style>

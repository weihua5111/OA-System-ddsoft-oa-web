<script setup lang="ts">
// 20261225-chenweihua：FE-W18-02 隐私保护审计。
// 个人信息处理场景清单（等级/状态筛选 + 分页）+ 合规检查项（告知同意/最小必要/跨境传输/留存期限）
// 与整改项；详情抽屉。数据出口：govDataAiApi.privacy。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { govDataAiApi } from '../api/gov-data-ai-ext-api';
import { errText, toastError } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  CHECK_STATUS_MAP,
  PRIVACY_STATUS_MAP,
  PRIVACY_STATUS_OPTIONS,
  type PrivacyScene,
  type PrivacyStatus,
  RISK_LEVEL_MAP,
  RISK_LEVEL_OPTIONS,
  type RiskLevel
} from '../demo/ext/gov-data-ai';

defineOptions({ name: 'AuditGovPrivacy' });

const loading = ref(false);
const err = ref('');
const rows = ref<PrivacyScene[]>([]);
const allRows = ref<PrivacyScene[]>([]);
const total = ref(0);

const query = reactive({
  riskLevel: null as RiskLevel | null,
  status: null as PrivacyStatus | null,
  keyword: '',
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
  total: allRows.value.length,
  high: allRows.value.filter(r => r.riskLevel === 'HIGH').length,
  fixing: allRows.value.filter(r => r.status === 'FIXING').length
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, allPage] = await Promise.all([
      govDataAiApi.privacy.page({
        riskLevel: query.riskLevel || undefined,
        status: query.status || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      // 顶部统计卡为全量口径，不能只统计当前分页
      govDataAiApi.privacy.page({ pageNum: 1, pageSize: 500 })
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    allRows.value = allPage.rows || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    allRows.value = [];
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
  query.riskLevel = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, item: null as PrivacyScene | null });

async function openDetail(item: PrivacyScene): Promise<void> {
  try {
    detail.item = await govDataAiApi.privacy.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

function checkTagType(status: string): 'success' | 'error' | 'warning' | 'info' {
  if (status === 'PASS') return 'success';
  if (status === 'FAIL') return 'error';
  if (status === 'WARN') return 'warning';
  return 'info';
}

function remedyStatusTag(status: string): 'warning' | 'info' | 'success' {
  if (status === 'OPEN') return 'warning';
  if (status === 'FIXING') return 'info';
  return 'success';
}

const remedyStatusText: Record<string, string> = { OPEN: '待整改', FIXING: '整改中', CLOSED: '已闭环' };

function riskTagType(level: RiskLevel): 'error' | 'warning' | 'info' {
  if (level === 'HIGH') return 'error';
  if (level === 'MEDIUM') return 'warning';
  return 'info';
}

function statusTagType(status: PrivacyStatus): 'success' | 'info' | 'warning' {
  if (status === 'COMPLY') return 'success';
  if (status === 'REVIEW') return 'info';
  return 'warning';
}

const columns = [
  { title: '编号', key: 'code', width: 100, render: (r: PrivacyScene) => h('span', { class: 'mono' }, r.code) },
  {
    title: '处理场景',
    key: 'name',
    minWidth: 170,
    render: (r: PrivacyScene) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text', title: r.desc }, r.desc)
      ])
  },
  {
    title: '涉及信息类型',
    key: 'infoType',
    minWidth: 150,
    render: (r: PrivacyScene) => h('span', { class: 'ellipsis', title: r.infoType }, r.infoType)
  },
  {
    title: '合规依据',
    key: 'basis',
    minWidth: 150,
    render: (r: PrivacyScene) => h('span', { class: 'ellipsis', title: r.basis }, r.basis)
  },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 90,
    render: (r: PrivacyScene) =>
      h(NTag, { size: 'small', bordered: false, type: riskTagType(r.riskLevel) }, () => RISK_LEVEL_MAP[r.riskLevel])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: PrivacyScene) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => PRIVACY_STATUS_MAP[r.status])
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: PrivacyScene) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage title="隐私保护审计" desc="个人信息处理场景清单：涉及信息类型、合规依据、风险等级、合规检查项与整改跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.riskLevel"
          size="small"
          placeholder="风险等级"
          clearable
          :options="RISK_LEVEL_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="合规状态"
          clearable
          :options="PRIVACY_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="场景名 / 信息类型 / 负责人"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">处理场景</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.high }}</span>
        <span class="stat-label">高风险场景</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.fixing }}</span>
        <span class="stat-label">整改中</span>
      </div>
    </div>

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
          :row-key="(r: PrivacyScene) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无个人信息处理场景" size="small" />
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

    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag
              size="small"
              :bordered="false"
              :type="
                detail.item.riskLevel === 'HIGH' ? 'error' : detail.item.riskLevel === 'MEDIUM' ? 'warning' : 'info'
              "
            >
              {{ RISK_LEVEL_MAP[detail.item.riskLevel] }}
            </NTag>
            <NTag
              size="small"
              :bordered="false"
              :type="detail.item.status === 'COMPLY' ? 'success' : detail.item.status === 'REVIEW' ? 'info' : 'warning'"
            >
              {{ PRIVACY_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>负责人</label>
            {{ detail.item.ownerName }}
          </div>
          <div>
            <label>更新时间</label>
            {{ detail.item.updatedAt }}
          </div>
          <div>
            <label>风险等级</label>
            {{ RISK_LEVEL_MAP[detail.item.riskLevel] }}
          </div>
        </div>

        <div class="d-block">
          <label>涉及信息类型</label>
          <p>{{ detail.item.infoType }}</p>
        </div>
        <div class="d-block">
          <label>合规依据</label>
          <p>{{ detail.item.basis }}</p>
        </div>
        <div class="d-block">
          <label>场景说明</label>
          <p>{{ detail.item.desc || '-' }}</p>
        </div>

        <div class="d-block">
          <label>合规检查项</label>
          <div class="check-grid">
            <div v-for="c in detail.item.checks" :key="c.key" class="check-row">
              <span>{{ c.label }}</span>
              <NTag size="small" :bordered="false" :type="checkTagType(c.status)">
                {{ CHECK_STATUS_MAP[c.status] }}
              </NTag>
            </div>
            <NEmpty v-if="!detail.item.checks.length" description="暂无合规检查项" size="small" />
          </div>
        </div>

        <div class="d-block">
          <label>整改项（{{ detail.item.remedies.length }}）</label>
          <div v-if="detail.item.remedies.length" class="issue-list">
            <div v-for="r in detail.item.remedies" :key="r.id" class="issue-row">
              <NTag size="small" :bordered="false" :type="remedyStatusTag(r.status)">
                {{ remedyStatusText[r.status] || r.status }}
              </NTag>
              <div>
                <div class="issue-title">{{ r.title }}</div>
                <div class="issue-desc">责任部门：{{ r.owner }}</div>
              </div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无整改项" size="small" /></div>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 280px;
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
.check-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
}
.check-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text);
}
.issue-list {
  display: flex;
  flex-direction: column;
}
.issue-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.issue-row:last-child {
  border-bottom: 0;
}
.issue-title {
  font-size: 12px;
  color: var(--pv-text);
}
.issue-desc {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
</style>

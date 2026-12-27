<script setup lang="ts">
// 20261225-chenweihua：FE-W06-09 数据预警中心。监测方案 / 模型命中预警分级处置；处置填说明、忽略必填原因、
// 详情抽屉、级别/状态/关键词筛选 + 分页；跳转风险预警事件。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { analyticsCoreApi } from '../api/analytics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  ALERT_LEVEL_MAP,
  ALERT_LEVEL_OPTIONS,
  ALERT_STATUS_MAP,
  ALERT_STATUS_OPTIONS
} from '../demo/ext/analytics-core';
import type { Alert, AlertLevel, AlertStatus } from '../demo/ext/analytics-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAnalyticsAlert' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<Alert[]>([]);
const total = ref(0);

const query = reactive({
  keyword: '',
  level: null as string | null,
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

function levelTagType(level: AlertLevel): 'error' | 'warning' | 'info' {
  switch (level) {
    case 'RED':
      return 'error';
    case 'ORANGE':
      return 'warning';
    default:
      return 'info';
  }
}

function statusTagType(status: AlertStatus): 'success' | 'warning' | 'info' | 'default' {
  switch (status) {
    case 'DONE':
      return 'success';
    case 'PROCESSING':
      return 'info';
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
    const page = await analyticsCoreApi.alert.page({
      keyword: query.keyword.trim() || undefined,
      level: query.level || undefined,
      status: query.status || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows;
    total.value = page.total;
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
  query.level = null;
  query.status = null;
  search();
}

// ---------------- 处置 / 忽略 ----------------

const disposeModal = reactive({ show: false, id: '', note: '', saving: false });
const ignoreModal = reactive({ show: false, id: '', reason: '', saving: false });

/** 仅待处理 / 处置中预警允许再次处置或忽略，终态按钮禁用 */
function canHandle(item: Alert): boolean {
  return item.status === 'PENDING' || item.status === 'PROCESSING';
}

function openDispose(item: Alert): void {
  disposeModal.id = item.id;
  disposeModal.note = '';
  disposeModal.show = true;
}

async function submitDispose(): Promise<void> {
  if (!disposeModal.note.trim()) {
    toastError('请填写处置说明');
    return;
  }
  disposeModal.saving = true;
  try {
    await analyticsCoreApi.alert.dispose(disposeModal.id, disposeModal.note.trim());
    toastOk('预警已处置，处置记录已留痕');
    disposeModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    disposeModal.saving = false;
  }
}

function openIgnore(item: Alert): void {
  ignoreModal.id = item.id;
  ignoreModal.reason = '';
  ignoreModal.show = true;
}

async function submitIgnore(): Promise<void> {
  if (!ignoreModal.reason.trim()) {
    toastError('忽略预警必须填写原因');
    return;
  }
  ignoreModal.saving = true;
  try {
    await analyticsCoreApi.alert.ignore(ignoreModal.id, ignoreModal.reason.trim());
    toastOk('预警已忽略，忽略原因已留痕');
    ignoreModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    ignoreModal.saving = false;
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as Alert | null });

async function openDetail(item: Alert): Promise<void> {
  try {
    detail.item = await analyticsCoreApi.alert.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '预警编号', key: 'code', width: 120, render: (r: Alert) => h('span', { class: 'mono' }, r.code) },
  {
    title: '预警标题',
    key: 'title',
    minWidth: 180,
    render: (r: Alert) => h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.title)
  },
  {
    title: '级别',
    key: 'level',
    width: 80,
    render: (r: Alert) =>
      h(NTag, { size: 'small', bordered: false, type: levelTagType(r.level) }, () => ALERT_LEVEL_MAP[r.level])
  },
  {
    title: '来源',
    key: 'source',
    width: 160,
    render: (r: Alert) => h('span', { class: 'ellipsis', title: r.source }, r.source)
  },
  { title: '涉及单位', key: 'unit', width: 100 },
  {
    title: '预警内容',
    key: 'content',
    minWidth: 200,
    render: (r: Alert) => h('span', { class: 'ellipsis', title: r.content }, r.content)
  },
  {
    title: '触发时间',
    key: 'triggeredAt',
    width: 140,
    render: (r: Alert) => h('span', { class: 'num' }, r.triggeredAt)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: Alert) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => ALERT_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 200,
    render: (r: Alert) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(
          NButton,
          { text: true, type: 'info', size: 'tiny', disabled: !canHandle(r), onClick: () => openDispose(r) },
          () => '处置'
        ),
        h(
          NButton,
          { text: true, type: 'warning', size: 'tiny', disabled: !canHandle(r), onClick: () => openIgnore(r) },
          () => '忽略'
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="数据预警中心"
    desc="监测方案与模型命中的分级预警，按红/橙/黄级别跟踪处置闭环，异常事件同步风险预警事件台账"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="标题 / 内容 / 单位 / 编号"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="级别"
          clearable
          class="f-select"
          :options="ALERT_LEVEL_OPTIONS"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          class="f-select"
          :options="ALERT_STATUS_OPTIONS"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="resetQuery">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <PanelCard title="预警清单" extra="处置说明与忽略原因留痕，忽略预警必须填写原因">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: Alert) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的预警" size="small" />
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

    <!-- 处置 -->
    <NDrawer v-model:show="disposeModal.show" :width="480" placement="right">
      <NDrawerContent title="预警处置" closable>
        <div class="f-row span2">
          <label>
            处置说明
            <i>*</i>
          </label>
          <NInput v-model:value="disposeModal.note" type="textarea" size="small" :rows="4" />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="disposeModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="disposeModal.saving" @click="submitDispose">
              确认处置
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 忽略 -->
    <NDrawer v-model:show="ignoreModal.show" :width="480" placement="right">
      <NDrawerContent title="忽略预警" closable>
        <div class="f-row span2">
          <label>
            忽略原因
            <i>*</i>
          </label>
          <NInput v-model:value="ignoreModal.reason" type="textarea" size="small" :rows="4" />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="ignoreModal.show = false">取消</NButton>
            <NButton size="small" type="warning" :loading="ignoreModal.saving" @click="submitIgnore">确认忽略</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="580" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="levelTagType(detail.item.level)">
              {{ ALERT_LEVEL_MAP[detail.item.level] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ ALERT_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>来源</label>
            {{ detail.item.source }}
          </div>
          <div>
            <label>涉及单位</label>
            {{ detail.item.unit }}
          </div>
          <div>
            <label>触发时间</label>
            {{ detail.item.triggeredAt }}
          </div>
        </div>
        <div class="d-block">
          <label>预警内容</label>
          <p>{{ detail.item.content }}</p>
        </div>
        <div v-if="detail.item.disposeNote" class="d-block">
          <label>处置说明{{ detail.item.disposeAt ? `（${detail.item.disposeAt}）` : '' }}</label>
          <p>{{ detail.item.disposeNote }}</p>
        </div>
        <div v-if="detail.item.ignoreReason" class="d-block">
          <label>忽略原因{{ detail.item.ignoreAt ? `（${detail.item.ignoreAt}）` : '' }}</label>
          <p>{{ detail.item.ignoreReason }}</p>
        </div>
        <div class="link-row">
          <NButton text type="primary" size="tiny" @click="router.push('/audit/warn/event')">查看风险预警事件</NButton>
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
.f-keyword {
  width: 240px;
}
.f-select {
  width: 130px;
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
}
.link-row {
  padding-top: 8px;
  border-top: 1px solid var(--pv-border-soft);
}
@media (max-width: 1280px) {
  .d-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>

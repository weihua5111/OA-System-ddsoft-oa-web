<script setup lang="ts">
// 20261225-chenweihua：FE-W31-04 GRC 协同。
// 协同事项列表（职能 / 状态 / 关键词 + 分页）+ 协同记录时间线 + 详情抽屉 + 发起协同弹窗。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { grcArchMainApi } from '../api/grc-arch-main-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { DomainKey, SynergyItem, SynergyStatus } from '../demo/ext/grc-arch-main';
import { DOMAIN_MAP, DOMAIN_OPTIONS, SYNERGY_STATUS_MAP, SYNERGY_STATUS_OPTIONS } from '../demo/ext/grc-arch-main';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcSynergy' });

const loading = ref(false);
const err = ref('');
const rows = ref<SynergyItem[]>([]);
const total = ref(0);

const query = reactive({
  func: null as DomainKey | null,
  status: null as SynergyStatus | null,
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

const statusTag: Record<SynergyStatus, 'warning' | 'info' | 'success'> = {
  OPEN: 'warning',
  COORDINATING: 'info',
  CLOSED: 'success'
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcArchMainApi.synergy.page({
      function: query.func || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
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
  query.func = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detailShow = ref(false);
const detail = ref<SynergyItem | null>(null);

async function openDetail(item: SynergyItem): Promise<void> {
  try {
    detail.value = await grcArchMainApi.synergy.detail(item.id);
    detailShow.value = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 发起协同 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { topic: '', functions: ['RISK'] as DomainKey[], leadParty: '', description: '' }
});

function openCreate(): void {
  modal.form = { topic: '', functions: ['RISK'], leadParty: '风险管理部', description: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.topic.trim()) {
    toastError('请填写协同主题');
    return;
  }
  if (!modal.form.functions.length) {
    toastError('请至少选择一个协同职能');
    return;
  }
  modal.saving = true;
  try {
    await grcArchMainApi.synergy.create({
      topic: modal.form.topic.trim(),
      functions: modal.form.functions,
      leadParty: modal.form.leadParty.trim() || '风险管理部',
      description: modal.form.description.trim()
    });
    toastOk('协同事项已发起');
    modal.show = false;
    search();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 70, render: (item: SynergyItem) => h('span', { class: 'mono' }, item.code) },
  {
    title: '协同事项',
    key: 'topic',
    minWidth: 180,
    render: (item: SynergyItem) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(item) }, () => item.topic)
  },
  {
    title: '涉及职能',
    key: 'functions',
    minWidth: 160,
    render: (item: SynergyItem) =>
      h(
        'div',
        { class: 'fn-chips' },
        item.functions.map(f => h(NTag, { key: f, size: 'tiny', type: 'info', bordered: false }, () => DOMAIN_MAP[f]))
      )
  },
  { title: '牵头方', key: 'leadParty', width: 120 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (item: SynergyItem) =>
      h(NTag, { size: 'small', bordered: false, type: statusTag[item.status] }, () => SYNERGY_STATUS_MAP[item.status])
  },
  {
    title: '最近协同时间',
    key: 'lastSyncAt',
    width: 150,
    render: (item: SynergyItem) => h('span', { class: 'sub-text' }, item.lastSyncAt)
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (item: SynergyItem) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage title="GRC 协同" desc="风险、内控、合规、审计跨职能协同事项、牵头分工与协同记录跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.func"
          size="small"
          placeholder="涉及职能"
          clearable
          :options="DOMAIN_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="协同状态"
          clearable
          :options="SYNERGY_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="事项 / 牵头方 / 编号"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">发起协同</NButton>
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
          :scroll-x="900"
          :row-key="(r: SynergyItem) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无协同事项" size="small" />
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
          <div class="d-name">{{ detail.topic }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTag[detail.status]">
              {{ SYNERGY_STATUS_MAP[detail.status] }}
            </NTag>
            <span>牵头方 {{ detail.leadParty }}</span>
            <span>编号 {{ detail.code }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>涉及职能</label>
          <div class="fn-chips">
            <NTag v-for="f in detail.functions" :key="f" size="small" type="info" :bordered="false">
              {{ DOMAIN_MAP[f] }}
            </NTag>
          </div>
          <NEmpty v-if="!detail.functions.length" description="暂无涉及职能" size="small" />
        </div>
        <div class="d-block">
          <label>事项说明</label>
          <p>{{ detail.description || '—' }}</p>
        </div>
        <div class="d-block">
          <label>协同记录（{{ detail.records.length }}）</label>
          <div class="records">
            <div v-for="r in detail.records" :key="r.time" class="rec">
              <div class="rec-head">
                <span class="rec-actor">{{ r.actor }}</span>
                <span class="rec-time">{{ r.time }}</span>
              </div>
              <div class="rec-content">{{ r.content }}</div>
            </div>
          </div>
          <NEmpty v-if="!detail.records.length" description="暂无协同记录" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="modal.show" preset="card" :style="{ width: '560px' }" title="发起协同">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            协同主题
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.topic" size="small" maxlength="80" />
        </div>
        <div class="f-row">
          <label>
            协同职能
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.functions" size="small" multiple :options="DOMAIN_OPTIONS" />
        </div>
        <div class="f-row">
          <label>牵头方</label>
          <NInput v-model:value="modal.form.leadParty" size="small" placeholder="如：风险管理部" />
        </div>
        <div class="f-row span2">
          <label>事项说明</label>
          <NInput v-model:value="modal.form.description" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">发起</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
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
.fn-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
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
.sub-text {
  font-size: 11px;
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
.records {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rec {
  padding-left: 16px;
  border-left: 1px solid var(--pv-border-soft);
}
.rec-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
}
.rec-actor {
  color: var(--pv-text);
  font-weight: 600;
}
.rec-time {
  font-size: 11px;
  color: var(--pv-muted);
}
.rec-content {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.6;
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
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
</style>

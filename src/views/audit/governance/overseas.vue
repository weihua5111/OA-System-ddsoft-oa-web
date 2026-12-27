<script setup lang="ts">
// 20261225-chenweihua：FE-W18-09 境外经营审计。
// 境外机构/项目台账（国别/审计状态筛选 + 分页）+ 合规要点检查与问题；详情抽屉；「新增境外机构」弹窗。
// 数据出口：govItEsgApi.overseas。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { govItEsgApi } from '../api/gov-it-esg-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  OVERSEAS_AUDIT_MAP,
  OVERSEAS_AUDIT_OPTIONS,
  OVERSEAS_CHECK_MAP,
  OVERSEAS_OPERATE_MAP,
  type OverseasAuditStatus,
  type OverseasEntity
} from '../demo/ext/gov-it-esg';

defineOptions({ name: 'AuditGovOverseas' });

const loading = ref(false);
const err = ref('');
const rows = ref<OverseasEntity[]>([]);
const total = ref(0);

const query = reactive({
  auditStatus: null as OverseasAuditStatus | null,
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

const auditTagType = (s: string): 'success' | 'warning' | 'info' | 'default' => {
  if (s === 'CLOSED') return 'success';
  if (s === 'REVIEWING') return 'info';
  if (s === 'COLLECTING') return 'warning';
  return 'default';
};

const checkTagType = (s: string): 'success' | 'error' | 'warning' | 'info' => {
  if (s === 'PASS') return 'success';
  if (s === 'FAIL') return 'error';
  if (s === 'WARN') return 'warning';
  return 'info';
};

const issueStatusText: Record<string, string> = { OPEN: '待整改', FIXING: '整改中', CLOSED: '已闭环' };

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await govItEsgApi.overseas.page({
      auditStatus: query.auditStatus || undefined,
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

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.auditStatus = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, item: null as OverseasEntity | null });

async function openDetail(item: OverseasEntity): Promise<void> {
  try {
    detail.item = await govItEsgApi.overseas.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增境外机构 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { country: '', orgName: '', bizType: '', ownerName: '' }
});

function openCreate(): void {
  modal.form = { country: '', orgName: '', bizType: '', ownerName: '国际业务部' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.orgName.trim()) {
    toastError('请填写机构名称');
    return;
  }
  if (!modal.form.country.trim()) {
    toastError('请填写所在国别/地区');
    return;
  }
  modal.saving = true;
  try {
    await govItEsgApi.overseas.create(modal.form);
    toastOk('境外机构已登记');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 100, render: (r: OverseasEntity) => h('span', { class: 'mono' }, r.code) },
  {
    title: '机构 / 国别',
    key: 'orgName',
    minWidth: 170,
    render: (r: OverseasEntity) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.orgName),
        h('div', { class: 'sub-text' }, r.country)
      ])
  },
  {
    title: '业务类型',
    key: 'bizType',
    minWidth: 140,
    render: (r: OverseasEntity) => h('span', { class: 'ellipsis', title: r.bizType }, r.bizType)
  },
  {
    title: '经营状态',
    key: 'operateStatus',
    width: 100,
    render: (r: OverseasEntity) => OVERSEAS_OPERATE_MAP[r.operateStatus]
  },
  {
    title: '审计状态',
    key: 'auditStatus',
    width: 100,
    render: (r: OverseasEntity) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: auditTagType(r.auditStatus) },
        () => OVERSEAS_AUDIT_MAP[r.auditStatus]
      )
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: OverseasEntity) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage title="境外经营审计" desc="境外机构与项目台账：国别、业务类型、经营状态、审计状态、合规要点检查与问题跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.auditStatus"
          size="small"
          placeholder="审计状态"
          clearable
          :options="OVERSEAS_AUDIT_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="机构名 / 国别 / 编号"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增境外机构</NButton>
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
          :row-key="(r: OverseasEntity) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无境外机构台账" size="small" />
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
          <div class="d-name">{{ detail.item.orgName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="info">{{ detail.item.country }}</NTag>
            <NTag size="small" :bordered="false" :type="auditTagType(detail.item.auditStatus)">
              {{ OVERSEAS_AUDIT_MAP[detail.item.auditStatus] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>业务类型</label>
            {{ detail.item.bizType }}
          </div>
          <div>
            <label>经营状态</label>
            {{ OVERSEAS_OPERATE_MAP[detail.item.operateStatus] }}
          </div>
          <div>
            <label>负责人</label>
            {{ detail.item.ownerName }}
          </div>
        </div>

        <div class="d-block">
          <label>合规要点检查</label>
          <div class="check-grid">
            <div v-for="c in detail.item.checks" :key="c.key" class="check-row">
              <span>{{ c.label }}</span>
              <NTag size="small" :bordered="false" :type="checkTagType(c.status)">
                {{ OVERSEAS_CHECK_MAP[c.status] }}
              </NTag>
            </div>
            <NEmpty v-if="!detail.item.checks.length" description="暂无合规检查项" size="small" />
          </div>
        </div>

        <div class="d-block">
          <label>审计问题（{{ detail.item.issues.length }}）</label>
          <div v-if="detail.item.issues.length" class="issue-list">
            <div v-for="issue in detail.item.issues" :key="issue.id" class="issue-row">
              <NTag
                size="small"
                :bordered="false"
                :type="issue.level === 'HIGH' ? 'error' : issue.level === 'MEDIUM' ? 'warning' : 'info'"
              >
                {{ issue.owner }}
              </NTag>
              <div class="issue-main">
                <div class="issue-title">{{ issue.title }}</div>
                <div class="issue-desc">状态：{{ issueStatusText[issue.status] || issue.status }}</div>
              </div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无审计问题" size="small" /></div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="modal.show" preset="card" :style="{ width: '520px' }" title="新增境外机构">
      <div class="form-grid">
        <div class="f-row">
          <label>
            国别/地区
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.country" size="small" placeholder="如：新加坡" />
        </div>
        <div class="f-row">
          <label>负责人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" placeholder="国际业务部" />
        </div>
        <div class="f-row span2">
          <label>
            机构名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.orgName" size="small" maxlength="60" placeholder="如：东南亚区域销售总部" />
        </div>
        <div class="f-row span2">
          <label>业务类型</label>
          <NInput v-model:value="modal.form.bizType" size="small" placeholder="如：贸易与区域管理" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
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
.dt :deep(.ellipsis) {
  display: block;
  max-width: 200px;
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
.issue-main {
  flex: 1;
  min-width: 0;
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

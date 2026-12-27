<script setup lang="ts">
// 20261225-chenweihua：FE-W16-06 问题一本账。
// 全口径问题台账（内部审计 / 外部审计 / 巡视 / 内控评价 / 合规检查），来源 / 状态 / 严重度 / 关键词筛选 + 分页；
// 状态流转（整改中 / 待验证 / 已销号）；详情抽屉含整改记录与关联问题；新增问题。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { assuranceOpsApi } from '../api/assurance-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { IssueSeverity, IssueSource, IssueStatus, OneIssue } from '../demo/ext/assurance-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAssuranceOneIssue' });

const SOURCE_MAP: Record<IssueSource, string> = {
  AUDIT: '内部审计',
  EXTERNAL: '外部审计',
  INSPECTION: '巡视',
  EVALUATION: '内控评价',
  COMPLIANCE: '合规检查'
};

const SEVERITY_MAP: Record<IssueSeverity, string> = { MAJOR: '重大', LARGER: '重要', NORMAL: '一般' };
const SEVERITY_TAG: Record<IssueSeverity, 'error' | 'warning' | 'info'> = {
  MAJOR: 'error',
  LARGER: 'warning',
  NORMAL: 'info'
};

const STATUS_MAP: Record<IssueStatus, string> = { FIXING: '整改中', TO_VERIFY: '待验证', CLOSED: '已销号' };
const STATUS_TAG: Record<IssueStatus, 'warning' | 'info' | 'success'> = {
  FIXING: 'warning',
  TO_VERIFY: 'info',
  CLOSED: 'success'
};

const loading = ref(false);
const err = ref('');
const rows = ref<OneIssue[]>([]);
const total = ref(0);

const query = reactive({
  source: null as string | null,
  status: null as string | null,
  severity: null as string | null,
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

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await assuranceOpsApi.issue.page({
      source: query.source,
      status: query.status,
      severity: query.severity,
      keyword: query.keyword.trim(),
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows;
    total.value = page.total;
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
  query.source = null;
  query.status = null;
  query.severity = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情 ----------------

const router = useRouter();
const detail = reactive({ show: false, item: null as OneIssue | null });

async function openDetail(id: string): Promise<void> {
  try {
    detail.item = await assuranceOpsApi.issue.get(id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

function goIssue(code: string): void {
  router.push(`/audit/issue/detail/${code}`);
}

// ---------------- 状态流转 ----------------

async function changeStatus(item: OneIssue, status: IssueStatus): Promise<void> {
  try {
    await assuranceOpsApi.issue.status(item.id, status);
    toastOk(status === 'CLOSED' ? '问题已销号' : '已提交验证');
    await load();
    if (detail.item && detail.item.id === item.id) await openDetail(item.id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增问题 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    title: '',
    source: 'AUDIT' as IssueSource,
    unit: '',
    category: '',
    severity: 'NORMAL' as IssueSeverity,
    amount: 0,
    owner: '',
    dept: '',
    deadline: '',
    facts: ''
  }
});

function openCreate(): void {
  modal.form = {
    title: '',
    source: 'AUDIT',
    unit: '',
    category: '',
    severity: 'NORMAL',
    amount: 0,
    owner: '',
    dept: '',
    deadline: '',
    facts: ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.title.trim()) {
    toastError('请填写问题标题');
    return;
  }
  if (!f.unit.trim()) {
    toastError('请填写责任单位');
    return;
  }
  if (!f.category.trim()) {
    toastError('请填写问题类别');
    return;
  }
  if (!f.dept.trim()) {
    toastError('请填写责任部门');
    return;
  }
  if (!f.owner.trim()) {
    toastError('请填写责任人');
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.deadline)) {
    toastError('请选择整改截止日期');
    return;
  }
  modal.saving = true;
  try {
    await assuranceOpsApi.issue.create({
      title: f.title,
      source: f.source,
      unit: f.unit,
      category: f.category,
      severity: f.severity,
      amount: f.amount,
      owner: f.owner,
      dept: f.dept,
      deadline: f.deadline,
      facts: f.facts
    });
    toastOk('问题已登记入一本账');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const issueColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: OneIssue) => h('span', { class: 'mono' }, r.code) },
  {
    title: '问题标题',
    key: 'title',
    minWidth: 220,
    render: (r: OneIssue) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r.id) }, () => r.title),
        h('div', { class: 'sub-text' }, `${SOURCE_MAP[r.source]} · ${r.unit} · ${r.category}`)
      ])
  },
  {
    title: '严重度',
    key: 'severity',
    width: 100,
    render: (r: OneIssue) =>
      h(NTag, { size: 'small', bordered: false, type: SEVERITY_TAG[r.severity] }, () => SEVERITY_MAP[r.severity])
  },
  {
    title: '责任部门 / 人',
    key: 'dept',
    width: 130,
    render: (r: OneIssue) => h('div', {}, [h('div', {}, r.dept), h('div', { class: 'sub-text' }, r.owner)])
  },
  { title: '截止日', key: 'deadline', width: 110, render: (r: OneIssue) => h('span', { class: 'nowrap' }, r.deadline) },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: OneIssue) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_TAG[r.status] }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (r: OneIssue) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r.id) }, () => '详情'),
        r.status === 'FIXING'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => changeStatus(r, 'TO_VERIFY') },
              {
                trigger: () => h(NButton, { text: true, type: 'info', size: 'tiny' }, () => '提交验证'),
                default: () => '确认整改已完成并提交验证？状态将更新为待验证。'
              }
            )
          : null,
        r.status === 'TO_VERIFY'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => changeStatus(r, 'CLOSED') },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '销号'),
                default: () => '确认验证通过并对该问题销号？销号后状态不可回退。'
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="问题一本账" desc="全口径问题统一编号与跟踪：来源、严重度、整改状态与关联记录，跨模块互链">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.source"
          size="small"
          placeholder="问题来源"
          clearable
          :options="(Object.keys(SOURCE_MAP) as IssueSource[]).map(k => ({ label: SOURCE_MAP[k], value: k }))"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="(Object.keys(STATUS_MAP) as IssueStatus[]).map(k => ({ label: STATUS_MAP[k], value: k }))"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.severity"
          size="small"
          placeholder="严重度"
          clearable
          :options="(Object.keys(SEVERITY_MAP) as IssueSeverity[]).map(k => ({ label: SEVERITY_MAP[k], value: k }))"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 标题 / 单位 / 责任人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增问题</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="issueColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无问题记录" size="small" />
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
    </div>

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" :title="`${detail.item.code} · ${detail.item.title}`" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="SEVERITY_TAG[detail.item.severity]">
            {{ SEVERITY_MAP[detail.item.severity] }}
          </NTag>
          <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.item.status]">
            {{ STATUS_MAP[detail.item.status] }}
          </NTag>
          <span>来源：{{ SOURCE_MAP[detail.item.source] }}</span>
          <span>涉及金额：{{ detail.item.amount }} 万元</span>
        </div>
        <div class="d-grid">
          <div>
            <label>责任单位</label>
            {{ detail.item.unit }}
          </div>
          <div>
            <label>责任部门 / 人</label>
            {{ detail.item.dept }} · {{ detail.item.owner }}
          </div>
          <div>
            <label>整改截止</label>
            {{ detail.item.deadline }}
          </div>
        </div>
        <div class="d-block">
          <label>问题事实</label>
          <p>{{ detail.item.facts }}</p>
        </div>
        <div class="d-block">
          <label>整改记录（{{ detail.item.timeline.length }}）</label>
          <div v-if="detail.item.timeline.length" class="timeline">
            <div v-for="t in detail.item.timeline" :key="t.date" class="tl-row">
              <span class="mono">{{ t.date }}</span>
              <span>{{ t.action }}</span>
              <span class="sub-text">（{{ t.operator }}）</span>
            </div>
          </div>
          <NEmpty v-else description="暂无整改记录" size="small" />
        </div>
        <div class="d-block">
          <label>关联问题</label>
          <div v-if="detail.item.relatedIssues.length" class="rel-chips">
            <button v-for="r in detail.item.relatedIssues" :key="r" class="link" @click="goIssue(r)">{{ r }}</button>
          </div>
          <div v-else><NEmpty description="暂无关联问题" size="small" /></div>
          <div class="rel-link">
            <NButton text type="primary" size="tiny" @click="goIssue(detail.item.code)">进入问题详情模块</NButton>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="modal.show" preset="card" title="新增问题登记" style="width: 640px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            问题标题
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.title" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>问题来源</label>
          <NSelect
            v-model:value="modal.form.source"
            size="small"
            :options="(Object.keys(SOURCE_MAP) as IssueSource[]).map(k => ({ label: SOURCE_MAP[k], value: k }))"
          />
        </div>
        <div class="f-row">
          <label>严重度</label>
          <NSelect
            v-model:value="modal.form.severity"
            size="small"
            :options="(Object.keys(SEVERITY_MAP) as IssueSeverity[]).map(k => ({ label: SEVERITY_MAP[k], value: k }))"
          />
        </div>
        <div class="f-row">
          <label>
            责任单位<i>*</i>
          </label>
          <NInput v-model:value="modal.form.unit" size="small" />
        </div>
        <div class="f-row">
          <label>
            问题类别<i>*</i>
          </label>
          <NInput v-model:value="modal.form.category" size="small" placeholder="如：资金管理 / 采购招标" />
        </div>
        <div class="f-row">
          <label>
            责任部门<i>*</i>
          </label>
          <NInput v-model:value="modal.form.dept" size="small" />
        </div>
        <div class="f-row">
          <label>
            责任人<i>*</i>
          </label>
          <NInput v-model:value="modal.form.owner" size="small" />
        </div>
        <div class="f-row">
          <label>涉及金额（万元）</label>
          <NInputNumber v-model:value="modal.form.amount" size="small" :min="0" :show-button="false" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>
            整改截止<i>*</i>
          </label>
          <input v-model="modal.form.deadline" type="date" class="date-native" />
        </div>
        <div class="f-row span2">
          <label>问题事实</label>
          <NInput v-model:value="modal.form.facts" type="textarea" size="small" :rows="3" />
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
  padding: 16px 20px;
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
.dt :deep(.sub-text) {
  margin-top: 2px;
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
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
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
.nowrap {
  white-space: nowrap;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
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
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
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
  margin-top: 12px;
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
.timeline {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tl-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.rel-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.rel-link {
  margin-top: 8px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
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
.date-native {
  width: 100%;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 12px;
  box-sizing: border-box;
}
.date-native:focus {
  outline: none;
  border-color: var(--pv-primary);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

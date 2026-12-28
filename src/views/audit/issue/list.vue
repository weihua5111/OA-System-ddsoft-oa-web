<script setup lang="ts">
// 20261226：需求追溯 FE-W05-01（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-I01 审计问题整改清单。
// KPI 概览 + 状态 / 严重程度 / 单位 / 关键词 / 是否逾期筛选；分页列表；详情抽屉；
// 新建问题、下发整改；点编号跳问题详情，点整改跟踪跳整改跟踪页。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { remediationApi } from '../api/remediation-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  ISSUE_SEVERITY_MAP,
  ISSUE_SOURCE_MAP,
  ISSUE_STATUS_MAP,
  issueStatusTagType,
  severityTagType
} from '../demo/ext/remediation-ext';
import type { Issue, IssueCmd } from '../demo/ext/remediation-ext';
import { batchRemoveByIds, c05Advice, downloadCsv, fileStamp } from '../demo/ext/depth-C05';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const aiAdvice = c05Advice('issue/list');

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};
// NSelect 的 value/options 仅声明 string | number，boolean 为运行时支持；
// 用字符串适配层保持 query.overdue 的布尔语义、筛选与提交行为不变。
const overdueOptions = [
  { label: '全部', value: 'false' },
  { label: '仅看逾期', value: 'true' }
];
defineOptions({ name: 'AuditIssueList' });

const router = useRouter();

const loading = ref(false);
const exporting = ref(false);
const err = ref('');
const rows = ref<Issue[]>([]);
const checkedKeys = ref<string[]>([]);
const batchDeleting = ref(false);
const total = ref(0);
const allUnits = ref<string[]>([]);
const summary = reactive({ total: 0, fixing: 0, pendingAccept: 0, closed: 0, overdue: 0, completionRate: 0 });
const detail = reactive({ show: false, item: null as Issue | null });

const query = reactive({
  keyword: '',
  status: null as string | null,
  severity: null as string | null,
  unit: null as string | null,
  overdue: false,
  pageNum: 1,
  pageSize: 10
});

const overdueValue = computed<string>({
  get: () => String(query.overdue),
  set: v => {
    query.overdue = v === 'true';
  }
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const statusOptions = Object.entries(ISSUE_STATUS_MAP).map(([value, label]) => ({ label, value }));
const severityOptions = Object.entries(ISSUE_SEVERITY_MAP).map(([value, label]) => ({ label, value }));
const unitOptions = computed(() => allUnits.value.map(u => ({ label: u, value: u })));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, sum, all] = await Promise.all([
      remediationApi.issue.page({ ...query, pageNum: query.pageNum, pageSize: query.pageSize }),
      remediationApi.remedy.summary(),
      remediationApi.issue.page({ pageNum: 1, pageSize: 500 })
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    Object.assign(summary, sum);
    allUnits.value = [...new Set(all.rows.map(i => i.unit))];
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

function reset(): void {
  query.keyword = '';
  query.status = null;
  query.severity = null;
  query.unit = null;
  query.overdue = false;
  query.pageNum = 1;
  load();
}

function goDetail(id: string): void {
  router.push(`/audit/issue/detail/${id}`);
}

function goRemediation(id: string): void {
  router.push(`/audit/remediation/${id}`);
}

// ---------------- 新建问题 ----------------

const modal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    title: '',
    source: 'AUDIT',
    unit: '',
    category: '',
    severity: 'NORMAL',
    amount: 0,
    owner: '',
    dept: '',
    deadline: '',
    facts: '',
    basis: '',
    requirement: ''
  } as IssueCmd
});

function emptyForm(): IssueCmd {
  return {
    title: '',
    source: 'AUDIT',
    unit: '',
    category: '',
    severity: 'NORMAL',
    amount: 0,
    owner: '',
    dept: '',
    deadline: '',
    facts: '',
    basis: '',
    requirement: ''
  };
}

function openCreate(): void {
  modal.editingId = '';
  modal.form = emptyForm();
  modal.show = true;
}

function openEdit(item: Issue): void {
  modal.editingId = item.id;
  modal.form = {
    title: item.title,
    source: item.source,
    unit: item.unit,
    category: item.category,
    severity: item.severity,
    amount: item.amount,
    owner: item.owner,
    dept: item.dept,
    deadline: item.deadline,
    facts: item.facts,
    basis: item.basis,
    requirement: item.requirement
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
    toastError('请填写被审计单位');
    return;
  }
  if (Number.isNaN(Number(f.amount))) {
    toastError('问题金额必须为数字（万元）');
    return;
  }
  modal.saving = true;
  try {
    if (modal.editingId) {
      await remediationApi.issue.update(modal.editingId, f);
      toastOk('问题信息已更新');
      modal.show = false;
      await load();
      if (detail.item?.id === modal.editingId) await refreshDetail(modal.editingId);
    } else {
      await remediationApi.issue.create(f);
      toastOk('问题已登记，可下发整改');
      modal.show = false;
      await load();
    }
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function removeRow(item: Issue): Promise<void> {
  try {
    await remediationApi.issue.remove(item.id);
    toastOk(`问题 ${item.id} 已删除（含其整改措施）`);
    checkedKeys.value = checkedKeys.value.filter(k => k !== item.id);
    if (detail.item?.id === item.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// 批量删除：仅 UNFIXED 问题可删，状态守卫逐条拦截并汇总提示
async function batchRemove(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length) return;
  batchDeleting.value = true;
  try {
    const result = await batchRemoveByIds(ids, id => remediationApi.issue.remove(id), errText);
    checkedKeys.value = [];
    await load();
    if (result.failed.length) {
      toastError(
        `成功删除 ${result.ok} 条；${result.failed.length} 条被守卫拦截：${result.failed.map(f => `${f.id}（${f.message}）`).join('；')}`
      );
    } else {
      toastOk(`已批量删除 ${result.ok} 条问题（含其整改措施）`);
    }
  } finally {
    batchDeleting.value = false;
  }
}

async function exportCsv(): Promise<void> {
  exporting.value = true;
  try {
    const page = await remediationApi.issue.page({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的问题');
      return;
    }
    downloadCsv(
      `审计问题整改清单-${fileStamp()}.csv`,
      [
        '问题编号',
        '标题',
        '来源',
        '单位',
        '类别',
        '严重程度',
        '金额(万元)',
        '责任人',
        '责任部门',
        '整改期限',
        '状态',
        '进度%',
        '逾期',
        '追责关联'
      ],
      list.map(i => [
        i.id,
        i.title,
        ISSUE_SOURCE_MAP[i.source] || i.source,
        i.unit,
        i.category,
        ISSUE_SEVERITY_MAP[i.severity] || i.severity,
        i.amount.toFixed(1),
        i.owner,
        i.dept,
        i.deadline,
        ISSUE_STATUS_MAP[i.status],
        i.progress,
        i.status === 'OVERDUE' ? '是' : '否',
        i.accountabilityNo || ''
      ])
    );
    toastOk(`已导出当前筛选全量 ${list.length} 条问题（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  } finally {
    exporting.value = false;
  }
}

// ---------------- 下发整改 / 详情抽屉 ----------------

async function refreshDetail(id: string): Promise<void> {
  try {
    detail.item = await remediationApi.issue.get(id);
  } catch (e) {
    toastError(e);
  }
}

async function openDetail(item: Issue): Promise<void> {
  detail.item = null;
  detail.show = true;
  await refreshDetail(item.id);
}

async function dispatch(item: Issue): Promise<void> {
  try {
    await remediationApi.issue.dispatch(item.id);
    toastOk('整改通知已下发');
    await load();
    if (detail.item?.id === item.id) await refreshDetail(item.id);
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { type: 'selection' as const },
  {
    title: '问题编号',
    key: 'id',
    width: 108,
    render: (item: Issue) =>
      h('button', { class: 'link mono', type: 'button', onClick: () => goDetail(item.id) }, () => item.id)
  },
  { title: '问题标题', key: 'title', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '来源', key: 'source', width: 90, render: (item: Issue) => ISSUE_SOURCE_MAP[item.source] || item.source },
  { title: '被审计单位', key: 'unit', width: 140, ellipsis: { tooltip: true } },
  { title: '问题类别', key: 'category', width: 120, ellipsis: { tooltip: true } },
  {
    title: '严重程度',
    key: 'severity',
    width: 80,
    render: (item: Issue) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: severityTagType(item.severity) },
        () => ISSUE_SEVERITY_MAP[item.severity] || item.severity
      )
  },
  {
    title: '金额(万元)',
    key: 'amount',
    width: 90,
    render: (item: Issue) => h('span', { class: 'num' }, item.amount.toFixed(1))
  },
  { title: '责任人', key: 'owner', width: 80 },
  {
    title: '整改期限',
    key: 'deadline',
    width: 100,
    render: (item: Issue) => h('span', { class: 'mono' }, item.deadline)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (item: Issue) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: issueStatusTagType(item.status) },
        () => ISSUE_STATUS_MAP[item.status]
      )
  },
  {
    title: '进度',
    key: 'progress',
    width: 96,
    render: (item: Issue) =>
      h('div', { class: 'progress' }, [
        h('span', { class: 'track' }, [h('span', { class: 'fill', style: { width: `${item.progress}%` } })]),
        h('span', { class: 'pct' }, `${item.progress}%`)
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 260,
    fixed: 'right' as const,
    render: (item: Issue) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情'),
        item.status !== 'CLOSED' && item.status !== 'ACCEPTED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(item) }, () => '编辑')
          : null,
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => goRemediation(item.id) },
          () => '整改跟踪'
        ),
        item.status === 'UNFIXED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => dispatch(item) },
              {
                trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '下发整改'),
                default: () => `确认向「${item.unit}」下发整改通知？`
              }
            )
          : null,
        item.status === 'UNFIXED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeRow(item) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除问题「${item.title}」及其整改措施？删除后演示数据不可恢复。`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage
    title="审计问题整改清单"
    desc="审计发现 / 内控评价 / 合规检查 / 外部监管 / 巡察问题的登记、下发、验收与销号跟踪"
  >
    <AiAdvice v-if="aiAdvice" :advice="aiAdvice" page-key="issue/list" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 标题 / 单位 / 责任人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="整改状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.severity"
          size="small"
          placeholder="严重程度"
          clearable
          :options="severityOptions"
          style="width: 110px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.unit"
          size="small"
          placeholder="被审计单位"
          clearable
          :options="unitOptions"
          style="width: 190px"
          @update:value="search"
        />
        <NSelect
          v-model:value="overdueValue"
          size="small"
          placeholder="是否逾期"
          :options="overdueOptions"
          style="width: 110px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="exporting" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NPopconfirm :disabled="!checkedKeys.length" @positive-click="batchRemove">
        <template #trigger>
          <NButton size="small" type="error" :loading="batchDeleting" :disabled="!checkedKeys.length">
            批量删除{{ checkedKeys.length ? `（${checkedKeys.length}）` : '' }}
          </NButton>
        </template>
        确认删除选中的 {{ checkedKeys.length }} 条问题？仅未整改（UNFIXED）记录可删，删除将级联其整改措施，且不可恢复。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新建问题</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ summary.total }}</span>
        <span class="stat-label">问题总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ summary.fixing }}</span>
        <span class="stat-label">整改中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ summary.pendingAccept }}</span>
        <span class="stat-label">待验收</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ summary.closed }}</span>
        <span class="stat-label">已销号 / 已验收</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ summary.overdue }}</span>
        <span class="stat-label">已逾期</span>
      </div>
    </div>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" text @click="load">重试</NButton>
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(item: Issue) => item.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="(keys: Array<string | number>) => (checkedKeys = keys.map(String))"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的问题" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">登记问题</NButton>
                <NButton size="small" @click="reset">清空筛选</NButton>
              </template>
            </NEmpty>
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

    <!-- 新建 / 编辑问题 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editingId ? `编辑问题 ${modal.editingId}` : '登记审计问题'"
      :style="{ width: '680px' }"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            问题标题
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.title" size="small" maxlength="120" placeholder="简述问题事项" />
        </div>
        <div class="f-row">
          <label>问题来源</label>
          <NSelect
            v-model:value="modal.form.source"
            size="small"
            :options="Object.entries(ISSUE_SOURCE_MAP).map(([v, l]) => ({ label: l, value: v }))"
          />
        </div>
        <div class="f-row">
          <label>严重程度</label>
          <NSelect v-model:value="modal.form.severity" size="small" :options="severityOptions" />
        </div>
        <div class="f-row span2">
          <label>
            被审计单位
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.unit" size="small" placeholder="如：财务部" />
        </div>
        <div class="f-row">
          <label>问题类别</label>
          <NInput v-model:value="modal.form.category" size="small" placeholder="如：资金管理" />
        </div>
        <div class="f-row">
          <label>问题金额(万元)</label>
          <NInput
            :value="inputText(modal.form.amount)"
            size="small"
            :type="numberInputType"
            :min="0"
            @update:value="(v: string) => setInputValue(modal.form, 'amount', v)"
          />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="modal.form.owner" size="small" />
        </div>
        <div class="f-row">
          <label>责任部门</label>
          <NInput v-model:value="modal.form.dept" size="small" />
        </div>
        <div class="f-row">
          <label>整改期限</label>
          <NDatePicker
            :formatted-value="modal.form.deadline || null"
            type="date"
            size="small"
            value-format="yyyy-MM-dd"
            clearable
            placeholder="留空按等级默认"
            style="width: 100%"
            @update:formatted-value="(v: string | null) => (modal.form.deadline = v || '')"
          />
        </div>
        <div class="f-row span2">
          <label>问题事实</label>
          <NInput v-model:value="modal.form.facts" type="textarea" size="small" :rows="3" />
        </div>
        <div class="f-row span2">
          <label>定性依据</label>
          <NInput v-model:value="modal.form.basis" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>整改要求</label>
          <NInput v-model:value="modal.form.requirement" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 问题详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="issueStatusTagType(detail.item.status)">
              {{ ISSUE_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.id }}</span>
            <span>{{ detail.item.unit }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>问题来源</label>
            {{ ISSUE_SOURCE_MAP[detail.item.source] || detail.item.source }}
          </div>
          <div>
            <label>问题类别</label>
            {{ detail.item.category }}
          </div>
          <div>
            <label>严重程度</label>
            {{ ISSUE_SEVERITY_MAP[detail.item.severity] || detail.item.severity }}
          </div>
          <div>
            <label>问题金额(万元)</label>
            {{ detail.item.amount.toFixed(1) }}
          </div>
          <div>
            <label>责任人 / 部门</label>
            {{ detail.item.owner }} / {{ detail.item.dept }}
          </div>
          <div>
            <label>整改期限</label>
            {{ detail.item.deadline }}
          </div>
        </div>

        <div class="d-block">
          <label>问题事实</label>
          <p>{{ detail.item.facts || '-' }}</p>
        </div>
        <div class="d-block">
          <label>定性依据</label>
          <p>{{ detail.item.basis || '-' }}</p>
        </div>
        <div class="d-block">
          <label>整改要求</label>
          <p>{{ detail.item.requirement || '-' }}</p>
        </div>
        <div v-if="detail.item.accountabilityNo" class="d-block">
          <label>追责关联</label>
          <NTag size="small" type="info" :bordered="false">{{ detail.item.accountabilityNo }}</NTag>
        </div>

        <div class="d-block">
          <label>处理轨迹（{{ detail.item.timeline.length }}）</label>
          <ol v-if="detail.item.timeline.length" class="trail">
            <li v-for="(t, idx) in detail.item.timeline" :key="`${t.date}-${idx}`" class="trail-item">
              <span class="trail-dot" />
              <div class="trail-body">
                <div class="trail-action">{{ t.action }}</div>
                <div class="trail-meta">
                  <span class="mono">{{ t.date }}</span>
                  <span>{{ t.operator }}</span>
                </div>
              </div>
            </li>
          </ol>
          <NEmpty v-else description="暂无处理轨迹" size="small" />
        </div>

        <template #footer>
          <div class="m-foot detail-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton
              v-if="detail.item.status !== 'CLOSED' && detail.item.status !== 'ACCEPTED'"
              size="small"
              @click="openEdit(detail.item)"
            >
              编辑
            </NButton>
            <NButton v-if="detail.item.status === 'UNFIXED'" size="small" type="warning" @click="dispatch(detail.item)">
              下发整改
            </NButton>
            <NButton v-if="detail.item.status === 'UNFIXED'" size="small" type="error" @click="removeRow(detail.item)">
              删除
            </NButton>
            <NButton size="small" type="primary" @click="goRemediation(detail.item.id)">进入整改跟踪</NButton>
            <NButton size="small" @click="goDetail(detail.item.id)">完整详情页</NButton>
          </div>
        </template>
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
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
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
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
.dt :deep(.progress) {
  display: flex;
  align-items: center;
  gap: 6px;
}
.dt :deep(.track) {
  flex: 1 1 auto;
  min-width: 48px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.fill) {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color));
}
.dt :deep(.pct) {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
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
  white-space: pre-wrap;
}
.d-actions {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}
.detail-foot {
  flex-wrap: wrap;
}
.trail {
  list-style: none;
  margin: 0;
  padding: 4px 0 4px 4px;
}
.trail-item {
  position: relative;
  display: flex;
  gap: 12px;
  padding: 0 0 14px 16px;
  border-left: 1px solid var(--pv-border-soft);
}
.trail-item:last-child {
  padding-bottom: 0;
  border-left-color: transparent;
}
.trail-dot {
  position: absolute;
  left: -5px;
  top: 3px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: rgb(var(--primary-color));
  box-shadow: 0 0 0 3px var(--pv-surface);
}
.trail-body {
  min-width: 0;
}
.trail-action {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.55;
}
.trail-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
</style>

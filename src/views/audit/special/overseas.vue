<script setup lang="ts">
// 20261225-chenweihua：FE-W13-07 境外审计。
// 境外机构台账筛选（国别 / 状态 / 关键词）+ 资料清单提交率 + 问题导入明细抽屉 + 发起资料收集操作。
// 数据出口：specialItInvApi.overseas。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { c10SpecialItInvApi, specialItInvApi } from '../api/special-it-inv-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { createTraceMap, exportTableCsv, fileStamp, requireFields, useBatchSelection } from '../demo/ext/depth-C10';
import {
  OVS_STATUS_MAP,
  OVS_STATUS_OPTIONS,
  type OverseasEntity,
  type OvsIssue,
  type OvsStatus
} from '../demo/ext/special-it-inv';
import OverseasBench from './bench/overseas/OverseasBench.vue';
import SpecialMethodPanel from './parts/SpecialMethodPanel.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditSpecialOverseas' });

const trails = createTraceMap();

const OVS_NEXT: Record<OvsStatus, { value: OvsStatus; label: string }[]> = {
  NOT_STARTED: [{ value: 'COLLECTING', label: '启动收集' }],
  COLLECTING: [{ value: 'REVIEWING', label: '提交审核' }],
  REVIEWING: [
    { value: 'CLOSED', label: '审核完成' },
    { value: 'COLLECTING', label: '退回补充' }
  ],
  CLOSED: []
};

const loading = ref(false);
const loadError = ref('');
const rows = ref<OverseasEntity[]>([]);

const query = reactive({
  country: null as string | null,
  status: null as OvsStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const countryOptions = computed(() => [...new Set(rows.value.map(r => r.country))].map(c => ({ label: c, value: c })));

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return rows.value.filter(i => {
    if (query.country && i.country !== query.country) return false;
    if (query.status && i.status !== query.status) return false;
    if (text && ![i.orgName, i.country, i.bizType, i.code].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const pageRows = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return filtered.value.slice(start, start + query.pageSize);
});

const stats = computed(() => ({
  total: rows.value.length,
  collecting: rows.value.filter(i => i.status === 'COLLECTING').length,
  reviewing: rows.value.filter(i => i.status === 'REVIEWING').length,
  issues: rows.value.reduce((s, i) => s + i.issueCount, 0)
}));

function statusTagType(status: OvsStatus): 'default' | 'info' | 'warning' | 'success' {
  if (status === 'COLLECTING') return 'info';
  if (status === 'REVIEWING') return 'warning';
  if (status === 'CLOSED') return 'success';
  return 'default';
}

function levelTagType(level: 'HIGH' | 'MID' | 'LOW'): 'error' | 'warning' | 'success' {
  if (level === 'HIGH') return 'error';
  if (level === 'MID') return 'warning';
  return 'success';
}

function issueStatusText(status: 'OPEN' | 'FIXING' | 'CLOSED'): string {
  if (status === 'OPEN') return '待整改';
  if (status === 'FIXING') return '整改中';
  return '已闭环';
}

async function load(): Promise<void> {
  loading.value = true;
  loadError.value = '';
  try {
    const page = await specialItInvApi.overseas.page({ pageNum: 1, pageSize: 500 });
    rows.value = page.rows || [];
  } catch (e) {
    loadError.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
}

function reset(): void {
  query.country = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
}

const detail = reactive({ show: false, item: null as OverseasEntity | null });

async function openDetail(item: OverseasEntity): Promise<void> {
  try {
    detail.item = await specialItInvApi.overseas.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function collect(item: OverseasEntity): Promise<void> {
  try {
    await specialItInvApi.overseas.collect(item.id);
    trails.push(item.id, '发起资料收集');
    toastOk('资料收集任务已发起');
    await load();
    await refreshDetail(item.id);
  } catch (e) {
    toastError(e);
  }
}

async function refreshDetail(id: string): Promise<void> {
  if (detail.show && detail.item?.id === id) detail.item = await specialItInvApi.overseas.detail(id);
}

// ---------------- 机构维护 ----------------

const formModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: { code: '', country: '', orgName: '', bizType: '', owner: '', note: '' }
});

function openCreate(): void {
  formModal.editingId = '';
  formModal.form = { code: '', country: '', orgName: '', bizType: '', owner: '', note: '' };
  formModal.show = true;
}

function openEdit(r: OverseasEntity): void {
  formModal.editingId = r.id;
  formModal.form = {
    code: r.code,
    country: r.country,
    orgName: r.orgName,
    bizType: r.bizType,
    owner: r.owner,
    note: r.note
  };
  formModal.show = true;
}

async function submitForm(): Promise<void> {
  const f = formModal.form;
  const msg = requireFields([
    { label: '国家/地区', value: f.country },
    { label: '机构名称', value: f.orgName }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  formModal.saving = true;
  try {
    if (formModal.editingId) {
      await c10SpecialItInvApi.overseas.update(formModal.editingId, { ...f });
      trails.push(formModal.editingId, '编辑境外机构', { note: f.orgName });
      toastOk('机构台账已更新');
      await refreshDetail(formModal.editingId);
    } else {
      const id = await c10SpecialItInvApi.overseas.create({ ...f });
      trails.ensure(id, [{ time: '', operator: '当前用户', action: '新增境外机构', note: f.orgName }]);
      toastOk('机构已新增（演示内存态，刷新复位）');
    }
    formModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    formModal.saving = false;
  }
}

async function removeRow(r: OverseasEntity): Promise<void> {
  try {
    await c10SpecialItInvApi.overseas.remove(r.id);
    toastOk(`机构 ${r.code} 已删除`);
    if (detail.item?.id === r.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const { checkedRowKeys, batchDeleting, checkedCount, onCheckedChange, batchRemove } =
  useBatchSelection<OverseasEntity>();

async function batchRemoveRows(): Promise<void> {
  const { success, failed } = await batchRemove(rows.value, r => c10SpecialItInvApi.overseas.remove(r.id));
  await load();
  if (failed) toastError(`批量删除完成：成功 ${success} 条，失败 ${failed} 条`);
  else if (success) toastOk(`已批量删除 ${success} 个境外机构（演示内存态）`);
}

async function changeStatus(r: OverseasEntity, status: OvsStatus): Promise<void> {
  try {
    await c10SpecialItInvApi.overseas.status(r.id, status);
    trails.push(r.id, `状态流转为${OVS_STATUS_MAP[status]}`);
    toastOk(`状态已更新为${OVS_STATUS_MAP[status]}`);
    await load();
    await refreshDetail(r.id);
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选结果为空');
    return;
  }
  exportTableCsv(
    `境外审计台账-${fileStamp()}.csv`,
    [
      { title: '编号', key: 'code' },
      { title: '国家/地区', key: 'country' },
      { title: '机构名称', key: 'orgName' },
      { title: '业务类型', key: 'bizType' },
      { title: '资料提交率(%)', key: 'submitRate' },
      { title: '问题数', key: 'issueCount' },
      { title: '状态', render: (r: OverseasEntity) => OVS_STATUS_MAP[r.status] },
      { title: '负责人', key: 'owner' },
      { title: '更新时间', key: 'updatedAt' },
      { title: '备注', key: 'note' }
    ],
    filtered.value
  );
  toastOk(`已导出 ${filtered.value.length} 个机构（CSV）`);
}

// ---------------- 问题子表 ----------------

const issueModal = reactive({
  show: false,
  saving: false,
  entityId: '',
  editingId: '',
  form: { code: '', title: '', level: 'MID' as OvsIssue['level'], owner: '', status: 'OPEN' as OvsIssue['status'] }
});

function openIssueCreate(e: OverseasEntity): void {
  issueModal.entityId = e.id;
  issueModal.editingId = '';
  issueModal.form = { code: '', title: '', level: 'MID', owner: e.owner, status: 'OPEN' };
  issueModal.show = true;
}

function openIssueEdit(e: OverseasEntity, issue: OvsIssue): void {
  issueModal.entityId = e.id;
  issueModal.editingId = issue.id;
  issueModal.form = {
    code: issue.code,
    title: issue.title,
    level: issue.level,
    owner: issue.owner,
    status: issue.status
  };
  issueModal.show = true;
}

async function submitIssue(): Promise<void> {
  const f = issueModal.form;
  if (!f.title.trim()) {
    toastError('请填写问题标题');
    return;
  }
  issueModal.saving = true;
  try {
    await c10SpecialItInvApi.overseas.issueSave(issueModal.entityId, {
      id: issueModal.editingId || `OVI-c10-${Date.now()}`,
      ...f
    });
    trails.push(issueModal.entityId, issueModal.editingId ? '编辑境外问题' : '新增境外问题', { note: f.title });
    toastOk('问题已保存');
    issueModal.show = false;
    await load();
    await refreshDetail(issueModal.entityId);
  } catch (e) {
    toastError(e);
  } finally {
    issueModal.saving = false;
  }
}

async function removeIssue(e: OverseasEntity, issue: OvsIssue): Promise<void> {
  try {
    await c10SpecialItInvApi.overseas.issueRemove(e.id, issue.id);
    trails.push(e.id, '删除境外问题', { note: issue.title });
    toastOk('问题已删除');
    await load();
    await refreshDetail(e.id);
  } catch (err) {
    toastError(err);
  }
}

const overseasColumns = [
  { type: 'selection' as const, width: 42 },
  { title: '编号', key: 'code', width: 110, render: (r: OverseasEntity) => h('span', { class: 'mono' }, r.code) },
  {
    title: '境外机构 / 国别',
    key: 'orgName',
    minWidth: 180,
    render: (r: OverseasEntity) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.orgName),
        h('div', { class: 'sub-text' }, r.country)
      ])
  },
  { title: '业务类型', key: 'bizType', width: 120 },
  {
    title: '资料提交率',
    key: 'submitRate',
    width: 150,
    render: (r: OverseasEntity) =>
      h('div', { class: 'score-line' }, [
        h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${r.submitRate}%` } })]),
        h('span', { class: 'score-num' }, `${r.submitRate}%`)
      ])
  },
  {
    title: '问题数',
    key: 'issueCount',
    width: 80,
    render: (r: OverseasEntity) => h('span', { class: 'nowrap num' }, String(r.issueCount))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: OverseasEntity) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => OVS_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 250,
    fixed: 'right' as const,
    render: (r: OverseasEntity) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        r.status !== 'CLOSED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑')
          : null,
        h(
          NButton,
          { text: true, type: 'warning', size: 'tiny', disabled: r.status === 'CLOSED', onClick: () => collect(r) },
          () => '收集'
        ),
        ...OVS_NEXT[r.status].map(a =>
          h(
            NPopconfirm,
            { onPositiveClick: () => changeStatus(r, a.value) },
            {
              trigger: () => h(NButton, { text: true, type: 'info', size: 'tiny' }, () => a.label),
              default: () => `确认流转为「${OVS_STATUS_MAP[a.value]}」？非法流转将被阻断。`
            }
          )
        ),
        r.status !== 'CLOSED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeRow(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除机构 ${r.code}？仅作用于演示内存态。`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="境外审计" desc="境外机构经营合规、资料归集与境外问题整改跟踪">
    <PageAiAdvice page-key="special/overseas" />
    <OverseasBench />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.country"
          size="small"
          placeholder="国别"
          clearable
          :options="countryOptions"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="审计状态"
          clearable
          :options="OVS_STATUS_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="机构 / 国别 / 业务类型"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NPopconfirm @positive-click="batchRemoveRows">
        <template #trigger>
          <NButton size="small" type="error" ghost :disabled="!checkedCount" :loading="batchDeleting">
            批量删除{{ checkedCount ? `（${checkedCount}）` : '' }}
          </NButton>
        </template>
        确认删除选中的 {{ checkedCount }} 个境外机构？此操作仅作用于演示内存态。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新增境外机构</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">境外机构</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.collecting }}</span>
        <span class="kpi-label">资料收集中</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.reviewing }}</span>
        <span class="kpi-label">审核中</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.issues }}</span>
        <span class="kpi-label">境外问题</span>
      </div>
    </div>

    <div v-if="loadError" class="err">加载失败：{{ loadError }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="overseasColumns"
          :data="pageRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: OverseasEntity) => r.id"
          :checked-row-keys="checkedRowKeys"
          @update:checked-row-keys="onCheckedChange"
        >
          <template #empty>
            <NEmpty description="暂无境外机构台账，可新增境外审计对象" size="small">
              <NButton size="small" type="primary" @click="openCreate">新增境外机构</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>
      <div class="pager">
        <span class="pager-text">共 {{ filtered.length }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
      </div>
    </div>

    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.orgName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ OVS_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.country }} · {{ detail.item.bizType }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>主审人员</label>
            {{ detail.item.owner }}
          </div>
          <div>
            <label>资料提交率</label>
            {{ detail.item.submitRate }}%
          </div>
          <div>
            <label>问题数</label>
            {{ detail.item.issueCount }} 项
          </div>
        </div>

        <div class="d-block">
          <label>资料提交进度</label>
          <div class="bar-track bar-lg">
            <div class="bar-fill" :style="{ width: `${detail.item.submitRate}%` }" />
          </div>
          <div class="score-note">{{ detail.item.note }}</div>
        </div>

        <div class="d-block">
          <label>
            境外问题明细（{{ detail.item.issues.length }}）
            <NButton
              v-if="detail.item.status !== 'CLOSED'"
              size="tiny"
              quaternary
              type="primary"
              @click="openIssueCreate(detail.item)"
            >
              新增问题
            </NButton>
          </label>
          <div v-if="detail.item.issues.length" class="issue-list">
            <div v-for="issue in detail.item.issues" :key="issue.id" class="issue-row">
              <div class="issue-head">
                <span class="issue-title">{{ issue.title }}</span>
                <span class="issue-tags">
                  <NTag size="small" :bordered="false" :type="levelTagType(issue.level)">
                    {{ issue.level === 'HIGH' ? '高' : issue.level === 'MID' ? '中' : '低' }}
                  </NTag>
                  <NTag
                    size="tiny"
                    :bordered="false"
                    :type="issue.status === 'CLOSED' ? 'success' : issue.status === 'FIXING' ? 'warning' : 'info'"
                  >
                    {{ issueStatusText(issue.status) }}
                  </NTag>
                </span>
              </div>
              <div class="issue-meta">
                <span>责任人 {{ issue.owner }}</span>
                <span v-if="detail.item.status !== 'CLOSED'" class="issue-ops">
                  <NButton size="tiny" text type="primary" @click="openIssueEdit(detail.item!, issue)">编辑</NButton>
                  <NPopconfirm @positive-click="removeIssue(detail.item!, issue)">
                    <template #trigger>
                      <NButton size="tiny" text type="error">删除</NButton>
                    </template>
                    确认删除该问题？
                  </NPopconfirm>
                </span>
              </div>
            </div>
          </div>
          <NEmpty v-else description="暂无问题，可新增并跟踪整改" size="small">
            <NButton
              v-if="detail.item.status !== 'CLOSED'"
              size="tiny"
              type="primary"
              @click="openIssueCreate(detail.item)"
            >
              新增问题
            </NButton>
          </NEmpty>
        </div>

        <div class="d-block">
          <label>操作轨迹（演示内存态）</label>
          <ul class="trace-list">
            <li v-for="(t, i) in trails.map[detail.item.id] || []" :key="i">
              <span class="trace-time">{{ t.time }}</span>
              <span class="trace-action">{{ t.action }}</span>
              <span class="trace-meta">
                {{ t.operator }}
                <template v-if="t.note">· {{ t.note }}</template>
              </span>
            </li>
            <li v-if="!(trails.map[detail.item.id] || []).length" class="trace-empty">暂无写操作轨迹</li>
          </ul>
        </div>

        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton v-if="detail.item.status !== 'CLOSED'" size="small" type="primary" @click="openEdit(detail.item!)">
              编辑机构
            </NButton>
            <NButton
              size="small"
              type="warning"
              :disabled="detail.item.status === 'CLOSED'"
              @click="collect(detail.item!)"
            >
              发起资料收集
            </NButton>
            <NPopconfirm
              v-for="a in OVS_NEXT[detail.item.status]"
              :key="a.value"
              @positive-click="changeStatus(detail.item!, a.value)"
            >
              <template #trigger>
                <NButton size="small" type="info">{{ a.label }}</NButton>
              </template>
              确认流转为「{{ OVS_STATUS_MAP[a.value] }}」？
            </NPopconfirm>
            <NPopconfirm
              v-if="detail.item.status !== 'CLOSED'"
              :positive-button-props="{ type: 'error' }"
              @positive-click="removeRow(detail.item!)"
            >
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该机构？仅作用于演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="formModal.show"
      preset="card"
      :title="formModal.editingId ? '编辑境外机构' : '新增境外机构'"
      style="width: 560px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>机构编号</label>
          <NInput v-model:value="formModal.form.code" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>业务类型</label>
          <NInput v-model:value="formModal.form.bizType" size="small" />
        </div>
        <div class="f-row">
          <label>
            国家/地区
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.country" size="small" placeholder="如：新加坡" />
        </div>
        <div class="f-row">
          <label>负责人</label>
          <NInput v-model:value="formModal.form.owner" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            机构名称
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.orgName" size="small" />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="formModal.form.note" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="formModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="formModal.saving" @click="submitForm">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="issueModal.show"
      preset="card"
      :title="issueModal.editingId ? '编辑境外问题' : '新增境外问题'"
      style="width: 520px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            问题标题
            <i>*</i>
          </label>
          <NInput v-model:value="issueModal.form.title" size="small" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect
            v-model:value="issueModal.form.level"
            size="small"
            :options="[
              { label: '高', value: 'HIGH' },
              { label: '中', value: 'MID' },
              { label: '低', value: 'LOW' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>整改状态</label>
          <NSelect
            v-model:value="issueModal.form.status"
            size="small"
            :options="[
              { label: '待整改', value: 'OPEN' },
              { label: '整改中', value: 'FIXING' },
              { label: '已闭环', value: 'CLOSED' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="issueModal.form.owner" size="small" />
        </div>
        <div class="f-row">
          <label>问题编号</label>
          <NInput v-model:value="issueModal.form.code" size="small" placeholder="留空自动" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="issueModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="issueModal.saving" @click="submitIssue">保存</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="special/overseas" />
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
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
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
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
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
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
.dt :deep(.score-line) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.bar-track) {
  flex: 1;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
  min-width: 60px;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.score-num) {
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.bar-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-lg {
  height: 8px;
  margin: 8px 0;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.score-note {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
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
.issue-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.issue-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.issue-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
}
.issue-title {
  color: var(--pv-text);
}
.issue-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.issue-tags {
  display: inline-flex;
  gap: 6px;
}
.issue-ops {
  display: inline-flex;
  gap: 8px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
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
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
  padding: 6px 8px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.trace-time {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.trace-action {
  color: var(--pv-text);
  font-weight: 600;
}
.trace-empty {
  justify-content: center;
}
</style>

<script setup lang="ts">
// 20261225-chenweihua：FE-W21-01 审计章程：版本列表筛选分页 + 正文阅读（章节导航 + 条文）+ 修订记录 + 详情抽屉 + 新建修订版。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { qmsCoreApi } from '../api/qms-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportRowsAuto } from '../demo/ext/depth-C11';
import { CHARTER_STATUS_MAP, CHARTER_STATUS_OPTIONS } from '../demo/ext/qms-core';
import type { QmsCharter } from '../demo/ext/qms-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBCrudModal from '../components/gap/gapB-CrudModal.vue';
import GapBConfirmButton from '../components/gap/gapB-ConfirmButton.vue';
import { type GapBField, gapBToast } from '../components/gap/gapB-kit';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditQmsCharter' });

const loading = ref(false);
const err = ref('');
const rows = ref<QmsCharter[]>([]);
const total = ref(0);
const selected = ref<QmsCharter | null>(null);
const activeChapter = ref(0);
const detail = ref<QmsCharter | null>(null);

const query = reactive({ keyword: '', status: null as string | null, pageNum: 1, pageSize: 8 });

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function statusTagType(status: QmsCharter['status']): 'success' | 'warning' | 'default' {
  if (status === 'ACTIVE') return 'success';
  if (status === 'REVIEWING') return 'warning';
  return 'default';
}

type CharterRevision = QmsCharter['revisions'][number];

const versionColumns = [
  { title: '版本', key: 'version', width: 90, render: (row: QmsCharter) => h('span', { class: 'mono' }, row.version) },
  {
    title: '章程标题',
    key: 'title',
    minWidth: 200,
    render: (row: QmsCharter) =>
      h(
        'button',
        {
          class: 'link',
          type: 'button',
          onClick: (e: Event) => {
            e.stopPropagation();
            openDetail(row);
          }
        },
        () => row.title
      )
  },
  {
    title: '生效日期',
    key: 'effectiveDate',
    width: 120,
    render: (row: QmsCharter) => h('span', { class: 'nowrap' }, row.effectiveDate)
  },
  {
    title: '审批机构',
    key: 'approver',
    width: 140,
    render: (row: QmsCharter) => h('span', { class: 'nowrap' }, row.approver)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: QmsCharter) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(row.status) }, () => CHARTER_STATUS_MAP[row.status])
  },
  {
    title: '操作',
    key: 'gapbOps',
    width: 132,
    render: (row: QmsCharter) =>
      h('div', { class: 'gapb-row-ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => gapBOpenEdit(row) }, () => '编辑'),
        h(GapBConfirmButton, {
          text: '删除',
          size: 'tiny',
          title: `确认删除章程版本「${row.version}」？删除仅作用于当前页面内存态，刷新后复位。`,
          onConfirm: () => gapBDelete(row)
        })
      ])
  }
];

const revisionColumns = [
  {
    title: '修订日期',
    key: 'date',
    width: 130,
    render: (rev: CharterRevision) => h('span', { class: 'nowrap' }, rev.date)
  },
  {
    title: '版本',
    key: 'version',
    width: 90,
    render: (rev: CharterRevision) => h('span', { class: 'mono' }, rev.version)
  },
  {
    title: '修订人',
    key: 'author',
    width: 120,
    render: (rev: CharterRevision) => h('span', { class: 'nowrap' }, rev.author)
  },
  { title: '修订说明', key: 'summary', minWidth: 200 }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await qmsCoreApi.charter.list({ ...query });
    rows.value = page.rows;
    total.value = page.total;
    if (!selected.value && rows.value.length) await openRow(rows.value[0]);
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
  query.keyword = '';
  query.status = null;
  query.pageNum = 1;
  load();
}

async function openRow(row: QmsCharter): Promise<void> {
  try {
    selected.value = await qmsCoreApi.charter.get(row.id);
    activeChapter.value = 0;
  } catch (e) {
    toastError(e);
  }
}

async function openDetail(row: QmsCharter): Promise<void> {
  try {
    detail.value = await qmsCoreApi.charter.get(row.id);
  } catch (e) {
    toastError(e);
  }
}

const detailShow = computed({
  get: () => Boolean(detail.value),
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});

// ---------------- 新建修订版 ----------------

const modal = reactive({ show: false, saving: false, form: { title: '', scope: '', note: '' } });

function openCreate(): void {
  if (!selected.value) return;
  modal.form = {
    title: `${selected.value.title}（修订稿）`,
    scope: selected.value.scope,
    note: ''
  };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!selected.value) return;
  if (!modal.form.title.trim()) {
    toastError('请填写章程标题');
    return;
  }
  modal.saving = true;
  try {
    const id = await qmsCoreApi.charter.createRevision(selected.value.id, modal.form);
    toastOk('已创建修订版');
    modal.show = false;
    await load();
    const fresh = await qmsCoreApi.charter.get(id);
    selected.value = fresh;
    activeChapter.value = 0;
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function approve(): Promise<void> {
  if (!detail.value) return;
  try {
    await qmsCoreApi.charter.approve(detail.value.id);
    toastOk('章程版本已审批通过');
    detail.value = await qmsCoreApi.charter.get(detail.value.id);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- B 批：内存态编辑 / 删除（刷新复位，不改后端与既有种子） ----------------

const gapBEditShow = ref(false);
const gapBEditing = ref<QmsCharter | null>(null);
const gapBForm = ref<Record<string, unknown>>({});
const gapBFields: GapBField[] = [
  { key: 'title', label: '章程标题', required: true, span: 2, placeholder: '请输入章程标题' },
  { key: 'effectiveDate', label: '生效日期', placeholder: 'YYYY-MM-DD' },
  { key: 'approver', label: '审批机构', placeholder: '请输入审批机构' },
  { key: 'owner', label: '归口部门', placeholder: '请输入归口部门' },
  { key: 'scope', label: '适用范围', type: 'textarea', span: 2, placeholder: '请输入适用范围' }
];

function gapBOpenEdit(row: QmsCharter): void {
  gapBEditing.value = row;
  gapBForm.value = {
    title: row.title,
    effectiveDate: row.effectiveDate,
    approver: row.approver,
    owner: row.owner,
    scope: row.scope
  };
  gapBEditShow.value = true;
}

function gapBSubmitEdit(values: Record<string, unknown>): void {
  const row = gapBEditing.value;
  if (!row) return;
  row.title = String(values.title ?? '');
  row.effectiveDate = String(values.effectiveDate ?? '');
  row.approver = String(values.approver ?? '');
  row.owner = String(values.owner ?? '');
  row.scope = String(values.scope ?? '');
  if (selected.value?.id === row.id) selected.value = { ...selected.value, ...row };
  if (detail.value?.id === row.id) detail.value = { ...detail.value, ...row };
  gapBEditShow.value = false;
  gapBToast('章程版本已更新');
}

function gapBDelete(row: QmsCharter): void {
  const idx = rows.value.findIndex(r => r.id === row.id);
  if (idx >= 0) rows.value.splice(idx, 1);
  total.value = Math.max(0, total.value - 1);
  if (selected.value?.id === row.id) selected.value = null;
  if (detail.value?.id === row.id) detail.value = null;
  gapBToast('章程版本已删除');
}

const C11_TITLE_MAP = {
  id: '编号',
  code: '编号',
  name: '名称',
  title: '标题',
  status: '状态',
  keyword: '关键词',
  createdAt: '创建时间',
  updatedAt: '更新时间',
  createTime: '创建时间',
  ownerName: '负责人',
  owner: '责任部门',
  ownerDept: '归口部门',
  desc: '说明',
  description: '描述',
  level: '等级',
  type: '类型',
  result: '结果',
  action: '动作',
  remark: '备注',
  opinion: '意见',
  conclusion: '结论',
  score: '得分',
  total: '综合得分',
  year: '年度',
  category: '分类',
  dimension: '维度',
  domainName: '所属领域',
  method: '方法',
  frequency: '频率',
  dueDate: '截止日期',
  finishedAt: '完成时间',
  operator: '操作人',
  reason: '原因',
  measure: '整改措施',
  deadline: '整改期限',
  progress: '进度',
  grade: '评级',
  version: '版本',
  publisher: '发布人',
  publishedAt: '发布时间',
  deptName: '部门',
  projectName: '项目名称',
  auditPeriod: '审计期间',
  scope: '范围',
  objective: '目标',
  content: '内容',
  detail: '详情',
  sampleSize: '样本量',
  findingCount: '发现数',
  riskLevel: '风险等级',
  closeOpinion: '闭环意见',
  summary: '总结',
  note: '备注说明',
  value: '数值',
  unit: '单位',
  target: '目标值',
  actual: '实际值',
  trend: '趋势',
  classify: '密级',
  contacts: '联系方式',
  amount: '金额'
};

async function c11ExportCsv(): Promise<void> {
  try {
    const data = await qmsCoreApi.charter.list({ ...query, pageNum: 1, pageSize: 5000 });
    const list = Array.isArray(data) ? data : data.rows || [];
    exportRowsAuto({
      fileBase: '审计章程修订',
      title: '审计章程修订记录',
      rows: list as Record<string, unknown>[],
      titleMap: C11_TITLE_MAP
    });
    toastOk(`已导出 ${list.length} 条记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

onMounted(load);
</script>

<template>
  <AuditPage title="审计章程" desc="内部审计章程版本、生效范围、条文与修订记录；修订稿经审批后替代现行版本">
    <PageAiAdvice page-key="quality/charter" />
    <template #actions>
      <NButton size="small" @click="c11ExportCsv">导出 CSV</NButton>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="标题 / 编号 / 审批机构"
          clearable
          class="filter-input"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="CHARTER_STATUS_OPTIONS"
          class="filter-select"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" :disabled="!selected" @click="openCreate">新建修订版</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="grid-2">
        <PanelCard title="章程版本列表" :extra="rangeText">
          <NDataTable
            class="dt"
            :columns="versionColumns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: QmsCharter) => r.id"
            :row-props="
              (row: QmsCharter) => ({
                class: selected?.id === row.id ? 'row-active' : '',
                onClick: () => openRow(row)
              })
            "
          >
            <template #empty>
              <NEmpty description="暂无章程版本" size="small" />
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

        <PanelCard title="章程正文" :extra="selected ? `${selected.code} · ${selected.version}` : '未选择章程'">
          <div v-if="selected" class="charter-body">
            <div class="charter-nav">
              <button
                v-for="(ch, i) in selected.chapters"
                :key="ch.id"
                class="nav-item"
                :class="{ on: i === activeChapter }"
                @click="activeChapter = i"
              >
                {{ ch.title }}
              </button>
            </div>
            <div class="charter-text">
              <div v-if="selected.chapters[activeChapter]" class="chapter-block">
                <div class="chapter-title">{{ selected.chapters[activeChapter].title }}</div>
                <div v-for="clause in selected.chapters[activeChapter].clauses" :key="clause.id" class="clause">
                  <div class="clause-title">{{ clause.title }}</div>
                  <p>{{ clause.text }}</p>
                </div>
              </div>
            </div>
          </div>
          <NEmpty v-else description="暂无章程正文" size="small" />
        </PanelCard>
      </div>

      <PanelCard title="修订记录" :extra="selected ? selected.code : ''">
        <NDataTable
          v-if="selected"
          class="dt"
          :columns="revisionColumns"
          :data="selected.revisions"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: CharterRevision) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无修订记录" size="small" />
          </template>
        </NDataTable>
        <NEmpty v-else description="暂无修订记录" size="small" />
      </PanelCard>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detailShow" :width="600" placement="right">
      <NDrawerContent v-if="detail" :title="detail.title" closable>
        <div class="d-head">
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.status)">
              {{ CHARTER_STATUS_MAP[detail.status] }}
            </NTag>
            <span class="mono">{{ detail.code }}</span>
            <span>版本 {{ detail.version }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>生效日期</label>
            {{ detail.effectiveDate }}
          </div>
          <div>
            <label>审批机构</label>
            {{ detail.approver }}
          </div>
          <div>
            <label>归口部门</label>
            {{ detail.owner }}
          </div>
        </div>
        <div class="d-block">
          <label>适用范围</label>
          <p>{{ detail.scope }}</p>
        </div>
        <div v-for="ch in detail.chapters" :key="ch.id" class="d-block">
          <label>{{ ch.title }}</label>
          <div v-for="clause in ch.clauses" :key="clause.id" class="clause">
            <div class="clause-title">{{ clause.title }}</div>
            <p>{{ clause.text }}</p>
          </div>
        </div>
        <div class="m-foot">
          <GapBConfirmButton
            size="small"
            type="primary"
            text="审批通过"
            :disabled="detail.status !== 'REVIEWING'"
            title="确认审批通过该章程版本？审批通过后将替代现行版本（演示内存态，刷新后复位）。"
            @confirm="approve"
          />
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建修订版弹窗 -->
    <NModal v-model:show="modal.show" preset="card" :style="{ width: '560px' }" title="新建修订版">
      <div class="form-grid">
        <div class="f-row span2">
          <label>章程标题</label>
          <NInput v-model:value="modal.form.title" size="small" maxlength="80" />
        </div>
        <div class="f-row span2">
          <label>适用范围</label>
          <NInput v-model:value="modal.form.scope" size="small" maxlength="120" />
        </div>
        <div class="f-row span2">
          <label>修订说明</label>
          <NInput v-model:value="modal.form.note" type="textarea" size="small" :rows="3" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">保存修订稿</NButton>
        </div>
      </template>
    </NModal>

    <!-- B 批：编辑章程版本（内存态） -->
    <GapBCrudModal
      v-model:show="gapBEditShow"
      title="编辑章程版本（演示）"
      :fields="gapBFields"
      :initial="gapBForm"
      submit-text="保存修改"
      @submit="gapBSubmitEdit"
    />
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.filter-input {
  width: 240px;
}
.filter-select {
  width: 140px;
}
.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
@media (max-width: 1280px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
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
.dt :deep(.n-data-table-tr.row-active .n-data-table-td) {
  background: var(--pv-primary-soft);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.nowrap) {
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
.charter-body {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 16px;
  min-width: 0;
}
.charter-nav {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.nav-item {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}
.nav-item.on {
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
  color: var(--pv-text);
}
.charter-text {
  min-width: 0;
}
.chapter-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 12px;
}
.clause {
  margin-bottom: 12px;
}
.clause-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 4px;
}
.clause p {
  margin: 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.d-head {
  margin-bottom: 12px;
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.gapb-row-ops {
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>

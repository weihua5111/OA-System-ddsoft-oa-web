<script setup lang="ts">
// 20261226：需求追溯 FE-W15-04（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-W16-01 合规检查（检查计划 / 任务、方式、被检查单位、检查人、进度、发现问题、状态流转）。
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
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import PanelCard from '../components/PanelCard.vue';
import { complianceOpsApi } from '../api/compliance-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type {
  CheckFinding,
  CheckMethod,
  CheckQuery,
  CheckStatus,
  ComplianceCheck,
  FindingLevel
} from '../demo/ext/compliance-ops';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  complianceOpsState,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ComplianceCheck' });

const router = useRouter();

const loading = ref(false);
const err = ref('');
const rows = ref<ComplianceCheck[]>([]);
const total = ref(0);
const stats = reactive({ total: 0, ongoing: 0, reviewing: 0, issues: 0 });

const query = reactive<CheckQuery & { keyword: string; pageNum: number; pageSize: number }>({
  method: undefined,
  status: undefined,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const METHOD_MAP: Record<CheckMethod, string> = { ON_SITE: '现场检查', OFF_SITE: '非现场检查', SPECIAL: '专项检查' };
const METHOD_OPTIONS = (Object.keys(METHOD_MAP) as CheckMethod[]).map(v => ({ label: METHOD_MAP[v], value: v }));

const STATUS_MAP: Record<CheckStatus, { label: string; type: 'default' | 'info' | 'warning' | 'success' }> = {
  PLANNED: { label: '计划中', type: 'default' },
  ONGOING: { label: '实施中', type: 'info' },
  REVIEWING: { label: '待复核', type: 'warning' },
  DONE: { label: '已完成', type: 'success' }
};
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as CheckStatus[]).map(v => ({ label: STATUS_MAP[v].label, value: v }));

const LEVEL_MAP: Record<FindingLevel, string> = { MINOR: '一般', GENERAL: '较重', MAJOR: '重大' };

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
    const page = await complianceOpsApi.check.page({
      method: query.method,
      status: query.status,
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
  try {
    const p = await complianceOpsApi.check.page({ pageNum: 1, pageSize: 500 });
    stats.total = p.total;
    stats.ongoing = p.rows.filter(r => r.status === 'ONGOING').length;
    stats.reviewing = p.rows.filter(r => r.status === 'REVIEWING').length;
    stats.issues = p.rows.reduce((s, r) => s + r.issueCount, 0);
  } catch {
    /* 统计失败不阻断列表 */
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.method = undefined;
  query.status = undefined;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  await Promise.all([load(), loadStats()]);
});

// ---------------- 新增检查 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    title: '',
    method: 'SPECIAL' as CheckMethod,
    targetUnit: '',
    inspector: '',
    planEndDate: dayjs().format('YYYY-MM-DD'),
    scope: ''
  }
});

function openCreate(): void {
  modal.form = {
    title: '',
    method: 'SPECIAL',
    targetUnit: '',
    inspector: '',
    planEndDate: dayjs().format('YYYY-MM-DD'),
    scope: ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.title.trim()) {
    toastError('请填写检查事项名称');
    return;
  }
  if (!modal.form.targetUnit.trim()) {
    toastError('请填写被检查单位');
    return;
  }
  if (!modal.form.planEndDate || !/^\d{4}-\d{2}-\d{2}$/.test(modal.form.planEndDate)) {
    toastError('请选择正确的计划完成日期');
    return;
  }
  modal.saving = true;
  try {
    await complianceOpsApi.check.create(modal.form);
    toastOk('检查任务已创建');
    modal.show = false;
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as ComplianceCheck | null });

async function openDetail(row: ComplianceCheck): Promise<void> {
  try {
    detail.item = await complianceOpsApi.check.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 录入问题 ----------------

const findingModal = reactive({
  show: false,
  saving: false,
  currentId: '',
  form: { title: '', level: 'GENERAL' as FindingLevel, source: 'LEAD' as 'LEAD' | 'CASE', refCode: '', note: '' }
});

function openFinding(row: ComplianceCheck): void {
  findingModal.currentId = row.id;
  findingModal.form = { title: '', level: 'GENERAL', source: 'LEAD', refCode: '', note: '' };
  findingModal.show = true;
}

async function submitFinding(): Promise<void> {
  if (!findingModal.form.title.trim()) {
    toastError('请填写问题描述');
    return;
  }
  findingModal.saving = true;
  try {
    await complianceOpsApi.check.addFinding(findingModal.currentId, findingModal.form);
    toastOk('问题已录入');
    findingModal.show = false;
    await Promise.all([load(), loadStats()]);
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  } finally {
    findingModal.saving = false;
  }
}

async function closeCheck(row: ComplianceCheck): Promise<void> {
  try {
    await complianceOpsApi.check.close(row.id);
    toastOk('检查已办结');
    await Promise.all([load(), loadStats()]);
    if (detail.item && detail.item.id === row.id) await openDetail(row);
  } catch (e) {
    toastError(e);
  }
}

function goCase(): void {
  router.push('/audit/compliance/case');
}

function goRisk(): void {
  router.push('/audit/compliance/risk');
}

// ---------------- C02 深度：编辑/删除/导出/轨迹/问题维护 ----------------

const EXPORT_COLUMNS = [
  { title: '编号', key: 'code' },
  { title: '检查事项', key: 'title' },
  { title: '检查方式', format: (r: ComplianceCheck) => METHOD_MAP[r.method] },
  { title: '被检查单位', key: 'targetUnit' },
  { title: '检查人', key: 'inspector' },
  { title: '计划完成', key: 'planEndDate' },
  { title: '进度(%)', key: 'progress' },
  { title: '问题数', key: 'issueCount' },
  { title: '状态', format: (r: ComplianceCheck) => STATUS_MAP[r.status].label },
  { title: '检查范围', key: 'scope' }
];

async function reloadAll(): Promise<void> {
  await Promise.all([load(), loadStats()]);
}

const {
  traceShow,
  traceRows,
  openTraces,
  remove: removeCheck,
  exportCsvAll,
  exportWordAll,
  modalShow,
  editing,
  openEdit
} = useC02Depth<ComplianceCheck>({
  entity: 'compliance-check',
  label: '合规检查任务',
  stateList: complianceOpsState.checks,
  baseName: '合规检查台账',
  wordTitle: '合规检查任务台账',
  columns: EXPORT_COLUMNS,
  fetchAll: () =>
    complianceOpsApi.check.page({
      method: query.method,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    }),
  reload: reloadAll
});

const editFields: DepthField[] = [
  { key: 'title', label: '检查事项', required: true, full: true },
  {
    key: 'method',
    label: '检查方式',
    type: 'select',
    required: true,
    options: METHOD_OPTIONS
  },
  { key: 'targetUnit', label: '被检查单位', required: true },
  { key: 'inspector', label: '检查人' },
  { key: 'planEndDate', label: '计划完成日期', type: 'date' },
  { key: 'progress', label: '进度(0-100)', type: 'number', min: 0, max: 100 },
  { key: 'scope', label: '检查范围', type: 'textarea', full: true }
];

function saveCheckEdit(form: Record<string, unknown>): void {
  const row = editing.value;
  if (!row) return;
  row.title = String(form.title || row.title);
  row.method = (form.method as CheckMethod) || row.method;
  row.targetUnit = String(form.targetUnit || '');
  row.inspector = String(form.inspector || '');
  row.planEndDate = String(form.planEndDate || row.planEndDate);
  if (form.progress !== undefined && form.progress !== null && form.progress !== '') {
    row.progress = Number(form.progress);
  }
  row.scope = String(form.scope || '');
  addTrace(traceKey('compliance-check', row.id), '编辑检查任务', `更新「${row.title}」，进度 ${row.progress}%`);
  toastOk('检查任务已更新（演示内存态）');
  modalShow.value = false;
  reloadAll();
}

function removeFinding(f: CheckFinding): void {
  const row = detail.item;
  if (!row) return;
  const target = complianceOpsState.checks.find(c => c.id === row.id);
  if (!target) return;
  const idx = target.findings.findIndex(x => x.id === f.id);
  if (idx >= 0) target.findings.splice(idx, 1);
  target.issueCount = target.findings.length;
  if (detail.item) {
    detail.item.findings = target.findings;
    detail.item.issueCount = target.issueCount;
  }
  addTrace(traceKey('compliance-check', row.id), '删除检查发现问题', `${f.code} ${f.title}`);
  toastOk('问题记录已删除');
  reloadAll();
}

const columns = [
  { title: '编号', key: 'code', width: 120, render: (r: ComplianceCheck) => h('span', { class: 'mono' }, r.code) },
  {
    title: '检查事项',
    key: 'title',
    minWidth: 160,
    render: (r: ComplianceCheck) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.title)
  },
  { title: '方式', key: 'method', width: 110, render: (r: ComplianceCheck) => METHOD_MAP[r.method] },
  { title: '被检查单位', key: 'targetUnit', width: 140, ellipsis: { tooltip: true } },
  { title: '检查人', key: 'inspector', width: 80 },
  {
    title: '进度',
    key: 'progress',
    width: 150,
    render: (r: ComplianceCheck) =>
      h('div', { class: 'bar-row' }, [
        h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${r.progress}%` } })]),
        h('span', { class: 'bar-num' }, `${r.progress}%`)
      ])
  },
  {
    title: '问题数',
    key: 'issueCount',
    width: 70,
    render: (r: ComplianceCheck) => h('span', { class: 'num' }, String(r.issueCount))
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: ComplianceCheck) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_MAP[r.status].type }, () => STATUS_MAP[r.status].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 330,
    fixed: 'right' as const,
    render: (r: ComplianceCheck) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', disabled: r.status === 'DONE', onClick: () => openFinding(r) },
          () => '录入问题'
        ),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(r.id) }, () => '轨迹')
      ];
      if (r.status !== 'DONE') {
        ops.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => closeCheck(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '办结'),
              default: () => `确认办结检查「${r.title}」？办结后不可再录入问题。`
            }
          )
        );
      }
      ops.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => removeCheck(r.id, r.code) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除检查任务「${r.code}」及其问题记录？仅影响演示内存数据。`
          }
        )
      );
      return h('div', { class: 'ops' }, ops);
    }
  }
];
</script>

<template>
  <AuditPage
    title="合规检查"
    desc="年度 / 专项合规检查计划与任务台账：检查方式、被检查单位、检查人、进度、发现问题与复核办结闭环"
  >
    <PageAiAdvice page-key="compliance/check" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.method"
          size="small"
          placeholder="检查方式"
          clearable
          :options="METHOD_OPTIONS"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 事项 / 单位 / 检查人"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsvAll">导出 CSV</NButton>
      <NButton size="small" @click="exportWordAll">导出 Word</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增检查</NButton>
    </template>


    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">检查任务总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.ongoing }}</span>
        <span class="stat-label">实施中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.reviewing }}</span>
        <span class="stat-label">待复核</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.issues }}</span>
        <span class="stat-label">累计发现问题</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <PanelCard title="检查任务清单">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ComplianceCheck) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无检查任务，可新增检查计划并录入发现问题" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增检查</NButton>
              </template>
            </NEmpty>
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
    </NSpin>

    <!-- 新增检查 -->
    <NModal v-model:show="modal.show" preset="card" title="新增检查任务" style="width: 680px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            检查事项名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.title"
            size="small"
            maxlength="120"
            placeholder="如：采购与招投标合规专项检查"
          />
        </div>
        <div class="f-row">
          <label>
            检查方式
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.method" size="small" :options="METHOD_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            被检查单位
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.targetUnit" size="small" placeholder="部门 / 单位" />
        </div>
        <div class="f-row">
          <label>检查人</label>
          <NInput v-model:value="modal.form.inspector" size="small" placeholder="姓名" />
        </div>
        <div class="f-row">
          <label>计划完成日期</label>
          <NDatePicker
            v-model:formatted-value="modal.form.planEndDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            class="date-picker-full"
          />
        </div>
        <div class="f-row span2">
          <label>检查范围</label>
          <NInput v-model:value="modal.form.scope" type="textarea" size="small" :rows="3" maxlength="500" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 录入问题 -->
    <NModal v-model:show="findingModal.show" preset="card" title="录入检查发现问题" style="width: 640px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            问题描述
            <i>*</i>
          </label>
          <NInput v-model:value="findingModal.form.title" size="small" maxlength="200" />
        </div>
        <div class="f-row">
          <label>问题等级</label>
          <NSelect
            v-model:value="findingModal.form.level"
            size="small"
            :options="(Object.keys(LEVEL_MAP) as FindingLevel[]).map(v => ({ label: LEVEL_MAP[v], value: v }))"
          />
        </div>
        <div class="f-row">
          <label>问题来源</label>
          <NSelect
            v-model:value="findingModal.form.source"
            size="small"
            :options="[
              { label: '关联风险点', value: 'LEAD' },
              { label: '关联违规案件', value: 'CASE' }
            ]"
          />
        </div>
        <div class="f-row span2">
          <label>关联编号</label>
          <NInput v-model:value="findingModal.form.refCode" size="small" placeholder="风险点 / 案件编号" />
        </div>
        <div class="f-row span2">
          <label>处理说明</label>
          <NInput v-model:value="findingModal.form.note" type="textarea" size="small" :rows="3" maxlength="300" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="findingModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="findingModal.saving" @click="submitFinding">提交</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STATUS_MAP[detail.item.status].type">
              {{ STATUS_MAP[detail.item.status].label }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ METHOD_MAP[detail.item.method] }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>被检查单位</label>
            {{ detail.item.targetUnit }}
          </div>
          <div>
            <label>检查人</label>
            {{ detail.item.inspector }}
          </div>
          <div>
            <label>计划完成</label>
            {{ detail.item.planEndDate }}
          </div>
        </div>

        <div class="d-block">
          <label>检查范围</label>
          <p>{{ detail.item.scope || '-' }}</p>
        </div>

        <div class="d-block">
          <label>发现问题（{{ detail.item.findings.length }}）</label>
          <div v-if="detail.item.findings.length" class="finding-list">
            <div v-for="f in detail.item.findings" :key="f.id" class="finding-row">
              <div class="finding-head">
                <span class="mono">{{ f.code }}</span>
                <NTag
                  size="tiny"
                  :bordered="false"
                  :type="f.level === 'MAJOR' ? 'error' : f.level === 'GENERAL' ? 'warning' : 'info'"
                >
                  {{ LEVEL_MAP[f.level] }}
                </NTag>
              </div>
              <div class="finding-title">{{ f.title }}</div>
              <div class="finding-note">{{ f.note || '-' }}</div>
              <div class="finding-links">
                <NButton v-if="f.source === 'CASE'" text type="primary" size="tiny" @click="goCase">
                  查看关联案件
                </NButton>
                <NButton v-else text type="primary" size="tiny" @click="goRisk">查看关联风险点</NButton>
                <NPopconfirm @positive-click="removeFinding(f)">
                  <template #trigger>
                    <NButton text type="error" size="tiny">删除问题</NButton>
                  </template>
                  确认删除该问题记录？
                </NPopconfirm>
              </div>
            </div>
          </div>
          <div v-else>
            <NEmpty description="暂无登记问题，可点击下方“录入问题”" size="small" />
          </div>
        </div>

        <div class="d-actions">
          <NButton
            size="small"
            type="primary"
            :disabled="detail.item.status === 'DONE'"
            @click="openFinding(detail.item)"
          >
            录入问题
          </NButton>
          <NButton size="small" @click="openEdit(detail.item)">编辑任务</NButton>
          <NButton size="small" @click="openTraces(detail.item.id)">操作轨迹</NButton>
          <NPopconfirm
            @positive-click="
              removeCheck(detail.item.id, detail.item.code);
              detail.show = false;
            "
          >
            <template #trigger>
              <NButton size="small" type="error">删除任务</NButton>
            </template>
            确认删除该检查任务？仅影响演示内存数据。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <DepthEditModal
      v-model:show="modalShow"
      title="编辑检查任务"
      :fields="editFields"
      :row="editing"
      @save="saveCheckEdit"
    />
    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="合规检查操作轨迹" />
  </AuditPage>
</template>

<style scoped>
.d-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.date-picker-full {
  width: 100%;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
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
  flex-wrap: wrap;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.bar-row) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.bar-track) {
  flex: 1;
  min-width: 60px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.bar-num) {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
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
.finding-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.finding-row {
  padding: 12px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.finding-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.finding-title {
  color: var(--pv-text);
  margin-bottom: 2px;
}
.finding-note {
  font-size: 11px;
  color: var(--pv-muted);
}
.finding-links {
  margin-top: 4px;
}
</style>

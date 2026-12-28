<script setup lang="ts">
// 20261225-chenweihua：FE-W06-03 数据治理与标准。四个分区：数据标准、清洗规则、主数据对齐、质量报告；
// 新增标准 / 新增清洗规则弹窗、执行清洗（更新命中率）、筛选 + 分页；质量报告用 SVG 条形评分。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSpin,
  NTab,
  NTabs,
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBCrudHost from '../components/gap/gapB-CrudHost.vue';
import { type GapBField } from '../components/gap/gapB-kit';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { analyticsCoreApi } from '../api/analytics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c08FilterDeleted, useC08Delete } from '../demo/ext/depth-C08';
import type { CleanRule, DataStandard, MasterAlign, QualityReport } from '../demo/ext/analytics-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAnalyticsGovernance' });

// B 批：数据标准 / 清洗规则内存态编辑宿主（列 render 先于下方逻辑定义，ref 提前声明）
const gapBStdHost = ref<InstanceType<typeof GapBCrudHost> | null>(null);
const gapBCleanHost = ref<InstanceType<typeof GapBCrudHost> | null>(null);

const loading = ref(false);
const err = ref('');
const activeTab = ref('standard');

const standards = ref<DataStandard[]>([]);
const cleanRules = ref<CleanRule[]>([]);
const aligns = ref<MasterAlign[]>([]);
const report = ref<QualityReport | null>(null);

const stdQuery = reactive({ keyword: '', status: null as string | null, pageNum: 1, pageSize: 8 });
const cleanQuery = reactive({ keyword: '', status: null as string | null, pageNum: 1, pageSize: 8 });
const stdTotal = ref(0);
const cleanTotal = ref(0);

const stdPageCount = computed(() => Math.max(1, Math.ceil(stdTotal.value / stdQuery.pageSize)));
const cleanPageCount = computed(() => Math.max(1, Math.ceil(cleanTotal.value / cleanQuery.pageSize)));

const stdRange = computed(() =>
  stdTotal.value
    ? `第 ${(stdQuery.pageNum - 1) * stdQuery.pageSize + 1}-${Math.min(stdTotal.value, stdQuery.pageNum * stdQuery.pageSize)} 条 / 共 ${stdTotal.value} 条`
    : '共 0 条'
);
const cleanRange = computed(() =>
  cleanTotal.value
    ? `第 ${(cleanQuery.pageNum - 1) * cleanQuery.pageSize + 1}-${Math.min(cleanTotal.value, cleanQuery.pageNum * cleanQuery.pageSize)} 条 / 共 ${cleanTotal.value} 条`
    : '共 0 条'
);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [stdPage, cleanPage, alignList, rep] = await Promise.all([
      analyticsCoreApi.governance.standardPage({
        keyword: stdQuery.keyword.trim() || undefined,
        status: stdQuery.status || undefined,
        pageNum: stdQuery.pageNum,
        pageSize: stdQuery.pageSize
      }),
      analyticsCoreApi.governance.cleanRulePage({
        keyword: cleanQuery.keyword.trim() || undefined,
        status: cleanQuery.status || undefined,
        pageNum: cleanQuery.pageNum,
        pageSize: cleanQuery.pageSize
      }),
      analyticsCoreApi.governance.masterAlign(),
      analyticsCoreApi.governance.qualityReport()
    ]);
    standards.value = c08FilterDeleted('analytics.standard', stdPage.rows || []);
    stdTotal.value = stdPage.total;
    cleanRules.value = c08FilterDeleted('analytics.cleanRule', cleanPage.rows || []);
    cleanTotal.value = cleanPage.total;
    aligns.value = alignList;
    report.value = rep;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const { removingId: stdRemovingId, removeOne: removeStandard } = useC08Delete('analytics.standard', load, {
  entityLabel: '数据标准'
});
const { removingId: cleanRemovingId, removeOne: removeCleanRule } = useC08Delete('analytics.cleanRule', load, {
  entityLabel: '清洗规则'
});

function searchStd(): void {
  stdQuery.pageNum = 1;
  load();
}

function searchClean(): void {
  cleanQuery.pageNum = 1;
  load();
}

// ---------------- 新增标准 / 清洗规则 ----------------

const stdModal = reactive({
  show: false,
  saving: false,
  form: { field: '', caliber: '', dataType: '文本', dept: '' }
});

function openStdCreate(): void {
  stdModal.form = { field: '', caliber: '', dataType: '文本', dept: '' };
  stdModal.show = true;
}

async function submitStd(): Promise<void> {
  const f = stdModal.form;
  if (!f.field.trim()) {
    toastError('请填写标准字段名称');
    return;
  }
  stdModal.saving = true;
  try {
    await analyticsCoreApi.governance.standardCreate(f);
    toastOk('数据标准已新增');
    stdModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    stdModal.saving = false;
  }
}

const cleanModal = reactive({
  show: false,
  saving: false,
  form: { description: '', hitAction: '标记异常并进入质量问题清单' }
});

function openCleanCreate(): void {
  cleanModal.form = { description: '', hitAction: '标记异常并进入质量问题清单' };
  cleanModal.show = true;
}

async function submitClean(): Promise<void> {
  const f = cleanModal.form;
  if (!f.description.trim()) {
    toastError('请填写规则描述');
    return;
  }
  cleanModal.saving = true;
  try {
    await analyticsCoreApi.governance.cleanRuleCreate(f);
    toastOk('清洗规则已新增');
    cleanModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    cleanModal.saving = false;
  }
}

const executingId = ref('');

async function executeClean(rule: CleanRule): Promise<void> {
  executingId.value = rule.id;
  try {
    const res = await analyticsCoreApi.governance.executeClean(rule.id);
    toastOk(`清洗执行完成：扫描 ${res.scanned.toLocaleString('zh-CN')} 行，命中率 ${res.hitRate}%，结果已更新`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    executingId.value = '';
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 质量问题清单真实导出 CSV（含四维评分摘要） */
function exportQuality(): void {
  if (!report.value) {
    toastError('质量报告尚未加载');
    return;
  }
  const lines: string[] = [];
  lines.push(['数据质量报告', report.value.period].map(csvCell).join(','));
  lines.push(['维度', '评分'].map(csvCell).join(','));
  report.value.scores.forEach(s => lines.push([s.dimension, s.score].map(csvCell).join(',')));
  lines.push('');
  lines.push(['问题维度', '问题描述', '严重程度'].map(csvCell).join(','));
  report.value.issues.forEach(i => lines.push([i.dimension, i.description, i.severity].map(csvCell).join(',')));
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `数据质量报告-${report.value.period || 'current'}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk('质量报告（评分 + 问题清单）已导出 CSV');
}

const issueSeverityType: Record<string, 'error' | 'warning' | 'default'> = {
  高: 'error',
  中: 'warning',
  低: 'default'
};

type QualityIssue = QualityReport['issues'][number];

function renderBar(rate: number) {
  return h('div', { class: 'bar-row' }, [
    h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${Math.min(100, rate)}%` } })]),
    h('span', { class: 'bar-num' }, `${rate}%`)
  ]);
}

const stdColumns = [
  { title: '标准编号', key: 'code', width: 110, render: (r: DataStandard) => h('span', { class: 'mono' }, r.code) },
  { title: '字段', key: 'field', width: 140 },
  {
    title: '口径说明',
    key: 'caliber',
    minWidth: 200,
    render: (r: DataStandard) => h('span', { class: 'ellipsis', title: r.caliber }, r.caliber)
  },
  { title: '数据类型', key: 'dataType', width: 90 },
  { title: '责任部门', key: 'dept', width: 110 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: DataStandard) =>
      h(NTag, { size: 'small', bordered: false, type: r.status === 'ACTIVE' ? 'success' : 'default' }, () =>
        r.status === 'ACTIVE' ? '生效' : '草稿'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 132,
    fixed: 'right' as const,
    render: (r: DataStandard) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => gapBStdHost.value?.openEdit(r) },
          () => '编辑'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeStandard(r.id, r.field) },
          {
            trigger: () =>
              h(
                NButton,
                { text: true, type: 'error', size: 'tiny', loading: stdRemovingId.value === r.id },
                () => '删除'
              ),
            default: () => `确认删除数据标准「${r.field}」？演示内存态，刷新复位。`
          }
        )
      ])
  }
];

const cleanColumns = [
  { title: '规则编号', key: 'code', width: 100, render: (r: CleanRule) => h('span', { class: 'mono' }, r.code) },
  {
    title: '规则描述',
    key: 'description',
    minWidth: 180,
    render: (r: CleanRule) => h('span', { class: 'ellipsis', title: r.description }, r.description)
  },
  {
    title: '命中处理',
    key: 'hitAction',
    minWidth: 180,
    render: (r: CleanRule) => h('span', { class: 'ellipsis', title: r.hitAction }, r.hitAction)
  },
  { title: '命中率', key: 'hitRate', width: 170, render: (r: CleanRule) => renderBar(r.hitRate) },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: CleanRule) =>
      h(NTag, { size: 'small', bordered: false, type: r.status === 'ACTIVE' ? 'success' : 'default' }, () =>
        r.status === 'ACTIVE' ? '启用' : '停用'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 222,
    fixed: 'right' as const,
    render: (r: CleanRule) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => gapBCleanHost.value?.openEdit(r) },
          () => '编辑'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => executeClean(r), positiveText: '确认执行', negativeText: '取消' },
          {
            trigger: () =>
              h(
                NButton,
                { text: true, type: 'info', size: 'tiny', loading: executingId.value === r.id },
                () => '执行清洗'
              ),
            default: () => `确认立即执行清洗规则「${r.description.slice(0, 24)}…」？将扫描数据并更新命中率。`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeCleanRule(r.id, r.description) },
          {
            trigger: () =>
              h(
                NButton,
                { text: true, type: 'error', size: 'tiny', loading: cleanRemovingId.value === r.id },
                () => '删除'
              ),
            default: () => '确认删除该清洗规则？演示内存态，刷新复位。'
          }
        )
      ])
  }
];

const alignColumns = [
  { title: '主数据对象', key: 'object', minWidth: 140 },
  {
    title: '系统映射关系',
    key: 'systemMapping',
    minWidth: 200,
    render: (r: MasterAlign) => h('span', { class: 'ellipsis', title: r.systemMapping }, r.systemMapping)
  },
  { title: '对齐率', key: 'alignRate', width: 230, render: (r: MasterAlign) => renderBar(r.alignRate) }
];

const issueColumns = [
  { title: '维度', key: 'dimension', width: 90 },
  {
    title: '问题描述',
    key: 'description',
    minWidth: 200,
    render: (r: QualityIssue) => h('span', { class: 'ellipsis', title: r.description }, r.description)
  },
  {
    title: '严重程度',
    key: 'severity',
    width: 90,
    render: (r: QualityIssue) =>
      h(NTag, { size: 'small', bordered: false, type: issueSeverityType[r.severity] }, () => r.severity)
  }
];

// B 批：内存态编辑字段（仅更新当前页行对象，刷新复位；删除沿用既有二次确认）
const gapBStdFields: GapBField[] = [
  { key: 'code', label: '标准编号', required: true },
  { key: 'field', label: '字段名', required: true },
  { key: 'dataType', label: '数据类型' },
  { key: 'dept', label: '责任部门' },
  {
    key: 'status',
    label: '状态',
    type: 'select',
    options: [
      { label: '生效', value: 'ACTIVE' },
      { label: '草稿', value: 'DRAFT' }
    ]
  },
  { key: 'caliber', label: '口径说明', type: 'textarea', span: 2 }
];

const gapBCleanFields: GapBField[] = [
  { key: 'code', label: '规则编号', required: true },
  { key: 'hitRate', label: '命中率(%)', type: 'number', min: 0, max: 100 },
  { key: 'description', label: '规则描述', type: 'textarea', span: 2, required: true },
  { key: 'hitAction', label: '命中处理', type: 'textarea', span: 2 },
  {
    key: 'status',
    label: '状态',
    type: 'select',
    options: [
      { label: '启用', value: 'ACTIVE' },
      { label: '停用', value: 'DISABLED' }
    ]
  }
];
</script>

<template>
  <AuditPage title="数据治理与标准" desc="统一字段口径与数据标准，配置清洗规则，对齐主数据并跟踪数据质量评分">
    <PageAiAdvice page-key="analytics/governance" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar v-if="activeTab === 'standard'">
        <NInput
          v-model:value="stdQuery.keyword"
          size="small"
          placeholder="字段 / 口径 / 部门"
          clearable
          class="f-keyword"
          @keyup.enter="searchStd"
        />
        <NButton size="small" type="primary" @click="searchStd">查询</NButton>
        <NButton size="small" @click="openStdCreate">新增标准</NButton>
      </AuditFilterBar>
      <AuditFilterBar v-if="activeTab === 'clean'">
        <NInput
          v-model:value="cleanQuery.keyword"
          size="small"
          placeholder="规则描述 / 处理方式"
          clearable
          class="f-keyword"
          @keyup.enter="searchClean"
        />
        <NButton size="small" type="primary" @click="searchClean">查询</NButton>
        <NButton size="small" @click="openCleanCreate">新增规则</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <PanelCard title="治理分区" :extra="`报告周期：${report?.period || '-'}`">
      <NTabs v-model:value="activeTab" type="line">
        <NTab name="standard" tab="数据标准" />
        <NTab name="clean" tab="清洗规则" />
        <NTab name="align" tab="主数据对齐" />
        <NTab name="quality" tab="质量报告" />
      </NTabs>

      <NSpin :show="loading">
        <!-- 数据标准 -->
        <div v-if="activeTab === 'standard'" class="tab-pane">
          <NDataTable
            class="dt"
            :columns="stdColumns"
            :data="standards"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: DataStandard) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无数据标准，可新增字段标准" size="small">
                <NButton size="small" type="primary" @click="openStdCreate">新增标准</NButton>
              </NEmpty>
            </template>
          </NDataTable>
          <div class="pager">
            <span class="pager-text">{{ stdRange }}</span>
            <NButton size="tiny" :disabled="stdQuery.pageNum <= 1" @click="((stdQuery.pageNum -= 1), load())">
              上一页
            </NButton>
            <span class="pager-cur">{{ stdQuery.pageNum }} / {{ stdPageCount }}</span>
            <NButton
              size="tiny"
              :disabled="stdQuery.pageNum >= stdPageCount"
              @click="((stdQuery.pageNum += 1), load())"
            >
              下一页
            </NButton>
          </div>
        </div>

        <!-- 清洗规则 -->
        <div v-if="activeTab === 'clean'" class="tab-pane">
          <NDataTable
            class="dt"
            :columns="cleanColumns"
            :data="cleanRules"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: CleanRule) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无清洗规则，可新增清洗策略" size="small">
                <NButton size="small" type="primary" @click="openCleanCreate">新增规则</NButton>
              </NEmpty>
            </template>
          </NDataTable>
          <div class="pager">
            <span class="pager-text">{{ cleanRange }}</span>
            <NButton size="tiny" :disabled="cleanQuery.pageNum <= 1" @click="((cleanQuery.pageNum -= 1), load())">
              上一页
            </NButton>
            <span class="pager-cur">{{ cleanQuery.pageNum }} / {{ cleanPageCount }}</span>
            <NButton
              size="tiny"
              :disabled="cleanQuery.pageNum >= cleanPageCount"
              @click="((cleanQuery.pageNum += 1), load())"
            >
              下一页
            </NButton>
          </div>
        </div>

        <!-- 主数据对齐 -->
        <div v-if="activeTab === 'align'" class="tab-pane">
          <NDataTable
            class="dt"
            :columns="alignColumns"
            :data="aligns"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: MasterAlign) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无主数据对齐记录" size="small" />
            </template>
          </NDataTable>
        </div>

        <!-- 质量报告 -->
        <div v-if="activeTab === 'quality'" class="tab-pane">
          <div class="quality-grid">
            <PanelCard title="四维质量评分" extra="满分 100，分值越高质量越好">
              <div v-for="dim in report?.scores || []" :key="dim.dimension" class="score-row">
                <span class="score-name">{{ dim.dimension }}</span>
                <div class="bar-track score-bar">
                  <div class="bar-fill" :style="{ width: `${dim.score}%` }" />
                </div>
                <span class="bar-num">{{ dim.score }}</span>
              </div>
              <NEmpty v-if="!(report?.scores || []).length" description="暂无质量评分" size="small" />
            </PanelCard>
            <PanelCard title="问题项清单">
              <template #extra>
                <span class="pc-note">本期数据质量问题跟踪</span>
                <NButton size="tiny" type="primary" ghost :disabled="!report" @click="exportQuality">
                  导出报告 CSV
                </NButton>
              </template>
              <NDataTable
                class="dt"
                :columns="issueColumns"
                :data="report?.issues || []"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: QualityIssue) => r.id"
              >
                <template #empty>
                  <NEmpty description="暂无质量问题" size="small" />
                </template>
              </NDataTable>
            </PanelCard>
          </div>
        </div>
      </NSpin>
    </PanelCard>

    <!-- 新增标准 -->
    <NDrawer v-model:show="stdModal.show" :width="560" placement="right">
      <NDrawerContent title="新增数据标准" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              字段名称
              <i>*</i>
            </label>
            <NInput v-model:value="stdModal.form.field" size="small" />
          </div>
          <div class="f-row span2">
            <label>口径说明</label>
            <NInput v-model:value="stdModal.form.caliber" type="textarea" size="small" :rows="3" />
          </div>
          <div class="f-row">
            <label>数据类型</label>
            <NInput v-model:value="stdModal.form.dataType" size="small" />
          </div>
          <div class="f-row">
            <label>责任部门</label>
            <NInput v-model:value="stdModal.form.dept" size="small" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="stdModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="stdModal.saving" @click="submitStd">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增清洗规则 -->
    <NDrawer v-model:show="cleanModal.show" :width="560" placement="right">
      <NDrawerContent title="新增清洗规则" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              规则描述
              <i>*</i>
            </label>
            <NInput v-model:value="cleanModal.form.description" type="textarea" size="small" :rows="3" />
          </div>
          <div class="f-row span2">
            <label>命中处理方式</label>
            <NInput v-model:value="cleanModal.form.hitAction" type="textarea" size="small" :rows="2" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="cleanModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="cleanModal.saving" @click="submitClean">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- B 批：编辑数据标准 / 清洗规则（内存态） -->
    <GapBCrudHost
      ref="gapBStdHost"
      v-model:rows="standards"
      :fields="gapBStdFields"
      id-prefix="STD"
      title="数据标准"
      create-title="新增数据标准（演示）"
      edit-title="编辑数据标准（演示）"
    />
    <GapBCrudHost
      ref="gapBCleanHost"
      v-model:rows="cleanRules"
      :fields="gapBCleanFields"
      id-prefix="CLN"
      title="清洗规则"
      create-title="新增清洗规则（演示）"
      edit-title="编辑清洗规则（演示）"
    />
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.tab-pane {
  padding-top: 12px;
  min-width: 0;
}
.pc-note {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.f-keyword {
  width: 230px;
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
.dt :deep(.ellipsis) {
  display: block;
  max-width: 300px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.ops) {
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
  min-width: 0;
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
  width: 48px;
  text-align: right;
  font-size: 12px;
  color: var(--pv-text-2);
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
.bar-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.bar-track {
  flex: 1;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.bar-num {
  width: 48px;
  text-align: right;
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.quality-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}
.score-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
}
.score-name {
  width: 80px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.score-bar {
  flex: 1;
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
@media (max-width: 1280px) {
  .quality-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

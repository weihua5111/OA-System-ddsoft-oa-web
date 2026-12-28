<script setup lang="ts">
// 20261225-chenweihua：FE-W21-02 质量保证与改进程序：年度计划卡 + 活动清单（类型/状态筛选分页）+ 改进项列表 + 详情抽屉 + 登记改进项。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { qmsCoreApi } from '../api/qms-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportRowsAuto } from '../demo/ext/depth-C11';
import {
  IMPROVEMENT_STATUS_MAP,
  IMPROVEMENT_STATUS_OPTIONS,
  QAIP_ACTIVITY_STATUS_MAP,
  QAIP_ACTIVITY_STATUS_OPTIONS,
  QAIP_ACTIVITY_TYPE_MAP,
  QAIP_ACTIVITY_TYPE_OPTIONS
} from '../demo/ext/qms-core';
import type { QaipActivity, QaipImprovement, QmsQaipPlan } from '../demo/ext/qms-core';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { useGapAForm } from '../components/gap/gapA-kit';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditQmsQaip' });

const PRIORITY_MAP = { HIGH: '重点', MEDIUM: '一般', LOW: '提示' } as const;

const loading = ref(false);
const err = ref('');
const plans = ref<QmsQaipPlan[]>([]);
const activities = ref<QaipActivity[]>([]);
const actTotal = ref(0);
const improvements = ref<QaipImprovement[]>([]);
const impTotal = ref(0);

const actQuery = reactive({
  keyword: '',
  type: null as string | null,
  status: null as string | null,
  pageNum: 1,
  pageSize: 8
});
const impQuery = reactive({ keyword: '', status: null as string | null, pageNum: 1, pageSize: 8 });

const actPageCount = computed(() => Math.max(1, Math.ceil(actTotal.value / actQuery.pageSize)));
const impPageCount = computed(() => Math.max(1, Math.ceil(impTotal.value / impQuery.pageSize)));
const actRange = computed(() => `共 ${actTotal.value} 条`);
const impRange = computed(() => `共 ${impTotal.value} 条`);

function actStatusType(s: QaipActivity['status']): 'success' | 'warning' | 'default' {
  if (s === 'DONE') return 'success';
  if (s === 'IN_PROGRESS') return 'warning';
  return 'default';
}
function impStatusType(s: QaipImprovement['status']): 'success' | 'warning' | 'default' {
  if (s === 'CLOSED') return 'success';
  if (s === 'IN_PROGRESS') return 'warning';
  return 'default';
}

const activityColumns = [
  { title: '编号', key: 'code', width: 110, render: (row: QaipActivity) => h('span', { class: 'mono' }, row.code) },
  { title: '活动名称', key: 'name', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '类型', key: 'type', width: 110, render: (row: QaipActivity) => QAIP_ACTIVITY_TYPE_MAP[row.type] },
  {
    title: '责任人',
    key: 'owner',
    width: 100,
    render: (row: QaipActivity) => h('span', { class: 'nowrap' }, row.owner)
  },
  {
    title: '计划日期',
    key: 'plannedDate',
    width: 110,
    render: (row: QaipActivity) => h('span', { class: 'nowrap' }, row.plannedDate)
  },
  {
    title: '进度',
    key: 'progress',
    width: 120,
    render: (row: QaipActivity) =>
      h('div', { class: 'mini-bar' }, [
        h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${row.progress}%` } })]),
        h('span', { class: 'mini-num' }, `${row.progress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (row: QaipActivity) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: actStatusType(row.status) },
        () => QAIP_ACTIVITY_STATUS_MAP[row.status]
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (row: QaipActivity) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openActivity(row) }, () => '详情')
  }
];

const improvementColumns = [
  { title: '编号', key: 'code', width: 110, render: (row: QaipImprovement) => h('span', { class: 'mono' }, row.code) },
  { title: '改进事项', key: 'description', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '来源活动',
    key: 'sourceActivity',
    width: 120,
    render: (row: QaipImprovement) => h('span', { class: 'mono' }, row.sourceActivity)
  },
  {
    title: '责任人',
    key: 'owner',
    width: 100,
    render: (row: QaipImprovement) => h('span', { class: 'nowrap' }, row.owner)
  },
  {
    title: '期限',
    key: 'dueDate',
    width: 110,
    render: (row: QaipImprovement) => h('span', { class: 'nowrap' }, row.dueDate)
  },
  { title: '优先级', key: 'priority', width: 80, render: (row: QaipImprovement) => PRIORITY_MAP[row.priority] },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: QaipImprovement) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: impStatusType(row.status) },
        () => IMPROVEMENT_STATUS_MAP[row.status]
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 130,
    render: (row: QaipImprovement) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openImprovement(row) }, () => '详情')
      ];
      if (row.status !== 'CLOSED') {
        ops.push(
          h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openClose(row) }, () => '闭环')
        );
      }
      return h('div', { class: 'ops' }, ops);
    }
  }
];

async function loadPlans(): Promise<void> {
  plans.value = await qmsCoreApi.qaip.plans();
}

async function loadActivities(): Promise<void> {
  const page = await qmsCoreApi.qaip.activities({ ...actQuery });
  activities.value = page.rows;
  actTotal.value = page.total;
}

async function loadImprovements(): Promise<void> {
  const page = await qmsCoreApi.qaip.improvements({ ...impQuery });
  improvements.value = page.rows;
  impTotal.value = page.total;
}

async function loadAll(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    await Promise.all([loadPlans(), loadActivities(), loadImprovements()]);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

function actSearch(): void {
  actQuery.pageNum = 1;
  loadActivities();
}
function impSearch(): void {
  impQuery.pageNum = 1;
  loadImprovements();
}

// ---------------- 抽屉 ----------------

const activityDetail = ref<QaipActivity | null>(null);
const improvementDetail = ref<QaipImprovement | null>(null);

const actDetailShow = computed({
  get: () => Boolean(activityDetail.value),
  set: (v: boolean) => {
    if (!v) activityDetail.value = null;
  }
});
const impDetailShow = computed({
  get: () => Boolean(improvementDetail.value),
  set: (v: boolean) => {
    if (!v) improvementDetail.value = null;
  }
});

async function openActivity(row: QaipActivity): Promise<void> {
  try {
    activityDetail.value = await qmsCoreApi.qaip.activityGet(row.id);
  } catch (e) {
    toastError(e);
  }
}

async function openImprovement(row: QaipImprovement): Promise<void> {
  try {
    improvementDetail.value = await qmsCoreApi.qaip.improvementGet(row.id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 登记改进项 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { description: '', owner: '', dueDate: '', priority: 'MEDIUM' as 'HIGH' | 'MEDIUM' | 'LOW', sourceActivity: '' }
});

function openCreate(): void {
  createModal.form = {
    description: '',
    owner: '',
    dueDate: '',
    priority: 'MEDIUM',
    sourceActivity: activities.value[0]?.code || ''
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.description.trim()) {
    toastError('请填写改进事项');
    return;
  }
  if (!createModal.form.owner.trim()) {
    toastError('请填写责任人');
    return;
  }
  createModal.saving = true;
  try {
    await qmsCoreApi.qaip.improvementCreate(createModal.form);
    toastOk('改进项已登记');
    createModal.show = false;
    await loadImprovements();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 闭环 ----------------

const closeModal = reactive({ show: false, id: '', opinion: '' });

function openClose(row: QaipImprovement): void {
  closeModal.id = row.id;
  closeModal.opinion = '';
  closeModal.show = true;
}

async function submitClose(): Promise<void> {
  if (!closeModal.opinion.trim()) {
    toastError('请填写闭环意见');
    return;
  }
  try {
    await qmsCoreApi.qaip.improvementClose(closeModal.id, closeModal.opinion);
    toastOk('改进项已闭环');
    closeModal.show = false;
    await Promise.all([loadImprovements(), loadActivities()]);
  } catch (e) {
    toastError(e);
  }
}

const C11_TITLE_MAP = {
  id: '编号',
  code: '编号',
  name: '名称',
  title: '标题',
  status: '状态',
  createdAt: '创建时间',
  updatedAt: '更新时间',
  ownerName: '负责人',
  owner: '责任部门',
  description: '描述',
  level: '等级',
  type: '类型',
  action: '动作',
  opinion: '意见',
  conclusion: '结论',
  measure: '整改措施',
  deadline: '整改期限',
  progress: '进度',
  closeOpinion: '闭环意见',
  category: '分类',
  priority: '优先级',
  source: '来源'
};

async function c11ExportCsv(): Promise<void> {
  try {
    const data = await qmsCoreApi.qaip.improvements({ ...impQuery, pageNum: 1, pageSize: 5000 });
    const list = Array.isArray(data) ? data : data.rows || [];
    exportRowsAuto({
      fileBase: 'QAIP改进项',
      title: '质量保证与改进程序-改进项',
      rows: list as Record<string, unknown>[],
      titleMap: C11_TITLE_MAP
    });
    toastOk(`已导出 ${list.length} 条记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

onMounted(loadAll);

// 20261227 L2-A：改进项编辑/删除演示内存态收口（新增登记与闭环沿用既有弹窗/API，不改种子）
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openEdit: openGapAEdit,
  submit: submitGapA,
  removeSelected: removeGapA
} = useGapAForm<QaipImprovement>(improvements, {
  label: 'QAIP改进项',
  idPrefix: 'QAIP-IMP',
  fields: [
    { key: 'description', label: '改进事项', type: 'textarea', required: true, span: true },
    { key: 'owner', label: '责任人', required: true },
    { key: 'dueDate', label: '完成期限', type: 'date' },
    {
      key: 'priority',
      label: '优先级',
      type: 'select',
      options: [
        { label: '重点', value: 'HIGH' },
        { label: '一般', value: 'MEDIUM' },
        { label: '提示', value: 'LOW' }
      ]
    },
    { key: 'status', label: '状态', type: 'select', options: IMPROVEMENT_STATUS_OPTIONS }
  ],
  optionLabel: row => `${row.code} ${row.description}`,
  toForm: row => ({
    description: row.description,
    owner: row.owner,
    dueDate: row.dueDate,
    priority: row.priority,
    status: row.status
  }),
  toPatch: values => ({
    description: String(values.description ?? ''),
    owner: String(values.owner ?? ''),
    dueDate: String(values.dueDate ?? ''),
    priority: values.priority as QaipImprovement['priority'],
    status: values.status as QaipImprovement['status']
  })
});
</script>

<template>
  <AuditPage title="质量保证与改进程序" desc="QAIP 年度计划、内部评估 / 外部评估 / 持续改进活动及改进项闭环跟踪">
    <PageAiAdvice page-key="quality/qaip" />
    <template #actions>
      <NButton size="small" @click="c11ExportCsv">导出 CSV</NButton>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="actQuery.keyword"
          size="small"
          placeholder="活动 / 责任人 / 部门"
          clearable
          class="filter-input"
          @keyup.enter="actSearch"
        />
        <NSelect
          v-model:value="actQuery.type"
          size="small"
          placeholder="活动类型"
          clearable
          :options="QAIP_ACTIVITY_TYPE_OPTIONS"
          class="filter-select"
          @update:value="actSearch"
        />
        <NSelect
          v-model:value="actQuery.status"
          size="small"
          placeholder="状态"
          clearable
          :options="QAIP_ACTIVITY_STATUS_OPTIONS"
          class="filter-select"
          @update:value="actSearch"
        />
        <NButton size="small" type="primary" @click="actSearch">查询</NButton>
      </AuditFilterBar>
      <AuditFilterBar>
        <NInput
          v-model:value="impQuery.keyword"
          size="small"
          placeholder="改进事项 / 责任人"
          clearable
          class="filter-input"
          @keyup.enter="impSearch"
        />
        <NSelect
          v-model:value="impQuery.status"
          size="small"
          placeholder="状态"
          clearable
          :options="IMPROVEMENT_STATUS_OPTIONS"
          class="filter-select"
          @update:value="impSearch"
        />
        <NButton size="small" type="primary" @click="impSearch">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记改进项</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div v-if="plans.length" class="plan-grid">
        <div v-for="plan in plans" :key="plan.id" class="plan-card">
          <div class="plan-head">
            <span class="plan-year">{{ plan.year }} 年度 QAIP</span>
            <NTag size="tiny" :bordered="false" :type="plan.status === 'ACTIVE' ? 'success' : 'default'">
              {{ plan.status === 'ACTIVE' ? '执行中' : '已归档' }}
            </NTag>
          </div>
          <div class="plan-objective">{{ plan.objective }}</div>
          <div class="plan-meta">
            <span>范围：{{ plan.scope }}</span>
            <span>责任人：{{ plan.owner }}</span>
          </div>
          <div class="plan-bar">
            <div class="bar-track">
              <div class="bar-fill" :style="{ width: `${plan.completionRate}%` }"></div>
            </div>
            <span class="bar-num">
              {{ plan.activityDone }}/{{ plan.activityTotal }} 项 · {{ plan.completionRate }}%
            </span>
          </div>
        </div>
      </div>
      <NEmpty v-else description="暂无 QAIP 年度计划" size="small" class="plan-empty" />

      <PanelCard title="质量改进活动" :extra="actRange">
        <NDataTable
          class="dt"
          :columns="activityColumns"
          :data="activities"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: QaipActivity) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无质量改进活动" size="small" />
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">{{ actRange }}</span>
          <NButton size="tiny" :disabled="actQuery.pageNum <= 1" @click="((actQuery.pageNum -= 1), loadActivities())">
            上一页
          </NButton>
          <span class="pager-cur">{{ actQuery.pageNum }} / {{ actPageCount }}</span>
          <NButton
            size="tiny"
            :disabled="actQuery.pageNum >= actPageCount"
            @click="((actQuery.pageNum += 1), loadActivities())"
          >
            下一页
          </NButton>
        </div>
      </PanelCard>

      <PanelCard title="改进项清单" :extra="impRange">
        <NDataTable
          class="dt"
          :columns="improvementColumns"
          :data="improvements"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: QaipImprovement) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无改进项" size="small" />
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">{{ impRange }}</span>
          <NButton size="tiny" :disabled="impQuery.pageNum <= 1" @click="((impQuery.pageNum -= 1), loadImprovements())">
            上一页
          </NButton>
          <span class="pager-cur">{{ impQuery.pageNum }} / {{ impPageCount }}</span>
          <NButton
            size="tiny"
            :disabled="impQuery.pageNum >= impPageCount"
            @click="((impQuery.pageNum += 1), loadImprovements())"
          >
            下一页
          </NButton>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 活动详情 -->
    <NDrawer v-model:show="actDetailShow" :width="560" placement="right">
      <NDrawerContent v-if="activityDetail" :title="activityDetail.name" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false">{{ QAIP_ACTIVITY_TYPE_MAP[activityDetail.type] }}</NTag>
          <NTag size="small" :bordered="false" :type="actStatusType(activityDetail.status)">
            {{ QAIP_ACTIVITY_STATUS_MAP[activityDetail.status] }}
          </NTag>
          <span class="mono">{{ activityDetail.code }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>责任人</label>
            {{ activityDetail.owner }}
          </div>
          <div>
            <label>所属部门</label>
            {{ activityDetail.dept }}
          </div>
          <div>
            <label>计划日期</label>
            {{ activityDetail.plannedDate }}
          </div>
        </div>
        <div class="d-block">
          <label>关联项目</label>
          <p>{{ activityDetail.linkedProject || '未关联' }}</p>
        </div>
        <div class="d-block">
          <label>评估结论</label>
          <p>{{ activityDetail.conclusion || '待形成结论' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 改进项详情 -->
    <NDrawer v-model:show="impDetailShow" :width="560" placement="right">
      <NDrawerContent v-if="improvementDetail" :title="improvementDetail.code" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="impStatusType(improvementDetail.status)">
            {{ IMPROVEMENT_STATUS_MAP[improvementDetail.status] }}
          </NTag>
          <span>优先级：{{ PRIORITY_MAP[improvementDetail.priority] }}</span>
        </div>
        <div class="d-block">
          <label>改进事项</label>
          <p>{{ improvementDetail.description }}</p>
        </div>
        <div class="d-grid">
          <div>
            <label>责任人</label>
            {{ improvementDetail.owner }}
          </div>
          <div>
            <label>期限</label>
            {{ improvementDetail.dueDate }}
          </div>
          <div>
            <label>来源活动</label>
            {{ improvementDetail.sourceActivity }}
          </div>
        </div>
        <div class="d-block">
          <label>闭环意见</label>
          <p>{{ improvementDetail.opinion || '尚未闭环' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记改进项 -->
    <NModal v-model:show="createModal.show" preset="card" :style="{ width: '560px' }" title="登记改进项">
      <div class="form-grid">
        <div class="f-row span2">
          <label>改进事项</label>
          <NInput v-model:value="createModal.form.description" type="textarea" size="small" :rows="3" maxlength="200" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="createModal.form.owner" size="small" maxlength="30" />
        </div>
        <div class="f-row">
          <label>完成期限</label>
          <NInput v-model:value="createModal.form.dueDate" size="small" placeholder="2027-01-31" />
        </div>
        <div class="f-row">
          <label>优先级</label>
          <NSelect
            v-model:value="createModal.form.priority"
            size="small"
            :options="[
              { label: '重点', value: 'HIGH' },
              { label: '一般', value: 'MEDIUM' },
              { label: '提示', value: 'LOW' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>来源活动</label>
          <NInput v-model:value="createModal.form.sourceActivity" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 闭环意见 -->
    <NModal v-model:show="closeModal.show" preset="card" :style="{ width: '480px' }" title="改进项闭环">
      <div class="f-row span2">
        <label>闭环意见</label>
        <NInput v-model:value="closeModal.opinion" type="textarea" size="small" :rows="3" maxlength="200" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="closeModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="false" @click="submitClose">确认闭环</NButton>
        </div>
      </template>
    </NModal>

    <!-- 20261227 L2-A：改进项编辑/删除（演示内存态，刷新复位） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="QAIP改进项"
      :options="gapAOptions"
      :show-create="false"
      edit-text="编辑改进项"
      delete-text="删除改进项"
      confirm-text="确认删除选中的 QAIP 改进项？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有演示数据。"
      @edit="openGapAEdit"
      @delete="removeGapA"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      title="编辑 QAIP 改进项"
      :fields="gapAFields"
      :model="gapAModel"
      submit-text="保存修改"
      @submit="submitGapA"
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
  width: 220px;
}
.filter-select {
  width: 130px;
}
.plan-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 16px;
}
.plan-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.plan-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.plan-year {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.plan-objective {
  font-size: 13px;
  color: var(--pv-text);
  line-height: 1.55;
}
.plan-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.plan-bar {
  display: flex;
  align-items: center;
  gap: 12px;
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
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.plan-empty {
  padding: 24px 0;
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
.dt :deep(.mini-bar) {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dt :deep(.mini-bar .bar-track) {
  width: 80px;
}
.dt :deep(.mini-num) {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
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
</style>

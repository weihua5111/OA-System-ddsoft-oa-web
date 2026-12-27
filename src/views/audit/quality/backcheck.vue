<script setup lang="ts">
// 20261225-chenweihua：FE-W21-05 复盘回检：任务列表（类型/状态筛选分页）+ 问题明细 + 详情抽屉 + 登记回检 / 办理闭环。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { qmsCoreApi } from '../api/qms-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  BACKCHECK_STATUS_MAP,
  BACKCHECK_STATUS_OPTIONS,
  BACKCHECK_TYPE_MAP,
  BACKCHECK_TYPE_OPTIONS,
  PROBLEM_LEVEL_MAP,
  PROBLEM_STATUS_MAP
} from '../demo/ext/qms-core';
import type { QmsBackcheckTask } from '../demo/ext/qms-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'AuditQmsBackcheck' });

const loading = ref(false);
const err = ref('');
const rows = ref<QmsBackcheckTask[]>([]);
const total = ref(0);
const detail = ref<QmsBackcheckTask | null>(null);

const query = reactive({
  keyword: '',
  type: null as string | null,
  status: null as string | null,
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => `共 ${total.value} 条`);

function taskStatusType(s: QmsBackcheckTask['status']): 'success' | 'default' | 'warning' {
  if (s === 'CLOSED') return 'success';
  if (s === 'PENDING') return 'warning';
  return 'default';
}
function levelType(l: QmsBackcheckTask['problems'][number]['level']): 'error' | 'warning' | 'default' {
  if (l === 'HIGH') return 'error';
  if (l === 'MEDIUM') return 'warning';
  return 'default';
}
function problemStatusType(s: QmsBackcheckTask['problems'][number]['status']): 'success' | 'warning' | 'default' {
  if (s === 'CLOSED') return 'success';
  if (s === 'IN_PROGRESS') return 'warning';
  return 'default';
}

type BackcheckProblem = QmsBackcheckTask['problems'][number];

const taskColumns = [
  { title: '编号', key: 'code', width: 120, render: (row: QmsBackcheckTask) => h('span', { class: 'mono' }, row.code) },
  {
    title: '项目编号',
    key: 'projectCode',
    width: 120,
    render: (row: QmsBackcheckTask) => h('span', { class: 'mono' }, row.projectCode)
  },
  { title: '项目名称', key: 'projectName', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '回检类型', key: 'type', width: 100, render: (row: QmsBackcheckTask) => BACKCHECK_TYPE_MAP[row.type] },
  {
    title: '回检人',
    key: 'backchecker',
    width: 100,
    render: (row: QmsBackcheckTask) => h('span', { class: 'nowrap' }, row.backchecker)
  },
  {
    title: '回检日期',
    key: 'checkDate',
    width: 110,
    render: (row: QmsBackcheckTask) => h('span', { class: 'nowrap' }, row.checkDate)
  },
  {
    title: '问题数',
    key: 'problemCount',
    width: 80,
    render: (row: QmsBackcheckTask) => h('span', { class: 'num' }, String(row.problemCount))
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (row: QmsBackcheckTask) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: taskStatusType(row.status) },
        () => BACKCHECK_STATUS_MAP[row.status]
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 140,
    render: (row: QmsBackcheckTask) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(row) }, () => '详情')
      ];
      if (row.status !== 'CLOSED') {
        ops.push(
          h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openClose(row) }, () => '办理')
        );
      }
      return h('div', { class: 'ops' }, ops);
    }
  }
];

const problemColumns = [
  { title: '编号', key: 'code', width: 110, render: (p: BackcheckProblem) => h('span', { class: 'mono' }, p.code) },
  { title: '问题描述', key: 'description', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '等级',
    key: 'level',
    width: 90,
    render: (p: BackcheckProblem) =>
      h(NTag, { size: 'tiny', bordered: false, type: levelType(p.level) }, () => PROBLEM_LEVEL_MAP[p.level])
  },
  {
    title: '责任人',
    key: 'owner',
    width: 110,
    render: (p: BackcheckProblem) => h('span', { class: 'nowrap' }, p.owner)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (p: BackcheckProblem) =>
      h(NTag, { size: 'tiny', bordered: false, type: problemStatusType(p.status) }, () => PROBLEM_STATUS_MAP[p.status])
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await qmsCoreApi.backcheck.list({ ...query });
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

function search(): void {
  query.pageNum = 1;
  load();
}

async function openDetail(row: QmsBackcheckTask): Promise<void> {
  try {
    detail.value = await qmsCoreApi.backcheck.get(row.id);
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

// ---------------- 登记回检 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: {
    projectCode: '',
    projectName: '',
    type: 'WP_SAMPLE' as QmsBackcheckTask['type'],
    backchecker: '',
    summary: ''
  }
});

function openCreate(): void {
  createModal.form = { projectCode: '', projectName: '', type: 'WP_SAMPLE', backchecker: '', summary: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.projectCode.trim()) {
    toastError('请填写项目编号');
    return;
  }
  if (!createModal.form.projectName.trim()) {
    toastError('请填写项目名称');
    return;
  }
  if (!createModal.form.backchecker.trim()) {
    toastError('请填写回检人');
    return;
  }
  createModal.saving = true;
  try {
    await qmsCoreApi.backcheck.create(createModal.form);
    toastOk('回检任务已登记');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 办理回检 ----------------

const closeModal = reactive({ show: false, id: '', problemCount: 0, summary: '' });

function openClose(row: QmsBackcheckTask): void {
  closeModal.id = row.id;
  closeModal.problemCount = row.problemCount;
  closeModal.summary = row.summary;
  closeModal.show = true;
}

async function submitClose(): Promise<void> {
  try {
    await qmsCoreApi.backcheck.close(closeModal.id, closeModal.problemCount, closeModal.summary);
    toastOk('回检已办理');
    closeModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

onMounted(load);
</script>

<template>
  <AuditPage title="复盘回检" desc="对已结项目开展底稿抽检、报告复核与整改回访，跟踪回检问题整改闭环">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="项目 / 回检人 / 摘要"
          clearable
          class="filter-input"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="回检类型"
          clearable
          :options="BACKCHECK_TYPE_OPTIONS"
          class="filter-select"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="BACKCHECK_STATUS_OPTIONS"
          class="filter-select"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记回检</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard title="回检任务" :extra="rangeText">
        <NDataTable
          class="dt"
          :columns="taskColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: QmsBackcheckTask) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无回检任务" size="small" />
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

    <NDrawer v-model:show="detailShow" :width="640" placement="right">
      <NDrawerContent v-if="detail" :title="detail.projectName" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false">{{ BACKCHECK_TYPE_MAP[detail.type] }}</NTag>
          <NTag size="small" :bordered="false" :type="taskStatusType(detail.status)">
            {{ BACKCHECK_STATUS_MAP[detail.status] }}
          </NTag>
          <span class="mono">{{ detail.code }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>项目编号</label>
            {{ detail.projectCode }}
          </div>
          <div>
            <label>回检人</label>
            {{ detail.backchecker }}
          </div>
          <div>
            <label>回检日期</label>
            {{ detail.checkDate }}
          </div>
        </div>
        <div class="d-block">
          <label>回检摘要</label>
          <p>{{ detail.summary }}</p>
        </div>
        <div class="d-block">
          <label>问题明细（{{ detail.problems.length }}）</label>
          <NDataTable
            v-if="detail.problems.length"
            class="dt"
            :columns="problemColumns"
            :data="detail.problems"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: BackcheckProblem) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无问题明细" size="small" />
            </template>
          </NDataTable>
          <NEmpty v-else description="暂无问题明细" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记回检 -->
    <NModal v-model:show="createModal.show" preset="card" :style="{ width: '560px' }" title="登记回检任务">
      <div class="form-grid">
        <div class="f-row">
          <label>项目编号</label>
          <NInput v-model:value="createModal.form.projectCode" size="small" placeholder="PRJ-2026-01" />
        </div>
        <div class="f-row">
          <label>项目名称</label>
          <NInput v-model:value="createModal.form.projectName" size="small" maxlength="60" />
        </div>
        <div class="f-row">
          <label>回检类型</label>
          <NSelect v-model:value="createModal.form.type" size="small" :options="BACKCHECK_TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>回检人</label>
          <NInput v-model:value="createModal.form.backchecker" size="small" maxlength="30" />
        </div>
        <div class="f-row span2">
          <label>回检说明</label>
          <NInput v-model:value="createModal.form.summary" type="textarea" size="small" :rows="3" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 办理回检 -->
    <NModal v-model:show="closeModal.show" preset="card" :style="{ width: '520px' }" title="办理回检">
      <div class="form-grid">
        <div class="f-row">
          <label>问题数</label>
          <NInput
            :value="inputText(closeModal.problemCount)"
            :type="numberInputType"
            size="small"
            :min="0"
            @update:value="(v: string) => setInputValue(closeModal, 'problemCount', v)"
          />
        </div>
        <div class="f-row span2">
          <label>回检结论</label>
          <NInput v-model:value="closeModal.summary" type="textarea" size="small" :rows="3" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="closeModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitClose">提交回检结果</NButton>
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
.filter-input {
  width: 220px;
}
.filter-select {
  width: 130px;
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
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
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

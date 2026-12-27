<script setup lang="ts">
// 20261225-chenweihua：FE-W30-09 内控培训。
// 培训计划 / 班次列表（班次名 / 对象 / 讲师 / 时间 / 报名数 / 完成率 / 状态；类型 + 状态 + 关键词筛选 + 分页）+
// 详情抽屉（课程 / 学员 / 考试成绩）+ 新建班次弹窗 + 报名 / 结班操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcOpsApi } from '../api/grc-core-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { TrainingSession, TrainingStatus } from '../demo/ext/grc-core-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcTraining' });

const STATUS_MAP: Record<TrainingStatus, string> = {
  PLANNING: '筹备中',
  OPEN: '报名中',
  IN_PROGRESS: '进行中',
  ENDED: '已结班'
};
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as TrainingStatus[]).map(k => ({ label: STATUS_MAP[k], value: k }));
const statusTag = (s: TrainingStatus): 'success' | 'warning' | 'info' | 'default' => {
  if (s === 'ENDED') return 'success';
  if (s === 'IN_PROGRESS') return 'warning';
  if (s === 'OPEN') return 'info';
  return 'default';
};

const loading = ref(false);
const err = ref('');
const rows = ref<TrainingSession[]>([]);
const total = ref(0);
const audienceOptions = ref<string[]>([]);

const query = reactive({
  status: null as TrainingStatus | null,
  audience: null as string | null,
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
const audienceSelectOptions = computed(() => audienceOptions.value.map(a => ({ label: a, value: a })));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, auds] = await Promise.all([
      grcOpsApi.training.page({
        status: query.status || undefined,
        audience: query.audience || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      grcOpsApi.training.audienceOptions()
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    audienceOptions.value = auds || [];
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
  query.status = null;
  query.audience = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as TrainingSession | null });

async function openDetail(item: TrainingSession): Promise<void> {
  try {
    detail.item = await grcOpsApi.training.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function enroll(item: TrainingSession): Promise<void> {
  try {
    await grcOpsApi.training.enroll(item.id);
    toastOk('报名成功');
    await load();
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  }
}

async function close(item: TrainingSession): Promise<void> {
  try {
    await grcOpsApi.training.close(item.id);
    toastOk('班次已结班');
    await load();
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新建班次 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', audience: '', instructor: '', time: '', capacity: 30 }
});

function openCreate(): void {
  modal.form = {
    name: '',
    audience: '',
    instructor: '',
    time: dayjs().add(7, 'day').format('YYYY-MM-DD HH:mm'),
    capacity: 30
  };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写班次名称');
    return;
  }
  if (!f.time || !dayjs(f.time).isValid()) {
    toastError('请选择有效的培训时间');
    return;
  }
  if (!Number.isInteger(f.capacity) || f.capacity <= 0 || f.capacity > 100000) {
    toastError('名额须为 1-100000 的整数');
    return;
  }
  modal.saving = true;
  try {
    await grcOpsApi.training.create({ ...f, capacity: f.capacity });
    toastOk('班次已创建');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

type CourseRow = TrainingSession['courses'][number];
type StudentRow = TrainingSession['students'][number];

const sessionColumns = [
  { title: '编号', key: 'code', width: 110, render: (t: TrainingSession) => h('span', { class: 'mono' }, t.code) },
  {
    title: '班次名称',
    key: 'name',
    minWidth: 180,
    render: (t: TrainingSession) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(t) }, () => t.name)
  },
  {
    title: '参训对象',
    key: 'audience',
    width: 150,
    render: (t: TrainingSession) => h('span', { class: 'ellipsis', title: t.audience }, t.audience)
  },
  { title: '讲师', key: 'instructor', width: 90 },
  { title: '培训时间', key: 'time', width: 140, render: (t: TrainingSession) => h('span', { class: 'muted' }, t.time) },
  {
    title: '报名',
    key: 'enrolled',
    width: 100,
    render: (t: TrainingSession) => h('span', { class: 'num' }, `${t.enrolled}/${t.capacity}`)
  },
  {
    title: '完成率',
    key: 'completionRate',
    width: 130,
    render: (t: TrainingSession) =>
      h('div', { class: 'bar-row' }, [
        h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${t.completionRate}%` } })]),
        h('span', { class: 'bar-num' }, `${t.completionRate}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (t: TrainingSession) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTag(t.status) }, () => STATUS_MAP[t.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (t: TrainingSession) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(t) }, () => '详情'),
        h(
          NPopconfirm,
          { onPositiveClick: () => enroll(t) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'primary', size: 'tiny', disabled: t.status === 'ENDED' }, () => '报名'),
            default: () => `确认报名参加「${t.name}」？报名结果将记入班次学员名册。`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => close(t) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'warning', size: 'tiny', disabled: t.status === 'ENDED' }, () => '结班'),
            default: () => '确认结束该班次并完成成绩归档？'
          }
        )
      ])
  }
];

const courseColumns = [
  { title: '课程名称', key: 'name', minWidth: 160 },
  { title: '课时', key: 'hours', width: 80, render: (c: CourseRow) => h('span', { class: 'num' }, String(c.hours)) },
  { title: '学分', key: 'points', width: 70, render: (c: CourseRow) => h('span', { class: 'num' }, String(c.points)) }
];

const studentColumns = [
  { title: '姓名', key: 'name', width: 100 },
  { title: '部门', key: 'dept', minWidth: 140 },
  { title: '成绩', key: 'score', width: 90, render: (s: StudentRow) => h('span', { class: 'num' }, String(s.score)) }
];
</script>

<template>
  <AuditPage title="内控培训" desc="内控合规培训班次：课程安排、参训对象、报名进度与考试成绩跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.audience"
          size="small"
          placeholder="参训对象"
          clearable
          :options="audienceSelectOptions"
          style="width: 200px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 班次 / 讲师"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建班次</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <PanelCard title="" :extra="rangeText">
        <NDataTable
          class="dt"
          :columns="sessionColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1180"
          :row-key="(r: TrainingSession) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无培训班次" size="small" />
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

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTag(detail.item.status)">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.time }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>参训对象</label>
            {{ detail.item.audience }}
          </div>
          <div>
            <label>讲师</label>
            {{ detail.item.instructor }}
          </div>
          <div>
            <label>报名人数</label>
            {{ detail.item.enrolled }} / {{ detail.item.capacity }}
          </div>
        </div>
        <div class="d-block">
          <label>课程（{{ detail.item.courses.length }}）</label>
          <NDataTable
            class="dt inner-dt"
            :columns="courseColumns"
            :data="detail.item.courses"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="320"
            :row-key="(r: CourseRow) => r.name"
          >
            <template #empty>
              <NEmpty description="暂无课程安排" size="small" />
            </template>
          </NDataTable>
        </div>
        <div class="d-block">
          <label>学员成绩（{{ detail.item.students.length }}）</label>
          <NDataTable
            class="dt inner-dt"
            :columns="studentColumns"
            :data="detail.item.students"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="320"
            :row-key="(r: StudentRow) => r.name"
          >
            <template #empty>
              <NEmpty description="暂无学员成绩" size="small" />
            </template>
          </NDataTable>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建班次 -->
    <NModal v-model:show="modal.show" preset="card" title="新建培训班次" style="width: 640px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            班次名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>参训对象</label>
          <NInput v-model:value="modal.form.audience" size="small" />
        </div>
        <div class="f-row">
          <label>讲师</label>
          <NInput v-model:value="modal.form.instructor" size="small" />
        </div>
        <div class="f-row">
          <label>培训时间</label>
          <NDatePicker
            v-model:formatted-value="modal.form.time"
            type="datetime"
            value-format="yyyy-MM-dd HH:mm"
            size="small"
            clearable
            placeholder="请选择培训时间"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>名额</label>
          <NInputNumber v-model:value="modal.form.capacity" size="small" :min="1" :max="100000" :show-button="false" style="width: 100%" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">保存</NButton>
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
.inner-tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.inner-tbl th {
  padding: 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  white-space: nowrap;
}
.inner-tbl td {
  padding: 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.num {
  font-variant-numeric: tabular-nums;
}
.ellipsis {
  max-width: 180px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
.bar-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.bar-track {
  flex: 1 1 auto;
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
  flex: 0 0 44px;
  font-size: 12px;
  color: var(--pv-text-2);
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.muted {
  color: var(--pv-muted);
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

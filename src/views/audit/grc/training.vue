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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcOpsApi } from '../api/grc-core-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayPage,
  overlayRemove,
  overlayUpsert,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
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
    const mergedPage = overlayPage('c01-training', page.rows || [], page.total || 0);
    rows.value = mergedPage.rows;
    total.value = mergedPage.total;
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

const modal = reactive({
  show: false,
  saving: false,
  editId: '',
  form: { name: '', audience: '', instructor: '', time: '', capacity: 30 }
});

async function openDetail(item: TrainingSession): Promise<void> {
  try {
    const fetched = await grcOpsApi.training.detail(item.id);
    const [merged] = overlayList('c01-training', [fetched]);
    detail.item = merged ?? fetched;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function enroll(item: TrainingSession): Promise<void> {
  try {
    await grcOpsApi.training.enroll(item.id);
    addTrace(traceScope('grc-training', item.id), '报名班次', item.name);
    toastOk('报名成功并留痕');
    await load();
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  }
}

async function close(item: TrainingSession): Promise<void> {
  try {
    await grcOpsApi.training.close(item.id);
    addTrace(traceScope('grc-training', item.id), '结班归档', item.name);
    toastOk('班次已结班并留痕');
    await load();
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 编辑 / 删除 / 导出 ----------------

function openEdit(item: TrainingSession): void {
  modal.editId = item.id;
  modal.form = {
    name: item.name,
    audience: item.audience,
    instructor: item.instructor,
    time: item.time,
    capacity: item.capacity
  };
  modal.show = true;
}

async function removeSession(item: TrainingSession): Promise<void> {
  overlayRemove('c01-training', item.id);
  addTrace(traceScope('grc-training', item.id), '删除班次', item.name);
  toastOk('班次已删除（演示内存态，刷新复位）');
  if (detail.item?.id === item.id) detail.show = false;
  await load();
}

const exportColumns: C01Column<TrainingSession>[] = [
  { title: '编号', key: 'code' },
  { title: '班次名称', key: 'name' },
  { title: '参训对象', key: 'audience' },
  { title: '讲师', key: 'instructor' },
  { title: '培训时间', key: 'time' },
  { title: '报名人数', key: 'enrolled' },
  { title: '名额', key: 'capacity' },
  { title: '完成率%', key: 'completionRate' },
  { title: '状态', key: 'status', format: t => STATUS_MAP[t.status] }
];

async function exportSessions(): Promise<void> {
  try {
    const page = await grcOpsApi.training.page({
      status: query.status || undefined,
      audience: query.audience || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const exportRows = overlayList('c01-training', page.rows || []);
    const count = exportCsv(`内控培训台账-${fileStamp()}`, exportColumns, exportRows);
    toastOk(`已按当前筛选导出 ${count} 条班次（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

function persistSession(): void {
  if (!detail.item) return;
  overlayUpsert('c01-training', detail.item, true);
}

// ---------------- 课程子表 CRUD ----------------

const courseModal = reactive({ show: false, editIndex: -1, form: { name: '', hours: 1, points: 1 } });

function openCourseCreate(): void {
  courseModal.editIndex = -1;
  courseModal.form = { name: '', hours: 1, points: 1 };
  courseModal.show = true;
}

function openCourseEdit(index: number): void {
  const c = detail.item?.courses[index];
  if (!c) return;
  courseModal.editIndex = index;
  courseModal.form = { name: c.name, hours: c.hours, points: c.points };
  courseModal.show = true;
}

function submitCourse(): void {
  const item = detail.item;
  if (!item) return;
  if (!courseModal.form.name.trim()) {
    toastError('请填写课程名称');
    return;
  }
  if (!Number.isFinite(courseModal.form.hours) || courseModal.form.hours <= 0) {
    toastError('课时须为大于 0 的数字');
    return;
  }
  if (!Number.isFinite(courseModal.form.points) || courseModal.form.points < 0) {
    toastError('学分须为不小于 0 的数字');
    return;
  }
  const course: CourseRow = {
    name: courseModal.form.name.trim(),
    hours: Number(courseModal.form.hours),
    points: Number(courseModal.form.points)
  };
  if (courseModal.editIndex >= 0) {
    item.courses[courseModal.editIndex] = course;
    addTrace(traceScope('grc-training', item.id), '编辑课程', course.name);
  } else {
    item.courses.push(course);
    addTrace(traceScope('grc-training', item.id), '新增课程', course.name);
  }
  persistSession();
  courseModal.show = false;
  toastOk('课程已保存并留痕');
}

function removeCourse(index: number): void {
  const item = detail.item;
  if (!item) return;
  const [removed] = item.courses.splice(index, 1);
  persistSession();
  addTrace(traceScope('grc-training', item.id), '删除课程', removed?.name ?? '');
  toastOk('课程已删除');
}

// ---------------- 学员子表 CRUD ----------------

const studentModal = reactive({ show: false, editIndex: -1, form: { name: '', dept: '', score: 0 } });

function openStudentCreate(): void {
  studentModal.editIndex = -1;
  studentModal.form = { name: '', dept: '', score: 0 };
  studentModal.show = true;
}

function openStudentEdit(index: number): void {
  const s = detail.item?.students[index];
  if (!s) return;
  studentModal.editIndex = index;
  studentModal.form = { name: s.name, dept: s.dept, score: s.score };
  studentModal.show = true;
}

function submitStudent(): void {
  const item = detail.item;
  if (!item) return;
  if (!studentModal.form.name.trim()) {
    toastError('请填写学员姓名');
    return;
  }
  if (!studentModal.form.dept.trim()) {
    toastError('请填写学员部门');
    return;
  }
  if (!Number.isFinite(studentModal.form.score) || studentModal.form.score < 0 || studentModal.form.score > 100) {
    toastError('成绩须为 0-100 的数字');
    return;
  }
  const student: StudentRow = {
    name: studentModal.form.name.trim(),
    dept: studentModal.form.dept.trim(),
    score: Number(studentModal.form.score)
  };
  if (studentModal.editIndex >= 0) {
    item.students[studentModal.editIndex] = student;
    addTrace(traceScope('grc-training', item.id), '编辑学员成绩', `${student.name} ${student.score}分`);
  } else {
    item.students.push(student);
    item.enrolled = item.students.length;
    addTrace(traceScope('grc-training', item.id), '新增学员', `${student.name}（${student.dept}）`);
  }
  persistSession();
  studentModal.show = false;
  toastOk('学员名册已保存并留痕');
}

function removeStudent(index: number): void {
  const item = detail.item;
  if (!item) return;
  const [removed] = item.students.splice(index, 1);
  item.enrolled = item.students.length;
  persistSession();
  addTrace(traceScope('grc-training', item.id), '移除学员', removed?.name ?? '');
  toastOk('学员已移除，报名人数同步重算');
}

// ---------------- 新建 / 编辑班次 ----------------

function openCreate(): void {
  modal.editId = '';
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
    if (modal.editId) {
      const origin = rows.value.find(t => t.id === modal.editId) ?? detail.item;
      if (!origin) throw new Error('班次不存在或已被删除');
      const updated: TrainingSession = {
        ...origin,
        name: f.name.trim(),
        audience: f.audience.trim(),
        instructor: f.instructor.trim(),
        time: f.time,
        capacity: f.capacity
      };
      overlayUpsert('c01-training', updated, true);
      addTrace(traceScope('grc-training', updated.id), '编辑班次', updated.name);
      toastOk('班次已更新（演示内存态，刷新复位）');
      if (detail.item?.id === updated.id) detail.item = updated;
    } else {
      await grcOpsApi.training.create({ ...f, capacity: f.capacity });
      addTrace(traceScope('grc-training', '*'), '新建班次', f.name.trim());
      toastOk('班次已创建');
    }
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
    width: 246,
    fixed: 'right' as const,
    render: (t: TrainingSession) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(t) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(t) }, () => '编辑'),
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
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeSession(t) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除班次「${t.name}」？删除仅在当前演示会话生效。`
          }
        )
      ])
  }
];

const courseColumns = [
  { title: '课程名称', key: 'name', minWidth: 140 },
  { title: '课时', key: 'hours', width: 70, render: (c: CourseRow) => h('span', { class: 'num' }, String(c.hours)) },
  { title: '学分', key: 'points', width: 60, render: (c: CourseRow) => h('span', { class: 'num' }, String(c.points)) },
  {
    title: '操作',
    key: 'ops',
    width: 100,
    render: (_c: CourseRow, index: number) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openCourseEdit(index) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeCourse(index) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => '确认删除该课程？'
          }
        )
      ])
  }
];

const studentColumns = [
  { title: '姓名', key: 'name', width: 90 },
  { title: '部门', key: 'dept', minWidth: 120 },
  { title: '成绩', key: 'score', width: 70, render: (s: StudentRow) => h('span', { class: 'num' }, String(s.score)) },
  {
    title: '操作',
    key: 'ops',
    width: 100,
    render: (_s: StudentRow, index: number) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openStudentEdit(index) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeStudent(index) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '移除'),
            default: () => '确认将该学员移出名册？报名人数将同步重算。'
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="内控培训" desc="内控合规培训班次：课程安排、参训对象、报名进度与考试成绩跟踪">
    <PageAiAdvice page-key="grc/training" />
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
      <NButton size="small" @click="exportSessions">导出 CSV</NButton>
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
            <NEmpty description="暂无符合条件的培训班次" size="small">
              <NButton size="tiny" type="primary" @click="openCreate">新建班次</NButton>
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
          <div class="d-label-row">
            <label>课程（{{ detail.item.courses.length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openCourseCreate">新增课程</NButton>
          </div>
          <NDataTable
            class="dt inner-dt"
            :columns="courseColumns"
            :data="detail.item.courses"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="420"
            :row-key="(r: CourseRow) => r.name"
          >
            <template #empty>
              <NEmpty description="暂无课程安排，可点击右上角新增" size="small">
                <NButton size="tiny" type="primary" @click="openCourseCreate">新增课程</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </div>
        <div class="d-block">
          <div class="d-label-row">
            <label>学员成绩（{{ detail.item.students.length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openStudentCreate">新增学员</NButton>
          </div>
          <NDataTable
            class="dt inner-dt"
            :columns="studentColumns"
            :data="detail.item.students"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="420"
            :row-key="(r: StudentRow) => r.name"
          >
            <template #empty>
              <NEmpty description="暂无学员成绩，可点击右上角新增" size="small">
                <NButton size="tiny" type="primary" @click="openStudentCreate">新增学员</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </div>
        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.item.id" entity="grc-training" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportSessions">导出 CSV</NButton>
            <NButton size="small" @click="openEdit(detail.item)">编辑班次</NButton>
            <NPopconfirm @positive-click="enroll(detail.item)">
              <template #trigger>
                <NButton size="small" type="primary" :disabled="detail.item.status === 'ENDED'">报名</NButton>
              </template>
              确认报名参加该班次？
            </NPopconfirm>
            <NPopconfirm @positive-click="close(detail.item)">
              <template #trigger>
                <NButton size="small" type="warning" :disabled="detail.item.status === 'ENDED'">结班</NButton>
              </template>
              确认结束该班次并完成成绩归档？
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建 / 编辑班次 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editId ? '编辑培训班次' : '新建培训班次'"
      style="width: 640px"
    >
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
          <NInputNumber
            v-model:value="modal.form.capacity"
            size="small"
            :min="1"
            :max="100000"
            :show-button="false"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">
            {{ modal.editId ? '保存' : '创建' }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 课程新增 / 编辑 -->
    <NModal
      v-model:show="courseModal.show"
      preset="card"
      :title="courseModal.editIndex >= 0 ? '编辑课程' : '新增课程'"
      style="width: 440px"
    >
      <div class="modal-form">
        <label>
          课程名称
          <i>*</i>
        </label>
        <NInput v-model:value="courseModal.form.name" size="small" maxlength="80" />
        <label>
          课时（小时）
          <i>*</i>
        </label>
        <NInputNumber v-model:value="courseModal.form.hours" size="small" :min="0.5" :step="0.5" style="width: 100%" />
        <label>学分</label>
        <NInputNumber v-model:value="courseModal.form.points" size="small" :min="0" :step="0.5" style="width: 100%" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="courseModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitCourse">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 学员新增 / 编辑 -->
    <NModal
      v-model:show="studentModal.show"
      preset="card"
      :title="studentModal.editIndex >= 0 ? '编辑学员' : '新增学员'"
      style="width: 440px"
    >
      <div class="modal-form">
        <label>
          姓名
          <i>*</i>
        </label>
        <NInput v-model:value="studentModal.form.name" size="small" maxlength="30" />
        <label>
          部门
          <i>*</i>
        </label>
        <NInput v-model:value="studentModal.form.dept" size="small" maxlength="60" />
        <label>
          考试成绩（0-100）
          <i>*</i>
        </label>
        <NInputNumber v-model:value="studentModal.form.score" size="small" :min="0" :max="100" style="width: 100%" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="studentModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitStudent">保存</NButton>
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
.d-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.d-label-row label {
  margin: 0;
}
.drawer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.modal-form label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.modal-form label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
}
</style>

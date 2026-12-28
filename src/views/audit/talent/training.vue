<script setup lang="ts">
// 20261225-chenweihua：FE-W22-03 培训管理。
// 培训班次列表（类型 / 状态筛选 + 分页）；详情抽屉含课程安排与学员名单；报名 / 开班 / 结班操作；新建班次弹窗。
// 数据出口：talentCoreApi.training。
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
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { talentCoreApi } from '../api/talent-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import { TRAINING_STATUS_MAP, TRAINING_TYPE_MAP, TRAINING_TYPE_OPTIONS } from '../demo/ext/talent-core';
import type {
  TrainingClass,
  TrainingCourse,
  TrainingStatus,
  TrainingStudent,
  TrainingType
} from '../demo/ext/talent-core';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'TalentTraining' });

const STUDENT_STATUS_MAP = { ENROLLED: '已报名', ATTENDED: '已出勤', ABSENT: '缺勤' } as const;
const STUDENT_STATUS_OPTIONS = [
  { label: '已报名', value: 'ENROLLED' },
  { label: '已出勤', value: 'ATTENDED' },
  { label: '缺勤', value: 'ABSENT' }
];

const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const loading = ref(false);
const err = ref('');
const rows = ref<TrainingClass[]>([]);
const total = ref(0);

const query = reactive({
  type: null as TrainingType | null,
  status: null as TrainingStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const statusOptions = [
  { label: '报名中', value: 'OPEN' },
  { label: '进行中', value: 'RUNNING' },
  { label: '已结束', value: 'FINISHED' },
  { label: '已取消', value: 'CANCELED' }
];

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const sStart = (query.pageNum - 1) * query.pageSize + 1;
  const eEnd = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${sStart}-${eEnd} 条 / 共 ${total.value} 条`;
});

function statusTagType(status: TrainingStatus): 'info' | 'success' | 'default' | 'error' {
  if (status === 'OPEN') return 'info';
  if (status === 'RUNNING') return 'success';
  if (status === 'CANCELED') return 'error';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await talentCoreApi.training.page({
      type: query.type,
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

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.type = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as TrainingClass | null });

async function openDetail(item: TrainingClass): Promise<void> {
  try {
    detail.item = await talentCoreApi.training.get(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 班次操作 ----------------

async function refreshDetail(): Promise<void> {
  if (!detail.item) return;
  try {
    detail.item = await talentCoreApi.training.get(detail.item.id);
  } catch (e) {
    toastError(e);
  }
}

async function register(item: TrainingClass): Promise<void> {
  try {
    await talentCoreApi.training.register(item.id);
    addTrace('班次报名', `${item.code} · ${item.name}`);
    toastOk('已报名该班次（演示内存态，刷新复位）');
    await load();
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

async function start(item: TrainingClass): Promise<void> {
  try {
    await talentCoreApi.training.start(item.id);
    addTrace('班次开班', item.code);
    toastOk('班次已开班');
    await load();
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

async function finish(item: TrainingClass): Promise<void> {
  try {
    await talentCoreApi.training.finish(item.id);
    addTrace('班次结班', item.code);
    toastOk('班次已结班');
    await load();
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

async function cancelClass(item: TrainingClass): Promise<void> {
  try {
    await talentCoreApi.training.cancel(item.id);
    addTrace('取消班次', item.code);
    toastOk('班次已取消');
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function removeClass(item: TrainingClass): Promise<void> {
  try {
    await talentCoreApi.training.remove(item.id);
    addTrace('删除班次', `${item.code} · ${item.name}`);
    toastOk('班次已删除');
    if (detail.item?.id === item.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportClasses(): Promise<void> {
  try {
    const page = await talentCoreApi.training.page({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出班次');
      return;
    }
    downloadCsv(
      `培训班次-${fileStamp()}.csv`,
      ['编号', '班次名称', '类型', '讲师', '开班时间', '报名人数', '名额', '状态', '摘要'],
      page.rows.map(c => [
        c.code,
        c.name,
        TRAINING_TYPE_MAP[c.type],
        c.instructor,
        c.orgDate,
        c.enrolled,
        c.capacity,
        TRAINING_STATUS_MAP[c.status],
        c.summary
      ])
    );
    addTrace('导出培训班次 CSV', `${page.rows.length} 条（按当前筛选全量）`);
    toastOk(`已导出 ${page.rows.length} 个班次（CSV，含 BOM）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新建 / 编辑班次 ----------------

const modal = reactive({
  show: false,
  saving: false,
  id: '',
  form: {
    name: '',
    type: 'PROFESSIONAL' as TrainingType,
    instructor: '',
    orgDate: null as string | null,
    capacity: 30,
    summary: ''
  }
});

function openCreate(): void {
  modal.id = '';
  modal.form = { name: '', type: 'PROFESSIONAL', instructor: '', orgDate: null, capacity: 30, summary: '' };
  modal.show = true;
}

function openEdit(item: TrainingClass): void {
  modal.id = item.id;
  modal.form = {
    name: item.name,
    type: item.type,
    instructor: item.instructor,
    orgDate: item.orgDate,
    capacity: item.capacity,
    summary: item.summary
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写班次名称');
    return;
  }
  if (!modal.form.orgDate) {
    toastError('请选择开班时间');
    return;
  }
  if (!Number.isInteger(Number(modal.form.capacity)) || Number(modal.form.capacity) <= 0) {
    toastError('名额必须为大于 0 的整数');
    return;
  }
  modal.saving = true;
  try {
    const cmd = {
      name: modal.form.name.trim(),
      type: modal.form.type,
      instructor: modal.form.instructor.trim(),
      orgDate: modal.form.orgDate,
      capacity: Number(modal.form.capacity),
      summary: modal.form.summary.trim()
    };
    if (modal.id) {
      await talentCoreApi.training.update(modal.id, cmd);
      addTrace('编辑培训班次', modal.id);
      toastOk('班次已更新');
    } else {
      await talentCoreApi.training.create(cmd);
      addTrace('新建培训班次', cmd.name);
      toastOk('班次已创建（演示内存态，刷新复位）');
    }
    modal.show = false;
    await load();
    await refreshDetail();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 课程安排子表 ----------------

const courseModal = reactive({
  show: false,
  saving: false,
  index: -1,
  form: { time: '', topic: '', teacher: '' }
});

function openCourseCreate(): void {
  courseModal.index = -1;
  courseModal.form = { time: '', topic: '', teacher: '' };
  courseModal.show = true;
}

function openCourseEdit(c: TrainingCourse, index: number): void {
  courseModal.index = index;
  courseModal.form = { time: c.time, topic: c.topic, teacher: c.teacher };
  courseModal.show = true;
}

async function submitCourse(): Promise<void> {
  if (!courseModal.form.time.trim() || !courseModal.form.topic.trim()) {
    toastError('请填写课程时间与主题');
    return;
  }
  if (!detail.item) return;
  courseModal.saving = true;
  try {
    await talentCoreApi.training.courseSave(
      detail.item.id,
      { ...courseModal.form },
      courseModal.index >= 0 ? courseModal.index : undefined
    );
    addTrace(
      courseModal.index >= 0 ? '编辑课程安排' : '新增课程安排',
      `${detail.item.code} · ${courseModal.form.topic}`
    );
    toastOk('课程安排已保存');
    courseModal.show = false;
    await refreshDetail();
  } catch (e) {
    toastError(e);
  } finally {
    courseModal.saving = false;
  }
}

async function removeCourse(index: number): Promise<void> {
  if (!detail.item) return;
  try {
    await talentCoreApi.training.courseRemove(detail.item.id, index);
    addTrace('删除课程安排', detail.item.code);
    toastOk('课程已删除');
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 学员名单子表 ----------------

const studentModal = reactive({
  show: false,
  saving: false,
  index: -1,
  form: { name: '', dept: '', status: 'ENROLLED' as TrainingStudent['status'] }
});

function openStudentCreate(): void {
  studentModal.index = -1;
  studentModal.form = { name: '', dept: '', status: 'ENROLLED' };
  studentModal.show = true;
}

function openStudentEdit(s: TrainingStudent, index: number): void {
  studentModal.index = index;
  studentModal.form = { name: s.name, dept: s.dept, status: s.status };
  studentModal.show = true;
}

async function submitStudent(): Promise<void> {
  if (!studentModal.form.name.trim() || !studentModal.form.dept.trim()) {
    toastError('请填写学员姓名与部门');
    return;
  }
  if (!detail.item) return;
  studentModal.saving = true;
  try {
    await talentCoreApi.training.studentSave(
      detail.item.id,
      { ...studentModal.form },
      studentModal.index >= 0 ? studentModal.index : undefined
    );
    addTrace(studentModal.index >= 0 ? '编辑学员记录' : '登记学员', `${detail.item.code} · ${studentModal.form.name}`);
    toastOk('学员记录已保存，报名人数同步更新');
    studentModal.show = false;
    await load();
    await refreshDetail();
  } catch (e) {
    toastError(e);
  } finally {
    studentModal.saving = false;
  }
}

async function removeStudent(index: number): Promise<void> {
  if (!detail.item) return;
  try {
    await talentCoreApi.training.studentRemove(detail.item.id, index);
    addTrace('移除学员', detail.item.code);
    toastOk('学员已移除，报名人数同步回冲');
    await load();
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

async function changeStudentStatus(index: number, status: TrainingStudent['status']): Promise<void> {
  if (!detail.item) return;
  try {
    await talentCoreApi.training.studentSetStatus(detail.item.id, index, status);
    addTrace(
      '更新出勤状态',
      `${detail.item.code} · ${detail.item.students[index]?.name ?? ''} → ${STUDENT_STATUS_MAP[status]}`
    );
    toastOk('出勤状态已更新');
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (c: TrainingClass) => h('span', { class: 'mono' }, c.code) },
  {
    title: '班次名称',
    key: 'name',
    minWidth: 180,
    render: (c: TrainingClass) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(c) }, () => c.name)
  },
  { title: '类型', key: 'type', width: 110, render: (c: TrainingClass) => TRAINING_TYPE_MAP[c.type] },
  { title: '讲师', key: 'instructor', width: 110 },
  {
    title: '开班时间',
    key: 'orgDate',
    width: 150,
    render: (c: TrainingClass) => h('span', { class: 'mono' }, c.orgDate)
  },
  {
    title: '报名 / 名额',
    key: 'enrolled',
    width: 100,
    render: (c: TrainingClass) => h('span', { class: 'num' }, `${c.enrolled} / ${c.capacity}`)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (c: TrainingClass) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(c.status) }, () => TRAINING_STATUS_MAP[c.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 300,
    render: (c: TrainingClass) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(c) }, () => '详情'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(c), disabled: c.status !== 'OPEN' },
          () => '编辑'
        )
      ];
      if (c.status === 'OPEN') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => register(c) },
            {
              trigger: () =>
                h(
                  NButton,
                  { text: true, type: 'info', size: 'tiny', disabled: c.enrolled >= c.capacity },
                  () => '报名'
                ),
              default: () => `确认报名「${c.name}」？报名后占用名额并记录学员名单。`
            }
          )
        );
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => start(c) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '开班'),
              default: () => `确认将「${c.name}」开班？开班后报名通道关闭，可进行结班操作。`
            }
          )
        );
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => cancelClass(c) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '取消'),
              default: () => `确认取消班次「${c.name}」？取消后不可再报名。`
            }
          )
        );
      }
      if (c.status === 'RUNNING') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => finish(c) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '结班'),
              default: () => `确认结束班次「${c.name}」？`
            }
          )
        );
      }
      btns.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => removeClass(c) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', disabled: c.status === 'RUNNING' }, () => '删除'),
            default: () =>
              c.status === 'RUNNING'
                ? '进行中的班次不可删除，请先结班或取消。'
                : `确认删除班次「${c.name}」？其课程与学员记录将一并删除。`
          }
        )
      );
      return h('div', { class: 'ops' }, btns);
    }
  }
];

type CourseRecord = TrainingClass['courses'][number];
type StudentRecord = TrainingClass['students'][number];

const courseColumns = [
  { title: '时间', key: 'time', width: 150, render: (c: CourseRecord) => h('span', { class: 'mono' }, c.time) },
  { title: '课程主题', key: 'topic' },
  { title: '授课人', key: 'teacher', width: 120 },
  {
    title: '操作',
    key: 'ops',
    width: 110,
    render: (_c: CourseRecord, idx: number) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openCourseEdit(_c, idx) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeCourse(idx) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => '确认删除该课程安排？'
          }
        )
      ])
  }
];

const studentColumns = [
  { title: '姓名', key: 'name', width: 110 },
  { title: '部门', key: 'dept' },
  {
    title: '出勤状态',
    key: 'status',
    width: 130,
    render: (s: StudentRecord, idx: number) =>
      h(NSelect, {
        value: s.status,
        size: 'tiny',
        options: STUDENT_STATUS_OPTIONS,
        style: 'width: 110px',
        onUpdateValue: (v: TrainingStudent['status']) => changeStudentStatus(idx, v)
      })
  },
  {
    title: '操作',
    key: 'ops',
    width: 110,
    render: (s: StudentRecord, idx: number) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openStudentEdit(s, idx) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeStudent(idx) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '移除'),
            default: () => `确认将学员「${s.name}」移出名单？报名人数将回冲。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="培训管理"
    desc="审计人员入职、专业、合规与数字化培训班次的计划安排、报名出勤与开班结班管理（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('talent/training')" page-key="talent/training" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="培训类型"
          clearable
          :options="TRAINING_TYPE_OPTIONS"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="班次状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="班次名称 / 讲师 / 摘要"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportClasses">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建班次</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="load">重试</NButton>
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
          :row-key="(c: TrainingClass) => c.id"
        >
          <template #empty>
            <NEmpty description="暂无培训班次" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新建班次</NButton>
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

    <PanelCard title="操作轨迹（当前会话，演示态刷新复位）" class="trace-panel">
      <NEmpty v-if="!traces.length" description="暂无操作轨迹" size="small" />
      <div v-for="(t, i) in traces" :key="i" class="trace-list">
        <div class="trace-item">
          <span class="trace-at">{{ t.at }}</span>
          <span class="trace-action">{{ t.action }}</span>
          <span class="trace-note">{{ t.note }}</span>
          <span class="trace-op">{{ t.operator }}</span>
        </div>
      </div>
    </PanelCard>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <template #footer>
          <div class="drawer-footer">
            <NButton @click="detail.show = false">关闭</NButton>
            <NButton type="primary" :disabled="detail.item.status !== 'OPEN'" @click="openEdit(detail.item)">
              编辑班次
            </NButton>
            <NPopconfirm v-if="detail.item.status === 'OPEN'" @positive-click="register(detail.item)">
              <template #trigger>
                <NButton type="info" :disabled="detail.item.enrolled >= detail.item.capacity">报名</NButton>
              </template>
              确认报名该班次？
            </NPopconfirm>
            <NPopconfirm v-if="detail.item.status === 'OPEN'" @positive-click="start(detail.item)">
              <template #trigger>
                <NButton type="success">开班</NButton>
              </template>
              确认开班？开班后报名通道关闭。
            </NPopconfirm>
            <NPopconfirm v-if="detail.item.status === 'OPEN'" @positive-click="cancelClass(detail.item)">
              <template #trigger>
                <NButton type="warning">取消班次</NButton>
              </template>
              确认取消该班次？
            </NPopconfirm>
            <NPopconfirm v-if="detail.item.status === 'RUNNING'" @positive-click="finish(detail.item)">
              <template #trigger>
                <NButton type="warning">结班</NButton>
              </template>
              确认结班？
            </NPopconfirm>
            <NPopconfirm @positive-click="removeClass(detail.item)">
              <template #trigger>
                <NButton type="error" :disabled="detail.item.status === 'RUNNING'">删除</NButton>
              </template>
              确认删除该班次及其课程、学员记录？
            </NPopconfirm>
          </div>
        </template>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <span class="mono">{{ detail.item.code }}</span>
            <NTag size="small" :bordered="false">{{ TRAINING_TYPE_MAP[detail.item.type] }}</NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ TRAINING_STATUS_MAP[detail.item.status] }}
            </NTag>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>讲师</label>
            {{ detail.item.instructor }}
          </div>
          <div>
            <label>开班时间</label>
            {{ detail.item.orgDate }}
          </div>
          <div>
            <label>报名 / 名额</label>
            {{ detail.item.enrolled }} / {{ detail.item.capacity }}
          </div>
        </div>

        <div class="d-block">
          <label>班次摘要</label>
          <p class="text">{{ detail.item.summary || '暂无摘要' }}</p>
        </div>

        <div class="d-block">
          <div class="sub-head">
            <label>课程安排（{{ detail.item.courses.length }}）</label>
            <NButton size="tiny" type="primary" @click="openCourseCreate">新增课程</NButton>
          </div>
          <NDataTable
            class="dt inner-dt"
            :columns="courseColumns"
            :data="detail.item.courses"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(c: CourseRecord, i?: number) => `${c.time}-${c.topic}-${i ?? 0}`"
          >
            <template #empty>
              <NEmpty description="暂无课程安排" size="small">
                <template #extra>
                  <NButton size="tiny" type="primary" @click="openCourseCreate">新增课程</NButton>
                </template>
              </NEmpty>
            </template>
          </NDataTable>
        </div>

        <div class="d-block">
          <div class="sub-head">
            <label>学员名单（{{ detail.item.students.length }}）</label>
            <NButton
              size="tiny"
              type="primary"
              :disabled="detail.item.status === 'FINISHED' || detail.item.status === 'CANCELED'"
              @click="openStudentCreate"
            >
              登记学员
            </NButton>
          </div>
          <NDataTable
            class="dt inner-dt"
            :columns="studentColumns"
            :data="detail.item.students"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(s: StudentRecord, i?: number) => `${s.name}-${s.dept}-${i ?? 0}`"
          >
            <template #empty>
              <NEmpty description="暂无学员报名" size="small">
                <template #extra>
                  <NButton size="tiny" type="primary" @click="openStudentCreate">登记学员</NButton>
                </template>
              </NEmpty>
            </template>
          </NDataTable>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建 / 编辑班次弹窗 -->
    <NDrawer v-model:show="modal.show" :width="560" placement="right">
      <NDrawerContent :title="modal.id ? '编辑培训班次' : '新建培训班次'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              班次名称
              <i>*</i>
            </label>
            <NInput
              v-model:value="modal.form.name"
              size="small"
              maxlength="60"
              show-count
              placeholder="请输入班次名称"
            />
          </div>
          <div class="f-row">
            <label>培训类型</label>
            <NSelect v-model:value="modal.form.type" size="small" :options="TRAINING_TYPE_OPTIONS" />
          </div>
          <div class="f-row">
            <label>讲师</label>
            <NInput v-model:value="modal.form.instructor" size="small" placeholder="如：陈静怡 / 外部专家" />
          </div>
          <div class="f-row">
            <label>
              开班时间
              <i>*</i>
            </label>
            <NDatePicker
              v-model:formatted-value="modal.form.orgDate"
              type="datetime"
              size="small"
              value-format="yyyy-MM-dd HH:mm"
              format="yyyy-MM-dd HH:mm"
              placeholder="选择开班日期与时间"
              style="width: 100%"
            />
          </div>
          <div class="f-row">
            <label>名额</label>
            <NInputNumber
              v-model:value="modal.form.capacity"
              size="small"
              :min="1"
              :max="9999"
              :show-button="false"
              style="width: 100%"
            />
          </div>
          <div class="f-row span2">
            <label>班次摘要</label>
            <NInput
              v-model:value="modal.form.summary"
              type="textarea"
              size="small"
              :rows="3"
              maxlength="300"
              show-count
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 课程安排弹窗 -->
    <NModal
      v-model:show="courseModal.show"
      preset="card"
      :title="courseModal.index >= 0 ? '编辑课程' : '新增课程'"
      style="width: 480px"
    >
      <div class="modal-form">
        <div class="f-row">
          <label>时间</label>
          <NInput v-model:value="courseModal.form.time" size="small" placeholder="如：09:00-10:30" />
        </div>
        <div class="f-row">
          <label>主题</label>
          <NInput v-model:value="courseModal.form.topic" size="small" maxlength="80" placeholder="课程主题" />
        </div>
        <div class="f-row">
          <label>授课人</label>
          <NInput v-model:value="courseModal.form.teacher" size="small" placeholder="授课教师 / 专家" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="courseModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="courseModal.saving" @click="submitCourse">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 学员登记弹窗 -->
    <NModal
      v-model:show="studentModal.show"
      preset="card"
      :title="studentModal.index >= 0 ? '编辑学员' : '登记学员'"
      style="width: 480px"
    >
      <div class="modal-form">
        <div class="f-row">
          <label>姓名</label>
          <NInput v-model:value="studentModal.form.name" size="small" maxlength="30" placeholder="学员姓名" />
        </div>
        <div class="f-row">
          <label>部门</label>
          <NInput v-model:value="studentModal.form.dept" size="small" maxlength="50" placeholder="所属部门" />
        </div>
        <div class="f-row">
          <label>出勤状态</label>
          <NSelect v-model:value="studentModal.form.status" size="small" :options="STUDENT_STATUS_OPTIONS" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="studentModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="studentModal.saving" @click="submitStudent">保存</NButton>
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
  padding: 12px 16px 16px;
  min-width: 0;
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
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.link,
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover,
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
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
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.text {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
}
.inner-dt :deep(.n-data-table-td) {
  padding: 8px;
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
.muted {
  font-size: 12px;
  color: var(--pv-muted);
}
.sub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.sub-head label {
  margin-bottom: 0;
}
.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}
.trace-panel {
  margin-top: 12px;
}
.trace-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-item {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.trace-at {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: var(--pv-muted);
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  flex: 1;
  min-width: 120px;
}
.trace-op {
  color: var(--pv-muted);
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
</style>

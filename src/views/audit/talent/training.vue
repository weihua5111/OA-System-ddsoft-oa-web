<script setup lang="ts">
// 20261225-chenweihua：FE-W22-03 培训管理。
// 培训班次列表（类型 / 状态筛选 + 分页）；详情抽屉含课程安排与学员名单；报名 / 开班 / 结班操作；新建班次弹窗。
// 数据出口：talentCoreApi.training。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { talentCoreApi } from '../api/talent-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { TRAINING_STATUS_MAP, TRAINING_TYPE_MAP, TRAINING_TYPE_OPTIONS } from '../demo/ext/talent-core';
import type { TrainingClass, TrainingStatus, TrainingType } from '../demo/ext/talent-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'TalentTraining' });

const STUDENT_STATUS_MAP = { ENROLLED: '已报名', ATTENDED: '已出勤', ABSENT: '缺勤' } as const;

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

async function register(item: TrainingClass): Promise<void> {
  try {
    await talentCoreApi.training.register(item.id);
    toastOk('已报名该班次');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function start(item: TrainingClass): Promise<void> {
  try {
    await talentCoreApi.training.start(item.id);
    toastOk('班次已开班');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function finish(item: TrainingClass): Promise<void> {
  try {
    await talentCoreApi.training.finish(item.id);
    toastOk('班次已结班');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新建班次 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', type: 'PROFESSIONAL' as TrainingType, instructor: '', orgDate: '', capacity: 30, summary: '' }
});

function openCreate(): void {
  modal.form = { name: '', type: 'PROFESSIONAL', instructor: '', orgDate: '', capacity: 30, summary: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写班次名称');
    return;
  }
  if (!modal.form.orgDate.trim()) {
    toastError('请填写开班时间');
    return;
  }
  if (Number.isNaN(Number(modal.form.capacity)) || Number(modal.form.capacity) <= 0) {
    toastError('名额必须为大于 0 的整数');
    return;
  }
  modal.saving = true;
  try {
    await talentCoreApi.training.create(modal.form);
    toastOk('班次已创建');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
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
    width: 210,
    render: (c: TrainingClass) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(c) }, () => '详情')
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
              default: () => `确认报名「${c.name}」？报名后占用名额并记录出勤。`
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
      return h('div', { class: 'ops' }, btns);
    }
  }
];

type CourseRecord = TrainingClass['courses'][number];
type StudentRecord = TrainingClass['students'][number];

const courseColumns = [
  { title: '时间', key: 'time', width: 150, render: (c: CourseRecord) => h('span', { class: 'mono' }, c.time) },
  { title: '课程主题', key: 'topic' },
  { title: '授课人', key: 'teacher', width: 120 }
];

const studentColumns = [
  { title: '姓名', key: 'name', width: 120 },
  { title: '部门', key: 'dept' },
  {
    title: '出勤状态',
    key: 'status',
    width: 110,
    render: (s: StudentRecord) => STUDENT_STATUS_MAP[s.status]
  }
];
</script>

<template>
  <AuditPage title="培训管理" desc="审计人员入职、专业、合规与数字化培训班次的计划安排、报名出勤与开班结班管理">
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
      <NButton size="small" type="primary" @click="openCreate">新建班次</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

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
            <NEmpty description="暂无培训班次" size="small" />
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

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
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
          <label>课程安排</label>
          <NDataTable
            class="dt inner-dt"
            :columns="courseColumns"
            :data="detail.item.courses"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(c: CourseRecord) => `${c.time}-${c.topic}`"
          >
            <template #empty>
              <NEmpty description="暂无课程安排" size="small" />
            </template>
          </NDataTable>
        </div>

        <div class="d-block">
          <label>学员名单</label>
          <NDataTable
            class="dt inner-dt"
            :columns="studentColumns"
            :data="detail.item.students"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(s: StudentRecord) => `${s.name}-${s.dept}`"
          >
            <template #empty>
              <NEmpty description="暂无学员报名" size="small" />
            </template>
          </NDataTable>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建班次弹窗 -->
    <NDrawer v-model:show="modal.show" :width="560" placement="right">
      <NDrawerContent title="新建培训班次" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              班次名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" placeholder="请输入班次名称" />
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
            <NInput v-model:value="modal.form.orgDate" size="small" placeholder="如：2027-01-15 09:00" />
          </div>
          <div class="f-row">
            <label>名额</label>
            <NInput
              :value="inputText(modal.form.capacity)"
              size="small"
              :type="numberInputType"
              min="1"
              @update:value="(v: string) => setInputValue(modal.form, 'capacity', v)"
            />
          </div>
          <div class="f-row span2">
            <label>班次摘要</label>
            <NInput v-model:value="modal.form.summary" type="textarea" size="small" :rows="3" />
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
.inner-dt :deep(.n-data-table-th) {
  padding: 8px;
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
</style>

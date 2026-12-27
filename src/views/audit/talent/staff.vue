<script setup lang="ts">
// 20261225-chenweihua：FE-W22-01 审计人才档案。
// 顶部统计卡（总人数 / 高级职称 / 专业覆盖 / 年度培训学时）；职称 / 专业方向 / 培养状态 + 关键词筛选；
// 分页列表；详情抽屉（成长轨迹、证书、培训记录）；新增档案弹窗。数据出口：talentCoreApi.staff。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { talentCoreApi } from '../api/talent-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  PERF_GRADE_MAP,
  STAFF_TITLE_MAP,
  STAFF_TITLE_OPTIONS,
  TRAIN_STATUS_MAP,
  TRAIN_STATUS_OPTIONS
} from '../demo/ext/talent-core';
import type { AuditStaff, StaffTitle, TrainStatus } from '../demo/ext/talent-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'TalentStaff' });

const loading = ref(false);
const err = ref('');
const rows = ref<AuditStaff[]>([]);
const total = ref(0);
const majors = ref<string[]>([]);
const stats = reactive({ total: 0, senior: 0, majorCount: 0, trainHours: 0 });

const query = reactive({
  title: null as StaffTitle | null,
  major: null as string | null,
  trainStatus: null as TrainStatus | null,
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

const majorOptions = computed(() => majors.value.map(m => ({ label: m, value: m })));

function trainStatusTagType(status: TrainStatus): 'success' | 'info' | 'warning' | 'error' {
  if (status === 'BACKBONE') return 'success';
  if (status === 'EXPERT') return 'warning';
  if (status === 'TO_IMPROVE') return 'error';
  return 'info';
}

function perfTagType(grade: string): 'success' | 'default' | 'warning' {
  if (grade === 'A') return 'success';
  if (grade === 'C') return 'warning';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, s] = await Promise.all([
      talentCoreApi.staff.page({
        title: query.title,
        major: query.major,
        trainStatus: query.trainStatus,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      talentCoreApi.staff.stats()
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    stats.total = s.total;
    stats.senior = s.senior;
    stats.majorCount = s.majorCount;
    stats.trainHours = s.trainHours;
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

async function loadMajors(): Promise<void> {
  try {
    majors.value = await talentCoreApi.staff.majors();
  } catch {
    majors.value = [];
  }
}

onMounted(async () => {
  await loadMajors();
  await load();
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.title = null;
  query.major = null;
  query.trainStatus = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as AuditStaff | null });

async function openDetail(item: AuditStaff): Promise<void> {
  try {
    detail.item = await talentCoreApi.staff.get(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增档案 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', dept: '', position: '', title: 'ASSISTANT' as StaffTitle, major: '', trainHours: 0 }
});

function openCreate(): void {
  modal.form = { name: '', dept: '', position: '', title: 'ASSISTANT', major: '', trainHours: 0 };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写姓名');
    return;
  }
  if (!modal.form.dept.trim()) {
    toastError('请填写部门');
    return;
  }
  const hours = Number(modal.form.trainHours);
  if (Number.isNaN(hours) || hours < 0) {
    toastError('年度培训学时必须为不小于 0 的数字');
    return;
  }
  modal.saving = true;
  try {
    await talentCoreApi.staff.create(modal.form);
    toastOk('档案已创建');
    modal.show = false;
    await Promise.all([loadMajors(), load()]);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (s: AuditStaff) => h('span', { class: 'mono' }, s.code) },
  {
    title: '姓名',
    key: 'name',
    width: 100,
    render: (s: AuditStaff) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(s) }, () => s.name)
  },
  { title: '部门', key: 'dept', width: 130 },
  { title: '岗位', key: 'position', width: 120 },
  { title: '职称', key: 'title', width: 110, render: (s: AuditStaff) => STAFF_TITLE_MAP[s.title] },
  { title: '专业方向', key: 'major', minWidth: 130 },
  {
    title: '绩效',
    key: 'perfGrade',
    width: 90,
    render: (s: AuditStaff) =>
      h(NTag, { size: 'tiny', bordered: false, type: perfTagType(s.perfGrade) }, () => PERF_GRADE_MAP[s.perfGrade])
  },
  {
    title: '培养状态',
    key: 'trainStatus',
    width: 110,
    render: (s: AuditStaff) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: trainStatusTagType(s.trainStatus) },
        () => TRAIN_STATUS_MAP[s.trainStatus]
      )
  },
  {
    title: '培训学时',
    key: 'trainHours',
    width: 90,
    render: (s: AuditStaff) => h('span', { class: 'num' }, String(s.trainHours))
  },
  {
    title: '操作',
    key: 'ops',
    width: 100,
    render: (s: AuditStaff) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(s) }, () => '详情')
      ])
  }
];

type TrainingRecord = AuditStaff['training'][number];

const trainingColumns = [
  { title: '日期', key: 'date', width: 120, render: (t: TrainingRecord) => h('span', { class: 'mono' }, t.date) },
  { title: '课程', key: 'course' },
  {
    title: '学时',
    key: 'hours',
    width: 80,
    align: 'right' as const,
    render: (t: TrainingRecord) => h('span', { class: 'num' }, String(t.hours))
  }
];
</script>

<template>
  <AuditPage title="审计人才档案" desc="审计条线人员职称、专业方向、绩效等级与培养状态，以及成长轨迹、证书与培训记录">
    <PageAiAdvice page-key="talent/staff" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.title"
          size="small"
          placeholder="职称"
          clearable
          :options="STAFF_TITLE_OPTIONS"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.major"
          size="small"
          placeholder="专业方向"
          clearable
          :options="majorOptions"
          style="width: 170px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.trainStatus"
          size="small"
          placeholder="培养状态"
          clearable
          :options="TRAIN_STATUS_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="姓名 / 编号 / 岗位 / 部门"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增档案</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">人才总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.senior }}</span>
        <span class="stat-label">高级职称</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.majorCount }}</span>
        <span class="stat-label">专业方向覆盖</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.trainHours }}</span>
        <span class="stat-label">年度培训学时</span>
      </div>
    </div>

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
          :row-key="(s: AuditStaff) => s.id"
        >
          <template #empty>
            <NEmpty description="暂无人才档案" size="small" />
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
            <NTag size="small" :bordered="false">{{ STAFF_TITLE_MAP[detail.item.title] }}</NTag>
            <NTag size="small" :bordered="false" :type="trainStatusTagType(detail.item.trainStatus)">
              {{ TRAIN_STATUS_MAP[detail.item.trainStatus] }}
            </NTag>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>部门</label>
            {{ detail.item.dept }}
          </div>
          <div>
            <label>岗位</label>
            {{ detail.item.position }}
          </div>
          <div>
            <label>专业方向</label>
            {{ detail.item.major }}
          </div>
          <div>
            <label>从业年限</label>
            {{ detail.item.years }} 年
          </div>
          <div>
            <label>绩效等级</label>
            {{ PERF_GRADE_MAP[detail.item.perfGrade] }}
          </div>
          <div>
            <label>年度学时</label>
            {{ detail.item.trainHours }} 学时
          </div>
        </div>

        <div class="d-block">
          <label>成长轨迹</label>
          <div class="timeline">
            <div v-for="(c, i) in detail.item.career" :key="i" class="tl-row">
              <span class="tl-date">{{ c.date }}</span>
              <span class="tl-event">{{ c.event }}</span>
            </div>
            <div v-if="!detail.item.career.length"><NEmpty description="暂无成长轨迹记录" size="small" /></div>
          </div>
        </div>

        <div class="d-block">
          <label>职业证书</label>
          <div v-if="detail.item.certs.length" class="cert-list">
            <div v-for="(cert, i) in detail.item.certs" :key="i" class="cert-row">
              <div class="cert-name">{{ cert.name }}</div>
              <div class="cert-sub">{{ cert.issuer }} · 取得 {{ cert.issuedAt }} · {{ cert.validUntil }}</div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无登记证书" size="small" /></div>
        </div>

        <div class="d-block">
          <label>培训记录</label>
          <NDataTable
            class="dt inner-dt"
            :columns="trainingColumns"
            :data="detail.item.training"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(t: TrainingRecord) => `${t.date}-${t.course}`"
          >
            <template #empty>
              <NEmpty description="暂无培训记录" size="small" />
            </template>
          </NDataTable>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增档案弹窗 -->
    <NDrawer v-model:show="modal.show" :width="560" placement="right">
      <NDrawerContent title="新增人才档案" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>
              姓名
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" placeholder="请输入姓名" />
          </div>
          <div class="f-row">
            <label>
              部门
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.dept" size="small" placeholder="如：审计一部" />
          </div>
          <div class="f-row">
            <label>岗位</label>
            <NInput v-model:value="modal.form.position" size="small" placeholder="如：审计专员" />
          </div>
          <div class="f-row">
            <label>职称</label>
            <NSelect v-model:value="modal.form.title" size="small" :options="STAFF_TITLE_OPTIONS" />
          </div>
          <div class="f-row">
            <label>专业方向</label>
            <NInput v-model:value="modal.form.major" size="small" placeholder="如：财务审计" />
          </div>
          <div class="f-row">
            <label>年度学时</label>
            <NInput
              :value="inputText(modal.form.trainHours)"
              size="small"
              :type="numberInputType"
              min="0"
              @update:value="(v: string) => setInputValue(modal.form, 'trainHours', v)"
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
  </AuditPage>
</template>

<style scoped>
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
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tl-row {
  display: flex;
  gap: 10px;
  align-items: baseline;
}
.tl-date {
  flex: 0 0 100px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.tl-event {
  color: var(--pv-text);
}
.cert-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cert-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.cert-name {
  color: var(--pv-text);
  font-size: 12px;
}
.cert-sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.inner-dt :deep(.n-data-table-th) {
  padding: 8px;
}
.inner-dt :deep(.n-data-table-td) {
  padding: 8px;
}
.muted {
  font-size: 12px;
  color: var(--pv-muted);
}
</style>

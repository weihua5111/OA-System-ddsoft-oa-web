<script setup lang="ts">
// 20261226：需求追溯 FE-W04-05（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-H09 审计访谈记录。
// 访谈编号 / 主题 / 所属项目 / 被访谈人职务单位 / 访谈人 / 日期 / 方式 / 时长 / 要点 / 确认状态；
// 新建访谈、编辑要点、登记被访谈人确认 / 异议、详情抽屉（要点列表与确认记录）、筛选分页。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import GapBConfirmButton from '../components/gap/gapB-ConfirmButton.vue';
import { gapBToast } from '../components/gap/gapB-kit';
import { workpaperApi } from '../api/workpaper-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { INTERVIEW_CONFIRM_MAP, INTERVIEW_CONFIRM_OPTIONS, INTERVIEW_METHOD_MAP } from '../demo/ext/workpaper-ext';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { Interview, InterviewMethod } from '../demo/ext/workpaper-ext';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditInterviewList' });

function todayText(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// 访谈日期由后端/演示存储在保存时自动记为当天，表单仅展示真实今天
const TODAY = todayText();

const loading = ref(false);
const err = ref('');
const rows = ref<Interview[]>([]);
const total = ref(0);

// B 批：访谈记录内存态删除（刷新复位，不调后端）
function gapBDeleteInterview(i: Interview): void {
  const idx = rows.value.findIndex(r => r.id === i.id);
  if (idx >= 0) rows.value.splice(idx, 1);
  total.value = Math.max(0, total.value - 1);
  gapBToast('删除访谈记录', '仅作用于当前页面内存态，刷新复位');
}

const query = reactive({
  method: null as string | null,
  confirmStatus: null as string | null,
  projectId: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const methodOptions = Object.entries(INTERVIEW_METHOD_MAP).map(([value, label]) => ({ label, value }));
const projectOptions = computed(() => {
  const map = new Map<string, string>();
  rows.value.forEach(i => map.set(i.projectId, i.projectName));
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

const stats = reactive({ total: 0, pending: 0, confirmed: 0, objected: 0 });

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await workpaperApi.interview.page({
      ...query,
      // API 查询类型 projectId 仅声明 string | undefined；运行时保留 null 原值，仅做类型收口
      projectId: query.projectId as string | undefined
    });
    rows.value = page.rows;
    total.value = page.total;
    const all = await workpaperApi.interview.page({ pageNum: 1, pageSize: 500 });
    stats.total = all.total;
    stats.pending = all.rows.filter(i => i.confirmStatus === 'PENDING').length;
    stats.confirmed = all.rows.filter(i => i.confirmStatus === 'CONFIRMED').length;
    stats.objected = all.rows.filter(i => i.confirmStatus === 'OBJECTED').length;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function exportCsv(): Promise<void> {
  try {
    const page = await workpaperApi.interview.page({
      ...query,
      projectId: query.projectId as string | undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选下没有可导出的访谈记录');
      return;
    }
    downloadCsv(
      '审计访谈记录导出.csv',
      [
        '访谈编号',
        '主题',
        '所属项目',
        '被访谈人',
        '职务',
        '单位',
        '访谈人',
        '访谈日期',
        '方式',
        '时长(分钟)',
        '访谈要点',
        '确认状态',
        '确认意见'
      ],
      page.rows.map(i => [
        i.code,
        i.topic,
        i.projectName,
        i.interviewee,
        i.title,
        i.unit,
        i.interviewer,
        i.date,
        INTERVIEW_METHOD_MAP[i.method],
        i.durationMin,
        (i.points || []).join('；'),
        INTERVIEW_CONFIRM_MAP[i.confirmStatus],
        i.confirmNote
      ])
    );
    toastOk(`已导出 ${page.rows.length} 条访谈记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败，请稍后重试');
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.method = null;
  query.confirmStatus = null;
  query.projectId = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 新建访谈 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    topic: '',
    projectId: '',
    interviewee: '',
    title: '',
    unit: '',
    interviewer: '',
    method: 'ONSITE' as InterviewMethod,
    durationMin: 30,
    pointsText: ''
  }
});

function openCreate(): void {
  modal.form = {
    topic: '',
    projectId: projectOptions.value[0]?.value || '',
    interviewee: '',
    title: '',
    unit: '',
    interviewer: '',
    method: 'ONSITE',
    durationMin: 30,
    pointsText: ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.topic.trim()) {
    toastError('请填写访谈主题');
    return;
  }
  if (!modal.form.projectId) {
    toastError('请选择所属项目');
    return;
  }
  if (!modal.form.interviewee.trim()) {
    toastError('请填写被访谈人');
    return;
  }
  if (!modal.form.unit.trim()) {
    toastError('请填写被访谈人所在单位');
    return;
  }
  if (!modal.form.interviewer.trim()) {
    toastError('请填写访谈人');
    return;
  }
  if (!modal.form.durationMin || modal.form.durationMin <= 0) {
    toastError('请填写正确的访谈时长（分钟）');
    return;
  }
  modal.saving = true;
  try {
    await workpaperApi.interview.create({
      topic: modal.form.topic,
      projectId: modal.form.projectId,
      interviewee: modal.form.interviewee,
      title: modal.form.title,
      unit: modal.form.unit,
      interviewer: modal.form.interviewer,
      method: modal.form.method,
      durationMin: modal.form.durationMin,
      points: modal.form.pointsText
        .split(/[\n,，、]/)
        .map(s => s.trim())
        .filter(Boolean)
    });
    toastOk('访谈记录已创建');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 详情 / 编辑要点 ----------------

const detail = reactive({ show: false, item: null as Interview | null });

async function openDetail(i: Interview): Promise<void> {
  try {
    detail.item = await workpaperApi.interview.get(i.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

const editModal = reactive({ show: false, saving: false, id: '', topic: '', pointsText: '' });

function openEdit(i: Interview): void {
  editModal.id = i.id;
  editModal.topic = i.topic;
  editModal.pointsText = i.points.join('\n');
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  if (!editModal.topic.trim()) {
    toastError('请填写访谈主题');
    return;
  }
  const points = editModal.pointsText
    .split(/[\n,，、]/)
    .map(s => s.trim())
    .filter(Boolean);
  editModal.saving = true;
  try {
    await workpaperApi.interview.updatePoints(editModal.id, points, editModal.topic.trim());
    toastOk('访谈要点已更新并留痕');
    editModal.show = false;
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

// ---------------- 确认 / 异议 ----------------

const confirmModal = reactive({
  show: false,
  saving: false,
  id: '',
  mode: 'confirm' as 'confirm' | 'object',
  note: ''
});

function openConfirm(i: Interview, mode: 'confirm' | 'object'): void {
  confirmModal.id = i.id;
  confirmModal.mode = mode;
  confirmModal.note = '';
  confirmModal.show = true;
}

async function submitConfirm(): Promise<void> {
  if (confirmModal.mode === 'object' && !confirmModal.note.trim()) {
    toastError('请填写异议说明');
    return;
  }
  confirmModal.saving = true;
  try {
    if (confirmModal.mode === 'confirm') {
      await workpaperApi.interview.confirm(confirmModal.id, confirmModal.note.trim());
      toastOk('已登记被访谈人确认，确认记录已留痕');
    } else {
      await workpaperApi.interview.object(confirmModal.id, confirmModal.note.trim());
      toastOk('已登记异议，异议说明已留痕');
    }
    confirmModal.show = false;
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    confirmModal.saving = false;
  }
}

function statusTagType(s: Interview['confirmStatus']): 'default' | 'success' | 'warning' | 'info' {
  if (s === 'CONFIRMED') return 'success';
  if (s === 'OBJECTED') return 'warning';
  if (s === 'ARCHIVED') return 'info';
  return 'default';
}

const columns = [
  { title: '访谈编号', key: 'code', width: 100, render: (i: Interview) => h('span', { class: 'mono' }, i.code) },
  {
    title: '访谈主题',
    key: 'topic',
    minWidth: 180,
    render: (i: Interview) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(i) }, () => i.topic)
  },
  {
    title: '被访谈人 / 单位',
    key: 'interviewee',
    minWidth: 150,
    render: (i: Interview) => h('div', [i.interviewee, h('div', { class: 'sub' }, `${i.title} · ${i.unit}`)])
  },
  { title: '访谈人', key: 'interviewer', width: 90 },
  { title: '访谈日期', key: 'date', width: 100, render: (i: Interview) => h('span', { class: 'mono' }, i.date) },
  { title: '方式', key: 'method', width: 80, render: (i: Interview) => INTERVIEW_METHOD_MAP[i.method] },
  {
    title: '时长(分)',
    key: 'durationMin',
    width: 70,
    render: (i: Interview) => h('span', { class: 'num' }, i.durationMin)
  },
  {
    title: '确认状态',
    key: 'confirmStatus',
    width: 110,
    render: (i: Interview) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: statusTagType(i.confirmStatus) },
        () => INTERVIEW_CONFIRM_MAP[i.confirmStatus]
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 252,
    render: (i: Interview) =>
      h('div', { class: 'gapb-ops-cell' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(i) }, () => '详情'),
        i.confirmStatus !== 'ARCHIVED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(i) }, () => '编辑要点')
          : null,
        i.confirmStatus === 'PENDING' || i.confirmStatus === 'OBJECTED'
          ? h(
              NButton,
              { text: true, type: 'success', size: 'tiny', onClick: () => openConfirm(i, 'confirm') },
              () => '确认'
            )
          : null,
        i.confirmStatus === 'PENDING' || i.confirmStatus === 'OBJECTED'
          ? h(
              NButton,
              { text: true, type: 'warning', size: 'tiny', onClick: () => openConfirm(i, 'object') },
              () => '异议'
            )
          : null,
        h(GapBConfirmButton, {
          text: '删除',
          type: 'error',
          size: 'tiny',
          title: `确认删除访谈记录「${i.topic ?? i.id}」？仅删除前端内存态，刷新后恢复。`,
          onConfirm: () => gapBDeleteInterview(i)
        })
      ])
  }
];
</script>

<template>
  <AuditPage title="审计访谈与会议记录" desc="访谈主题、被访谈人、访谈要点与确认状态留痕">
    <AiAdvice :advice="c04Advice('interview/list')" page-key="interview/list" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.method"
          size="small"
          placeholder="访谈方式"
          clearable
          :options="methodOptions"
          style="width: 110px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.confirmStatus"
          size="small"
          placeholder="确认状态"
          clearable
          :options="INTERVIEW_CONFIRM_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.projectId"
          size="small"
          placeholder="所属项目"
          clearable
          :options="projectOptions"
          style="width: 240px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 主题 / 被访谈人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!total" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建访谈</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">访谈记录总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.pending }}</span>
        <span class="stat-label">待确认</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.confirmed }}</span>
        <span class="stat-label">已确认</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.objected }}</span>
        <span class="stat-label">有异议</span>
      </div>
    </div>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <PanelCard title="访谈清单" :extra="`共 ${total} 条`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(i: Interview) => i.id"
        >
          <template #empty>
            <NEmpty description="暂无访谈记录" size="small" />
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
    </PanelCard>

    <!-- 新建访谈 -->
    <NDrawer v-model:show="modal.show" :width="620" placement="right">
      <NDrawerContent title="新建访谈记录" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              访谈主题
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.topic" size="small" />
          </div>
          <div class="f-row">
            <label>
              所属项目
              <i>*</i>
            </label>
            <NSelect
              v-model:value="modal.form.projectId"
              size="small"
              :options="projectOptions"
              placeholder="请选择项目"
            />
          </div>
          <div class="f-row">
            <label>访谈方式</label>
            <NSelect v-model:value="modal.form.method" size="small" :options="methodOptions" />
          </div>
          <div class="f-row">
            <label>访谈日期</label>
            <input class="date-native" type="date" :value="TODAY" disabled />
          </div>
          <div class="f-row">
            <label>
              被访谈人
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.interviewee" size="small" />
          </div>
          <div class="f-row">
            <label>职务</label>
            <NInput v-model:value="modal.form.title" size="small" placeholder="如：财务经理" />
          </div>
          <div class="f-row">
            <label>
              所在单位
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.unit" size="small" />
          </div>
          <div class="f-row">
            <label>
              访谈人
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.interviewer" size="small" />
          </div>
          <div class="f-row">
            <label>
              时长(分钟)
              <i>*</i>
            </label>
            <NInputNumber
              v-model:value="modal.form.durationMin"
              size="small"
              :min="1"
              :max="600"
              :show-button="false"
              style="width: 100%"
            />
          </div>
          <div class="f-row span2">
            <label>访谈要点</label>
            <NInput
              v-model:value="modal.form.pointsText"
              type="textarea"
              :rows="4"
              placeholder="每行一条要点，或以逗号分隔"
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

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.topic }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.confirmStatus)">
              {{ INTERVIEW_CONFIRM_MAP[detail.item.confirmStatus] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
            <span>{{ INTERVIEW_METHOD_MAP[detail.item.method] }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>被访谈人</label>
            {{ detail.item.interviewee }}
          </div>
          <div>
            <label>职务</label>
            {{ detail.item.title }}
          </div>
          <div>
            <label>所在单位</label>
            {{ detail.item.unit }}
          </div>
          <div>
            <label>访谈人</label>
            {{ detail.item.interviewer }}
          </div>
          <div>
            <label>访谈日期</label>
            {{ detail.item.date }}
          </div>
          <div>
            <label>时长</label>
            {{ detail.item.durationMin }} 分钟
          </div>
        </div>
        <div class="d-block">
          <label>访谈要点</label>
          <ul class="point-list">
            <li v-for="(p, k) in detail.item.points" :key="k">{{ p }}</li>
            <li v-if="!detail.item.points.length" class="list-empty">
              <NEmpty description="暂无访谈要点" size="small" />
            </li>
          </ul>
        </div>
        <div class="d-block">
          <label>确认记录</label>
          <div class="timeline">
            <div v-for="r in detail.item.records" :key="r.id" class="tl-item">
              <div class="tl-head">
                <span class="tl-action">{{ r.actor }}</span>
                <span class="tl-time">{{ r.time }}</span>
              </div>
              <div class="tl-opinion">{{ r.note }}</div>
            </div>
            <div v-if="!detail.item.records.length" class="tl-empty">
              <NEmpty description="暂无确认记录" size="small" />
            </div>
          </div>
          <p v-if="detail.item.confirmNote" class="confirm-note">{{ detail.item.confirmNote }}</p>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="openEdit(detail.item)">编辑要点</NButton>
            <template v-if="detail.item.confirmStatus === 'PENDING'">
              <NButton size="small" type="warning" @click="openConfirm(detail.item, 'object')">登记异议</NButton>
              <NButton size="small" type="success" @click="openConfirm(detail.item, 'confirm')">登记确认</NButton>
            </template>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 编辑要点 -->
    <NDrawer v-model:show="editModal.show" :width="560" placement="right">
      <NDrawerContent title="编辑访谈要点" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>访谈主题</label>
            <NInput v-model:value="editModal.topic" size="small" />
          </div>
          <div class="f-row span2">
            <label>访谈要点</label>
            <NInput v-model:value="editModal.pointsText" type="textarea" :rows="5" placeholder="每行一条要点" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="editModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 确认 / 异议 -->
    <NDrawer v-model:show="confirmModal.show" :width="520" placement="right">
      <NDrawerContent :title="confirmModal.mode === 'confirm' ? '被访谈人确认' : '登记异议'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              {{ confirmModal.mode === 'object' ? '异议说明' : '确认说明' }}
              <i v-if="confirmModal.mode === 'object'">*</i>
            </label>
            <NInput v-model:value="confirmModal.note" type="textarea" :rows="4" placeholder="纪要确认意见或异议内容" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="confirmModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="confirmModal.saving" @click="submitConfirm">提交</NButton>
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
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
.dt :deep(.sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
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
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.list-empty {
  list-style: none;
  display: flex;
  justify-content: center;
  padding: 8px 0;
}
.tl-empty {
  display: flex;
  justify-content: center;
  padding: 8px 0;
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
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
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
.date-native {
  width: 100%;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 12px;
  box-sizing: border-box;
}
.date-native:disabled {
  opacity: 0.7;
  cursor: not-allowed;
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
.point-list {
  margin: 0;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: var(--pv-text);
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.tl-item {
  padding-left: 12px;
  border-left: 1px solid var(--pv-border-soft);
}
.tl-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.tl-action {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.tl-time {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.tl-opinion {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.confirm-note {
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.gapb-ops-cell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>

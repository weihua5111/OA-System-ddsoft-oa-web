<script setup lang="ts">
// 20261225-chenweihua：FE-H05 底稿质量复核（QA）。
// 复核任务 / 底稿编号 / 复核类型 / 复核人 / 复核要点清单 / 得分 / 结论 / 日期 / 状态；
// 发起复核（打分 + 结论 + 意见）、通过 / 退回、筛选分页、详情抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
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
import { workpaperApi } from '../api/workpaper-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  QA_CONCLUSION_MAP,
  QA_CONCLUSION_OPTIONS,
  QA_STATUS_MAP,
  QA_STATUS_OPTIONS,
  QA_TYPE_MAP,
  QA_TYPE_OPTIONS
} from '../demo/ext/workpaper-ext';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { QaConclusion, QaReviewType, QaTask } from '../demo/ext/workpaper-ext';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditWorkpaperQa' });

const loading = ref(false);
const err = ref('');
const rows = ref<Array<QaTask & { workpaperName: string }>>([]);
const total = ref(0);

const query = reactive({
  reviewType: null as string | null,
  status: null as string | null,
  conclusion: null as string | null,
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

const stats = reactive({ total: 0, pending: 0, reviewing: 0, done: 0 });

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await workpaperApi.qa.page({ ...query });
    rows.value = page.rows as Array<QaTask & { workpaperName: string }>;
    total.value = page.total;
    const all = await workpaperApi.qa.page({ pageNum: 1, pageSize: 500 });
    stats.total = all.total;
    stats.pending = all.rows.filter(t => t.status === 'PENDING').length;
    stats.reviewing = all.rows.filter(t => t.status === 'REVIEWING').length;
    stats.done = all.rows.filter(t => t.status === 'DONE').length;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 发起 QA 复核 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  wpOptions: [] as Array<{ label: string; value: string }>,
  form: { workpaperId: '', reviewType: 'PM' as QaReviewType, reviewer: '' }
});

async function openCreate(): Promise<void> {
  createModal.form = { workpaperId: '', reviewType: 'PM', reviewer: '' };
  createModal.show = true;
  try {
    const page = await workpaperApi.workpaper.page({ pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    createModal.wpOptions = (page.rows || []).map(w => ({
      label: `${w.code} · ${w.name}`,
      value: w.id
    }));
  } catch (e) {
    toastError(e, '底稿列表加载失败');
  }
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.workpaperId) {
    toastError('请选择待复核底稿');
    return;
  }
  if (!createModal.form.reviewer.trim()) {
    toastError('请填写复核人');
    return;
  }
  createModal.saving = true;
  try {
    await workpaperApi.qa.create({ ...createModal.form, reviewer: createModal.form.reviewer.trim() });
    toastOk('QA 复核任务已发起');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 待处理任务编辑 / 删除 ----------------

const editModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { reviewType: 'PM' as QaReviewType, reviewer: '' }
});

function openEdit(t: QaTask): void {
  editModal.id = t.id;
  editModal.form = { reviewType: t.reviewType, reviewer: t.reviewer };
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  if (!editModal.form.reviewer.trim()) {
    toastError('请填写复核人');
    return;
  }
  editModal.saving = true;
  try {
    await workpaperApi.qa.update(editModal.id, {
      reviewType: editModal.form.reviewType,
      reviewer: editModal.form.reviewer.trim()
    });
    toastOk('QA 任务已更新');
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

async function removeQa(t: QaTask): Promise<void> {
  try {
    await workpaperApi.qa.remove(t.id);
    toastOk('待处理 QA 任务已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  if (!rows.value.length) {
    toastError('当前没有可导出的复核任务');
    return;
  }
  downloadCsv(
    '底稿QA复核导出.csv',
    ['任务编号', '底稿编号', '底稿名称', '复核类型', '复核人', '得分', '结论', '状态', '复核日期', '复核意见'],
    rows.value.map(t => [
      t.id,
      t.workpaperCode,
      t.workpaperName,
      QA_TYPE_MAP[t.reviewType],
      t.reviewer,
      t.score ?? '',
      QA_CONCLUSION_MAP[t.conclusion],
      QA_STATUS_MAP[t.status],
      t.reviewDate,
      t.opinion
    ])
  );
  toastOk(`已导出 ${rows.value.length} 条 QA 任务（CSV）`);
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.reviewType = null;
  query.status = null;
  query.conclusion = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as QaTask | null });

async function openDetail(t: QaTask): Promise<void> {
  try {
    detail.item = await workpaperApi.qa.get(t.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 打分 / 提交复核 ----------------

const modal = reactive({
  show: false,
  saving: false,
  id: '',
  score: 80,
  conclusion: 'PASS' as QaConclusion,
  opinion: '',
  points: [] as QaTask['points']
});

function openScore(t: QaTask): void {
  modal.id = t.id;
  modal.score = t.score ?? 80;
  modal.conclusion = t.conclusion;
  modal.opinion = t.opinion;
  modal.points = t.points.map(p => ({ ...p }));
  modal.show = true;
}

async function submitScore(): Promise<void> {
  const score = Number(modal.score);
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    toastError('复核得分须为 0-100 的数字');
    return;
  }
  if (!modal.opinion.trim()) {
    toastError('请填写复核意见');
    return;
  }
  modal.saving = true;
  try {
    await workpaperApi.qa.submit(modal.id, {
      score,
      conclusion: modal.conclusion,
      opinion: modal.opinion.trim(),
      points: modal.points
    });
    toastOk('复核结果已提交');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 通过 / 退回（复核中任务） ----------------

const opinionModal = reactive({
  show: false,
  saving: false,
  id: '',
  mode: 'approve' as 'approve' | 'reject',
  opinion: ''
});

function openOpinion(t: QaTask, mode: 'approve' | 'reject'): void {
  opinionModal.id = t.id;
  opinionModal.mode = mode;
  opinionModal.opinion = '';
  opinionModal.show = true;
}

async function submitOpinion(): Promise<void> {
  if (!opinionModal.opinion.trim()) {
    toastError('请填写处理意见');
    return;
  }
  opinionModal.saving = true;
  try {
    if (opinionModal.mode === 'approve') {
      await workpaperApi.qa.approve(opinionModal.id, opinionModal.opinion.trim());
      toastOk('已通过复核，意见已留痕');
    } else {
      await workpaperApi.qa.reject(opinionModal.id, opinionModal.opinion.trim());
      toastOk('已退回，退回意见已留痕');
    }
    opinionModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    opinionModal.saving = false;
  }
}

function conclusionTagType(c: QaConclusion): 'success' | 'warning' | 'error' {
  if (c === 'PASS') return 'success';
  if (c === 'MODIFY') return 'warning';
  return 'error';
}

function statusTagType(s: QaTask['status']): 'default' | 'info' | 'success' {
  if (s === 'DONE') return 'success';
  if (s === 'REVIEWING') return 'info';
  return 'default';
}

type QaRow = QaTask & { workpaperName: string };

const columns = [
  { title: '任务编号', key: 'id', width: 110, render: (r: QaRow) => h('span', { class: 'mono' }, r.id) },
  {
    title: '底稿编号 / 名称',
    key: 'workpaperCode',
    minWidth: 200,
    render: (r: QaRow) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.workpaperCode),
        h('div', { class: 'sub' }, r.workpaperName)
      ])
  },
  { title: '复核类型', key: 'reviewType', width: 120, render: (r: QaRow) => QA_TYPE_MAP[r.reviewType] },
  { title: '复核人', key: 'reviewer', width: 90 },
  {
    title: '得分',
    key: 'score',
    width: 70,
    render: (r: QaRow) => h('span', { class: 'num' }, r.score ?? '-')
  },
  {
    title: '结论',
    key: 'conclusion',
    width: 90,
    render: (r: QaRow) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: conclusionTagType(r.conclusion) },
        () => QA_CONCLUSION_MAP[r.conclusion]
      )
  },
  {
    title: '复核日期',
    key: 'reviewDate',
    width: 110,
    render: (r: QaRow) => h('span', { class: 'mono' }, r.reviewDate || '-')
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: QaRow) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => QA_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 280,
    render: (r: QaRow) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ];
      if (r.status === 'PENDING') {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
          h(
            NPopconfirm,
            { onPositiveClick: () => removeQa(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
              default: () => `确认删除待处理 QA 任务「${r.id}」？已复核任务保留检查轨迹，不可删除。`
            }
          )
        );
      }
      if (r.status !== 'DONE') {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openScore(r) }, () => '打分提交')
        );
      }
      if (r.status === 'REVIEWING') {
        btns.push(
          h(
            NButton,
            { text: true, type: 'success', size: 'tiny', onClick: () => openOpinion(r, 'approve') },
            () => '通过'
          ),
          h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => openOpinion(r, 'reject') }, () => '退回')
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];
</script>

<template>
  <AuditPage title="底稿质量复核" desc="多级复核任务：复核要点、打分、结论与退回意见留痕">
    <AiAdvice :advice="c04Advice('workpaper/qa')" page-key="workpaper/qa" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.reviewType"
          size="small"
          placeholder="复核类型"
          clearable
          :options="QA_TYPE_OPTIONS"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="QA_STATUS_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.conclusion"
          size="small"
          placeholder="复核结论"
          clearable
          :options="QA_CONCLUSION_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="底稿编号 / 复核人"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!rows.length" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">发起 QA 复核</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">复核任务总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.pending }}</span>
        <span class="stat-label">待复核</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.reviewing }}</span>
        <span class="stat-label">复核中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.done }}</span>
        <span class="stat-label">已完成</span>
      </div>
    </div>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <PanelCard title="复核任务清单" :extra="`共 ${total} 项`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: QaRow) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无复核任务" size="small" />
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

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ QA_TYPE_MAP[detail.item.reviewType] }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="conclusionTagType(detail.item.conclusion)">
              {{ QA_CONCLUSION_MAP[detail.item.conclusion] }}
            </NTag>
            <span class="mono">{{ detail.item.id }}</span>
            <span>底稿 {{ detail.item.workpaperCode }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>复核人</label>
            {{ detail.item.reviewer }}
          </div>
          <div>
            <label>得分</label>
            {{ detail.item.score ?? '-' }}
          </div>
          <div>
            <label>复核日期</label>
            {{ detail.item.reviewDate || '-' }}
          </div>
        </div>
        <div class="d-block">
          <label>复核要点清单</label>
          <div class="point-list">
            <div v-for="p in detail.item.points" :key="p.key" class="point-row">
              <NTag size="tiny" :bordered="false" :type="p.checked ? 'success' : 'default'">
                {{ p.checked ? '符合' : '待核' }}
              </NTag>
              <span>{{ p.label }}</span>
            </div>
            <NEmpty v-if="!detail.item.points.length" description="暂无复核要点" size="small" />
          </div>
        </div>
        <div class="d-block">
          <label>复核意见</label>
          <p>{{ detail.item.opinion || '-' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 打分提交弹窗 -->
    <NDrawer v-model:show="modal.show" :width="620" placement="right">
      <NDrawerContent title="复核打分与结论" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>复核得分</label>
            <NInputNumber
              v-model:value="modal.score"
              size="small"
              :min="0"
              :max="100"
              :show-button="false"
              style="width: 100%"
            />
          </div>
          <div class="f-row">
            <label>复核结论</label>
            <NSelect v-model:value="modal.conclusion" size="small" :options="QA_CONCLUSION_OPTIONS" />
          </div>
          <div class="f-row span2">
            <label>复核要点</label>
            <div class="point-list">
              <label v-for="p in modal.points" :key="p.key" class="point-check">
                <input type="checkbox" :checked="p.checked" @change="p.checked = !p.checked" />
                <span>{{ p.label }}</span>
              </label>
            </div>
          </div>
          <div class="f-row span2">
            <label>
              复核意见
              <i>*</i>
            </label>
            <NInput v-model:value="modal.opinion" type="textarea" :rows="4" placeholder="复核依据、问题与改进要求" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NPopconfirm positive-text="确认提交" negative-text="再检查一下" @positive-click="submitScore">
              <template #trigger>
                <NButton size="small" type="primary" :loading="modal.saving">提交复核</NButton>
              </template>
              确认提交本次复核打分与结论？提交后任务进入复核流转（演示内存态，刷新复位）。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 通过 / 退回意见 -->
    <NDrawer v-model:show="opinionModal.show" :width="520" placement="right">
      <NDrawerContent :title="opinionModal.mode === 'approve' ? '复核通过意见' : '退回意见'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              处理意见
              <i>*</i>
            </label>
            <NInput v-model:value="opinionModal.opinion" type="textarea" :rows="4" placeholder="请填写处理意见" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="opinionModal.show = false">取消</NButton>
            <NPopconfirm positive-text="确认提交" negative-text="取消" @positive-click="submitOpinion">
              <template #trigger>
                <NButton size="small" type="primary" :loading="opinionModal.saving">提交</NButton>
              </template>
              确认提交该复核处理意见？提交后任务状态将流转（演示内存态，刷新复位）。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 发起 QA 复核 -->
    <NModal v-model:show="createModal.show" preset="card" title="发起 QA 复核" style="width: 520px">
      <div class="form">
        <div class="f-row span2">
          <label>
            待复核底稿
            <i>*</i>
          </label>
          <NSelect
            v-model:value="createModal.form.workpaperId"
            size="small"
            filterable
            placeholder="选择底稿编号 / 名称"
            :options="createModal.wpOptions"
          />
        </div>
        <div class="f-row">
          <label>复核类型</label>
          <NSelect v-model:value="createModal.form.reviewType" size="small" :options="QA_TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            复核人
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.reviewer" size="small" placeholder="如：陈志远" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">发起</NButton>
        </div>
      </template>
    </NModal>

    <!-- 编辑待处理 QA 任务 -->
    <NModal v-model:show="editModal.show" preset="card" title="编辑 QA 复核任务" style="width: 480px">
      <div class="form">
        <div class="f-row">
          <label>复核类型</label>
          <NSelect v-model:value="editModal.form.reviewType" size="small" :options="QA_TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            复核人
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.reviewer" size="small" placeholder="如：陈志远" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>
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
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num),
.num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub),
.sub {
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
.form {
  display: flex;
  flex-direction: column;
  gap: 14px;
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
.point-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.point-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.point-check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  cursor: pointer;
}
</style>

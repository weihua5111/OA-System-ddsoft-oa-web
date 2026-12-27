<script setup lang="ts">
// 20261225-chenweihua：FE-W18-04 AI 审计作业。
// AI 审计任务列表（状态/关键词筛选 + 分页）+ 任务详情抽屉（输入数据、输出结论、证据引用、人工复核结论）；
// 「启动审计」「人工复核」内存操作。数据出口：govDataAiApi.aiAudit。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { govDataAiApi } from '../api/gov-data-ai-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  AI_AUDIT_STAGE_MAP,
  AI_AUDIT_STATUS_MAP,
  AI_AUDIT_STATUS_OPTIONS,
  type AiAuditStatus,
  type AiAuditTask,
  type AiSystem
} from '../demo/ext/gov-data-ai';

defineOptions({ name: 'AuditGovAiAudit' });

const loading = ref(false);
const err = ref('');
const rows = ref<AiAuditTask[]>([]);
const systems = ref<AiSystem[]>([]);
const total = ref(0);

const query = reactive({
  status: null as AiAuditStatus | null,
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

const systemName = (id: string) => systems.value.find(s => s.id === id)?.name || id;

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, sysPage] = await Promise.all([
      govDataAiApi.aiAudit.page({
        status: query.status || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      govDataAiApi.aiSystem.page({ pageNum: 1, pageSize: 500 })
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    systems.value = sysPage.rows || [];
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
  query.keyword = '';
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, item: null as AiAuditTask | null });

async function openDetail(item: AiAuditTask): Promise<void> {
  try {
    detail.item = await govDataAiApi.aiAudit.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 启动审计 ----------------

const startModal = reactive({
  show: false,
  saving: false,
  form: { name: '', targetId: '', ownerName: '' }
});

function openStart(): void {
  startModal.form = { name: '', targetId: systems.value[0]?.id || '', ownerName: '内控审计部' };
  startModal.show = true;
}

async function submitStart(): Promise<void> {
  if (!startModal.form.name.trim()) {
    toastError('请填写任务名称');
    return;
  }
  if (!startModal.form.targetId) {
    toastError('请选择被审计 AI 系统');
    return;
  }
  startModal.saving = true;
  try {
    await govDataAiApi.aiAudit.start(startModal.form);
    toastOk('审计任务已启动');
    startModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    startModal.saving = false;
  }
}

// ---------------- 人工复核 ----------------

const review = reactive({ show: false, saving: false, item: null as AiAuditTask | null, conclusion: '' });

function openReview(item: AiAuditTask): void {
  review.item = item;
  review.conclusion = item.reviewConclusion || '';
  review.show = true;
}

async function submitReview(): Promise<void> {
  if (!review.item) return;
  if (!review.conclusion.trim()) {
    toastError('请填写复核结论');
    return;
  }
  review.saving = true;
  try {
    await govDataAiApi.aiAudit.review(review.item.id, review.conclusion.trim());
    toastOk('复核结论已提交并留痕');
    review.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    review.saving = false;
  }
}

function statusTagType(status: string): 'success' | 'warning' | 'info' | 'default' {
  if (status === 'DONE') return 'success';
  if (status === 'WAITING') return 'warning';
  if (status === 'REVIEWING') return 'info';
  return 'default';
}

const columns = [
  { title: '编号', key: 'code', width: 100, render: (r: AiAuditTask) => h('span', { class: 'mono' }, r.code) },
  {
    title: '任务名称',
    key: 'name',
    minWidth: 180,
    render: (r: AiAuditTask) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, `更新于 ${r.updatedAt}`)
      ])
  },
  { title: '被审计对象', key: 'targetId', minWidth: 140, render: (r: AiAuditTask) => systemName(r.targetId) },
  { title: '阶段', key: 'stage', width: 100, render: (r: AiAuditTask) => AI_AUDIT_STAGE_MAP[r.stage] },
  {
    title: '进度',
    key: 'progress',
    width: 150,
    render: (r: AiAuditTask) => [
      h('div', { class: 'bar' }, [h('div', { class: 'bar-fill', style: { width: `${r.progress}%` } })]),
      h('span', { class: 'bar-num' }, `${r.progress}%`)
    ]
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: AiAuditTask) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => AI_AUDIT_STATUS_MAP[r.status])
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '操作',
    key: 'ops',
    width: 130,
    render: (r: AiAuditTask) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        r.status === 'WAITING' || r.status === 'REVIEWING'
          ? h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openReview(r) }, () => '人工复核')
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="AI 审计作业" desc="AI 系统专项审计任务：阶段进度、输入数据、输出结论、证据引用与人工复核结论">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="任务状态"
          clearable
          :options="AI_AUDIT_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="任务名 / 编号 / 负责人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openStart">启动审计</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="card">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: AiAuditTask) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无 AI 审计任务" size="small" />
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
      </div>
    </NSpin>

    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ AI_AUDIT_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>阶段：{{ AI_AUDIT_STAGE_MAP[detail.item.stage] }}</span>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>被审计对象</label>
            {{ systemName(detail.item.targetId) }}
          </div>
          <div>
            <label>负责人</label>
            {{ detail.item.ownerName }}
          </div>
          <div>
            <label>更新时间</label>
            {{ detail.item.updatedAt }}
          </div>
        </div>

        <div class="d-block">
          <label>输入数据</label>
          <p>{{ detail.item.inputData || '待补充' }}</p>
        </div>
        <div class="d-block">
          <label>输出结论</label>
          <p>{{ detail.item.outputConclusion || '执行中，结论待形成' }}</p>
        </div>
        <div class="d-block">
          <label>证据引用（{{ detail.item.evidenceRefs.length }}）</label>
          <div v-if="detail.item.evidenceRefs.length" class="ev-list">
            <NTag v-for="ev in detail.item.evidenceRefs" :key="ev" size="small" :bordered="false" type="info">
              {{ ev }}
            </NTag>
          </div>
          <div v-else><NEmpty description="暂无证据引用" size="small" /></div>
        </div>
        <div class="d-block">
          <label>人工复核结论</label>
          <p>{{ detail.item.reviewConclusion || '待复核' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="startModal.show" preset="card" :style="{ width: '520px' }" title="启动 AI 审计">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            任务名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="startModal.form.name"
            size="small"
            maxlength="60"
            placeholder="如：合同智能审查助手合规性审计"
          />
        </div>
        <div class="f-row span2">
          <label>
            被审计系统
            <i>*</i>
          </label>
          <NSelect
            v-model:value="startModal.form.targetId"
            size="small"
            :options="systems.map(s => ({ label: s.name, value: s.id }))"
          />
        </div>
        <div class="f-row span2">
          <label>负责人</label>
          <NInput v-model:value="startModal.form.ownerName" size="small" placeholder="内控审计部" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="startModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="startModal.saving" @click="submitStart">启动</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="review.show" preset="card" :style="{ width: '520px' }" title="人工复核">
      <div class="d-block">
        <label>复核任务</label>
        <p>{{ review.item?.name }}</p>
      </div>
      <div class="f-row col">
        <label>
          复核结论
          <i>*</i>
        </label>
        <NInput
          v-model:value="review.conclusion"
          size="small"
          type="textarea"
          :rows="4"
          placeholder="填写复核通过 / 需整改及依据"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="review.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="review.saving" @click="submitReview">提交结论</NButton>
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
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
.dt :deep(.bar) {
  display: inline-block;
  width: 90px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  vertical-align: middle;
  overflow: hidden;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.bar-num) {
  margin-left: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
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
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.ev-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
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
.f-row.col {
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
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
</style>

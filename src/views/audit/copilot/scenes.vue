<script setup lang="ts">
// 20261225-chenweihua：FE-W25-03 AI 场景管理。
// 场景列表（部门 / 状态筛选 + 关键词 + 分页）；场景详情抽屉；新增场景弹窗；行内进入场景详情。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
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
import { mgApi } from '../api/mg-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AiModel, AiScene, SceneStatus } from '../demo/ext/mg-core';

defineOptions({ name: 'CopilotScenes' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<AiScene[]>([]);
const total = ref(0);
const depts = ref<string[]>([]);
const modelOptions = ref<AiModel[]>([]);
const stats = reactive({ all: 0, active: 0, paused: 0, draft: 0 });

const query = reactive({
  keyword: '',
  dept: null as string | null,
  status: null as SceneStatus | null,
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

const STATUS_MAP: Record<SceneStatus, string> = { ACTIVE: '启用', PAUSED: '停用', DRAFT: '草稿' };
const STATUS_OPTIONS = [
  { label: '启用', value: 'ACTIVE' },
  { label: '停用', value: 'PAUSED' },
  { label: '草稿', value: 'DRAFT' }
];

const STATUS_TAG_TYPE: Record<SceneStatus, 'success' | 'error' | 'default'> = {
  ACTIVE: 'success',
  PAUSED: 'error',
  DRAFT: 'default'
};
function statusTagType(s: SceneStatus): 'success' | 'error' | 'default' {
  return STATUS_TAG_TYPE[s];
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, all, deptList, models] = await Promise.all([
      mgApi.scene.page({ ...query }),
      mgApi.scene.page({ pageNum: 1, pageSize: 500 }),
      mgApi.scene.depts(),
      mgApi.model.page({ pageNum: 1, pageSize: 500 })
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    depts.value = deptList;
    modelOptions.value = models.rows;
    stats.all = all.total;
    stats.active = all.rows.filter(s => s.status === 'ACTIVE').length;
    stats.paused = all.rows.filter(s => s.status === 'PAUSED').length;
    stats.draft = all.rows.filter(s => s.status === 'DRAFT').length;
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
  query.keyword = '';
  query.dept = null;
  query.status = null;
  query.pageNum = 1;
  load();
}

function goDetail(row: AiScene): void {
  router.push(`/audit/copilot/scenes/${row.code}`);
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as AiScene | null });

async function openDetail(row: AiScene): Promise<void> {
  try {
    detail.item = await mgApi.scene.detail(row.code);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增场景 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', modelCode: '', dept: '', desc: '', promptTemplate: '' }
});

function openCreate(): void {
  modal.form = { name: '', modelCode: '', dept: '', desc: '', promptTemplate: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写场景名称');
    return;
  }
  if (!modal.form.modelCode) {
    toastError('请选择绑定模型');
    return;
  }
  modal.saving = true;
  try {
    const code = await mgApi.scene.create({ ...modal.form });
    toastOk(`场景 ${code} 已创建，进入草稿状态`);
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function toggleStatus(row: AiScene, status: SceneStatus): Promise<void> {
  try {
    await mgApi.scene.status(row.code, status);
    toastOk(`场景状态已置为${STATUS_MAP[status]}`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 表格列 ----------------

const sceneColumns = [
  { title: '场景编号', key: 'code', width: 110, render: (r: AiScene) => h('span', { class: 'mono' }, r.code) },
  {
    title: '场景 / 绑定模型',
    key: 'name',
    minWidth: 220,
    render: (r: AiScene) =>
      h('div', {}, [
        h(
          'button',
          {
            class: 'link',
            type: 'button',
            onClick: (e: MouseEvent) => {
              e.stopPropagation();
              openDetail(r);
            }
          },
          () => r.name
        ),
        h('div', { class: 'sub-text' }, `绑定：${r.modelName}（${r.modelCode}）`)
      ])
  },
  { title: '应用部门', key: 'dept', width: 130 },
  {
    title: '累计调用量',
    key: 'usage',
    width: 120,
    render: (r: AiScene) => h('span', { class: 'num' }, r.usage.toLocaleString())
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: AiScene) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (r: AiScene) =>
      h(
        'div',
        {
          class: 'ops',
          onClick: (e: MouseEvent) => e.stopPropagation()
        },
        [
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => goDetail(r) }, () => '进入'),
          r.status !== 'PAUSED'
            ? h(
                NPopconfirm,
                { onPositiveClick: () => toggleStatus(r, 'PAUSED') },
                {
                  trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '停用'),
                  default: () => `确认停用场景「${r.name}」？停用后用户不可再发起调用。`
                }
              )
            : null,
          r.status !== 'ACTIVE'
            ? h(
                NPopconfirm,
                { onPositiveClick: () => toggleStatus(r, 'ACTIVE') },
                {
                  trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '启用'),
                  default: () => `确认启用场景「${r.name}」？启用前评测指标须达到准入要求。`
                }
              )
            : null
        ]
      )
  }
];

function sceneRowProps(row: AiScene): Record<string, unknown> {
  return { class: 'row', onClick: () => goDetail(row) };
}
</script>

<template>
  <AuditPage
    title="AI 场景管理"
    desc="AI 能力在业务部门的落地场景：绑定模型、提示词模板、使用量与人工接管指标留痕，场景启停与模型变更保持一致"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.dept"
          size="small"
          placeholder="应用部门"
          clearable
          :options="depts.map(d => ({ label: d, value: d }))"
          style="width: 160px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="场景名称 / 编号 / 绑定模型"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增场景</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi">
        <div class="kpi-label">场景总数</div>
        <div class="kpi-value">{{ stats.all }}</div>
        <div class="kpi-sub">覆盖办公、法务、财务等条线</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">启用中</div>
        <div class="kpi-value">{{ stats.active }}</div>
        <div class="kpi-sub">面向用户开放使用</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">已停用</div>
        <div class="kpi-value">{{ stats.paused }}</div>
        <div class="kpi-sub">模型下线或场景暂停</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">草稿</div>
        <div class="kpi-value">{{ stats.draft }}</div>
        <div class="kpi-sub">配置调试中，未开放</div>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="sceneColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
          :row-props="sceneRowProps"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的场景记录" size="small" />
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
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
            <span>{{ detail.item.dept }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>绑定模型</label>
            {{ detail.item.modelName }}
          </div>
          <div>
            <label>模型编号</label>
            {{ detail.item.modelCode }}
          </div>
          <div>
            <label>创建日期</label>
            {{ detail.item.createdAt }}
          </div>
        </div>

        <div class="d-block">
          <label>场景说明</label>
          <p>{{ detail.item.desc }}</p>
        </div>

        <div class="d-block">
          <label>评测指标</label>
          <div class="metric-row">
            <span>准确率</span>
            <div class="metric-track">
              <div class="metric-fill" :style="{ width: `${detail.item.metrics.accuracy}%` }"></div>
            </div>
            <span class="metric-num">{{ detail.item.metrics.accuracy.toFixed(1) }}%</span>
          </div>
          <div class="metric-row">
            <span>满意度</span>
            <div class="metric-track">
              <div class="metric-fill" :style="{ width: `${detail.item.metrics.satisfaction}%` }"></div>
            </div>
            <span class="metric-num">{{ detail.item.metrics.satisfaction.toFixed(1) }}%</span>
          </div>
          <div class="metric-row">
            <span>人工接管率</span>
            <div class="metric-track">
              <div class="metric-fill warn" :style="{ width: `${detail.item.metrics.takeover}%` }"></div>
            </div>
            <span class="metric-num">{{ detail.item.metrics.takeover.toFixed(1) }}%</span>
          </div>
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="goDetail(detail.item)">进入场景详情</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增场景 -->
    <NDrawer v-model:show="modal.show" :width="620" placement="right">
      <NDrawerContent title="新增场景" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              场景名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="60" placeholder="如：合同合规初审" />
          </div>
          <div class="f-row">
            <label>
              绑定模型
              <i>*</i>
            </label>
            <NSelect
              v-model:value="modal.form.modelCode"
              size="small"
              :options="modelOptions.map(m => ({ label: `${m.name}（${m.code}）`, value: m.code }))"
              placeholder="选择在用或灰度模型"
            />
          </div>
          <div class="f-row">
            <label>应用部门</label>
            <NInput v-model:value="modal.form.dept" size="small" placeholder="如：法务合规部" />
          </div>
          <div class="f-row span2">
            <label>场景说明</label>
            <NInput v-model:value="modal.form.desc" type="textarea" size="small" :rows="3" />
          </div>
          <div class="f-row span2">
            <label>提示词模板</label>
            <NInput v-model:value="modal.form.promptTemplate" type="textarea" size="small" :rows="4" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存场景</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-text-2);
}
.kpi-value {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-sub {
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
.dt :deep(.n-data-table-tr.row) {
  cursor: pointer;
}
.dt :deep(.n-data-table-tr.row:hover .n-data-table-td) {
  background: var(--pv-fill);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 300px;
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
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 300px;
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
.empty {
  padding: 24px;
  text-align: center;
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
  margin-bottom: 6px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
}
.metric-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) 56px;
  align-items: center;
  gap: 12px;
  padding: 6px 0;
  font-size: 12px;
}
.metric-track {
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.metric-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.metric-fill.warn {
  background: var(--pv-warning);
}
.metric-num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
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
</style>

<script setup lang="ts">
// 20261225-chenweihua：FE-W25-01 模型注册中心。
// 模型列表（供应商 / 状态 / 风险等级筛选 + 关键词 + 分页）；详情抽屉；登记模型弹窗；行内进入模型详情。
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
import type { AiModel, ModelStatus, RiskLevel } from '../demo/ext/mg-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';

defineOptions({ name: 'CopilotModels' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<AiModel[]>([]);
const total = ref(0);
const vendors = ref<string[]>([]);
const stats = reactive({ all: 0, inUse: 0, gray: 0, disabled: 0, high: 0 });

const query = reactive({
  keyword: '',
  vendor: null as string | null,
  status: null as ModelStatus | null,
  riskLevel: null as RiskLevel | null,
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

const STATUS_MAP: Record<ModelStatus, string> = { IN_USE: '在用', GRAY: '灰度', DISABLED: '已停用' };
const RISK_MAP: Record<RiskLevel, string> = { HIGH: '高', MEDIUM: '中', LOW: '低' };
const STATUS_OPTIONS = [
  { label: '在用', value: 'IN_USE' },
  { label: '灰度', value: 'GRAY' },
  { label: '已停用', value: 'DISABLED' }
];
const RISK_OPTIONS = [
  { label: '高', value: 'HIGH' },
  { label: '中', value: 'MEDIUM' },
  { label: '低', value: 'LOW' }
];
const CHECK_MAP = { PASS: '通过', PARTIAL: '部分通过', FAIL: '不通过', NA: '待评测' } as const;

const STATUS_TAG_TYPE: Record<ModelStatus, 'success' | 'warning' | 'default'> = {
  IN_USE: 'success',
  GRAY: 'warning',
  DISABLED: 'default'
};
const RISK_TAG_TYPE: Record<RiskLevel, 'error' | 'warning' | 'success'> = {
  HIGH: 'error',
  MEDIUM: 'warning',
  LOW: 'success'
};
function statusTagType(s: ModelStatus): 'success' | 'warning' | 'default' {
  return STATUS_TAG_TYPE[s];
}
function riskTagType(r: RiskLevel): 'error' | 'warning' | 'success' {
  return RISK_TAG_TYPE[r];
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, all, vendorList] = await Promise.all([
      mgApi.model.page({ ...query }),
      mgApi.model.page({ pageNum: 1, pageSize: 500 }),
      mgApi.model.vendors()
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    vendors.value = vendorList;
    stats.all = all.total;
    stats.inUse = all.rows.filter(m => m.status === 'IN_USE').length;
    stats.gray = all.rows.filter(m => m.status === 'GRAY').length;
    stats.disabled = all.rows.filter(m => m.status === 'DISABLED').length;
    stats.high = all.rows.filter(m => m.riskLevel === 'HIGH').length;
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
  query.vendor = null;
  query.status = null;
  query.riskLevel = null;
  query.pageNum = 1;
  load();
}

function goDetail(row: AiModel): void {
  router.push(`/audit/copilot/models/${row.code}`);
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as AiModel | null });

async function openDetail(row: AiModel): Promise<void> {
  try {
    detail.item = await mgApi.model.detail(row.code);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 登记模型 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    name: '',
    vendor: '',
    version: '',
    purpose: '',
    riskLevel: 'MEDIUM' as RiskLevel,
    dept: '',
    owner: '',
    desc: ''
  }
});

function openCreate(): void {
  modal.form = { name: '', vendor: '', version: '', purpose: '', riskLevel: 'MEDIUM', dept: '', owner: '', desc: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写模型名称');
    return;
  }
  if (!modal.form.vendor) {
    toastError('请选择或填写供应商');
    return;
  }
  modal.saving = true;
  try {
    const code = await mgApi.model.create({ ...modal.form });
    toastOk(`模型 ${code} 已登记，进入灰度评估`);
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function toggleStatus(row: AiModel, status: ModelStatus): Promise<void> {
  try {
    await mgApi.model.status(row.code, status);
    toastOk(status === 'DISABLED' ? '模型已停用' : `模型状态已置为${STATUS_MAP[status]}`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 表格列 ----------------

const modelColumns = [
  { title: '模型编号', key: 'code', width: 110, render: (r: AiModel) => h('span', { class: 'mono' }, r.code) },
  {
    title: '模型 / 用途',
    key: 'name',
    minWidth: 220,
    render: (r: AiModel) =>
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
        h('div', { class: 'sub-text' }, `${r.purpose} · ${r.dept} · ${r.owner}`)
      ])
  },
  { title: '供应商', key: 'vendor', width: 130 },
  { title: '版本', key: 'version', width: 80, render: (r: AiModel) => h('span', { class: 'mono' }, r.version) },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 90,
    render: (r: AiModel) =>
      h(NTag, { size: 'tiny', bordered: false, type: riskTagType(r.riskLevel) }, () => `${RISK_MAP[r.riskLevel]}风险`)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: AiModel) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '评测得分',
    key: 'evalScore',
    width: 90,
    render: (r: AiModel) => h('span', { class: 'num' }, r.evalScore.toFixed(1))
  },
  {
    title: '累计调用量',
    key: 'callVolume',
    width: 120,
    render: (r: AiModel) => h('span', { class: 'num' }, r.callVolume.toLocaleString())
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (r: AiModel) =>
      h(
        'div',
        {
          class: 'ops',
          onClick: (e: MouseEvent) => e.stopPropagation()
        },
        [
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => goDetail(r) }, () => '进入'),
          r.status !== 'DISABLED'
            ? h(
                NPopconfirm,
                { onPositiveClick: () => toggleStatus(r, 'DISABLED') },
                {
                  trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '停用'),
                  default: () => `确认停用模型「${r.name}」？停用后相关场景同步下线。`
                }
              )
            : h(
                NPopconfirm,
                { onPositiveClick: () => toggleStatus(r, 'GRAY') },
                {
                  trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '恢复'),
                  default: () => '将停用模型恢复为灰度状态，重新进入评估流程。'
                }
              )
        ]
      )
  }
];

function modelRowProps(row: AiModel): Record<string, unknown> {
  return { class: 'row', onClick: () => goDetail(row) };
}
</script>

<template>
  <AuditPage
    title="模型注册中心"
    desc="纳入 AI 应用的大模型与小模型统一登记：供应商、版本、用途、风险等级、评测与调用成本留痕；停用模型保留版本记录"
  >
    <PageAiAdvice page-key="copilot/models" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.vendor"
          size="small"
          placeholder="供应商"
          clearable
          :options="vendors.map(v => ({ label: v, value: v }))"
          style="width: 170px"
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
        <NSelect
          v-model:value="query.riskLevel"
          size="small"
          placeholder="风险等级"
          clearable
          :options="RISK_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="模型名称 / 编号 / 用途 / 部门"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记模型</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi">
        <div class="kpi-label">模型总数</div>
        <div class="kpi-value">{{ stats.all }}</div>
        <div class="kpi-sub">覆盖办公、法务、财务等场景</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">在用</div>
        <div class="kpi-value">{{ stats.inUse }}</div>
        <div class="kpi-sub">已通过准入评估</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">灰度</div>
        <div class="kpi-value">{{ stats.gray }}</div>
        <div class="kpi-sub">限定部门或场景试用</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">高风险模型</div>
        <div class="kpi-value">{{ stats.high }}</div>
        <div class="kpi-sub">人工复核比例保持 100%</div>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="modelColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
          :row-props="modelRowProps"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的模型记录" size="small" />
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
            <NTag size="small" :bordered="false" :type="riskTagType(detail.item.riskLevel)">
              {{ RISK_MAP[detail.item.riskLevel] }}风险
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>供应商</label>
            {{ detail.item.vendor }}
          </div>
          <div>
            <label>版本</label>
            {{ detail.item.version }}
          </div>
          <div>
            <label>归属部门</label>
            {{ detail.item.dept }}
          </div>
          <div>
            <label>负责人</label>
            {{ detail.item.owner }}
          </div>
          <div>
            <label>登记日期</label>
            {{ detail.item.registeredAt }}
          </div>
          <div>
            <label>最近更新</label>
            {{ detail.item.updatedAt }}
          </div>
        </div>

        <div class="d-block">
          <label>用途说明</label>
          <p>{{ detail.item.desc }}</p>
        </div>

        <div class="d-grid">
          <div>
            <label>评测得分</label>
            {{ detail.item.evalScore.toFixed(1) }}
          </div>
          <div>
            <label>累计调用量</label>
            {{ detail.item.callVolume.toLocaleString() }}
          </div>
          <div>
            <label>累计成本（万元）</label>
            {{ detail.item.costWan.toFixed(1) }}
          </div>
        </div>

        <div class="d-block">
          <label>合规与风险检查项</label>
          <div v-for="c in detail.item.checks" :key="c.item" class="check-row">
            <span>{{ c.item }}</span>
            <NTag
              size="tiny"
              :bordered="false"
              :type="
                c.status === 'PASS'
                  ? 'success'
                  : c.status === 'FAIL'
                    ? 'error'
                    : c.status === 'PARTIAL'
                      ? 'warning'
                      : 'default'
              "
            >
              {{ CHECK_MAP[c.status] }}
            </NTag>
            <span class="check-note">{{ c.note }}</span>
          </div>
          <NEmpty v-if="!detail.item.checks.length" description="暂无合规与风险检查项" size="small" />
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="goDetail(detail.item)">进入模型详情</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记模型 -->
    <NDrawer v-model:show="modal.show" :width="620" placement="right">
      <NDrawerContent title="登记模型" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              模型名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="60" placeholder="如：合同条款审查模型" />
          </div>
          <div class="f-row">
            <label>
              供应商
              <i>*</i>
            </label>
            <NSelect
              v-model:value="modal.form.vendor"
              size="small"
              filterable
              allow-create
              :options="vendors.map(v => ({ label: v, value: v }))"
              placeholder="选择或输入供应商"
            />
          </div>
          <div class="f-row">
            <label>版本</label>
            <NInput v-model:value="modal.form.version" size="small" placeholder="如：v1.0" />
          </div>
          <div class="f-row">
            <label>风险等级</label>
            <NSelect v-model:value="modal.form.riskLevel" size="small" :options="RISK_OPTIONS" />
          </div>
          <div class="f-row">
            <label>归属部门</label>
            <NInput v-model:value="modal.form.dept" size="small" placeholder="如：法务合规部" />
          </div>
          <div class="f-row">
            <label>负责人</label>
            <NInput v-model:value="modal.form.owner" size="small" placeholder="模型负责人" />
          </div>
          <div class="f-row span2">
            <label>用途</label>
            <NInput v-model:value="modal.form.purpose" size="small" placeholder="模型面向的业务场景" />
          </div>
          <div class="f-row span2">
            <label>用途说明</label>
            <NInput v-model:value="modal.form.desc" type="textarea" size="small" :rows="3" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存登记</NButton>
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
.check-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
}
.check-row:last-child {
  border-bottom: 0;
}
.check-note {
  color: var(--pv-muted);
  font-size: 11px;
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

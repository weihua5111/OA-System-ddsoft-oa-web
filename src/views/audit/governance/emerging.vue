<script setup lang="ts">
// 20261225-chenweihua：FE-W18-10 新兴风险审计。
// 新兴风险雷达清单（领域/趋势/应对状态筛选 + 分页）+ 风险热力气泡（纯 SVG）+ 详情抽屉；「登记风险」弹窗。
// 数据出口：govEmergingApi。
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import SpecialMethodPanel from '../special/parts/SpecialMethodPanel.vue';
import AuditPage from '../components/AuditPage.vue';
import { govEmergingApi } from '../api/gov-emerging-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  type C11ExportColumn,
  type C11Field,
  C11FormModal,
  type C11Trace,
  C11TraceList,
  applyOverlay,
  exportRowsCsv,
  overlayMergeDetail,
  overlayRemove,
  overlayUpdate,
  todayText,
  useC11BatchDelete
} from '../demo/ext/depth-C11';
import {
  type EmergingRisk,
  RESPONSE_STATUS_MAP,
  RESPONSE_STATUS_OPTIONS,
  type ResponseStatus,
  TREND_MAP,
  TREND_OPTIONS,
  type Trend
} from '../demo/ext/gov-emerging';

defineOptions({ name: 'AuditGovEmerging' });

type DetailItem = EmergingRisk & { traces?: C11Trace[] };
const OV_KEY = 'c11-gov-emerging';
const RESPONSE_FLOW: Record<ResponseStatus, ResponseStatus | null> = {
  MONITORING: 'PLANNING',
  PLANNING: 'ACTING',
  ACTING: 'ACCEPTED',
  ACCEPTED: null
};
const RESPONSE_NEXT_TEXT: Record<ResponseStatus, string> = {
  MONITORING: '制定预案',
  PLANNING: '落实应对',
  ACTING: '风险接受',
  ACCEPTED: '已接受'
};
const EDIT_FIELDS: C11Field[] = [
  { key: 'name', label: '风险名称', required: true, span: true },
  { key: 'domain', label: '风险领域', required: true },
  { key: 'ownerName', label: '负责人', required: true },
  { key: 'impact', label: '影响度(1-5)', type: 'number', min: 1, max: 5 },
  { key: 'uncertainty', label: '不确定性(1-5)', type: 'number', min: 1, max: 5 },
  { key: 'trend', label: '趋势', type: 'select', options: TREND_OPTIONS },
  { key: 'responseStatus', label: '应对状态', type: 'select', options: RESPONSE_STATUS_OPTIONS },
  { key: 'desc', label: '风险描述', type: 'textarea', span: true }
];

const loading = ref(false);
const err = ref('');
const rows = ref<EmergingRisk[]>([]);
const allRows = ref<EmergingRisk[]>([]);
const domains = ref<string[]>([]);
const total = ref(0);

const query = reactive({
  domain: null as string | null,
  trend: null as Trend | null,
  responseStatus: null as ResponseStatus | null,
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

const domainOptions = computed(() => domains.value.map(d => ({ label: d, value: d })));

const trendTagType = (t: string): 'warning' | 'info' | 'success' => {
  if (t === 'UP') return 'warning';
  if (t === 'DOWN') return 'success';
  return 'info';
};

const responseTagType = (s: string): 'success' | 'info' | 'warning' | 'default' => {
  if (s === 'ACTING') return 'success';
  if (s === 'PLANNING') return 'info';
  if (s === 'MONITORING') return 'warning';
  return 'default';
};

// 气泡坐标：x=不确定性，y=影响度（1~5）
const bubble = (r: EmergingRisk) => {
  const x = 44 + ((r.uncertainty - 1) / 4) * 432;
  const y = 264 - ((r.impact - 1) / 4) * 216;
  const hot = r.impact >= 4 && r.uncertainty >= 4;
  return { x, y, hot };
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, domainList, allPage] = await Promise.all([
      govEmergingApi.page({
        domain: query.domain || undefined,
        trend: query.trend || undefined,
        responseStatus: query.responseStatus || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      govEmergingApi.domains(),
      // 风险热力气泡为全量视图，不能只渲染当前分页
      govEmergingApi.page({ pageNum: 1, pageSize: 500 })
    ]);
    rows.value = applyOverlay(OV_KEY, page.rows || []);
    total.value = page.total || 0;
    domains.value = domainList || [];
    allRows.value = applyOverlay(OV_KEY, allPage.rows || []);
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    allRows.value = [];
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
  query.domain = null;
  query.trend = null;
  query.responseStatus = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, item: null as DetailItem | null });

async function openDetail(item: EmergingRisk): Promise<void> {
  try {
    const remote = await govEmergingApi.detail(item.id);
    detail.item = overlayMergeDetail(OV_KEY, remote);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function exportCsv(): Promise<void> {
  try {
    const page = await govEmergingApi.page({
      domain: query.domain || undefined,
      trend: query.trend || undefined,
      responseStatus: query.responseStatus || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 5000
    });
    const data = applyOverlay(OV_KEY, page.rows || []);
    const columns: C11ExportColumn<EmergingRisk>[] = [
      { title: '编号', key: 'code' },
      { title: '风险名称', key: 'name' },
      { title: '领域', key: 'domain' },
      { title: '影响度', key: 'impact' },
      { title: '不确定性', key: 'uncertainty' },
      { title: '趋势', format: r => TREND_MAP[r.trend] },
      { title: '应对状态', format: r => RESPONSE_STATUS_MAP[r.responseStatus] },
      { title: '负责人', key: 'ownerName' },
      { title: '更新时间', key: 'updatedAt' }
    ];
    exportRowsCsv({ fileBase: '新兴风险雷达清单', title: '新兴风险审计清单', columns, rows: data });
    toastOk(`已导出 ${data.length} 条风险（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

const editModal = reactive({ show: false, saving: false, id: '', form: {} as Record<string, unknown> });
function openEdit(r: EmergingRisk): void {
  editModal.id = r.id;
  editModal.form = {
    name: r.name,
    domain: r.domain,
    ownerName: r.ownerName,
    impact: r.impact,
    uncertainty: r.uncertainty,
    trend: r.trend,
    responseStatus: r.responseStatus,
    desc: r.desc
  };
  editModal.show = true;
}
async function submitEdit(): Promise<void> {
  const f = editModal.form;
  if (!String(f.name || '').trim() || !String(f.domain || '').trim() || !String(f.ownerName || '').trim()) {
    toastError('风险名称、领域、负责人必填');
    return;
  }
  editModal.saving = true;
  try {
    overlayUpdate(OV_KEY, editModal.id, {
      patch: { ...f, impact: Number(f.impact), uncertainty: Number(f.uncertainty), updatedAt: todayText() },
      action: '编辑新兴风险',
      detail: String(f.name)
    });
    editModal.show = false;
    toastOk('风险已保存（演示内存态）');
    await load();
    if (detail.item?.id === editModal.id) {
      const remote = await govEmergingApi.detail(editModal.id);
      detail.item = overlayMergeDetail(OV_KEY, remote);
    }
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}
async function removeRow(r: EmergingRisk): Promise<void> {
  overlayRemove(OV_KEY, r.id, { action: '删除新兴风险', detail: r.name });
  toastOk('已删除（演示内存态）');
  if (detail.item?.id === r.id) detail.show = false;
  await load();
}

const { checkedKeys, onCheckedRowKeys, removeChecked } = useC11BatchDelete({
  ovKey: OV_KEY,
  action: '批量删除新兴风险',
  label: '新兴风险',
  rows: () => rows.value,
  reload: load
});
async function advanceResponse(r: EmergingRisk): Promise<void> {
  const next = RESPONSE_FLOW[r.responseStatus];
  if (!next) {
    toastError('当前应对状态已终态（风险接受）');
    return;
  }
  overlayUpdate(OV_KEY, r.id, {
    patch: { responseStatus: next, updatedAt: todayText() },
    action: '应对状态流转',
    detail: `${RESPONSE_STATUS_MAP[r.responseStatus]} → ${RESPONSE_STATUS_MAP[next]}`
  });
  toastOk(`已流转至「${RESPONSE_STATUS_MAP[next]}」（演示态）`);
  await load();
  if (detail.item?.id === r.id) {
    const remote = await govEmergingApi.detail(r.id);
    detail.item = overlayMergeDetail(OV_KEY, remote);
  }
}
function exportDetail(): void {
  if (!detail.item) return;
  exportRowsCsv({
    fileBase: `新兴风险-${detail.item.code}`,
    title: `新兴风险 ${detail.item.name}`,
    columns: [
      { title: '编号', key: 'code' },
      { title: '名称', key: 'name' },
      { title: '应对状态', format: r => RESPONSE_STATUS_MAP[r.responseStatus] },
      { title: '描述', key: 'desc' }
    ],
    rows: [detail.item]
  });
}

// ---------------- 登记风险 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', domain: '', impact: 3, uncertainty: 3, ownerName: '', desc: '' }
});

function openRegister(): void {
  modal.form = {
    name: '',
    domain: domains.value[0] || '',
    impact: 3,
    uncertainty: 3,
    ownerName: '内控审计部',
    desc: ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写风险名称');
    return;
  }
  if (!modal.form.domain.trim()) {
    toastError('请填写风险领域');
    return;
  }
  if (!Number.isInteger(modal.form.impact) || modal.form.impact < 1 || modal.form.impact > 5) {
    toastError('影响度须为 1-5 的整数');
    return;
  }
  if (!Number.isInteger(modal.form.uncertainty) || modal.form.uncertainty < 1 || modal.form.uncertainty > 5) {
    toastError('不确定性须为 1-5 的整数');
    return;
  }
  modal.saving = true;
  try {
    await govEmergingApi.register(modal.form);
    toastOk('新兴风险已登记');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { type: 'selection' as const },
  { title: '编号', key: 'code', width: 100, render: (r: EmergingRisk) => h('span', { class: 'mono' }, r.code) },
  {
    title: '风险名称',
    key: 'name',
    minWidth: 180,
    render: (r: EmergingRisk) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text', title: r.desc }, r.desc)
      ])
  },
  { title: '风险领域', key: 'domain', width: 110 },
  {
    title: '影响度',
    key: 'impact',
    width: 80,
    render: (r: EmergingRisk) => h('span', { class: 'nowrap' }, `${r.impact} / 5`)
  },
  {
    title: '不确定性',
    key: 'uncertainty',
    width: 90,
    render: (r: EmergingRisk) => h('span', { class: 'nowrap' }, `${r.uncertainty} / 5`)
  },
  {
    title: '趋势',
    key: 'trend',
    width: 80,
    render: (r: EmergingRisk) =>
      h(NTag, { size: 'small', bordered: false, type: trendTagType(r.trend) }, () => TREND_MAP[r.trend])
  },
  {
    title: '应对状态',
    key: 'responseStatus',
    width: 100,
    render: (r: EmergingRisk) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: responseTagType(r.responseStatus) },
        () => RESPONSE_STATUS_MAP[r.responseStatus]
      )
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '操作',
    key: 'ops',
    width: 220,
    render: (r: EmergingRisk) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        RESPONSE_FLOW[r.responseStatus]
          ? h(
              NButton,
              { text: true, type: 'info', size: 'tiny', onClick: () => advanceResponse(r) },
              () => RESPONSE_NEXT_TEXT[r.responseStatus]
            )
          : null,
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRow(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除风险「${r.name}」？演示态刷新后还原。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="新兴风险审计"
    desc="生成式 AI、数据安全、供应链断链、气候转型、地缘政治等新兴风险雷达：影响度、不确定性、趋势与应对状态"
  >
    <PageAiAdvice page-key="governance/emerging" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.domain"
          size="small"
          placeholder="风险领域"
          clearable
          :options="domainOptions"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.trend"
          size="small"
          placeholder="趋势"
          clearable
          :options="TREND_OPTIONS"
          style="width: 100px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.responseStatus"
          size="small"
          placeholder="应对状态"
          clearable
          :options="RESPONSE_STATUS_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="风险名 / 领域 / 负责人"
          clearable
          style="width: 190px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openRegister">登记风险</NButton>
    </template>

    <NSpin :show="loading">
      <div class="card">
        <div class="card-head">
          <span class="card-title">风险热力气泡</span>
          <span class="card-extra">横轴：不确定性 纵轴：影响度 气泡颜色：右上为高风险</span>
        </div>
        <svg class="bubble" viewBox="0 0 520 300" role="img" aria-label="新兴风险热力气泡图">
          <line x1="44" y1="264" x2="476" y2="264" class="axis" />
          <line x1="44" y1="24" x2="44" y2="264" class="axis" />
          <text x="476" y="284" class="axis-text" text-anchor="end">不确定性 →</text>
          <text x="44" y="16" class="axis-text">影响度 ↑</text>
          <circle
            v-for="r in allRows"
            :key="r.id"
            :cx="bubble(r).x"
            :cy="bubble(r).y"
            r="14"
            :class="bubble(r).hot ? 'bubble-hot' : 'bubble-normal'"
            @click="openDetail(r)"
          >
            <title>{{ r.name }}｜影响 {{ r.impact }} / 不确定性 {{ r.uncertainty }}</title>
          </circle>
        </svg>
      </div>

      <div class="card">
        <div class="card-head">
          <span class="card-title">新兴风险雷达清单</span>
          <NPopconfirm @positive-click="removeChecked">
            <template #trigger>
              <NButton size="small" type="error" ghost :disabled="!checkedKeys.length">
                批量删除
                <template v-if="checkedKeys.length">（已选 {{ checkedKeys.length }}）</template>
              </NButton>
            </template>
            确认删除勾选的 {{ checkedKeys.length }} 项新兴风险？仅删除选中记录，演示态刷新后还原。
          </NPopconfirm>
        </div>
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: EmergingRisk) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onCheckedRowKeys"
        >
          <template #empty>
            <NEmpty description="暂无新兴风险登记" size="small" />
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

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="info">{{ detail.item.domain }}</NTag>
            <NTag size="small" :bordered="false" :type="trendTagType(detail.item.trend)">
              {{ TREND_MAP[detail.item.trend] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>影响度</label>
            {{ detail.item.impact }} / 5
          </div>
          <div>
            <label>不确定性</label>
            {{ detail.item.uncertainty }} / 5
          </div>
          <div>
            <label>应对状态</label>
            {{ RESPONSE_STATUS_MAP[detail.item.responseStatus] }}
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>负责人</label>
            {{ detail.item.ownerName }}
          </div>
          <div>
            <label>更新时间</label>
            {{ detail.item.updatedAt }}
          </div>
          <div>
            <label>趋势</label>
            {{ TREND_MAP[detail.item.trend] }}
          </div>
        </div>

        <div class="d-block">
          <label>风险描述</label>
          <p>{{ detail.item.desc || '-' }}</p>
        </div>

        <div class="d-block">
          <label>操作轨迹（{{ detail.item.traces?.length || 0 }}）</label>
          <C11TraceList :traces="detail.item.traces || []" />
        </div>
        <template #footer>
          <div style="display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportDetail">导出本条</NButton>
            <NButton
              v-if="detail.item && RESPONSE_FLOW[detail.item.responseStatus]"
              size="small"
              type="info"
              @click="advanceResponse(detail.item!)"
            >
              {{ detail.item ? RESPONSE_NEXT_TEXT[detail.item.responseStatus] : '' }}
            </NButton>
            <NButton size="small" type="primary" @click="openEdit(detail.item!)">编辑</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <C11FormModal
      v-model:show="editModal.show"
      title="编辑新兴风险"
      :fields="EDIT_FIELDS"
      :model="editModal.form"
      :saving="editModal.saving"
      @save="submitEdit"
    />

    <NModal v-model:show="modal.show" preset="card" :style="{ width: '520px' }" title="登记新兴风险">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            风险名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.name"
            size="small"
            maxlength="60"
            placeholder="如：生成式 AI 滥用与合规风险"
          />
        </div>
        <div class="f-row">
          <label>
            风险领域
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.domain" size="small" placeholder="如：数据安全" />
        </div>
        <div class="f-row">
          <label>负责人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" placeholder="内控审计部" />
        </div>
        <div class="f-row">
          <label>影响度（1-5）</label>
          <NInputNumber
            v-model:value="modal.form.impact"
            size="small"
            :min="1"
            :max="5"
            :show-button="false"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>不确定性（1-5）</label>
          <NInputNumber
            v-model:value="modal.form.uncertainty"
            size="small"
            :min="1"
            :max="5"
            :show-button="false"
            style="width: 100%"
          />
        </div>
        <div class="f-row span2">
          <label>风险描述</label>
          <NInput v-model:value="modal.form.desc" size="small" type="textarea" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="governance/emerging" />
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
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.card-extra {
  font-size: 12px;
  color: var(--pv-muted);
}
.bubble {
  width: 100%;
  height: auto;
  display: block;
}
.axis {
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.axis-text {
  font-size: 11px;
  fill: var(--pv-muted);
}
.bubble-hot {
  fill: var(--pv-error);
  fill-opacity: 0.72;
  cursor: pointer;
}
.bubble-normal {
  fill: var(--pv-primary);
  fill-opacity: 0.5;
  cursor: pointer;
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
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 260px;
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
.dt :deep(.nowrap) {
  white-space: nowrap;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr);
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

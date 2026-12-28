<script setup lang="ts">
// 20261225-chenweihua：FE-W15-01 合规义务库（来源 / 效力状态筛选、分页、映射链路抽屉、覆盖缺口统计）。
// 数据出口：complianceApi.obligation；互链控制清单 /audit/control/list、风险清单 /audit/risk/list。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCheckbox,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import DefenseLineTag from '../components/DefenseLineTag.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import PanelCard from '../components/PanelCard.vue';
import { complianceApi } from '../api/compliance-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ComplianceObligation, ObligationQuery } from '../demo/ext/compliance-core';
import {
  TraceDrawer,
  addTrace,
  batchRemoveRows,
  complianceState,
  genId,
  traceKey,
  upsertRow,
  useC02Depth
} from '../demo/ext/depth-C02';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ComplianceObligation' });

const router = useRouter();

const loading = ref(false);
const err = ref('');
const rows = ref<ComplianceObligation[]>([]);
const total = ref(0);
const stats = reactive({ total: 0, unmapped: 0, mapped: 0, updating: 0 });

const query = reactive<ObligationQuery & { keyword: string; pageNum: number; pageSize: number }>({
  sourceType: undefined,
  effectiveStatus: undefined,
  keyword: '',
  unmappedOnly: false,
  pageNum: 1,
  pageSize: 8
});

const SOURCE_MAP: Record<string, { label: string; type: 'info' | 'warning' | 'success' | 'default' }> = {
  LAW: { label: '法律法规', type: 'info' },
  REGULATION: { label: '监管规定', type: 'warning' },
  STANDARD: { label: '行业准则', type: 'success' },
  INTERNAL: { label: '内部制度', type: 'default' }
};
const SOURCE_OPTIONS = Object.entries(SOURCE_MAP).map(([value, v]) => ({ label: v.label, value }));

const EFFECTIVE_MAP: Record<string, { label: string; type: 'success' | 'error' | 'warning' }> = {
  EFFECTIVE: { label: '现行有效', type: 'success' },
  REPEALED: { label: '已废止', type: 'error' },
  UPDATING: { label: '修订中', type: 'warning' }
};
const EFFECTIVE_OPTIONS = Object.entries(EFFECTIVE_MAP).map(([value, v]) => ({ label: v.label, value }));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const detail = reactive({ show: false, data: null as ComplianceObligation | null });

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, stat] = await Promise.all([
      complianceApi.obligation.page({
        sourceType: query.sourceType,
        effectiveStatus: query.effectiveStatus,
        keyword: query.keyword.trim() || undefined,
        unmappedOnly: query.unmappedOnly || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      complianceApi.obligation.stats()
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    stats.total = stat.total;
    stats.unmapped = stat.unmapped;
    stats.mapped = stat.mapped;
    stats.updating = stat.updating;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
    toastError(e);
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.sourceType = undefined;
  query.effectiveStatus = undefined;
  query.keyword = '';
  query.unmappedOnly = false;
  query.pageNum = 1;
  load();
}

async function openDetail(row: ComplianceObligation): Promise<void> {
  try {
    detail.data = await complianceApi.obligation.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

function gotoControl(): void {
  router.push('/audit/control/list');
}

function gotoRisk(): void {
  router.push('/audit/risk/list');
}

// ---------------- C02 深度补齐：新增/编辑/删除/导出/轨迹 ----------------

const EXPORT_COLUMNS = [
  { title: '编号', key: 'code' },
  { title: '来源', format: (o: ComplianceObligation) => SOURCE_MAP[o.sourceType]?.label || o.sourceType },
  { title: '来源法规/制度', key: 'sourceName' },
  { title: '条款号', key: 'articleNo' },
  { title: '条款标题', key: 'title' },
  {
    title: '效力状态',
    format: (o: ComplianceObligation) => EFFECTIVE_MAP[o.effectiveStatus]?.label || o.effectiveStatus
  },
  { title: '映射状态', format: (o: ComplianceObligation) => (o.mapped ? '已映射' : '未映射') },
  { title: '责任部门', key: 'ownerDept' },
  { title: '发布日期', key: 'issueDate' },
  { title: '生效日期', key: 'effectiveDate' },
  { title: '复核周期', key: 'reviewCycle' }
];

const {
  traceShow,
  traceRows,
  openTraces,
  remove: removeObligation,
  exportCsvAll,
  exportWordAll
} = useC02Depth<ComplianceObligation>({
  entity: 'obligation',
  label: '合规义务',
  stateList: complianceState.obligations,
  baseName: '合规义务库',
  wordTitle: '合规义务清单（含映射链路）',
  columns: EXPORT_COLUMNS,
  fetchAll: async () => {
    const page = await complianceApi.obligation.page({
      sourceType: query.sourceType,
      effectiveStatus: query.effectiveStatus,
      keyword: query.keyword.trim() || undefined,
      unmappedOnly: query.unmappedOnly || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    return page.rows || [];
  },
  reload: load
});

const checkedKeys = ref<Array<string | number>>([]);
function onCheckChange(keys: Array<string | number>): void {
  checkedKeys.value = keys;
}
function batchRemoveSelected(): void {
  const keys = checkedKeys.value.map(String);
  if (!keys.length) return;
  batchRemoveRows({ list: complianceState.obligations, keys, entity: 'obligation', label: '合规义务', reload: load });
  checkedKeys.value = [];
}

const modalShow = ref(false);
const editingId = ref('');
const obForm = reactive({
  code: '',
  sourceType: 'LAW' as ComplianceObligation['sourceType'],
  sourceName: '',
  articleNo: '',
  title: '',
  requirementText: '',
  effectiveStatus: 'EFFECTIVE' as ComplianceObligation['effectiveStatus'],
  issueDate: null as string | null,
  effectiveDate: null as string | null,
  ownerDept: '',
  reviewCycle: '年度复核',
  mapped: false,
  stdName: '',
  processName: '',
  controlName: '',
  riskName: ''
});

function resetObForm(): void {
  Object.assign(obForm, {
    code: '',
    sourceType: 'LAW',
    sourceName: '',
    articleNo: '',
    title: '',
    requirementText: '',
    effectiveStatus: 'EFFECTIVE',
    issueDate: null,
    effectiveDate: null,
    ownerDept: '',
    reviewCycle: '年度复核',
    mapped: false,
    stdName: '',
    processName: '',
    controlName: '',
    riskName: ''
  });
}

function openCreate(): void {
  editingId.value = '';
  resetObForm();
  obForm.code = `OBL-NEW-${Date.now().toString(36).toUpperCase()}`;
  modalShow.value = true;
}

function openEdit(o: ComplianceObligation): void {
  editingId.value = o.id;
  resetObForm();
  Object.assign(obForm, {
    code: o.code,
    sourceType: o.sourceType,
    sourceName: o.sourceName,
    articleNo: o.articleNo,
    title: o.title,
    requirementText: o.requirementText,
    effectiveStatus: o.effectiveStatus,
    issueDate: o.issueDate || null,
    effectiveDate: o.effectiveDate || null,
    ownerDept: o.ownerDept,
    reviewCycle: o.reviewCycle,
    mapped: o.mapped,
    stdName: o.chain?.stdName || '',
    processName: o.chain?.processName || '',
    controlName: o.chain?.controlName || '',
    riskName: o.chain?.riskName || ''
  });
  modalShow.value = true;
}

function saveObligation(): void {
  if (!obForm.code.trim()) {
    toastError('请填写义务编号');
    return;
  }
  if (!obForm.title.trim()) {
    toastError('请填写条款标题');
    return;
  }
  if (!obForm.sourceName.trim()) {
    toastError('请填写来源法规 / 制度名称');
    return;
  }
  if (!obForm.ownerDept.trim()) {
    toastError('请填写责任部门');
    return;
  }
  if (!obForm.requirementText.trim()) {
    toastError('请填写条款要求');
    return;
  }
  const id = editingId.value || genId('OBL');
  const chain = obForm.mapped
    ? {
        obligationId: id,
        obligationName: obForm.title.trim(),
        stdName: obForm.stdName.trim() || null,
        processName: obForm.processName.trim() || null,
        controlName: obForm.controlName.trim() || null,
        controlId: null,
        riskName: obForm.riskName.trim() || null,
        riskId: null
      }
    : null;
  const row: ComplianceObligation = {
    id,
    code: obForm.code.trim(),
    sourceType: obForm.sourceType,
    sourceName: obForm.sourceName.trim(),
    articleNo: obForm.articleNo.trim(),
    title: obForm.title.trim(),
    requirementText: obForm.requirementText.trim(),
    effectiveStatus: obForm.effectiveStatus,
    issueDate: obForm.issueDate || '',
    effectiveDate: obForm.effectiveDate || '',
    ownerDept: obForm.ownerDept.trim(),
    reviewCycle: obForm.reviewCycle.trim(),
    mapped: obForm.mapped,
    chain
  };
  upsertRow(complianceState.obligations, row);
  addTrace(
    traceKey('obligation', id),
    editingId.value ? '编辑合规义务' : '新增合规义务',
    `${row.code} ${row.title}；映射状态：${row.mapped ? '已映射' : '未映射'}`
  );
  toastOk(editingId.value ? '义务条款已更新（演示内存态）' : '义务条款已新增（演示内存态）');
  modalShow.value = false;
  load();
}

const columns = [
  { type: 'selection' as const },
  { title: '编号', key: 'code', width: 130, render: (o: ComplianceObligation) => h('span', { class: 'mono' }, o.code) },
  {
    title: '来源',
    key: 'sourceType',
    width: 110,
    render: (o: ComplianceObligation) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: SOURCE_MAP[o.sourceType].type },
        () => SOURCE_MAP[o.sourceType].label
      )
  },
  {
    title: '条款标题',
    key: 'title',
    minWidth: 220,
    render: (o: ComplianceObligation) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(o) }, () => o.title),
        h('div', { class: 'cell-sub' }, `${o.sourceName} · ${o.articleNo}`)
      ])
  },
  {
    title: '效力状态',
    key: 'effectiveStatus',
    width: 100,
    render: (o: ComplianceObligation) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: EFFECTIVE_MAP[o.effectiveStatus].type },
        () => EFFECTIVE_MAP[o.effectiveStatus].label
      )
  },
  {
    title: '映射状态',
    key: 'mapped',
    width: 100,
    // 义务二元判断独立走发丝线描边口径，保留「已映射/未映射」业务词，不与缺陷分级或风险色标共用
    render: (o: ComplianceObligation) =>
      h(DefenseLineTag, {
        kind: 'COMPLIANCE_JUDGEMENT',
        code: o.mapped ? 'COMPLIANT' : 'NON_COMPLIANT',
        text: o.mapped ? '已映射' : '未映射'
      })
  },
  { title: '责任部门', key: 'ownerDept', width: 120, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'ops',
    width: 220,
    fixed: 'right' as const,
    render: (o: ComplianceObligation) =>
      h('div', { class: 'row-ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(o) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(o) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(o.id) }, () => '轨迹'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeObligation(o.id, o.code) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除义务条款「${o.code}」？仅影响演示内存数据，刷新恢复种子。`
          }
        )
      ])
  }
];

onMounted(load);
</script>

<template>
  <AuditPage
    title="合规义务库"
    desc="外部法规与内部制度拆解出的合规义务条款；映射链路贯通义务 → 制度 → 流程 → 控制 → 风险，未映射义务纳入缺口整改"
  >
    <PageAiAdvice page-key="compliance/obligation" />
    <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
    <template #actions>
      <AuditFilterBar>
        <NSelect
          v-model:value="query.sourceType"
          size="small"
          placeholder="来源类型"
          clearable
          :options="SOURCE_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.effectiveStatus"
          size="small"
          placeholder="效力状态"
          clearable
          :options="EFFECTIVE_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 法规 / 条款 / 责任部门"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
        <NButton size="small" type="primary" @click="openCreate">新增义务</NButton>
        <NPopconfirm @positive-click="batchRemoveSelected">
          <template #trigger>
            <NButton size="small" type="error" ghost :disabled="checkedKeys.length === 0">
              批量删除{{ checkedKeys.length ? `（已选 ${checkedKeys.length} 条）` : '' }}
            </NButton>
          </template>
          仅删除选中的 {{ checkedKeys.length }} 条演示内存数据，刷新页面后恢复种子，确认删除？
        </NPopconfirm>
        <NButton size="small" @click="exportCsvAll">导出 CSV</NButton>
        <NButton size="small" @click="exportWordAll">导出 Word</NButton>
      </AuditFilterBar>
    </template>
    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-num">{{ stats.total }}</span>
          <span class="kpi-label">义务条款总数</span>
        </div>
        <div class="kpi-card kpi-danger">
          <span class="kpi-num">{{ stats.unmapped }}</span>
          <span class="kpi-label">未映射义务（覆盖缺口）</span>
          <span class="kpi-sub">须映射到制度 / 流程 / 控制 / 风险</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ stats.mapped }}</span>
          <span class="kpi-label">已映射义务</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ stats.updating }}</span>
          <span class="kpi-label">修订中条款</span>
        </div>
      </div>

      <PanelCard title="义务条款清单">
        <template #extra>
          <NCheckbox v-model:checked="query.unmappedOnly" @update:checked="search">仅看未映射</NCheckbox>
        </template>
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ComplianceObligation) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onCheckChange"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的义务条款，可新增外部法规/内部制度拆解条款" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增义务</NButton>
              </template>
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

    <!-- 条款结构与映射链路抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.data" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.data.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="SOURCE_MAP[detail.data.sourceType].type">
              {{ SOURCE_MAP[detail.data.sourceType].label }}
            </NTag>
            <NTag size="small" :bordered="false" :type="EFFECTIVE_MAP[detail.data.effectiveStatus].type">
              {{ EFFECTIVE_MAP[detail.data.effectiveStatus].label }}
            </NTag>
            <span class="mono">{{ detail.data.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>来源法规 / 制度</label>
            {{ detail.data.sourceName }}
          </div>
          <div>
            <label>条款编号</label>
            {{ detail.data.articleNo }}
          </div>
          <div>
            <label>责任部门</label>
            {{ detail.data.ownerDept }}
          </div>
          <div>
            <label>发布日期</label>
            {{ detail.data.issueDate }}
          </div>
          <div>
            <label>生效日期</label>
            {{ detail.data.effectiveDate }}
          </div>
          <div>
            <label>复核周期</label>
            {{ detail.data.reviewCycle }}
          </div>
        </div>

        <div class="d-block">
          <label>条款要求</label>
          <p>{{ detail.data.requirementText }}</p>
        </div>

        <div class="sub-title">映射链路（义务 → 制度 → 流程 → 控制 → 风险）</div>
        <div v-if="detail.data.chain" class="chain">
          <div class="chain-node">
            <div class="chain-tag">义务</div>
            <div class="chain-name">{{ detail.data.chain.obligationName }}</div>
          </div>
          <div class="chain-arrow">→</div>
          <div class="chain-node">
            <div class="chain-tag">制度</div>
            <div class="chain-name">{{ detail.data.chain.stdName || '未映射' }}</div>
          </div>
          <div class="chain-arrow">→</div>
          <div class="chain-node">
            <div class="chain-tag">流程</div>
            <div class="chain-name">{{ detail.data.chain.processName || '未映射' }}</div>
          </div>
          <div class="chain-arrow">→</div>
          <div class="chain-node">
            <div class="chain-tag">控制</div>
            <div class="chain-name">{{ detail.data.chain.controlName || '未映射' }}</div>
          </div>
          <div class="chain-arrow">→</div>
          <div class="chain-node">
            <div class="chain-tag">风险</div>
            <div class="chain-name">{{ detail.data.chain.riskName || '未映射' }}</div>
          </div>
        </div>
        <NEmpty v-else description="该义务尚未映射到制度 / 流程 / 控制 / 风险，纳入覆盖缺口整改清单。" size="small" />

        <div class="d-actions">
          <NButton
            size="small"
            type="primary"
            @click="
              detail.show = false;
              openEdit(detail.data!);
            "
          >
            编辑条款
          </NButton>
          <NButton size="small" @click="openTraces(detail.data!.id)">操作轨迹</NButton>
          <NPopconfirm
            @positive-click="
              removeObligation(detail.data!.id, detail.data!.code);
              detail.show = false;
            "
          >
            <template #trigger>
              <NButton size="small" type="error">删除</NButton>
            </template>
            确认删除该义务条款？仅影响演示内存数据，刷新恢复种子。
          </NPopconfirm>
          <NButton size="small" @click="gotoControl">查看控制清单</NButton>
          <NButton size="small" @click="gotoRisk">查看风险清单</NButton>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑义务 -->
    <NModal
      v-model:show="modalShow"
      preset="card"
      :title="editingId ? '编辑合规义务' : '新增合规义务'"
      style="width: 760px"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="104px" size="small">
        <div class="form-grid">
          <NFormItem label="义务编号" required>
            <NInput v-model:value="obForm.code" />
          </NFormItem>
          <NFormItem label="来源类型" required>
            <NSelect v-model:value="obForm.sourceType" :options="SOURCE_OPTIONS" />
          </NFormItem>
          <NFormItem label="来源名称" required>
            <NInput v-model:value="obForm.sourceName" placeholder="法规 / 监管规定 / 制度名称" />
          </NFormItem>
          <NFormItem label="条款编号">
            <NInput v-model:value="obForm.articleNo" placeholder="如 第十七条" />
          </NFormItem>
          <NFormItem label="条款标题" required>
            <NInput v-model:value="obForm.title" />
          </NFormItem>
          <NFormItem label="责任部门" required>
            <NInput v-model:value="obForm.ownerDept" />
          </NFormItem>
          <NFormItem label="发布日期">
            <NDatePicker
              v-model:formatted-value="obForm.issueDate"
              type="date"
              value-format="yyyy-MM-dd"
              style="width: 100%"
            />
          </NFormItem>
          <NFormItem label="生效日期">
            <NDatePicker
              v-model:formatted-value="obForm.effectiveDate"
              type="date"
              value-format="yyyy-MM-dd"
              style="width: 100%"
            />
          </NFormItem>
          <NFormItem label="效力状态">
            <NSelect v-model:value="obForm.effectiveStatus" :options="EFFECTIVE_OPTIONS" />
          </NFormItem>
          <NFormItem label="复核周期">
            <NInput v-model:value="obForm.reviewCycle" placeholder="如 年度复核" />
          </NFormItem>
        </div>
        <NFormItem label="条款要求" required>
          <NInput v-model:value="obForm.requirementText" type="textarea" :rows="3" />
        </NFormItem>
        <NFormItem label="已映射链路">
          <NSwitch v-model:value="obForm.mapped">
            <template #checked>已映射</template>
            <template #unchecked>未映射</template>
          </NSwitch>
        </NFormItem>
        <template v-if="obForm.mapped">
          <div class="form-grid">
            <NFormItem label="制度名称"><NInput v-model:value="obForm.stdName" /></NFormItem>
            <NFormItem label="流程名称"><NInput v-model:value="obForm.processName" /></NFormItem>
            <NFormItem label="控制名称"><NInput v-model:value="obForm.controlName" /></NFormItem>
            <NFormItem label="风险名称"><NInput v-model:value="obForm.riskName" /></NFormItem>
          </div>
        </template>
      </NForm>
      <template #footer>
        <NButton @click="modalShow = false">取消</NButton>
        <NButton type="primary" @click="saveObligation">保存</NButton>
      </template>
    </NModal>

    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="合规义务操作轨迹" />
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  min-width: 0;
}
.kpi-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-text-2);
}
.kpi-sub {
  font-size: 12px;
  color: var(--pv-muted);
}
.kpi-danger .kpi-num {
  color: var(--pv-error);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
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
.dt :deep(.cell-sub) {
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
.d-meta .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 16px;
  margin: 12px 0;
  padding: 12px 0;
  border-top: 1px solid var(--pv-border-soft);
  border-bottom: 1px solid var(--pv-border-soft);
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
.sub-title {
  margin: 12px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.chain {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.chain-node {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
}
.chain-tag {
  font-size: 11px;
  color: var(--pv-muted);
}
.chain-name {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text);
}
.chain-arrow {
  text-align: center;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-actions {
  display: flex;
  gap: 12px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
  flex-wrap: wrap;
}
.row-ops {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 12px;
}
</style>

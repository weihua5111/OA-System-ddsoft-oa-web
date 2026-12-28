<script setup lang="ts">
// 20261225-chenweihua：FE-W15-02 合规风险点库（分类 / 等级 / 年度评估筛选、分页、TOP 风险清单、新增 / 编辑弹窗、详情抽屉）。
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import PanelCard from '../components/PanelCard.vue';
import { complianceApi } from '../api/compliance-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type {
  ComplianceRiskPoint,
  RiskCategory,
  RiskLevel,
  RiskPointCmd,
  RiskPointQuery
} from '../demo/ext/compliance-core';
import {
  TraceDrawer,
  addTrace,
  batchRemoveRows,
  complianceState,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ComplianceRisk' });

const loading = ref(false);
const err = ref('');
const rows = ref<ComplianceRiskPoint[]>([]);
const total = ref(0);
const top = ref<ComplianceRiskPoint[]>([]);

const query = reactive<RiskPointQuery & { keyword: string; pageNum: number; pageSize: number }>({
  category: undefined,
  level: undefined,
  keyword: '',
  year: undefined,
  pageNum: 1,
  pageSize: 8
});

const YEAR_OPTIONS = [
  { label: '2026 年度', value: '2026' },
  { label: '2025 年度', value: '2025' }
];

const CATEGORY_MAP: Record<RiskCategory, string> = {
  MARKET: '市场交易',
  SAFETY: '安全环保',
  QUALITY: '产品质量',
  LABOR: '劳动用工',
  TAX: '财务税收',
  IP: '知识产权',
  PARTNER: '商业伙伴',
  INDUSTRY: '行业专项'
};
const CATEGORY_OPTIONS = (Object.keys(CATEGORY_MAP) as RiskCategory[]).map(v => ({ label: CATEGORY_MAP[v], value: v }));

const LEVEL_MAP: Record<RiskLevel, { label: string; type: 'error' | 'warning' | 'success' }> = {
  HIGH: { label: '高', type: 'error' },
  MEDIUM: { label: '中', type: 'warning' },
  LOW: { label: '低', type: 'success' }
};
const LEVEL_OPTIONS = (Object.keys(LEVEL_MAP) as RiskLevel[]).map(v => ({ label: LEVEL_MAP[v].label, value: v }));

const STATUS_MAP: Record<string, string> = {
  OPEN: '待缓解',
  MITIGATED: '已缓解',
  CLOSED: '已关闭'
};

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, topList] = await Promise.all([
      complianceApi.risk.page({
        category: query.category,
        level: query.level,
        keyword: query.keyword.trim() || undefined,
        year: query.year,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      complianceApi.risk.top(5)
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    top.value = topList;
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
  query.category = undefined;
  query.level = undefined;
  query.keyword = '';
  query.year = undefined;
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, data: null as ComplianceRiskPoint | null });

async function openDetail(row: ComplianceRiskPoint): Promise<void> {
  try {
    detail.data = await complianceApi.risk.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    category: 'MARKET' as RiskCategory,
    name: '',
    description: '',
    inherentScore: 10,
    residualScore: 7,
    ownerName: ''
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = { category: 'MARKET', name: '', description: '', inherentScore: 10, residualScore: 7, ownerName: '' };
  modal.show = true;
}

function openEdit(row: ComplianceRiskPoint): void {
  modal.mode = 'edit';
  modal.id = row.id;
  modal.form = {
    category: row.category,
    name: row.name,
    description: row.description,
    inherentScore: row.inherentScore,
    residualScore: row.residualScore,
    ownerName: row.ownerName
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写风险点名称');
    return;
  }
  const cmd: RiskPointCmd = {
    category: modal.form.category,
    name: modal.form.name.trim(),
    description: modal.form.description,
    inherentScore: modal.form.inherentScore,
    residualScore: modal.form.residualScore,
    ownerName: modal.form.ownerName
  };
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      const newId = await complianceApi.risk.create(cmd);
      addTrace(
        traceKey('risk', newId),
        '新增合规风险点',
        `${cmd.name}；分类 ${CATEGORY_MAP[cmd.category]}，固有 ${cmd.inherentScore} / 剩余 ${cmd.residualScore}`
      );
      toastOk('风险点已创建');
    } else {
      await complianceApi.risk.update(modal.id, cmd);
      addTrace(
        traceKey('risk', modal.id),
        '编辑合规风险点',
        `${cmd.name}；固有 ${cmd.inherentScore} / 剩余 ${cmd.residualScore}`
      );
      toastOk('风险点已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- C02 深度：删除 / 导出 / 状态流转 / 控制关联 / 轨迹 ----------------

const EXPORT_COLUMNS = [
  { title: '编号', key: 'code' },
  { title: '风险点名称', key: 'name' },
  { title: '分类', format: (r: ComplianceRiskPoint) => CATEGORY_MAP[r.category] },
  { title: '固有分值', key: 'inherentScore' },
  { title: '剩余分值', key: 'residualScore' },
  { title: '等级', format: (r: ComplianceRiskPoint) => LEVEL_MAP[r.level].label },
  { title: '状态', format: (r: ComplianceRiskPoint) => STATUS_MAP[r.status] || r.status },
  { title: '责任人', key: 'ownerName' },
  { title: '风险描述', key: 'description' }
];

const {
  traceShow,
  traceRows,
  openTraces,
  remove: removeRisk,
  exportCsvAll,
  exportWordAll
} = useC02Depth<ComplianceRiskPoint>({
  entity: 'risk',
  label: '合规风险点',
  stateList: complianceState.risks,
  baseName: '合规风险点库',
  wordTitle: '合规风险点清单',
  columns: EXPORT_COLUMNS,
  fetchAll: async () => {
    const page = await complianceApi.risk.page({
      category: query.category,
      level: query.level,
      keyword: query.keyword.trim() || undefined,
      year: query.year,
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
  batchRemoveRows({ list: complianceState.risks, keys, entity: 'risk', label: '合规风险点', reload: load });
  checkedKeys.value = [];
}

/** 状态机：OPEN 待缓解 → MITIGATED 已缓解 → CLOSED 已关闭；CLOSED/MITIGATED 可重开 */
const RISK_FLOW: Record<
  ComplianceRiskPoint['status'],
  Array<{ to: ComplianceRiskPoint['status']; label: string; confirm: string; type: 'warning' | 'success' | 'default' }>
> = {
  OPEN: [
    { to: 'MITIGATED', label: '标记已缓解', confirm: '确认该风险点已落实缓解控制并标记为「已缓解」？', type: 'warning' }
  ],
  MITIGATED: [
    { to: 'CLOSED', label: '关闭风险', confirm: '确认关闭该风险点？关闭后仍可重新打开。', type: 'success' },
    { to: 'OPEN', label: '重新打开', confirm: '确认重新打开该风险点？', type: 'default' }
  ],
  CLOSED: [{ to: 'OPEN', label: '重新打开', confirm: '确认重新打开已关闭的风险点？', type: 'default' }]
};

function changeStatus(r: ComplianceRiskPoint, to: ComplianceRiskPoint['status']): void {
  const allowed = RISK_FLOW[r.status]?.some(x => x.to === to);
  if (!allowed) {
    toastError(`当前状态「${STATUS_MAP[r.status]}」不允许流转到「${STATUS_MAP[to]}」`);
    return;
  }
  const target = complianceState.risks.find(x => x.id === r.id);
  if (!target) {
    toastError('风险点不存在或已被删除');
    return;
  }
  target.status = to;
  addTrace(traceKey('risk', r.id), '风险状态流转', `${r.code}：${STATUS_MAP[r.status]} → ${STATUS_MAP[to]}`);
  toastOk(`风险点已流转为「${STATUS_MAP[to]}」`);
  load();
  if (detail.data?.id === r.id) openDetail(r);
}

// 缓解控制关联维护（演示内存态，可新增 / 解除）
const newControlName = ref('');
function addControl(): void {
  const name = newControlName.value.trim();
  if (!name || !detail.data) {
    toastError('请填写控制名称');
    return;
  }
  const target = complianceState.risks.find(x => x.id === detail.data?.id);
  if (!target) {
    toastError('风险点不存在');
    return;
  }
  if (target.controls.some(c => c.controlName === name)) {
    toastError('该控制已关联，请勿重复添加');
    return;
  }
  target.controls.push({ controlId: `CTRL-NEW-${Date.now().toString(36).toUpperCase()}`, controlName: name });
  addTrace(traceKey('risk', target.id), '关联缓解控制', `新增控制关联：${name}`);
  newControlName.value = '';
  toastOk('已关联缓解控制（演示内存态）');
  openDetail(target);
}

function removeControl(controlId: string): void {
  if (!detail.data) return;
  const target = complianceState.risks.find(x => x.id === detail.data?.id);
  if (!target) return;
  const idx = target.controls.findIndex(c => c.controlId === controlId);
  if (idx >= 0) {
    const [removed] = target.controls.splice(idx, 1);
    addTrace(traceKey('risk', target.id), '解除控制关联', `解除：${removed.controlName}`);
    toastOk('已解除控制关联');
    openDetail(target);
  }
}

const columns = [
  { type: 'selection' as const },
  { title: '编号', key: 'code', width: 120, render: (r: ComplianceRiskPoint) => h('span', { class: 'mono' }, r.code) },
  {
    title: '风险点',
    key: 'name',
    minWidth: 180,
    render: (r: ComplianceRiskPoint) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  { title: '分类', key: 'category', width: 100, render: (r: ComplianceRiskPoint) => CATEGORY_MAP[r.category] },
  {
    title: '固有 / 剩余',
    key: 'score',
    width: 100,
    render: (r: ComplianceRiskPoint) =>
      h('span', { class: 'num' }, [`${r.inherentScore} → `, h('b', null, String(r.residualScore))])
  },
  {
    title: '等级',
    key: 'level',
    width: 80,
    render: (r: ComplianceRiskPoint) =>
      h(NTag, { size: 'small', bordered: false, type: LEVEL_MAP[r.level].type }, () => LEVEL_MAP[r.level].label)
  },
  { title: '状态', key: 'status', width: 90, render: (r: ComplianceRiskPoint) => STATUS_MAP[r.status] || r.status },
  {
    title: '操作',
    key: 'ops',
    width: 240,
    fixed: 'right' as const,
    render: (r: ComplianceRiskPoint) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(r.id) }, () => '轨迹'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRisk(r.id, r.code) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除风险点「${r.name}」？仅影响演示内存数据。`
          }
        )
      ])
  }
];

onMounted(load);
</script>

<template>
  <AuditPage
    title="合规风险点库"
    desc="按业务类别归集的合规风险点，含年度评估结论、固有 / 剩余风险打分与缓解控制；TOP 风险按剩余分值排序"
  >
    <PageAiAdvice page-key="compliance/risk" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="风险分类"
          clearable
          :options="CATEGORY_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="风险等级"
          clearable
          :options="LEVEL_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="评估年度"
          clearable
          :options="YEAR_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 名称 / 责任人"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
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
      <NButton size="small" type="primary" @click="openCreate">新增风险点</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <div class="layout">
        <PanelCard title="风险点清单">
          <NDataTable
            class="dt"
            :columns="columns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ComplianceRiskPoint) => r.id"
            :checked-row-keys="checkedKeys"
            @update:checked-row-keys="onCheckChange"
          >
            <template #empty>
              <NEmpty description="暂无符合条件的风险点，可新增合规风险点" size="small">
                <template #extra>
                  <NButton size="small" type="primary" @click="openCreate">新增风险点</NButton>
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

        <PanelCard title="TOP 风险清单" extra="按剩余风险分值排序">
          <div class="top-list">
            <div v-for="(r, i) in top" :key="r.id" class="top-row">
              <div class="top-rank" :class="`rank-${i + 1}`">{{ i + 1 }}</div>
              <div class="top-body">
                <div class="top-name">{{ r.name }}</div>
                <div class="top-meta">
                  <span>{{ CATEGORY_MAP[r.category] }}</span>
                  <NTag size="tiny" :bordered="false" :type="LEVEL_MAP[r.level].type">
                    {{ LEVEL_MAP[r.level].label }}
                  </NTag>
                  <span class="mono">剩余 {{ r.residualScore }}</span>
                </div>
                <div class="bar">
                  <div class="bar-track">
                    <div class="bar-fill" :style="{ width: `${(r.residualScore / 25) * 100}%` }"></div>
                  </div>
                </div>
              </div>
            </div>
            <div v-if="!top.length"><NEmpty description="暂无风险点" size="small" /></div>
          </div>
        </PanelCard>
      </div>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.data" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.data.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false">{{ CATEGORY_MAP[detail.data.category] }}</NTag>
            <NTag size="small" :bordered="false" :type="LEVEL_MAP[detail.data.level].type">
              {{ LEVEL_MAP[detail.data.level].label }}风险
            </NTag>
            <span class="mono">{{ detail.data.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>固有风险分值</label>
            {{ detail.data.inherentScore }}
          </div>
          <div>
            <label>剩余风险分值</label>
            {{ detail.data.residualScore }}
          </div>
          <div>
            <label>状态</label>
            {{ STATUS_MAP[detail.data.status] || detail.data.status }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.data.ownerName || '-' }}
          </div>
        </div>

        <div class="d-block">
          <label>风险描述</label>
          <p>{{ detail.data.description || '-' }}</p>
        </div>

        <div class="sub-title">缓解控制（关联可维护）</div>
        <div v-if="detail.data.controls.length" class="chip-list">
          <NTag
            v-for="c in detail.data.controls"
            :key="c.controlId"
            size="small"
            :bordered="false"
            type="info"
            closable
            @close="removeControl(c.controlId)"
          >
            {{ c.controlName }}
          </NTag>
        </div>
        <div v-else><NEmpty description="暂无挂载缓解控制，可在下方新增关联。" size="small" /></div>
        <div class="control-add">
          <NInput
            v-model:value="newControlName"
            size="small"
            placeholder="输入控制名称后关联，如：合同合规审查控制点"
            @keyup.enter="addControl"
          />
          <NButton size="small" type="primary" @click="addControl">关联控制</NButton>
        </div>

        <div class="sub-title">年度评估</div>
        <div v-if="detail.data.assessment" class="assess">
          <div class="assess-head">
            <span>{{ detail.data.assessment.assessPeriod }}</span>
            <span class="mono">
              {{ detail.data.assessment.assessedAt }} · {{ detail.data.assessment.assessorName }}
            </span>
          </div>
          <p>{{ detail.data.assessment.conclusion }}</p>
        </div>
        <NEmpty v-else description="本年度尚未开展评估。" size="small" />

        <div class="d-actions">
          <NButton size="small" type="primary" @click="openEdit(detail.data!)">编辑</NButton>
          <NButton size="small" @click="openTraces(detail.data!.id)">操作轨迹</NButton>
          <NPopconfirm
            v-for="flow in RISK_FLOW[detail.data!.status]"
            :key="flow.to"
            @positive-click="changeStatus(detail.data!, flow.to)"
          >
            <template #trigger>
              <NButton size="small" :type="flow.type">{{ flow.label }}</NButton>
            </template>
            {{ flow.confirm }}
          </NPopconfirm>
          <NPopconfirm
            @positive-click="
              removeRisk(detail.data!.id, detail.data!.code);
              detail.show = false;
            "
          >
            <template #trigger>
              <NButton size="small" type="error">删除</NButton>
            </template>
            确认删除该风险点？仅影响演示内存数据。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="合规风险点操作轨迹" />

    <!-- 新增 / 编辑弹窗 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.mode === 'create' ? '新增合规风险点' : '编辑合规风险点'"
      style="width: 680px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            风险点名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.name"
            size="small"
            maxlength="120"
            placeholder="如：个人信息违规收集与泄露风险"
          />
        </div>
        <div class="f-row">
          <label>
            风险分类
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.category" size="small" :options="CATEGORY_OPTIONS" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" placeholder="部门-姓名" />
        </div>
        <div class="f-row">
          <label>固有风险分值</label>
          <NInputNumber v-model:value="modal.form.inherentScore" size="small" :min="1" :max="25" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>剩余风险分值</label>
          <NInputNumber v-model:value="modal.form.residualScore" size="small" :min="1" :max="25" style="width: 100%" />
        </div>
        <div class="f-row span2">
          <label>风险描述</label>
          <NInput v-model:value="modal.form.description" type="textarea" size="small" :rows="3" maxlength="500" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>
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
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: 1fr;
  }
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.num b) {
  color: var(--pv-text);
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
  flex-wrap: wrap;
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
.top-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.top-row {
  display: flex;
  gap: 10px;
  min-width: 0;
}
.top-rank {
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  border-radius: var(--pv-radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
  background: var(--pv-fill);
}
.top-rank.rank-1 {
  color: #fff;
  background: var(--pv-error);
}
.top-rank.rank-2 {
  color: #fff;
  background: #d9622b;
}
.top-rank.rank-3 {
  color: #fff;
  background: #d99a1c;
}
.top-body {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.top-name {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.4;
}
.top-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
}
.top-meta .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.bar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.bar-track {
  flex: 1 1 auto;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-warning);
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
.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.assess {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
}
.assess-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 4px;
  color: var(--pv-text);
}
.assess-head .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.assess p {
  margin: 0;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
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
.control-add {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
.d-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
</style>

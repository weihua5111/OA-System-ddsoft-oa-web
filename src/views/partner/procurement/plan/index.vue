<script setup lang="ts">
// 20261115-mavis：采购方案与立项页（内部作业台，方案查看 + 试算编辑）。
// 依赖：demo/procurement（项目/标段/字典）、PvPage/PvSearchBar。被依赖：路由 /partner/procurement/plan。
// 约束：演示数据不支持落库，保存只做权重与限价校验并提示；
//       状态与枚举一律经字典映射中文；表单按规范用 NForm + label-placement=left + size=small。
import { type ComponentPublicInstance, computed, h, reactive, ref, watch } from 'vue';
import { type DataTableColumns, NButton, NSpace } from 'naive-ui';
import PvPage from '../../components/PvPage.vue';
import PvSearchBar from '../../components/PvSearchBar.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';
import {
  EVAL_METHODS,
  PROCURE_METHODS,
  PROJECT_CATEGORIES,
  evalMethodLabel,
  lotsOf,
  pdb,
  procureMethodLabel,
  projectCategoryLabel,
  projectStatusLabel
} from '../../demo/procurement';
import type { EvalMethod, ProcureMethod, ProjectStatus, TenderProject } from '../../demo/procurement';
import { pushToast } from '../../demo/store';

defineOptions({ name: 'PqProcurementPlan' });

const keyword = ref('');
const categoryFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);

const categoryOptions = PROJECT_CATEGORIES.map(k => ({ label: projectCategoryLabel[k], value: k }));
const statusOptions = (Object.keys(projectStatusLabel) as ProjectStatus[]).map(k => ({
  label: projectStatusLabel[k],
  value: k
}));

const filterDefs = [
  { key: 'category', label: '品类', options: categoryOptions },
  { key: 'status', label: '状态', options: statusOptions }
];

const filterValues = computed(() => ({
  category: categoryFilter.value,
  status: statusFilter.value
}));

function onFilterChange(key: string, value: string | null): void {
  if (key === 'category') categoryFilter.value = value;
  else statusFilter.value = value;
}

function resetAll(): void {
  keyword.value = '';
  categoryFilter.value = null;
  statusFilter.value = null;
}

const filtered = computed(() =>
  pdb.projects.filter(p => {
    if (keyword.value) {
      const key = keyword.value.toLowerCase();
      const hit = `${p.code}${p.name}${p.orgName}`.toLowerCase().includes(key);
      if (!hit) return false;
    }
    if (categoryFilter.value && p.category !== categoryFilter.value) return false;
    if (statusFilter.value && p.status !== statusFilter.value) return false;
    return true;
  })
);

/** 20261226-chenweihua：表格分页（每页 10 条）；筛选条件变化回到第 1 页，避免停在空页 */
const pagination = reactive({ page: 1, pageSize: 10 });
watch([keyword, categoryFilter, statusFilter], () => {
  pagination.page = 1;
});
// 20261226-chenweihua：每页条数按表格可用高度现算（兜底 10 条），写回 pagination.pageSize
const { setTable: setTableRaw } = useFitPageSize({ fallback: 10, count: () => filtered.value.length, pagination });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const methodOptions = PROCURE_METHODS.map(k => ({ label: procureMethodLabel[k], value: k }));
const evalMethodOptions = EVAL_METHODS.map(k => ({ label: evalMethodLabel[k], value: k }));

/** 评标办法对应的权重预设（与标段默认权重一致，供表单试算） */
const WEIGHT_PRESET: Record<EvalMethod, { price: number; tech: number; commercial: number; delivery: number }> = {
  comprehensive: { price: 0.4, tech: 0.35, commercial: 0.15, delivery: 0.1 },
  evaluated_lowest: { price: 0.6, tech: 0.2, commercial: 0.1, delivery: 0.1 },
  lowest_price: { price: 1, tech: 0, commercial: 0, delivery: 0 }
};

interface DraftLot {
  id: string;
  lotNo: string;
  title: string;
  budget: number;
  cap: number;
}

const drawerShow = ref(false);
const draft = reactive({
  projectId: '',
  name: '',
  code: '',
  method: 'public_tender' as ProcureMethod,
  cap: 0,
  evalMethod: 'comprehensive' as EvalMethod,
  weights: { price: 0.4, tech: 0.35, commercial: 0.15, delivery: 0.1 },
  lots: [] as DraftLot[]
});

const weightTotal = computed(() =>
  Number((draft.weights.price + draft.weights.tech + draft.weights.commercial + draft.weights.delivery).toFixed(3))
);

const draftProject = computed(() => pdb.projects.find(p => p.id === draft.projectId));

/** 打开方案抽屉：以首标段为方案基准，带出采购方式、限价、评标办法与权重 */
function openPlan(project: TenderProject): void {
  const lots = lotsOf(project.id);
  const first = lots[0];
  draft.projectId = project.id;
  draft.name = project.name;
  draft.code = project.code;
  draft.method = project.method;
  draft.cap = first ? first.cap : project.cap;
  draft.evalMethod = first ? first.evalMethod : 'comprehensive';
  draft.weights = { ...(first ? first.weights : WEIGHT_PRESET.comprehensive) };
  draft.lots = lots.map(l => ({
    id: l.id,
    lotNo: l.lotNo,
    title: l.title,
    budget: l.budget,
    cap: l.cap
  }));
  drawerShow.value = true;
}

/** 切换评标办法时带出对应权重预设 */
function onEvalMethodChange(value: string): void {
  const method = value as EvalMethod;
  draft.evalMethod = method;
  draft.weights = { ...(WEIGHT_PRESET[method] ?? WEIGHT_PRESET.comprehensive) };
}

/** 采购方式变更 */
function onMethodChange(value: string): void {
  draft.method = value as ProcureMethod;
}

/** 最高限价变更 */
function onCapChange(value: number | null): void {
  if (value !== null) draft.cap = value;
}

/** 抽屉开关 */
function onDrawerShow(value: boolean): void {
  drawerShow.value = value;
}

function setWeight(key: keyof typeof draft.weights, value: number | null): void {
  if (value === null) return;
  draft.weights[key] = value;
}

function savePlan(): void {
  if (Math.abs(weightTotal.value - 1) > 0.001) {
    pushToast('error', `评分权重合计为 ${weightTotal.value}，须等于 1`);
    return;
  }
  if (draft.cap <= 0) {
    pushToast('error', '最高限价必须大于 0');
    return;
  }
  pushToast('info', '方案校验通过（演示数据不支持保存，未写回后台）');
}

// 20261226-chenweihua：抽屉内标段表每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableBRaw, pagination: paginationB } = useFitPageSize({
  fallback: 10,
  count: () => draft.lots.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableB = (el: Element | ComponentPublicInstance | null): void => {
  setTableBRaw(el as unknown as Parameters<typeof setTableBRaw>[0]);
};

const draftLotColumns: DataTableColumns<DraftLot> = [
  { title: '标段号', key: 'lotNo', width: 100 },
  { title: '标段名称', key: 'title', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '预算(万元)', key: 'budget', width: 120, render: l => l.budget.toLocaleString('zh-CN') },
  {
    title: '最高限价(万元)',
    key: 'cap',
    width: 160,
    render: l =>
      h(NInputNumber, {
        value: l.cap,
        min: 0,
        step: 10,
        size: 'small',
        class: 'field-input',
        'onUpdate:value': (value: number | null) => {
          if (value !== null) l.cap = value;
        }
      })
  }
];

const columns: DataTableColumns<TenderProject> = [
  { title: '项目编号', key: 'code', width: 140 },
  { title: '项目名称', key: 'name', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '品类', key: 'category', width: 110, render: p => projectCategoryLabel[p.category] },
  { title: '采购方式', key: 'method', width: 120, render: p => procureMethodLabel[p.method] },
  {
    title: '预算金额(万元)',
    key: 'budget',
    width: 140,
    render: p => p.budget.toLocaleString('zh-CN', { maximumFractionDigits: 1 })
  },
  {
    title: '标段数',
    key: 'lots',
    width: 90,
    render: p => `${lotsOf(p.id).length} 个`
  },
  { title: '状态', key: 'status', width: 110, render: p => projectStatusLabel[p.status] },
  {
    title: '操作',
    key: 'actions',
    width: 110,
    render: p =>
      h(NSpace, { size: 4 }, () => [
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openPlan(p) }, () => '方案')
      ])
  }
];

watch(drawerShow, show => {
  if (!show) draft.projectId = '';
});
</script>

<template>
  <PvPage title="采购方案与立项" desc="按项目查看采购方式、最高限价、评标办法与权重、标段划分及里程碑节点">
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索项目编号 / 名称 / 采购单位"
        keyword-width="240px"
        :filters="filterDefs"
        :values="filterValues"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilterChange"
        @reset="resetAll"
      >
        <template #actions>
          <NButton @click="pushToast('info', '演示数据不支持新建立项，请从需求计划导入')">＋ 新建需求</NButton>
        </template>
      </PvSearchBar>
    </template>

    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="filtered"
      :row-key="(row: TenderProject) => row.id"
      :bordered="false"
      size="small"
      :max-height="560"
      :pagination="pagination"
    />

    <NDrawer :show="drawerShow" :width="600" placement="right" @update:show="onDrawerShow">
      <NDrawerContent :title="draft.name" closable>
        <!-- NDrawerContent 仅支持 default/header/footer，无 header-extra 插槽（原内容运行时不渲染）；状态标签已在下方时间线展示，移除该死插槽。 -->

        <NForm label-placement="left" label-width="90" size="small">
          <NFormItem label="项目编号">
            <span>{{ draft.code }}</span>
          </NFormItem>
          <NFormItem label="采购方式">
            <NSelect :value="draft.method" :options="methodOptions" @update:value="onMethodChange" />
          </NFormItem>
          <NFormItem label="最高限价">
            <NInputNumber class="field-full" :value="draft.cap" :min="0" :step="10" @update:value="onCapChange" />
          </NFormItem>
          <NFormItem label="评标办法">
            <NSelect :value="draft.evalMethod" :options="evalMethodOptions" @update:value="onEvalMethodChange" />
          </NFormItem>
          <NFormItem label="价格权重">
            <NInputNumber
              class="field-full"
              :value="draft.weights.price"
              :min="0"
              :max="1"
              :step="0.05"
              @update:value="(v: number | null) => setWeight('price', v)"
            />
          </NFormItem>
          <NFormItem label="技术权重">
            <NInputNumber
              class="field-full"
              :value="draft.weights.tech"
              :min="0"
              :max="1"
              :step="0.05"
              @update:value="(v: number | null) => setWeight('tech', v)"
            />
          </NFormItem>
          <NFormItem label="商务权重">
            <NInputNumber
              class="field-full"
              :value="draft.weights.commercial"
              :min="0"
              :max="1"
              :step="0.05"
              @update:value="(v: number | null) => setWeight('commercial', v)"
            />
          </NFormItem>
          <NFormItem label="交期权重">
            <NInputNumber
              class="field-full"
              :value="draft.weights.delivery"
              :min="0"
              :max="1"
              :step="0.05"
              @update:value="(v: number | null) => setWeight('delivery', v)"
            />
          </NFormItem>
        </NForm>

        <NAlert
          :type="Math.abs(weightTotal - 1) > 0.001 ? 'warning' : 'success'"
          :bordered="false"
          class="weight-alert"
        >
          评分权重合计 {{ weightTotal }}，须等于 1
        </NAlert>

        <div class="block">
          <div class="block-head">标段划分</div>
          <NDataTable
            :ref="setTableB"
            :columns="draftLotColumns"
            :data="draft.lots"
            :row-key="(row: DraftLot) => row.id"
            :bordered="false"
            size="small"
            :pagination="paginationB"
          />
        </div>

        <div class="block">
          <div class="block-head">里程碑时间节点</div>
          <NTimeline v-if="draftProject">
            <NTimelineItem
              v-for="item in draftProject.milestones"
              :key="item.key"
              :type="item.done ? 'success' : 'default'"
              :title="item.label"
              :time="new Date(item.at).toLocaleDateString('zh-CN')"
            >
              {{ item.done ? '已完成' : '未开始' }}
            </NTimelineItem>
          </NTimeline>
          <NEmpty v-else description="暂无里程碑" />
        </div>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="drawerShow = false">取消</NButton>
            <NButton type="primary" @click="savePlan">保存方案</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </PvPage>
</template>

<style scoped>
.field-full,
.field-input {
  width: 100%;
}

.weight-alert {
  margin-bottom: 12px;
}

.block {
  margin-top: 16px;
}

.block-head {
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
</style>

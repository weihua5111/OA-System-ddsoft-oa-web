<script setup lang="ts">
// 20261225-chenweihua：FE-W08-02 资源排期与负荷。
// 人员×月份负荷热力表（CSS 色阶：空闲 / 正常 / 紧张 / 超载）；超载冲突清单；外聘申请与考核列表（申请弹窗 + 审批 / 驳回 / 考核）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { resCoreApi } from '../api/res-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import type { ExternalEval, ExternalHire, HeatLevel, HeatRow, ResourceConflict } from '../demo/ext/res-core';
import { EXTERNAL_STATUS_MAP, HEAT_LEVEL_MAP } from '../demo/ext/res-core';

// 类型适配：NInput 的 value/type 声明未覆盖 number/date 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number|date" 完全一致。
const numberInputType = 'number' as string as 'text';
const dateInputType = 'date' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'AuditResourcePlan' });

const loading = ref(false);
const err = ref('');
const heatRows = ref<HeatRow[]>([]);
const conflicts = ref<ResourceConflict[]>([]);
const externals = ref<ExternalHire[]>([]);
const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const levelMeta: Record<HeatLevel, { cls: string }> = {
  IDLE: { cls: 'lv-idle' },
  NORMAL: { cls: 'lv-normal' },
  BUSY: { cls: 'lv-busy' },
  OVERLOAD: { cls: 'lv-overload' }
};

const extTagType: Record<string, 'default' | 'success' | 'error' | 'warning'> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'error'
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [heat, cf, ext] = await Promise.all([
      resCoreApi.plan.heat(),
      resCoreApi.plan.conflicts(),
      resCoreApi.plan.externals()
    ]);
    heatRows.value = heat;
    conflicts.value = cf;
    externals.value = ext;
  } catch (e) {
    err.value = errText(e);
    heatRows.value = [];
    conflicts.value = [];
    externals.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 审批 / 驳回 / 考核弹窗 ----------------

const actionModal = reactive({
  show: false,
  mode: 'approve' as 'approve' | 'reject' | 'eval' | 'create',
  hire: null as ExternalHire | null,
  opinion: '',
  score: 80 as number | null,
  conclusion: '',
  evaluator: '',
  evals: [] as ExternalEval[],
  saving: false
});

function openApprove(hire: ExternalHire, pass: boolean): void {
  actionModal.mode = pass ? 'approve' : 'reject';
  actionModal.hire = hire;
  actionModal.opinion = '';
  actionModal.show = true;
}

async function openEval(hire: ExternalHire): Promise<void> {
  actionModal.mode = 'eval';
  actionModal.hire = hire;
  actionModal.score = 80;
  actionModal.conclusion = '';
  actionModal.evaluator = '';
  actionModal.show = true;
  try {
    actionModal.evals = await resCoreApi.plan.evals(hire.id);
  } catch (e) {
    toastError(e);
  }
}

async function submitAction(): Promise<void> {
  const hire = actionModal.hire;
  if (!hire) return;
  if (actionModal.mode === 'approve' || actionModal.mode === 'reject') {
    const pass = actionModal.mode === 'approve';
    if (!actionModal.opinion.trim()) {
      toastError(pass ? '请填写审批意见' : '请填写驳回意见');
      return;
    }
    actionModal.saving = true;
    try {
      if (pass) await resCoreApi.plan.externalApprove(hire.id, actionModal.opinion);
      else await resCoreApi.plan.externalReject(hire.id, actionModal.opinion);
      addTrace(pass ? '批准外聘申请' : '驳回外聘申请', `${hire.code} · ${hire.firm}`);
      toastOk(pass ? '已批准外聘申请' : '已驳回外聘申请');
      actionModal.show = false;
      await load();
    } catch (e) {
      toastError(e);
    } finally {
      actionModal.saving = false;
    }
  } else if (actionModal.mode === 'eval') {
    const score = Number(actionModal.score);
    if (
      actionModal.score === null ||
      actionModal.score === undefined ||
      Number.isNaN(score) ||
      score < 0 ||
      score > 100
    ) {
      toastError('考核评分必须为 0-100 的数字');
      return;
    }
    if (!actionModal.conclusion.trim()) {
      toastError('请填写考核结论');
      return;
    }
    actionModal.saving = true;
    try {
      await resCoreApi.plan.evalCreate({
        hireId: hire.id,
        score: Number(actionModal.score),
        conclusion: actionModal.conclusion,
        evaluator: actionModal.evaluator || '审计部'
      });
      addTrace('登记外聘考核', `${hire.code} · ${actionModal.score} 分`);
      toastOk('考核结果已登记');
      actionModal.show = false;
      await load();
    } catch (e) {
      toastError(e);
    } finally {
      actionModal.saving = false;
    }
  }
}

// ---------------- 外聘申请登记弹窗 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { firm: '', role: '', startDate: '', endDate: '', days: 0, dailyFee: 0, remark: '' }
});

function openCreate(): void {
  createModal.id = '';
  createModal.form = { firm: '', role: '', startDate: '', endDate: '', days: 0, dailyFee: 0, remark: '' };
  createModal.show = true;
}

function openEdit(hire: ExternalHire): void {
  createModal.id = hire.id;
  createModal.form = {
    firm: hire.firm,
    role: hire.role,
    startDate: hire.startDate,
    endDate: hire.endDate,
    days: hire.days,
    dailyFee: hire.dailyFee,
    remark: ''
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = createModal.form;
  if (!f.firm.trim()) {
    toastError('请填写机构名称');
    return;
  }
  if (!f.startDate || !f.endDate) {
    toastError('请选择起止日期');
    return;
  }
  if (f.endDate < f.startDate) {
    toastError('结束日期不能早于开始日期');
    return;
  }
  if (Number.isNaN(Number(f.days)) || Number(f.days) < 0) {
    toastError('人天数必须为不小于 0 的数字');
    return;
  }
  if (Number.isNaN(Number(f.dailyFee)) || Number(f.dailyFee) < 0) {
    toastError('日费必须为不小于 0 的数字（元）');
    return;
  }
  createModal.saving = true;
  try {
    if (createModal.id) {
      await resCoreApi.plan.externalUpdate(createModal.id, f);
      addTrace('编辑外聘申请', f.firm.trim());
      toastOk('外聘申请已更新');
    } else {
      await resCoreApi.plan.externalCreate(f);
      addTrace('登记外聘申请', f.firm.trim());
      toastOk('外聘申请已提交（前端演示内存态，刷新复位）');
    }
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

async function removeExternal(hire: ExternalHire): Promise<void> {
  try {
    await resCoreApi.plan.externalRemove(hire.id);
    addTrace('删除外聘申请', `${hire.code} · ${hire.firm}`);
    toastOk('外聘申请已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportHeat(): void {
  if (!heatRows.value.length) {
    toastError('暂无负荷数据可导出');
    return;
  }
  const months = heatRows.value[0]?.cells.map(c => c.month) || [];
  downloadCsv(
    `资源负荷热力-${fileStamp()}.csv`,
    ['人员', '部门', ...months.map(m => `${m} 负荷%`)],
    heatRows.value.map(r => [r.staffName, r.dept, ...months.map(m => r.cells.find(c => c.month === m)?.load ?? '')])
  );
  addTrace('导出负荷热力 CSV', `${heatRows.value.length} 人`);
  toastOk(`已导出 ${heatRows.value.length} 人的负荷数据（CSV）`);
}

function exportExternals(): void {
  if (!externals.value.length) {
    toastError('暂无外聘申请可导出');
    return;
  }
  downloadCsv(
    `外聘申请-${fileStamp()}.csv`,
    ['编号', '机构', '角色', '开始', '结束', '人天', '日费', '状态', '审批意见'],
    externals.value.map(e => [
      e.code,
      e.firm,
      e.role,
      e.startDate,
      e.endDate,
      e.days,
      e.dailyFee,
      EXTERNAL_STATUS_MAP[e.status],
      e.opinion
    ])
  );
  addTrace('导出外聘申请 CSV', `${externals.value.length} 条`);
  toastOk(`已导出 ${externals.value.length} 条外聘申请（CSV）`);
}

const heatColumns = computed(() => {
  const months = heatRows.value[0]?.cells || [];
  return [
    {
      title: '人员 / 部门',
      key: 'staff',
      width: 140,
      render: (row: HeatRow) =>
        h('div', { class: 'staff-cell' }, [
          h('div', { class: 'staff-name' }, row.staffName),
          h('div', { class: 'sub-text' }, row.dept)
        ])
    },
    ...months.map(cell => ({
      title: `${cell.month.slice(5)}月`,
      key: cell.month,
      width: 56,
      align: 'center' as const,
      render: (row: HeatRow) => {
        const c = row.cells.find(x => x.month === cell.month);
        if (!c) return h('span', { class: 'sub-text' }, '—');
        return h(
          'div',
          {
            class: ['heat-cell', levelMeta[c.level].cls],
            title: `${row.staffName} ${c.month} 负荷 ${c.load}%（${HEAT_LEVEL_MAP[c.level]}）`
          },
          String(c.load)
        );
      }
    }))
  ];
});

const heatScrollX = computed(() => 140 + (heatRows.value[0]?.cells.length || 0) * 56);

const extColumns = [
  { title: '编号', key: 'code', width: 110, render: (e: ExternalHire) => h('span', { class: 'mono' }, e.code) },
  {
    title: '机构 / 角色',
    key: 'firm',
    minWidth: 160,
    render: (e: ExternalHire) =>
      h('div', {}, [h('div', { class: 'staff-name' }, e.firm), h('div', { class: 'sub-text' }, e.role)])
  },
  {
    title: '档期',
    key: 'dates',
    minWidth: 180,
    render: (e: ExternalHire) =>
      h('div', { class: 'sub-text' }, [
        `${e.startDate} ~ ${e.endDate}`,
        h('br'),
        `${e.days} 人天 · 日费 ${e.dailyFee} 元`
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (e: ExternalHire) =>
      h(NTag, { size: 'small', bordered: false, type: extTagType[e.status] }, () => EXTERNAL_STATUS_MAP[e.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 260,
    render: (e: ExternalHire) => {
      const btns = [];
      if (e.status === 'PENDING') {
        btns.push(
          h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openApprove(e, true) }, () => '批准'),
          h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => openApprove(e, false) }, () => '驳回'),
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(e) }, () => '编辑')
        );
      }
      btns.push(h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEval(e) }, () => '考核'));
      btns.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => removeExternal(e) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除外聘申请「${e.code} · ${e.firm}」？`
          }
        )
      );
      return h('div', { class: 'ops' }, btns);
    }
  }
];
</script>

<template>
  <AuditPage
    title="资源排期与负荷"
    desc="人员月度负荷热力、并行项目冲突识别，以及外聘机构申请审批与事后考核（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('resource/plan')" page-key="resource/plan" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportHeat">导出负荷 CSV</NButton>
      <NButton size="small" @click="exportExternals">导出外聘 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记外聘申请</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="load">重试</NButton>
    </div>

    <PanelCard title="人员 × 月份负荷热力表">
      <template #extra>
        <span class="card-extra">负荷 = 当月已排项目工时 / 可投入工时，超过 90% 标记超载</span>
        <NButton size="tiny" class="ml8" @click="exportHeat">导出 CSV</NButton>
      </template>
      <template #default>
        <div class="legend">
          <span class="legend-item">
            <i class="dot lv-idle"></i>
            空闲（&lt;40%）
          </span>
          <span class="legend-item">
            <i class="dot lv-normal"></i>
            正常（40-69%）
          </span>
          <span class="legend-item">
            <i class="dot lv-busy"></i>
            紧张（70-90%）
          </span>
          <span class="legend-item">
            <i class="dot lv-overload"></i>
            超载（&gt;90%）
          </span>
        </div>
        <NSpin :show="loading">
          <NDataTable
            class="dt heat-dt"
            :columns="heatColumns"
            :data="heatRows"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="heatScrollX"
            :row-key="(r: HeatRow) => r.staffId"
          >
            <template #empty>
              <NEmpty description="暂无负荷数据" size="small" />
            </template>
          </NDataTable>
        </NSpin>
      </template>
    </PanelCard>

    <div class="cols">
      <PanelCard title="并行冲突清单" :extra="`超载 ${conflicts.length} 项`">
        <template #default>
          <NEmpty v-if="!conflicts.length" description="当前无超载冲突" size="small" />
          <div v-for="c in conflicts" :key="c.id" class="conflict-row">
            <div class="conflict-head">
              <span class="staff-name">{{ c.staffName }}</span>
              <NTag size="tiny" :bordered="false" type="error">超载 {{ c.load }}%</NTag>
              <span class="sub-text">{{ c.dept }} · {{ c.month }}</span>
            </div>
            <div class="conflict-projects">
              <NTag v-for="p in c.projects" :key="p" size="tiny" :bordered="false" type="warning">{{ p }}</NTag>
            </div>
            <div class="conflict-note">{{ c.note }}</div>
          </div>
        </template>
      </PanelCard>

      <PanelCard title="外聘申请与考核">
        <template #extra>
          <NButton size="tiny" @click="exportExternals">导出 CSV</NButton>
        </template>
        <template #default>
          <div class="ext-scroll">
            <NDataTable
              class="dt"
              :columns="extColumns"
              :data="externals"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(e: ExternalHire) => e.id"
            >
              <template #empty>
                <NEmpty description="暂无外聘申请" size="small" />
              </template>
            </NDataTable>
          </div>
        </template>
      </PanelCard>
    </div>

    <PanelCard title="本次会话操作轨迹" class="trace-card">
      <div v-if="!traces.length" class="trace-empty">
        暂无写操作记录；外聘申请的登记、编辑、删除、审批、考核与导出后在此留痕（仅本次会话）。
      </div>
      <ul v-else class="trace-list">
        <li v-for="(t, i) in traces" :key="i">
          <span class="trace-at">{{ t.at }}</span>
          <span class="trace-action">{{ t.action }}</span>
          <span v-if="t.note" class="trace-note">{{ t.note }}</span>
          <span class="trace-op">{{ t.operator }}</span>
        </li>
      </ul>
    </PanelCard>

    <!-- 审批 / 驳回 / 考核弹窗 -->
    <NModal v-model:show="actionModal.show" preset="card" :style="{ width: '560px' }">
      <template #header>
        {{
          actionModal.mode === 'approve'
            ? '批准外聘申请'
            : actionModal.mode === 'reject'
              ? '驳回外聘申请'
              : '外聘机构考核'
        }}
      </template>
      <div v-if="actionModal.hire" class="modal-body">
        <div class="hire-head">
          <div class="staff-name">{{ actionModal.hire.firm }}</div>
          <div class="sub-text">
            {{ actionModal.hire.role }} · {{ actionModal.hire.startDate }} ~ {{ actionModal.hire.endDate }}
          </div>
        </div>

        <template v-if="actionModal.mode === 'eval'">
          <div class="f-row">
            <label>考核评分</label>
            <NInput
              :value="inputText(actionModal.score)"
              size="small"
              :type="numberInputType"
              :min="0"
              :max="100"
              @update:value="(v: string) => setInputValue(actionModal, 'score', v)"
            />
          </div>
          <div class="f-row">
            <label>考核人</label>
            <NInput v-model:value="actionModal.evaluator" size="small" placeholder="默认：审计部" />
          </div>
          <div class="f-row span2">
            <label>考核结论</label>
            <NInput v-model:value="actionModal.conclusion" type="textarea" size="small" :rows="3" />
          </div>
          <div class="eval-history">
            <div class="eval-history-title">历史考核记录</div>
            <div v-for="ev in actionModal.evals" :key="ev.id" class="eval-row">
              <span class="staff-name">{{ ev.score }} 分</span>
              <span class="sub-text">{{ ev.evaluator }} · {{ ev.evaluatedAt }}</span>
              <div class="conflict-note">{{ ev.conclusion }}</div>
            </div>
            <NEmpty v-if="!actionModal.evals.length" description="暂无历史考核记录" size="small" />
          </div>
        </template>
        <template v-else>
          <div class="f-row span2">
            <label>{{ actionModal.mode === 'approve' ? '审批意见' : '驳回意见' }}</label>
            <NInput v-model:value="actionModal.opinion" type="textarea" size="small" :rows="3" />
          </div>
        </template>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="actionModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="actionModal.saving" @click="submitAction">提交</NButton>
        </div>
      </template>
    </NModal>

    <!-- 登记 / 编辑外聘申请 -->
    <NModal v-model:show="createModal.show" preset="card" :style="{ width: '600px' }">
      <template #header>{{ createModal.id ? '编辑外聘申请' : '登记外聘申请' }}</template>
      <div class="modal-body form-grid">
        <div class="f-row span2">
          <label>
            机构名称
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.firm" size="small" />
        </div>
        <div class="f-row span2">
          <label>角色 / 用途</label>
          <NInput v-model:value="createModal.form.role" size="small" placeholder="如：财务审计外聘专家" />
        </div>
        <div class="f-row">
          <label>开始日期</label>
          <NInput v-model:value="createModal.form.startDate" size="small" :type="dateInputType" />
        </div>
        <div class="f-row">
          <label>结束日期</label>
          <NInput v-model:value="createModal.form.endDate" size="small" :type="dateInputType" />
        </div>
        <div class="f-row">
          <label>人天数</label>
          <NInput
            :value="inputText(createModal.form.days)"
            size="small"
            :type="numberInputType"
            :min="0"
            @update:value="(v: string) => setInputValue(createModal.form, 'days', v)"
          />
        </div>
        <div class="f-row">
          <label>日费（元）</label>
          <NInput
            :value="inputText(createModal.form.dailyFee)"
            size="small"
            :type="numberInputType"
            :min="0"
            @update:value="(v: string) => setInputValue(createModal.form, 'dailyFee', v)"
          />
        </div>
        <div class="f-row span2">
          <label>申请说明</label>
          <NInput v-model:value="createModal.form.remark" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" :disabled="createModal.saving" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">
            {{ createModal.id ? '保存修改' : '提交申请' }}
          </NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 12px;
}
.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.dot {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: var(--pv-radius-sm);
}
.dt.heat-dt :deep(.n-data-table-td) {
  padding: 4px;
}
.dt.heat-dt :deep(.staff-cell) {
  min-width: 0;
  text-align: left;
}
.dt.heat-dt :deep(.heat-cell) {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 40px;
  min-width: 52px;
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.dt.heat-dt :deep(.lv-idle) {
  background: var(--pv-fill);
  color: var(--pv-muted);
}
.dt.heat-dt :deep(.lv-normal) {
  background: rgb(var(--success-color) / 0.18);
  color: var(--pv-success);
}
.dt.heat-dt :deep(.lv-busy) {
  background: rgb(var(--warning-color) / 0.2);
  color: var(--pv-warning);
}
.dt.heat-dt :deep(.lv-overload) {
  background: rgb(var(--error-color) / 0.2);
  color: var(--pv-error);
}
.cols {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.conflict-row {
  padding: 12px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.conflict-row:last-child {
  border-bottom: 0;
}
.conflict-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 6px;
}
.conflict-projects {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
}
.conflict-note {
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.staff-name,
.dt :deep(.staff-name) {
  font-size: 12px;
  color: var(--pv-text);
  font-weight: 600;
}
.sub-text,
.dt :deep(.sub-text) {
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
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.modal-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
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
.hire-head {
  margin-bottom: 4px;
}
.eval-history {
  border-top: 1px solid var(--pv-border-soft);
  padding-top: 12px;
}
.eval-history-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 8px;
}
.eval-row {
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.eval-row:last-child {
  border-bottom: 0;
}
.err {
  display: flex;
  align-items: center;
  gap: 12px;
}
.card-extra {
  font-size: 12px;
  color: var(--pv-muted);
  margin-right: 8px;
}
.ml8 {
  margin-left: 8px;
}
.trace-card {
  margin-top: 16px;
}
.trace-empty {
  font-size: 12px;
  color: var(--pv-muted);
}
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  padding: 6px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.trace-at {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  color: var(--pv-text-2);
}
.trace-op {
  margin-left: auto;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .cols {
    grid-template-columns: 1fr;
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>

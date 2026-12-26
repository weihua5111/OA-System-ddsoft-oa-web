<script setup lang="ts">
// 20261114-chenweihua：伙伴参与度明细表 + 手工修正指标。
// 依赖：demo/governance（saveEngagement / engagementLevelOf）。被依赖：health.vue。
// 约束：人工修正后参与度等级一律走 engagementLevelOf 重算，避免页面自写阈值与看板口径漂移。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton } from 'naive-ui';
import type { EngagementMetric } from '../demo/governance';
import { engagementLevelLabel, engagementLevelOf, saveEngagement } from '../demo/governance';
import { pushToast } from '../demo/store';
import { useFitPageSize } from './useFitPageSize';
// 20261226-chenweihua：弹窗内静态规则说明收进问号，不再整行占位
import PvHelpTip from './PvHelpTip.vue';

interface EngagementRow {
  id: string;
  partnerId: string;
  partnerName: string;
  period: string;
  loginDays: number;
  profileCompleteness: number;
  trainingCompletion: number;
  assetDownload: number;
  responseHours: number;
  activeScore: number;
  level: EngagementMetric['level'];
  quadrant: EngagementMetric['level'];
}

const props = defineProps<{ rows: EngagementRow[] }>();

// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => props.rows.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const MODAL_STYLE = { width: '520px' };

const target = ref<EngagementRow | null>(null);
const form = reactive({
  loginDays: 0,
  profileCompleteness: 0,
  trainingCompletion: 0,
  assetDownload: 0,
  responseHours: 0,
  activeScore: 0
});

function openEdit(r: EngagementRow): void {
  Object.assign(form, {
    loginDays: r.loginDays,
    profileCompleteness: r.profileCompleteness,
    trainingCompletion: r.trainingCompletion,
    assetDownload: r.assetDownload,
    responseHours: r.responseHours,
    activeScore: r.activeScore
  });
  target.value = r;
}

async function submit(): Promise<void> {
  const r = target.value;
  if (!r) return;
  if (form.activeScore < 0 || form.activeScore > 100) {
    pushToast('warning', '参与度总分须在 0-100 之间');
    return;
  }
  await saveEngagement(r.id, {
    loginDays: Number(form.loginDays),
    profileCompleteness: Number(form.profileCompleteness),
    trainingCompletion: Number(form.trainingCompletion),
    assetDownload: Number(form.assetDownload),
    responseHours: Number(form.responseHours),
    activeScore: Number(form.activeScore),
    level: engagementLevelOf(Number(form.activeScore))
  });
  target.value = null;
}

type MetricKey =
  'loginDays' | 'profileCompleteness' | 'trainingCompletion' | 'assetDownload' | 'responseHours' | 'activeScore';

function setMetric(key: MetricKey, v: number | null): void {
  form[key] = v === null ? 0 : v;
}

const columns = computed<DataTableColumns<EngagementRow>>(() => [
  { title: '伙伴', key: 'partnerName', minWidth: 120, render: r => h('span', { class: 'eg-partner' }, r.partnerName) },
  { title: '周期', key: 'period', width: 90 },
  {
    title: '登录天数',
    key: 'loginDays',
    width: 90,
    sorter: (a, b) => a.loginDays - b.loginDays,
    render: r => h('span', { class: 'eg-num' }, r.loginDays)
  },
  {
    title: '资料完整度',
    key: 'profileCompleteness',
    width: 100,
    sorter: (a, b) => a.profileCompleteness - b.profileCompleteness,
    render: r => h('span', { class: 'eg-num' }, `${r.profileCompleteness}%`)
  },
  {
    title: '培训完成率',
    key: 'trainingCompletion',
    width: 100,
    sorter: (a, b) => a.trainingCompletion - b.trainingCompletion,
    render: r => h('span', { class: 'eg-num' }, `${r.trainingCompletion}%`)
  },
  {
    title: '素材下载',
    key: 'assetDownload',
    width: 90,
    sorter: (a, b) => a.assetDownload - b.assetDownload,
    render: r => h('span', { class: 'eg-num' }, r.assetDownload)
  },
  {
    title: '响应时长(h)',
    key: 'responseHours',
    width: 100,
    sorter: (a, b) => a.responseHours - b.responseHours,
    render: r => h('span', { class: 'eg-num' }, r.responseHours)
  },
  {
    title: '参与度总分',
    key: 'activeScore',
    width: 100,
    sorter: (a, b) => a.activeScore - b.activeScore,
    render: r => h('span', { class: 'eg-score' }, r.activeScore)
  },
  {
    title: '健康等级',
    key: 'quadrant',
    width: 100,
    render: r => h('span', { class: ['eg-level', `lv-${r.quadrant}`] }, engagementLevelLabel[r.quadrant])
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render: r =>
      h(NButton, { size: 'tiny', type: 'primary', quaternary: true, onClick: () => openEdit(r) }, () => '修正指标')
  }
]);
</script>

<template>
  <div class="eg-panel">
    <NDataTable
      :ref="setTable"
      remote
      :columns="columns"
      :data="props.rows"
      :row-key="(r: EngagementRow) => r.id"
      :bordered="false"
      size="small"
      :pagination="pagination"
      :scroll-x="1300"
    />

    <NModal
      :show="!!target"
      preset="card"
      title="手工修正参与度指标"
      :style="MODAL_STYLE"
      @update:show="
        (v: boolean) => {
          if (!v) target = null;
        }
      "
    >
      <!-- 20261226-chenweihua：健康等级重算口径收进弹窗标题旁问号 -->
      <template #header-extra>
        <PvHelpTip>保存后健康等级按 engagementLevelOf 重算（≥80 优秀 / ≥62 良好 / ≥45 关注 / 其余风险）。</PvHelpTip>
      </template>
      <p class="eg-modal-sub">
        伙伴：
        <strong>{{ target?.partnerName }}</strong>
        ｜周期：
        <strong>{{ target?.period }}</strong>
      </p>
      <NForm label-placement="left" label-width="110" size="small">
        <NFormItem label="登录天数">
          <NInputNumber
            :value="form.loginDays"
            :min="0"
            :max="31"
            class="eg-number"
            @update:value="(v: number | null) => setMetric('loginDays', v)"
          />
        </NFormItem>
        <NFormItem label="资料完整度(%)">
          <NInputNumber
            :value="form.profileCompleteness"
            :min="0"
            :max="100"
            class="eg-number"
            @update:value="(v: number | null) => setMetric('profileCompleteness', v)"
          />
        </NFormItem>
        <NFormItem label="培训完成率(%)">
          <NInputNumber
            :value="form.trainingCompletion"
            :min="0"
            :max="100"
            class="eg-number"
            @update:value="(v: number | null) => setMetric('trainingCompletion', v)"
          />
        </NFormItem>
        <NFormItem label="素材下载(次)">
          <NInputNumber
            :value="form.assetDownload"
            :min="0"
            :max="999"
            class="eg-number"
            @update:value="(v: number | null) => setMetric('assetDownload', v)"
          />
        </NFormItem>
        <NFormItem label="响应时长(小时)">
          <NInputNumber
            :value="form.responseHours"
            :min="0"
            :max="720"
            class="eg-number"
            @update:value="(v: number | null) => setMetric('responseHours', v)"
          />
        </NFormItem>
        <NFormItem label="参与度总分">
          <NInputNumber
            :value="form.activeScore"
            :min="0"
            :max="100"
            class="eg-number"
            @update:value="(v: number | null) => setMetric('activeScore', v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="target = null">取消</NButton>
          <NButton type="primary" @click="submit">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.eg-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.eg-number {
  width: 140px;
}
:deep(.eg-partner) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.eg-num) {
  font-size: 13px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
:deep(.eg-score) {
  font-size: 13px;
  font-weight: 700;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
}
:deep(.eg-level) {
  display: inline-flex;
  padding: 1px 7px;
  font-size: 12px;
  border: 1px solid var(--pv-border);
  border-radius: 4px;
  color: var(--pv-text-2);
}
:deep(.lv-excellent) {
  color: var(--pv-success);
  border-color: color-mix(in srgb, var(--pv-success) 45%, transparent);
}
:deep(.lv-good) {
  color: var(--pv-primary);
  border-color: color-mix(in srgb, var(--pv-primary) 45%, transparent);
}
:deep(.lv-watch) {
  color: var(--pv-warning);
  border-color: color-mix(in srgb, var(--pv-warning) 45%, transparent);
}
:deep(.lv-risk) {
  color: var(--pv-error);
  border-color: color-mix(in srgb, var(--pv-error) 45%, transparent);
}
.eg-modal-sub {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--pv-text-2);
}
</style>

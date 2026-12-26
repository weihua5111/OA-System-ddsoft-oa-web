<script setup lang="ts">
// 20261115-mavis：评标详情抽屉（委员会与抽取留痕 / 打分汇总 / 偏离度预警 / 评标报告 + 抽取与打分弹窗）。
// 依赖：demo/procurement（评标记录、委员会、打分、抽取与报告动作）、demo/identity（角色权限）、demo/store（pushToast）。
// 被依赖：procurement/evaluations/index.vue。
// 约束：状态推进只走 drawExperts / submitScore / reportEvaluation；人数下限与专家占比取数据层常量；
//       偏离度预警按 S1-S4 规则命中展示；颜色只用 --pv-* 变量。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NInputNumber, NSelect, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  COMMITTEE_EXPERT_RATIO,
  COMMITTEE_MIN_SIZE,
  bidsOf,
  drawExperts,
  evalMethodLabel,
  evaluationStatusLabel,
  pdb,
  projectOf,
  reportEvaluation,
  submitScore
} from '../../demo/procurement';
import type { Evaluation } from '../../demo/procurement';
import { can, currentIdentity } from '../../demo/identity';
import { pushToast } from '../../demo/store';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';

const props = defineProps<{ evaluationId: string; show: boolean }>();

const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>();

defineOptions({ name: 'PqEvalDetail' });

function fmtTime(iso?: string): string {
  if (!iso) return '—';
  return iso.replace('T', ' ').slice(0, 16);
}

const detail = computed<Evaluation | undefined>(() => pdb.evaluations.find(e => e.id === props.evaluationId));

const detailProject = computed(() => {
  const evaluation = detail.value;
  if (!evaluation) return undefined;
  return projectOf(evaluation.projectId);
});

const detailLot = computed(() => {
  const evaluation = detail.value;
  if (!evaluation) return undefined;
  return pdb.lots.find(l => l.id === evaluation.lotId);
});

/** 角色口径：单位与项目采购单位一致者视为业主代表，其余为抽取专家 */
function roleLabel(evaluation: Evaluation, org: string): string {
  const project = projectOf(evaluation.projectId);
  if (project && org === project.orgName) return '业主代表';
  return '专家';
}

const committeeRows = computed(() => {
  const evaluation = detail.value;
  if (!evaluation) return [];
  return evaluation.committee.map(member => ({
    expertId: member.expertId,
    name: member.name,
    org: member.org,
    role: roleLabel(evaluation, member.org),
    avoided: member.avoided,
    avoidReason: member.avoidReason ?? ''
  }));
});

const expertRatio = computed(() => {
  const rows = committeeRows.value;
  if (!rows.length) return 0;
  const experts = rows.filter(r => r.role === '专家').length;
  return experts / rows.length;
});

/** 抽取留痕：批次号与随机种子来自评标记录，抽取时间取审计日志 */
const drawTrace = computed(() => {
  const evaluation = detail.value;
  if (!evaluation) return { batch: '—', seed: '—', at: '—' };
  const audit = pdb.audits
    .filter(a => a.action === '抽取专家' && a.target === evaluation.lotId)
    .sort((a, b) => b.at.localeCompare(a.at))[0];
  return {
    batch: evaluation.drawBatch ?? '—',
    seed: evaluation.drawSeed ? String(evaluation.drawSeed) : '—',
    at: audit ? audit.at : '—'
  };
});

interface ScoreRow {
  bidId: string;
  supplier: string;
  tech: number;
  commercial: number;
  price: number;
  total: number;
}

function avg(values: number[]): number {
  if (!values.length) return 0;
  const sum = values.reduce((s, v) => s + v, 0);
  return Number((sum / values.length).toFixed(2));
}

const scoreRows = computed<ScoreRow[]>(() => {
  const evaluation = detail.value;
  if (!evaluation) return [];
  return bidsOf(evaluation.lotId).map(bid => {
    const scores = evaluation.scores.filter(s => s.bidId === bid.id);
    return {
      bidId: bid.id,
      supplier: pdb.suppliers.find(s => s.id === bid.supplierId)?.name ?? bid.supplierId,
      tech: avg(scores.map(s => s.tech)),
      commercial: avg(scores.map(s => s.commercial)),
      price: avg(scores.map(s => s.price)),
      total: avg(scores.map(s => s.total))
    };
  });
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableARaw, pagination: paginationA } = useFitPageSize({
  fallback: 10,
  count: () => committeeRows.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableA = (el: Element | ComponentPublicInstance | null): void => {
  setTableARaw(el as unknown as Parameters<typeof setTableARaw>[0]);
};
const { setTable: setTableBRaw, pagination: paginationB } = useFitPageSize({
  fallback: 10,
  count: () => scoreRows.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableB = (el: Element | ComponentPublicInstance | null): void => {
  setTableBRaw(el as unknown as Parameters<typeof setTableBRaw>[0]);
};

interface DeviationRule {
  code: string;
  name: string;
  desc: string;
}

/** S1-S4 偏离度预警规则（阈值与数据层打分口径一致） */
const deviationRules = computed<DeviationRule[]>(() => {
  const evaluation = detail.value;
  if (!evaluation) return [];
  const rules: DeviationRule[] = [];
  const notice = evaluation.deviations.filter(d => d.level === 'notice');
  const warn = evaluation.deviations.filter(d => d.level === 'warn');
  if (notice.length) {
    rules.push({ code: 'S1', name: '评分偏离提示', desc: `${notice.length} 条评分偏离度超过 8%` });
  }
  if (warn.length) {
    rules.push({ code: 'S2', name: '显著偏离预警', desc: `${warn.length} 条评分偏离度超过 15%` });
  }
  if (evaluation.committee.some(c => c.avoided)) {
    rules.push({ code: 'S3', name: '回避冲突命中', desc: '委员会成员与投标人存在关联，需回避' });
  }
  const incomplete = evaluation.committee.some(member =>
    bidsOf(evaluation.lotId).some(
      bid => !evaluation.scores.some(s => s.expertId === member.expertId && s.bidId === bid.id)
    )
  );
  if (incomplete) {
    rules.push({ code: 'S4', name: '打分未完成', desc: '仍有评委未对全部投标人打分' });
  }
  return rules;
});

// 动作
const canDraw = computed(() => can(currentIdentity.value, 'drawExpert'));
const canScore = computed(() => can(currentIdentity.value, 'score'));
const canReport = computed(() => can(currentIdentity.value, 'signReport') || can(currentIdentity.value, 'score'));

const showDraw = ref(false);
const drawCount = ref(COMMITTEE_MIN_SIZE);
const drawSeed = ref<number | null>(null);

function openDraw(): void {
  drawCount.value = COMMITTEE_MIN_SIZE;
  drawSeed.value = null;
  showDraw.value = true;
}

function doDraw(): void {
  const evaluation = detail.value;
  if (!evaluation) return;
  if (drawCount.value < COMMITTEE_MIN_SIZE) {
    pushToast('warning', `评标委员会人数不得少于 ${COMMITTEE_MIN_SIZE} 人`);
    return;
  }
  const option = drawSeed.value === null ? undefined : { seed: drawSeed.value };
  try {
    drawExperts(evaluation.lotId, drawCount.value, option);
    showDraw.value = false;
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

const showScore = ref(false);
const scoreForm = ref({ expertId: '', bidId: '', price: 0, tech: 0, commercial: 0, delivery: 0 });

const expertOptions = computed(() =>
  committeeRows.value.map(member => ({ label: `${member.name}（${member.role}）`, value: member.expertId }))
);
const bidOptions = computed(() => {
  const evaluation = detail.value;
  if (!evaluation) return [];
  return bidsOf(evaluation.lotId).map(bid => {
    const supplier = pdb.suppliers.find(s => s.id === bid.supplierId);
    return { label: supplier ? supplier.name : bid.supplierId, value: bid.id };
  });
});

function openScore(): void {
  const evaluation = detail.value;
  if (!evaluation) return;
  const firstMember = evaluation.committee[0];
  const firstBid = bidsOf(evaluation.lotId)[0];
  scoreForm.value = {
    expertId: firstMember ? firstMember.expertId : '',
    bidId: firstBid ? firstBid.id : '',
    price: 80,
    tech: 80,
    commercial: 80,
    delivery: 80
  };
  showScore.value = true;
}

function doScore(): void {
  const evaluation = detail.value;
  if (!evaluation) return;
  if (!scoreForm.value.expertId || !scoreForm.value.bidId) {
    pushToast('warning', '请选择评委与投标人');
    return;
  }
  try {
    submitScore(evaluation.id, {
      expertId: scoreForm.value.expertId,
      bidId: scoreForm.value.bidId,
      price: scoreForm.value.price,
      tech: scoreForm.value.tech,
      commercial: scoreForm.value.commercial,
      delivery: scoreForm.value.delivery
    });
    showScore.value = false;
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

function doReport(): void {
  const evaluation = detail.value;
  if (!evaluation) return;
  try {
    reportEvaluation(evaluation.id);
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

// 表格
const committeeColumns: DataTableColumns<(typeof committeeRows)['value'][number]> = [
  { title: '姓名', key: 'name', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '单位', key: 'org', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '角色', key: 'role', width: 100 },
  {
    title: '回避',
    key: 'avoided',
    width: 160,
    render: row =>
      row.avoided
        ? h(NTag, { size: 'small', type: 'warning', bordered: false }, () => row.avoidReason)
        : h('span', { class: 'muted' }, '—')
  }
];

const scoreColumns: DataTableColumns<ScoreRow> = [
  { title: '投标人', key: 'supplier', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '技术分', key: 'tech', width: 90, render: row => row.tech.toFixed(2) },
  { title: '商务分', key: 'commercial', width: 90, render: row => row.commercial.toFixed(2) },
  { title: '价格分', key: 'price', width: 90, render: row => row.price.toFixed(2) },
  { title: '总分', key: 'total', width: 90, render: row => row.total.toFixed(2) }
];

const modalStyle = { width: '640px' };
</script>

<template>
  <div>
    <!-- 20261226-chenweihua：宽度 620→760 让一行放得下更多信息；内容外包 .eval-detail 补内边距（NDrawer 默认 body 无留白） -->
    <NDrawer :show="props.show" :width="760" title="评标详情" @update:show="(v: boolean) => emit('update:show', v)">
      <div class="eval-detail">
        <NDescriptions v-if="detail" :column="1" label-placement="left" bordered size="small">
          <NDescriptionsItem label="标段">
            {{ detailLot?.lotNo ?? '—' }} · {{ detailLot?.title ?? '—' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="关联项目">{{ detailProject?.name ?? '—' }}</NDescriptionsItem>
          <NDescriptionsItem label="评标办法">{{ evalMethodLabel[detail.method] }}</NDescriptionsItem>
          <NDescriptionsItem label="评标状态">{{ evaluationStatusLabel[detail.status] }}</NDescriptionsItem>
          <NDescriptionsItem label="抽取批次号">{{ drawTrace.batch }}</NDescriptionsItem>
          <NDescriptionsItem label="抽取时间">{{ fmtTime(drawTrace.at) }}</NDescriptionsItem>
          <NDescriptionsItem label="随机种子">{{ drawTrace.seed }}</NDescriptionsItem>
          <NDescriptionsItem label="专家占比">
            {{ (expertRatio * 100).toFixed(0) }}%（要求不低于 {{ (COMMITTEE_EXPERT_RATIO * 100).toFixed(0) }}%）
          </NDescriptionsItem>
        </NDescriptions>

        <div class="sec-title">评标委员会</div>
        <NDataTable
          :ref="setTableA"
          :columns="committeeColumns"
          :data="committeeRows"
          :row-key="(r: { expertId: string }) => r.expertId"
          :bordered="false"
          size="small"
          :max-height="560"
          :pagination="paginationA"
        />

        <div class="sec-title">打分汇总</div>
        <NDataTable
          :ref="setTableB"
          :columns="scoreColumns"
          :data="scoreRows"
          :row-key="(r: ScoreRow) => r.bidId"
          :bordered="false"
          size="small"
          :max-height="560"
          :pagination="paginationB"
        />

        <div class="sec-title">偏离度预警</div>
        <NSpace v-if="deviationRules.length" :size="8">
          <NTag v-for="rule in deviationRules" :key="rule.code" type="warning" size="small" :bordered="false">
            {{ rule.code }} {{ rule.name }}：{{ rule.desc }}
          </NTag>
        </NSpace>
        <NEmpty v-else description="无命中规则" class="dev-empty" />

        <div class="sec-title">评标报告</div>
        <div class="report">{{ detail?.report ?? '尚未出具评标报告' }}</div>
      </div>

      <template #footer>
        <NSpace justify="end">
          <NButton v-if="canDraw" @click="openDraw">抽取评委</NButton>
          <NButton v-if="canScore" @click="openScore">录入打分</NButton>
          <NButton v-if="canReport" type="primary" @click="doReport">提交评标报告</NButton>
        </NSpace>
      </template>
    </NDrawer>

    <NModal
      :show="showDraw"
      preset="card"
      title="抽取评委"
      :style="modalStyle"
      @update:show="(v: boolean) => (showDraw = v)"
    >
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="委员会人数">
          <NInputNumber
            :value="drawCount"
            :min="1"
            :step="2"
            @update:value="(v: number | null) => (drawCount = v ?? COMMITTEE_MIN_SIZE)"
          />
        </NFormItem>
        <NFormItem label="随机种子">
          <NInputNumber
            :value="drawSeed"
            :placeholder="`留空按默认种子（${COMMITTEE_MIN_SIZE} 人单数且不得少于 ${COMMITTEE_MIN_SIZE} 人）`"
            @update:value="(v: number | null) => (drawSeed = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showDraw = false">取消</NButton>
          <NButton type="primary" @click="doDraw">确认抽取</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="showScore"
      preset="card"
      title="录入打分"
      :style="modalStyle"
      @update:show="(v: boolean) => (showScore = v)"
    >
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="评委">
          <NSelect
            :value="scoreForm.expertId"
            :options="expertOptions"
            placeholder="选择评委"
            @update:value="(v: string) => (scoreForm.expertId = v)"
          />
        </NFormItem>
        <NFormItem label="投标人">
          <NSelect
            :value="scoreForm.bidId"
            :options="bidOptions"
            placeholder="选择投标人"
            @update:value="(v: string) => (scoreForm.bidId = v)"
          />
        </NFormItem>
        <NFormItem label="技术分">
          <NInputNumber
            :value="scoreForm.tech"
            :min="0"
            :max="100"
            @update:value="(v: number | null) => (scoreForm.tech = v ?? 0)"
          />
        </NFormItem>
        <NFormItem label="商务分">
          <NInputNumber
            :value="scoreForm.commercial"
            :min="0"
            :max="100"
            @update:value="(v: number | null) => (scoreForm.commercial = v ?? 0)"
          />
        </NFormItem>
        <NFormItem label="价格分">
          <NInputNumber
            :value="scoreForm.price"
            :min="0"
            :max="100"
            @update:value="(v: number | null) => (scoreForm.price = v ?? 0)"
          />
        </NFormItem>
        <NFormItem label="交期分">
          <NInputNumber
            :value="scoreForm.delivery"
            :min="0"
            :max="100"
            @update:value="(v: number | null) => (scoreForm.delivery = v ?? 0)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showScore = false">取消</NButton>
          <NButton type="primary" @click="doScore">提交打分</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
/* 20261226-chenweihua：抽屉内容区留白，避免内容贴边（NDrawer 不带 NDrawerContent 时 body 无 padding） */
.eval-detail {
  padding: 16px;
}
.sec-title {
  margin: 16px 0 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.dev-empty {
  margin-top: 8px;
}
.report {
  padding: 10px 12px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--pv-text-2);
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.muted {
  color: var(--pv-faint);
}
</style>

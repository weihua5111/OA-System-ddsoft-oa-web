<script setup lang="ts">
/**
 * 评测版本对比弹窗。20261228-chenweihua：按批次汇总不同智能体版本的通过率、耗时与 Token，
 * 并逐用例列出最近一次结果差异。
 */
import { h, ref, watch } from 'vue';
import { NButton, NCard, NDataTable, NModal, NSelect, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { compareEvalBatches, fetchEvalBatches } from '@/service/api/ai';
import type { AiEvalBatch, AiEvalCompareResult, AiEvalCompareRow } from '@/types/api/ai';
import { errText, fmtTime } from '../shared';

const props = defineProps<{ show: boolean; agentId: string | null }>();
const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>();

defineOptions({ name: 'AiEvalCompareModal' });

const message = useMessage();
const batches = ref<AiEvalBatch[]>([]);
const loading = ref(false);
const comparing = ref(false);
const batchA = ref<string | null>(null);
const batchB = ref<string | null>(null);
const result = ref<AiEvalCompareResult | null>(null);

const batchOptions = ref<{ label: string; value: string }[]>([]);

function optionLabel(b: AiEvalBatch): string {
  const short = b.batchId.length > 6 ? b.batchId.slice(-6) : b.batchId;
  const ver = b.agentVersionId ? ` · 版本 ${b.agentVersionId.slice(-4)}` : '';
  return `${fmtTime(b.createTime)} · ${b.passed}/${b.total}（${b.passRate}%）${ver} · #${short}`;
}

async function loadBatches(): Promise<void> {
  loading.value = true;
  result.value = null;
  try {
    const list = await fetchEvalBatches(props.agentId || undefined);
    batches.value = list;
    batchOptions.value = list.map(b => ({ label: optionLabel(b), value: b.batchId }));
    batchA.value = list[0]?.batchId || null;
    batchB.value = list[1]?.batchId || null;
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.show,
  show => {
    if (show) loadBatches();
  }
);

async function runCompare(): Promise<void> {
  if (!batchA.value || !batchB.value) {
    message.warning('请先选择两个评测批次（至少执行两次批量回归）');
    return;
  }
  if (batchA.value === batchB.value) {
    message.warning('请选择两个不同的评测批次');
    return;
  }
  comparing.value = true;
  try {
    result.value = await compareEvalBatches(props.agentId || undefined, batchA.value, batchB.value);
  } catch (e) {
    message.error(errText(e));
  } finally {
    comparing.value = false;
  }
}

type TagType = 'default' | 'success' | 'error';

function deltaType(value: number, higherBetter = true): TagType {
  if (value === 0) return 'default';
  return value > 0 === higherBetter ? 'success' : 'error';
}

function deltaText(value: number, suffix: string): string {
  return `${value > 0 ? '+' : ''}${value}${suffix}`;
}

const columns: DataTableColumns<AiEvalCompareRow> = [
  { title: '用例', key: 'caseName', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '批次 A',
    key: 'passedA',
    width: 90,
    render: row =>
      h(NTag, { size: 'small', type: row.passedA ? 'success' : 'error', round: true }, () =>
        row.passedA ? '通过' : '失败'
      )
  },
  {
    title: '批次 B',
    key: 'passedB',
    width: 90,
    render: row =>
      h(NTag, { size: 'small', type: row.passedB ? 'success' : 'error', round: true }, () =>
        row.passedB ? '通过' : '失败'
      )
  },
  {
    title: '结果变化',
    key: 'changed',
    width: 90,
    render: row => (row.changed ? '有变化' : '一致')
  },
  {
    title: '耗时 A→B',
    key: 'duration',
    width: 150,
    render: row => `${row.durationA}ms → ${row.durationB}ms`
  },
  {
    title: 'Token A→B',
    key: 'tokens',
    width: 130,
    align: 'right',
    render: row => `${row.tokensA} → ${row.tokensB}`
  }
];
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="评测版本对比"
    style="width: 860px"
    @update:show="emit('update:show', $event)"
  >
    <div class="compare-toolbar">
      <NSelect
        v-model:value="batchA"
        :options="batchOptions"
        :loading="loading"
        placeholder="选择批次 A（基准）"
        filterable
        style="flex: 1"
      />
      <NSelect
        v-model:value="batchB"
        :options="batchOptions"
        :loading="loading"
        placeholder="选择批次 B（对比）"
        filterable
        style="flex: 1"
      />
      <NButton type="primary" :loading="comparing" :disabled="!batchA || !batchB" @click="runCompare">开始对比</NButton>
    </div>
    <p class="compare-tip">
      在评测页选择智能体与指定版本后执行「批量执行」即生成一个批次；选择两个不同版本或不同时间的批次对比。
    </p>

    <template v-if="result">
      <div class="compare-summary">
        <NCard size="small" embedded>
          <div class="sum-title">通过率</div>
          <div class="sum-value">{{ result.batchA.passRate }}% → {{ result.batchB.passRate }}%</div>
          <NTag size="small" :type="deltaType(result.passRateDelta)" round>
            {{ deltaText(result.passRateDelta, '%') }}
          </NTag>
        </NCard>
        <NCard size="small" embedded>
          <div class="sum-title">平均耗时</div>
          <div class="sum-value">{{ result.batchA.avgDurationMs }}ms → {{ result.batchB.avgDurationMs }}ms</div>
          <NTag size="small" :type="deltaType(result.avgDurationDelta, false)" round>
            {{ deltaText(result.avgDurationDelta, 'ms') }}
          </NTag>
        </NCard>
        <NCard size="small" embedded>
          <div class="sum-title">总 Token</div>
          <div class="sum-value">{{ result.batchA.totalTokens }} → {{ result.batchB.totalTokens }}</div>
          <NTag size="small" :type="deltaType(result.totalTokensDelta, false)" round>
            {{ deltaText(result.totalTokensDelta, '') }}
          </NTag>
        </NCard>
      </div>
      <NDataTable :columns="columns" :data="result.rows" :row-key="row => row.caseId" size="small" :max-height="320" />
    </template>
    <div v-else-if="!loading && batches.length < 2" class="compare-empty">
      至少需要两个批量回归批次才能对比，请先执行两次批量评测。
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.compare-toolbar {
  display: flex;
  gap: 10px;
  align-items: center;
}
.compare-tip {
  margin: 8px 0 12px;
  font-size: 12px;
  opacity: 0.6;
}
.compare-summary {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin-bottom: 12px;
}
.sum-title {
  font-size: 12px;
  opacity: 0.6;
}
.sum-value {
  font-size: 16px;
  font-weight: 600;
  margin: 4px 0;
}
.compare-empty {
  padding: 28px 0;
  text-align: center;
  font-size: 13px;
  opacity: 0.6;
}
</style>

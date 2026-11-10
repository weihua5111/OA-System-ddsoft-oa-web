<script setup lang="ts">
/**
 * OKR · 每日打卡面板（日粒度）
 *
 * 20261110-chenweihua：与「周打卡」并列的第二个 tab。两者口径刻意不重复 ——
 * 周卡是「本周的汇报」（一条记录代表整周，必须带周期周次），
 * 日卡是「今天的检查/记录」（一条记录只代表某一天，不参与周次统计）。
 *
 * 三条与后端契约对齐的硬约束，写错任何一条都会静默产生脏数据：
 * 1. 日卡的 `cycle_week` 由后端强制改写为 0 哨兵，**前端不传周次**；
 *    0 不是合法周次（合法周次恒 ≥1），日历铺格 / 漏填提醒 / 最近信心度三处都按周取数，
 *    日卡落 0 正好被这三处天然跳过。
 * 2. 后端按 (KR, 日期) 去重，同一天第二次提交直接报错。故这里把「今天已记录的 KR」
 *    在选中时显式挡住并说明原因，而不是等后端报错再弹窗。
 * 3. 日卡只在「不早于该 KR 历史最新日卡」时才回写 KR 当前值（`isFreshestReading`）。
 *    补录往日不会冲掉现值，但填一个未来日期会 —— 那条日期既不是真实读数、
 *    又比所有历史都新，会把 KR 当前值刷成一个凭空写的数。这里在提交前拦住。
 */
import { computed, h, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { createCheckin } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import ConfidenceTag from '@/views/okr/components/ConfidenceTag.vue';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import { CONFIDENCE_OPTIONS, confidenceLabel } from '@/views/okr/utils/confidence';
import { PLACEHOLDER, formatDate, formatMetricValue } from '@/views/okr/utils/format';
import { notifyError } from '@/views/okr/utils/notify';
import type { Confidence, OkrCheckin, OkrKeyResult } from '@/types/api/okr';

const props = defineProps<{
  /** 当前筛选范围内的全部 KR */
  krs: OkrKeyResult[];
  /** 该范围内已落库的**日卡**（按日期倒序，由页面切好粒度再传入） */
  dayRecords: OkrCheckin[];
  /** 周期未归档且取到周期时才允许提交 */
  canCheckin: boolean;
  /** 不允许打卡时展示在界面上的原因；'' 表示无阻挡 */
  blockReason: string;
}>();

const store = useOkrStore();

/**
 * 本地日期的 YYYY-MM-DD。
 * 🔴 不能用 `new Date().toISOString().slice(0, 10)`：那按 UTC 切，
 * 东八区每天 0~8 点会算成「昨天」，默认日期一开就错一天。
 */
function localToday(): string {
  const now = new Date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const today = localToday();
const formDate = ref<string>(today);
const selectedId = ref<string | null>(null);
const formValue = ref<number | null>(null);
const formConfidence = ref<Confidence>('on_track');
const formNote = ref('');
const submitting = ref(false);

/* ---------- 派生：某一天记了哪些 KR ---------- */

const dayList = computed(() =>
  (props.dayRecords ?? []).slice().sort((a, b) => b.checkinDate.localeCompare(a.checkinDate))
);

/** 选定日期当天已记录的 KR id；后端就是按这个维度去重 */
const recordedIds = computed(
  () => new Set(dayList.value.filter(r => r.checkinDate === formDate.value).map(r => r.keyResultId))
);

const recordsOnDate = computed(() => dayList.value.filter(r => r.checkinDate === formDate.value));

/** 近 7 天（含选定日往前推 6 天）的日卡条数，用于「这一周坚持得怎么样」的直觉反馈 */
const recentCount = computed(() => {
  const from = new Date(formDate.value);
  from.setDate(from.getDate() - 6);
  const floor = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}-${String(from.getDate()).padStart(2, '0')}`;
  return dayList.value.filter(r => r.checkinDate >= floor).length;
});

/** 下拉候选：全部 KR（不只「待记录」的那些）—— 已记录的也要能选中并看到原因，否则选中项会凭空消失 */
const krOptions = computed(() => props.krs.map(kr => ({ label: kr.title, value: kr.id })));

const selectedKr = computed<OkrKeyResult | null>(() => props.krs.find(kr => kr.id === selectedId.value) ?? null);

/** 选中 KR 在该日已有日卡：按钮禁用并说明「请修改原记录」，与后端报错文案同一口径 */
const alreadyRecorded = computed(() => selectedKr.value !== null && recordedIds.value.has(selectedKr.value.id));

/** 选中 KR 最近一张日卡（早于选定日期也算），用于「上次记录」提示行 */
const lastOfDay = computed<OkrCheckin | null>(
  () => dayList.value.find(r => r.keyResultId === selectedId.value) ?? null
);

const futureDate = computed(() => formDate.value > today);

/* ---------- naive-ui 显式 setter（本仓 ESLint 禁 v-model:xxx） ---------- */

function setDate(value: string | null): void {
  formDate.value = value ?? today;
}

function setKr(value: string | null): void {
  selectedId.value = value;
  // 换 KR 就把指标值预填成它的现值：日卡的常见用法是「值没变，只是记录今天做了什么」，
  // 留空逼用户重抄一遍现值，只会诱导随手填 0
  const kr = props.krs.find(item => item.id === value);
  formValue.value = kr ? kr.currentValue : null;
  formNote.value = '';
}

function setValue(value: number | null): void {
  formValue.value = value;
}

function setConfidence(value: Confidence | string | number): void {
  formConfidence.value = value as Confidence;
}

function setNote(value: string): void {
  formNote.value = value;
}

function backToToday(): void {
  formDate.value = today;
}

/* ---------- 提交 ---------- */

/** 可提交的四道门槛任一不满足即禁用，原因分别显示在各自控件旁边，不做静默禁用 */
const canSubmit = computed(
  () =>
    props.canCheckin &&
    !submitting.value &&
    selectedKr.value !== null &&
    !alreadyRecorded.value &&
    !futureDate.value &&
    formValue.value !== null
);

async function submit(): Promise<void> {
  const kr = selectedKr.value;
  if (!kr || !canSubmit.value) return;
  submitting.value = true;
  try {
    await createCheckin({
      keyResultId: kr.id,
      granularity: 'day',
      checkinDate: formDate.value,
      currentValue: formValue.value as number,
      confidence: formConfidence.value,
      progressDesc: formNote.value.trim() || undefined
    });
    formNote.value = '';
    store.notifyWritten(`${formatDate(formDate.value)} 日打卡已提交`);
  } catch (error) {
    notifyError(error);
  } finally {
    submitting.value = false;
  }
}

function krTitle(krId: string): string {
  return props.krs.find(kr => kr.id === krId)?.title ?? krId;
}

function krUnit(krId: string): string | null {
  return props.krs.find(kr => kr.id === krId)?.unit ?? null;
}

/**
 * 列定义放在 setup 里而不是模板上：模板内联数组每次重渲染都会新建一遍对象与渲染函数，
 * 而这张表的列永远不变。
 */
const columns: DataTableColumns<OkrCheckin> = [
  { title: 'KR 名称', key: 'kr', minWidth: 200, ellipsis: { tooltip: true }, render: r => krTitle(r.keyResultId) },
  {
    title: '上报值',
    key: 'currentValue',
    width: 110,
    render: r => formatMetricValue(r.currentValue, krUnit(r.keyResultId))
  },
  {
    title: '信心度',
    key: 'confidence',
    width: 110,
    // 表格里挂标签组件时关掉「不参与评分」尾注：那是给表单看的解释，挤在 110px 单元格里只会截断
    render: r => h(ConfidenceTag, { confidence: r.confidence, size: 'tiny', showHint: false })
  },
  {
    title: '今日记录',
    key: 'progressDesc',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: r => r.progressDesc || PLACEHOLDER
  }
];
</script>

<template>
  <div class="okr-day">
    <SectionCard title="每日检查" subtitle="一天一条记录，只描述今天；不改本周汇报，也不参与周次统计">
      <template #extra>
        <NSpace align="center" :size="8">
          <span class="okr-day__count">本日已记录 {{ recordsOnDate.length }}/{{ krs.length }} 项</span>
          <NButton size="tiny" :disabled="formDate === today" @click="backToToday">回到今天</NButton>
        </NSpace>
      </template>

      <NAlert v-if="blockReason" type="warning" :bordered="false">{{ blockReason }}</NAlert>

      <NSpace vertical :size="12">
        <div class="okr-day__row">
          <span class="okr-day__label">记录日期</span>
          <NDatePicker
            :formatted-value="formDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            class="okr-day__date"
            :disabled="!canCheckin || submitting"
            @update:formatted-value="setDate"
          />
          <span v-if="futureDate" class="okr-day__warn">未来日期会覆盖 KR 当前值，请先改回今天或往日</span>
        </div>

        <div class="okr-day__row">
          <span class="okr-day__label">关键结果</span>
          <NSelect
            :value="selectedId"
            :options="krOptions"
            size="small"
            filterable
            class="okr-day__kr"
            placeholder="选择要记录的 KR"
            :disabled="!canCheckin || submitting || !krs.length"
            @update:value="setKr"
          />
        </div>

        <p v-if="alreadyRecorded" class="okr-day__hint">
          该 KR {{ formatDate(formDate) }} 已打过日卡，请修改原记录而不是重复打卡。
        </p>

        <div class="okr-day__row">
          <span class="okr-day__label">今日指标值</span>
          <NInputNumber
            :value="formValue"
            size="small"
            class="okr-day__date"
            :disabled="!canCheckin || submitting || selectedKr === null"
            @update:value="setValue"
          />
          <span v-if="selectedKr" class="okr-day__hint">
            基线 {{ formatMetricValue(selectedKr.startValue, selectedKr.unit) }} · 目标
            {{ formatMetricValue(selectedKr.targetValue, selectedKr.unit) }}
          </span>
        </div>

        <div class="okr-day__row">
          <span class="okr-day__label">今日信心度</span>
          <NRadioGroup
            :value="formConfidence"
            size="small"
            :disabled="!canCheckin || submitting"
            @update:value="setConfidence"
          >
            <NRadioButton v-for="level in CONFIDENCE_OPTIONS" :key="level" :value="level">
              {{ confidenceLabel(level) }}
            </NRadioButton>
          </NRadioGroup>
        </div>

        <span class="okr-day__label">今日记录</span>
        <NInput
          :value="formNote"
          type="textarea"
          :rows="3"
          :disabled="!canCheckin || submitting"
          placeholder="今天推进了什么？卡在哪里？"
          @update:value="setNote"
        />

        <NAlert type="info" :bordered="false">
          <template v-if="lastOfDay">
            上次日打卡：{{ formatDate(lastOfDay.checkinDate) }} ·
            {{ formatMetricValue(lastOfDay.currentValue, krUnit(lastOfDay.keyResultId)) }} ·
            {{ confidenceLabel(lastOfDay.confidence) }}
          </template>
          <template v-else>该 KR 还没有日打卡记录</template>
          <span class="okr-day__recent">近 7 天共记录 {{ recentCount }} 条</span>
        </NAlert>

        <NSpace justify="end">
          <NButton size="small" :disabled="submitting" @click="formNote = ''">清空</NButton>
          <NButton size="small" type="primary" :disabled="!canSubmit" :loading="submitting" @click="submit">
            提交日打卡
          </NButton>
        </NSpace>
      </NSpace>
    </SectionCard>

    <SectionCard :title="`${formatDate(formDate)} 的记录`" :subtitle="`共 ${recordsOnDate.length} 条`">
      <NDataTable v-if="recordsOnDate.length" size="small" :bordered="false" :columns="columns" :data="recordsOnDate" />
      <EmptyState v-else :description="`${formatDate(formDate)} 还没有日打卡记录`" size="small" />
    </SectionCard>
  </div>
</template>

<style scoped>
.okr-day {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
}

.okr-day__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--okr-space-inline);
}

.okr-day__label {
  min-width: 72px;
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-day__hint {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-day__warn {
  font-size: 12px;
  color: var(--okr-warning);
}

.okr-day__count {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-day__recent {
  margin-left: var(--okr-space-inline);
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-day__date,
.okr-day__kr {
  max-width: 320px;
}
</style>

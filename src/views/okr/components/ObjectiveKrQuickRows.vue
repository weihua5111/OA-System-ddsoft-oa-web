<script setup lang="ts">
/**
 * OKR · 新建目标时的「关键结果」快速录入行
 *
 * 20261110-chenweihua：新建目标弹窗里直接挂几行 KR，填完标题+起止值就能一次把目标和 KR 建出来。
 * 之前必须先建目标、再跳去 KR 页逐条新建，一个目标三五条 KR 要点六七次弹窗，
 * 而用户在敲定目标的那一刻恰恰最清楚 KR 该怎么写 —— 趁热录完的成本几乎为零。
 *
 * 这里刻意只放四个字段（标题 / 起始值 / 目标值 / 单位），其余口径全部留默认值或推断值：
 * 1. **权重不在界面上填**。行与行之间是「平分 100」的关系，手填必然出现合计不等于 100 的中间态，
 *    而后端拒「同一父节点下权重之和 > 100」。权重在 {@link weightsOf} 里按行数现算，
 *    余数补给前面几行，保证总和恒等于 100。
 * 2. **负责人沿用目标的负责人**。新建目标时逐条再选一次人，等于把一次点击拆成 N 次；
 *    真正需要按 KR 分派负责人的场景，在 KR 详情页单独维护。
 * 3. **指标类型默认 `numeric`、方向按起止值推断**（升/降/持平）。这两项后端都有非空默认值，
 *    推断错了不影响打卡与评分（`ProgressCalculator` 按 direction 算，改一行即可纠正）。
 */
import { ref } from 'vue';

/** 一行草稿：只有前端能确定的四个字段，提交时由父组件补 objectiveId / ownerId / weight */
export interface KrDraftRow {
  title: string;
  startValue: number;
  targetValue: number;
  unit: string;
}

const rows = ref<KrDraftRow[]>([emptyRow()]);

function emptyRow(): KrDraftRow {
  // 目标值默认 100 而不是 0：0 会让推断出的方向变成「持平」，一条从 0 到 0 的 KR 没有任何意义
  return { title: '', startValue: 0, targetValue: 100, unit: '' };
}

function addRow(): void {
  rows.value.push(emptyRow());
}

/** 删到只剩一行时清空而不是删除：整块全空的状态比「零行还要再点一次添加」更省事 */
function removeRow(index: number): void {
  if (rows.value.length === 1) {
    rows.value[0] = emptyRow();
    return;
  }
  rows.value.splice(index, 1);
}

/**
 * 🔴 权重按行数平分 100，余数从前几行开始补，保证合计恒等于 100。
 * 例如 3 行 ⇒ 34/33/33，而不是 33/33/33（合计 99，与后端「不超过 100」虽不冲突，但差值会让评分失真）。
 */
function weightsOf(count: number): number[] {
  if (count === 0) return [];
  const base = Math.floor(100 / count);
  const list = Array.from({ length: count }, () => base);
  let rest = 100 - base * count;
  for (let i = 0; i < list.length && rest > 0; i += 1) {
    list[i] += 1;
    rest -= 1;
  }
  return list;
}

/**
 * 取有效草稿（标题非空）+ 已分配权重；父组件提交目标成功后逐条建 KR。
 * 空白行直接丢弃：用户点了「添加一行」又没填，不应因此少建一条 KR 或报错。
 */
function drafts(): Array<KrDraftRow & { weight: number }> {
  const filled = rows.value.filter(row => row.title.trim() !== '');
  const weights = weightsOf(filled.length);
  return filled.map((row, index) => ({
    title: row.title.trim(),
    startValue: row.startValue,
    targetValue: row.targetValue,
    unit: row.unit.trim(),
    weight: weights[index]
  }));
}

function reset(): void {
  rows.value = [emptyRow()];
}

defineExpose({ drafts, reset });
</script>

<template>
  <div class="kr-quick">
    <div class="kr-quick__header">
      <span class="kr-quick__label">关键结果</span>
      <span class="kr-quick__tip">
        填了标题就会随目标一起建出来；权重按行数自动平分，负责人沿用目标负责人，细节可稍后在 KR 里改
      </span>
      <NButton size="tiny" tertiary type="primary" @click="addRow">+ 添加一行</NButton>
    </div>

    <div v-for="(row, index) in rows" :key="index" class="kr-quick__row">
      <NInput
        :value="row.title"
        size="small"
        class="kr-quick__title"
        :placeholder="`KR${index + 1}：用什么指标衡量这个目标`"
        @update:value="row.title = $event"
      />
      <NInputNumber
        :value="row.startValue"
        size="small"
        class="kr-quick__num"
        placeholder="起始值"
        @update:value="row.startValue = $event ?? 0"
      />
      <NInputNumber
        :value="row.targetValue"
        size="small"
        class="kr-quick__num"
        placeholder="目标值"
        @update:value="row.targetValue = $event ?? 0"
      />
      <NInput
        :value="row.unit"
        size="small"
        class="kr-quick__unit"
        placeholder="单位"
        @update:value="row.unit = $event"
      />
      <NButton size="tiny" quaternary @click="removeRow(index)">删除</NButton>
    </div>
  </div>
</template>

<style scoped>
.kr-quick {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-inline);
}

.kr-quick__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--okr-space-inline);
}

.kr-quick__label {
  font-size: var(--okr-font-card-title-size);
  font-weight: var(--okr-font-card-title-weight);
  color: var(--okr-text-secondary);
}

.kr-quick__tip {
  flex: 1;
  min-width: 200px;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.kr-quick__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--okr-space-inline);
}

.kr-quick__title {
  flex: 1;
  min-width: 240px;
}

.kr-quick__num {
  width: 110px;
}

.kr-quick__unit {
  width: 88px;
}
</style>

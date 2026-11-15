<script setup lang="ts">
// 20261115-chenweihua：题目字段编辑器（题干/选项/答案/解析），父题与材料子题共用，消除重复并补齐子题答案编辑。
// 依赖：types/api/exam。被依赖：ExQuestionEditor（父题 draft 与每个材料子题）。
// 约束：传入的 question 是父级持有的 reactive 草稿对象（非原始 props），就地编辑；新增选项/空行实时滚动入视野。
import { computed, nextTick, ref } from 'vue';
import type { Question } from '@/types/api/exam';

const props = defineProps<{ question: Question }>();
// q 用 computed 跟踪 props.question：父级重置草稿（Object.assign 替换 children）后仍指向当前对象，避免编辑到脱离引用的旧子题
const q = computed(() => props.question);

const optionsEnd = ref<HTMLElement | null>(null);

function toggleAnswer(key: string): void {
  const cur = q.value;
  if (cur.type === 'single' || cur.type === 'judge') {
    cur.answer = [key];
    return;
  }
  const set = new Set(cur.answer);
  if (set.has(key)) set.delete(key);
  else set.add(key);
  cur.answer = [...set];
}
function addOption(): void {
  q.value.options.push({ key: String.fromCharCode(65 + q.value.options.length), text: '' });
  nextTick(() => optionsEnd.value?.scrollIntoView({ behavior: 'auto', block: 'nearest' }));
}
function removeOption(i: number): void {
  const cur = q.value;
  cur.options.splice(i, 1);
  cur.options.forEach((o, idx) => {
    o.key = String.fromCharCode(65 + idx);
  });
  cur.answer = cur.answer.filter(a => cur.options.some(o => o.key === a));
}
function moveOption(i: number, dir: -1 | 1): void {
  const cur = q.value;
  const j = i + dir;
  if (j < 0 || j >= cur.options.length) return;
  [cur.options[i], cur.options[j]] = [cur.options[j], cur.options[i]];
  cur.options.forEach((o, idx) => {
    o.key = String.fromCharCode(65 + idx);
  });
}
function addBlank(): void {
  q.value.answer.push('');
}
</script>

<template>
  <div class="ex-fields">
    <NInput
      :value="q.stem"
      type="textarea"
      :rows="3"
      placeholder="请输入题干内容"
      @update:value="(v: any) => (q.stem = v)"
    />

    <!-- 单选 / 多选选项 -->
    <div v-if="q.type === 'single' || q.type === 'multiple'" class="qf-options">
      <div v-for="(opt, i) in q.options" :key="i" class="qf-opt-row">
        <span class="opt-key" :class="{ on: q.answer.includes(opt.key) }" @click="toggleAnswer(opt.key)">
          {{ opt.key }}
        </span>
        <NInput
          :value="opt.text"
          size="small"
          :placeholder="`选项 ${opt.key} 内容`"
          @update:value="(v: any) => (opt.text = v)"
        />
        <NButton size="tiny" quaternary :disabled="i === 0" @click="moveOption(i, -1)">↑</NButton>
        <NButton size="tiny" quaternary :disabled="i === q.options.length - 1" @click="moveOption(i, 1)">↓</NButton>
        <NButton size="tiny" quaternary type="error" :disabled="q.options.length <= 2" @click="removeOption(i)">
          删
        </NButton>
      </div>
      <div ref="optionsEnd" class="qf-add-row">
        <NButton size="small" dashed @click="addOption">+ 添加选项</NButton>
        <span class="qf-hint">点击字母设为正确答案{{ q.type === 'multiple' ? '（可多选）' : '' }}</span>
      </div>
      <div class="qf-answer-show">
        正确答案：
        <strong>{{ q.answer.join('、') || '（未设置）' }}</strong>
      </div>
    </div>

    <!-- 判断 -->
    <div v-else-if="q.type === 'judge'" class="qf-judge">
      <NRadioGroup :value="q.answer[0]" @update:value="(v: any) => (q.answer[0] = v)">
        <NRadio value="true">正确</NRadio>
        <NRadio value="false">错误</NRadio>
      </NRadioGroup>
    </div>

    <!-- 填空 -->
    <div v-else-if="q.type === 'blank'" class="qf-blanks">
      <div v-for="(ans, i) in q.answer" :key="i" class="qf-blank-row">
        <span class="blank-no">第 {{ i + 1 }} 空</span>
        <NInput
          :value="q.answer[i]"
          size="small"
          placeholder="答案（同空多答案用 | 分隔）"
          @update:value="(v: any) => (q.answer[i] = v)"
        />
        <NButton size="tiny" quaternary type="error" :disabled="q.answer.length <= 1" @click="q.answer.splice(i, 1)">
          删
        </NButton>
      </div>
      <NButton size="small" dashed @click="addBlank">+ 添加空</NButton>
    </div>

    <!-- 简答 / 材料 参考答案 -->
    <NFormItem v-if="q.type === 'essay' || q.type === 'material'" label="参考答案/评分标准" label-placement="top">
      <NInput
        :value="q.referenceAnswer"
        type="textarea"
        :rows="3"
        placeholder="供人工阅卷参考"
        @update:value="(v: any) => (q.referenceAnswer = v)"
      />
    </NFormItem>

    <NFormItem label="解析" label-placement="top">
      <NInput
        :value="q.analysis"
        type="textarea"
        :rows="2"
        placeholder="答案解析（考生回顾可见）"
        @update:value="(v: any) => (q.analysis = v)"
      />
    </NFormItem>
  </div>
</template>

<style scoped>
.ex-fields {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.qf-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.qf-opt-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.opt-key {
  width: 28px;
  height: 28px;
  border-radius: 4px;
  border: 1px solid var(--ex-border);
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 600;
  color: var(--ex-text-2);
  cursor: pointer;
  flex: 0 0 auto;
}
.opt-key.on {
  background: var(--ex-primary);
  border-color: var(--ex-primary);
  color: #fff;
}
.qf-add-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.qf-hint {
  font-size: 12px;
  color: var(--ex-faint);
}
.qf-answer-show {
  font-size: 13px;
  color: var(--ex-text-2);
}
.qf-blanks {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.qf-blank-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.blank-no {
  font-size: 12px;
  color: var(--ex-muted);
  flex: 0 0 auto;
}
</style>

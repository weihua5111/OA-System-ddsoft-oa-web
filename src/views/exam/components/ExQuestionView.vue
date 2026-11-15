<script setup lang="ts">
// 20261115-chenweihua：题目考生视角渲染（六种题型；交互作答 v-model / 只读回顾 showAnswer）。
// 依赖：types/api/exam。被依赖：答题页、试卷预览、阅卷页、题目预览。
// 约束：选项 key 即答案值；材料题递归渲染子题；填空按空序绑定。
import { computed } from 'vue';
import type { Question, SessionQuestion } from '@/types/api/exam';
import { QUESTION_TYPE_LABEL } from '@/types/api/exam';
import { DIFFICULTY_LABEL } from '../demo/theme';

const props = withDefaults(
  defineProps<{
    question: Question | SessionQuestion;
    modelValue?: string[];
    readonly?: boolean;
    showAnswer?: boolean;
    index?: number;
  }>(),
  { modelValue: () => [], readonly: false, showAnswer: false, index: 0 }
);
const emit = defineEmits<{ 'update:modelValue': [v: string[]] }>();

const score = computed(() => ('paperScore' in props.question ? props.question.paperScore : props.question.score));
const typeLabel = computed(() => QUESTION_TYPE_LABEL[props.question.type]);

function setSingle(key: string): void {
  if (!props.readonly) emit('update:modelValue', [key]);
}
function toggleMulti(key: string): void {
  if (props.readonly) return;
  const cur = new Set(props.modelValue);
  if (cur.has(key)) cur.delete(key);
  else cur.add(key);
  emit('update:modelValue', [...cur]);
}
function setBlank(i: number, text: string): void {
  if (props.readonly) return;
  const arr = [...props.modelValue];
  while (arr.length < props.question.answer.length) arr.push('');
  arr[i] = text;
  emit('update:modelValue', arr);
}
function setEssay(text: string): void {
  if (!props.readonly) emit('update:modelValue', [text]);
}
function setChild(childId: string, v: string[]): void {
  if (!props.readonly) emit('update:modelValue', [`${childId}::${v.join('|')}`]);
}
/** 材料题子题答案从父 modelValue 解析（格式 childId::a|b）；答题页实际按子题 id 独立存，这里仅预览用 */
function childValue(childId: string): string[] {
  const raw = props.modelValue.find(v => v.startsWith(`${childId}::`));
  return raw ? raw.slice(childId.length + 2).split('|') : [];
}
function isCorrectOption(key: string): boolean {
  return props.question.answer.includes(key);
}
function isPicked(key: string): boolean {
  return props.modelValue.includes(key);
}
</script>

<template>
  <div class="ex-q">
    <div class="q-head">
      <span class="q-type">{{ typeLabel }}</span>
      <span class="q-score">{{ score }} 分</span>
      <span class="q-diff">{{ DIFFICULTY_LABEL[question.difficulty] }}</span>
      <span v-if="question.tags.length" class="q-tags">{{ question.tags.join(' · ') }}</span>
    </div>
    <div class="q-stem">
      <span v-if="index" class="q-no">{{ index }}.</span>
      {{ question.stem }}
    </div>

    <!-- 单选 / 判断 -->
    <div v-if="question.type === 'single' || question.type === 'judge'" class="q-options">
      <button
        v-for="opt in question.type === 'judge'
          ? [
              { key: 'true', text: '正确' },
              { key: 'false', text: '错误' }
            ]
          : question.options"
        :key="opt.key"
        class="q-opt"
        :class="{
          picked: isPicked(opt.key),
          correct: showAnswer && isCorrectOption(opt.key),
          wrong: showAnswer && isPicked(opt.key) && !isCorrectOption(opt.key)
        }"
        :disabled="readonly"
        @click="setSingle(opt.key)"
      >
        <span class="opt-key">{{ question.type === 'judge' ? (opt.key === 'true' ? '√' : '×') : opt.key }}</span>
        <span class="opt-text">{{ opt.text }}</span>
      </button>
    </div>

    <!-- 多选 -->
    <div v-else-if="question.type === 'multiple'" class="q-options">
      <button
        v-for="opt in question.options"
        :key="opt.key"
        class="q-opt"
        :class="{
          picked: isPicked(opt.key),
          correct: showAnswer && isCorrectOption(opt.key),
          wrong: showAnswer && isPicked(opt.key) && !isCorrectOption(opt.key)
        }"
        :disabled="readonly"
        @click="toggleMulti(opt.key)"
      >
        <span class="opt-key multi">{{ opt.key }}</span>
        <span class="opt-text">{{ opt.text }}</span>
      </button>
    </div>

    <!-- 填空 -->
    <div v-else-if="question.type === 'blank'" class="q-blanks">
      <div v-for="(ans, i) in question.answer" :key="i" class="blank-row">
        <span class="blank-no">第 {{ i + 1 }} 空</span>
        <NInput
          :value="modelValue[i] ?? ''"
          :readonly="readonly"
          size="small"
          placeholder="请输入答案"
          @update:value="(v: string) => setBlank(i, v)"
        />
        <span v-if="showAnswer" class="blank-ans">参考答案：{{ ans }}</span>
      </div>
    </div>

    <!-- 简答 -->
    <div v-else-if="question.type === 'essay'" class="q-essay">
      <NInput
        :value="modelValue[0] ?? ''"
        :readonly="readonly"
        type="textarea"
        :rows="4"
        placeholder="请输入作答内容"
        @update:value="setEssay"
      />
      <div v-if="showAnswer && question.referenceAnswer" class="q-ref">
        <strong>参考答案 / 评分标准：</strong>
        {{ question.referenceAnswer }}
      </div>
    </div>

    <!-- 材料题 -->
    <div v-else-if="question.type === 'material'" class="q-material">
      <div v-if="showAnswer && question.referenceAnswer" class="q-ref">{{ question.referenceAnswer }}</div>
      <div v-for="(child, ci) in question.children" :key="child.id" class="q-child">
        <ExQuestionView
          :question="child"
          :model-value="childValue(child.id)"
          :readonly="readonly"
          :show-answer="showAnswer"
          :index="ci + 1"
          @update:model-value="(v: string[]) => setChild(child.id, v)"
        />
      </div>
    </div>

    <div v-if="showAnswer && question.analysis" class="q-analysis">
      <strong>解析：</strong>
      {{ question.analysis }}
    </div>
  </div>
</template>

<style scoped>
.ex-q {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.q-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.q-type {
  padding: 1px 7px;
  border-radius: 4px;
  background: var(--ex-primary-soft);
  color: var(--ex-primary);
  font-weight: 500;
}
.q-score {
  color: var(--ex-muted);
}
.q-diff {
  color: var(--ex-faint);
}
.q-tags {
  color: var(--ex-faint);
  margin-left: auto;
}
.q-stem {
  font-size: 14px;
  font-weight: 500;
  color: var(--ex-text);
  line-height: 1.6;
}
.q-no {
  margin-right: 6px;
  color: var(--ex-primary);
  font-weight: 600;
}
.q-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.q-opt {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--ex-border);
  border-radius: 6px;
  background: var(--ex-surface);
  cursor: pointer;
  text-align: left;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}
.q-opt:hover:not(:disabled) {
  border-color: var(--ex-primary);
}
.q-opt.picked {
  border-color: var(--ex-primary);
  background: var(--ex-primary-softer);
}
.q-opt.correct {
  border-color: var(--ex-success);
  background: rgb(var(--success-color) / 0.08);
}
.q-opt.wrong {
  border-color: var(--ex-error);
  background: rgb(var(--error-color) / 0.08);
}
.q-opt:disabled {
  cursor: default;
}
.opt-key {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 1px solid var(--ex-border);
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 600;
  color: var(--ex-text-2);
  flex: 0 0 auto;
}
.opt-key.multi {
  border-radius: 4px;
}
.q-opt.picked .opt-key {
  background: var(--ex-primary);
  border-color: var(--ex-primary);
  color: #fff;
}
.opt-text {
  font-size: 13px;
  color: var(--ex-text);
}
.q-blanks {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.blank-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.blank-no {
  font-size: 12px;
  color: var(--ex-muted);
  flex: 0 0 auto;
}
.blank-ans {
  font-size: 12px;
  color: var(--ex-success);
  flex: 0 0 auto;
}
.q-ref {
  font-size: 12px;
  color: var(--ex-text-2);
  background: var(--ex-fill);
  border-radius: 6px;
  padding: 10px 12px;
  line-height: 1.6;
}
.q-analysis {
  font-size: 12px;
  color: var(--ex-text-2);
  border-top: 1px dashed var(--ex-border);
  padding-top: 8px;
  line-height: 1.6;
}
.q-child {
  border-left: 2px solid var(--ex-border);
  padding-left: 12px;
  margin-top: 8px;
}
</style>

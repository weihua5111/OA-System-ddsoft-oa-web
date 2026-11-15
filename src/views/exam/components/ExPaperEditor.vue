<script setup lang="ts">
// 20261115-chenweihua：试卷编辑器（三种组卷模式；大题分节；固定选题 / 随机规则；总分自动汇总）。
// 依赖：types/api/exam、demo/store、demo/papers、logic/paper。被依赖：试卷页。
// 约束：随机规则实时校验题库存量；保存校验由父级 savePaper 兜底。
import { computed, reactive, ref, watch } from 'vue';
import { type DataTableColumns, NButton, NDataTable } from 'naive-ui';
import type { Paper, PaperMode, PaperSection, Question, QuestionType } from '@/types/api/exam';
import { PAPER_MODE_LABEL, QUESTION_TYPE_LABEL } from '@/types/api/exam';
import { db } from '../demo/store';
import { checkRandomFeasibility } from '../demo/papers';

const props = defineProps<{ paper: Paper }>();
const emit = defineEmits<{ save: [p: Paper]; cancel: [] }>();

const draft = reactive<Paper>(JSON.parse(JSON.stringify(props.paper)));
watch(
  () => props.paper,
  v => Object.assign(draft, JSON.parse(JSON.stringify(v))),
  { deep: true }
);

const modeOptions = (Object.keys(PAPER_MODE_LABEL) as PaperMode[]).map(m => ({ label: PAPER_MODE_LABEL[m], value: m }));
const typeOptions = (Object.keys(QUESTION_TYPE_LABEL) as QuestionType[]).map(t => ({
  label: QUESTION_TYPE_LABEL[t],
  value: t
}));
const catOptions = [{ label: '全部分类', value: '' }, ...db.categories.map(c => ({ label: c.name, value: c.id }))];

const totalScore = computed(() =>
  draft.sections.reduce((s, sec) => s + sec.scoreEach * (sec.rule ? sec.rule.count : sec.questionIds.length), 0)
);
watch(totalScore, v => {
  draft.totalScore = v;
});

const feasibility = computed(() => checkRandomFeasibility(draft));

function addSection(): void {
  draft.sections.push({
    id: `s_${Date.now()}_${draft.sections.length}`,
    title: `第${draft.sections.length + 1}大题`,
    questionType: 'single',
    scoreEach: 4,
    questionIds: []
  });
}
function setSectionMode(sec: PaperSection, random: boolean): void {
  if (random) {
    sec.rule = { categoryId: '', count: 5, difficultyMix: [2, 2, 1] };
    sec.questionIds = [];
  } else {
    sec.rule = undefined;
  }
}
function updateMix(sec: PaperSection, idx: number, v: number): void {
  if (!sec.rule) return;
  const mix = [...sec.rule.difficultyMix] as [number, number, number];
  mix[idx] = v;
  sec.rule.difficultyMix = mix;
}

// 选题弹窗
const pickerVisible = ref(false);
const pickerSection = ref<PaperSection | null>(null);
const pickerKeyword = ref('');
const pickerChecked = ref<string[]>([]);
function openPicker(sec: PaperSection): void {
  pickerSection.value = sec;
  pickerChecked.value = [...sec.questionIds];
  pickerKeyword.value = '';
  pickerVisible.value = true;
}
const pickerPool = computed(() =>
  db.questions.filter(
    q =>
      q.status === 'approved' &&
      q.type === pickerSection.value?.questionType &&
      (!pickerKeyword.value || q.stem.includes(pickerKeyword.value))
  )
);
const pickerColumns: DataTableColumns<Question> = [
  { type: 'selection' },
  { title: '题干', key: 'stem', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '难度', key: 'difficulty', width: 64 },
  { title: '分值', key: 'score', width: 64 }
];
function confirmPicker(): void {
  if (pickerSection.value) pickerSection.value.questionIds = [...pickerChecked.value];
  pickerVisible.value = false;
}
const qStem = (id: string) => db.questions.find(q => q.id === id)?.stem ?? id;

function onSave(): void {
  emit('save', JSON.parse(JSON.stringify(draft)));
}
</script>

<template>
  <div class="ex-paper-editor">
    <NForm label-placement="left" label-width="80" size="small">
      <NGrid :cols="2" :x-gap="12">
        <NGi :span="2">
          <NFormItem label="试卷名称" required>
            <NInput
              :value="draft.name"
              placeholder="如：安全生产上岗考核卷"
              @update:value="(v: any) => (draft.name = v)"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="组卷模式">
            <NSelect :value="draft.mode" :options="modeOptions" @update:value="(v: any) => (draft.mode = v)" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="及格分" required>
            <NInputNumber
              :value="draft.passScore"
              :min="1"
              :max="totalScore"
              @update:value="(v: any) => (draft.passScore = v)"
            />
          </NFormItem>
        </NGi>
        <NGi :span="2">
          <NFormItem label="说明">
            <NInput
              :value="draft.description"
              placeholder="试卷说明"
              @update:value="(v: any) => (draft.description = v)"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="题目乱序">
            <NSwitch :value="draft.shuffleQuestions" @update:value="(v: any) => (draft.shuffleQuestions = v)" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="选项乱序">
            <NSwitch :value="draft.shuffleOptions" @update:value="(v: any) => (draft.shuffleOptions = v)" />
          </NFormItem>
        </NGi>
      </NGrid>
    </NForm>

    <NAlert v-if="feasibility.length" type="warning" :bordered="false" class="pe-warn">
      <div v-for="(f, i) in feasibility" :key="i">{{ f }}</div>
    </NAlert>

    <div class="pe-sections">
      <div class="pe-sec-head">
        <h4>大题分节</h4>
        <span class="pe-total">
          总分：
          <strong>{{ totalScore }}</strong>
          分
        </span>
      </div>
      <div v-for="(sec, si) in draft.sections" :key="sec.id" class="pe-sec">
        <div class="pe-sec-bar">
          <NInput :value="sec.title" size="small" class="sec-title" @update:value="(v: any) => (sec.title = v)" />
          <NSelect
            :value="sec.questionType"
            size="small"
            :options="typeOptions"
            class="sec-type"
            @update:value="(v: any) => (sec.questionType = v)"
          />
          <span class="sec-score-label">每题</span>
          <NInputNumber
            :value="sec.scoreEach"
            size="small"
            :min="0.5"
            :step="0.5"
            class="sec-score"
            @update:value="(v: any) => (sec.scoreEach = v)"
          />
          <span class="sec-score-label">分</span>
          <NButton size="tiny" quaternary type="error" @click="draft.sections.splice(si, 1)">删除</NButton>
        </div>

        <!-- 随机规则 -->
        <div v-if="sec.rule" class="pe-rule">
          <NSelect
            :value="sec.rule.categoryId"
            size="small"
            :options="catOptions"
            class="rule-cat"
            @update:value="(v: any) => (sec.rule!.categoryId = v)"
          />
          <span class="rule-label">抽</span>
          <NInputNumber
            :value="sec.rule.count"
            size="small"
            :min="1"
            class="rule-count"
            @update:value="(v: any) => (sec.rule!.count = v)"
          />
          <span class="rule-label">题 · 难度比 易</span>
          <NInputNumber
            :value="sec.rule.difficultyMix[0]"
            size="small"
            :min="0"
            class="rule-mix"
            @update:value="(v: number | null) => updateMix(sec, 0, v ?? 0)"
          />
          <span class="rule-label">中</span>
          <NInputNumber
            :value="sec.rule.difficultyMix[1]"
            size="small"
            :min="0"
            class="rule-mix"
            @update:value="(v: number | null) => updateMix(sec, 1, v ?? 0)"
          />
          <span class="rule-label">难</span>
          <NInputNumber
            :value="sec.rule.difficultyMix[2]"
            size="small"
            :min="0"
            class="rule-mix"
            @update:value="(v: number | null) => updateMix(sec, 2, v ?? 0)"
          />
          <NButton size="tiny" quaternary @click="setSectionMode(sec, false)">改为手动选题</NButton>
        </div>

        <!-- 固定选题 -->
        <div v-else class="pe-fixed">
          <div class="pe-fixed-list">
            <div v-for="(qid, qi) in sec.questionIds" :key="qid" class="pe-q-row">
              <span class="pe-q-no">{{ qi + 1 }}</span>
              <span class="pe-q-stem">{{ qStem(qid) }}</span>
              <NButton size="tiny" quaternary type="error" @click="sec.questionIds.splice(qi, 1)">移除</NButton>
            </div>
            <NEmpty v-if="sec.questionIds.length === 0" description="尚未选题" size="small" />
          </div>
          <div class="pe-fixed-ops">
            <NButton size="small" dashed @click="openPicker(sec)">+ 选题（{{ sec.questionIds.length }}）</NButton>
            <NButton size="tiny" quaternary @click="setSectionMode(sec, true)">改为随机抽题</NButton>
          </div>
        </div>
      </div>
      <NButton size="small" dashed block @click="addSection">+ 添加大题</NButton>
    </div>

    <div class="pe-foot">
      <NButton size="small" @click="emit('cancel')">取消</NButton>
      <NButton size="small" type="primary" @click="onSave">保存试卷</NButton>
    </div>

    <NModal
      :show="pickerVisible"
      preset="card"
      :title="`选择${QUESTION_TYPE_LABEL[pickerSection?.questionType ?? 'single']}题目`"
      class="pe-picker"
      @update:show="(v: boolean) => (pickerVisible = v)"
    >
      <NInput
        :value="pickerKeyword"
        size="small"
        placeholder="搜索题干"
        clearable
        class="picker-search"
        @update:value="(v: any) => (pickerKeyword = v)"
      />
      <NDataTable
        :columns="pickerColumns"
        :data="pickerPool"
        :row-key="(r: Question) => r.id"
        :checked-row-keys="pickerChecked"
        size="small"
        :bordered="false"
        :max-height="360"
        @update:checked-row-keys="(keys: string[]) => void (pickerChecked = keys)"
      />
      <template #footer>
        <div class="pe-foot">
          <span class="picker-count">已选 {{ pickerChecked.length }} 题</span>
          <NButton size="small" @click="pickerVisible = false">取消</NButton>
          <NButton size="small" type="primary" @click="confirmPicker">确定</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.ex-paper-editor {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.pe-warn {
  border-radius: 6px;
  font-size: 12px;
}
.pe-sections {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.pe-sec-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.pe-sec-head h4 {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
}
.pe-total {
  font-size: 13px;
  color: var(--ex-text-2);
}
.pe-total strong {
  color: var(--ex-primary);
  font-size: 16px;
}
.pe-sec {
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.pe-sec-bar {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sec-title {
  flex: 1;
}
.sec-type {
  width: 110px;
}
.sec-score {
  width: 90px;
}
.sec-score-label {
  font-size: 12px;
  color: var(--ex-muted);
}
.pe-rule {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.rule-cat {
  width: 140px;
}
.rule-count {
  width: 80px;
}
.rule-mix {
  width: 64px;
}
.rule-label {
  font-size: 12px;
  color: var(--ex-muted);
}
.pe-fixed-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pe-q-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  border-bottom: 1px solid var(--ex-border-soft);
}
.pe-q-no {
  width: 20px;
  font-size: 12px;
  color: var(--ex-faint);
}
.pe-q-stem {
  flex: 1;
  font-size: 12px;
  color: var(--ex-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pe-fixed-ops {
  display: flex;
  align-items: center;
  gap: 8px;
}
.pe-foot {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--ex-border-soft);
}
.pe-picker {
  width: 640px;
}
.picker-search {
  margin-bottom: 12px;
}
.picker-count {
  margin-right: auto;
  font-size: 12px;
  color: var(--ex-text-2);
}
</style>

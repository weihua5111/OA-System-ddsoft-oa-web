<script setup lang="ts">
// 20261115-chenweihua：题目编辑器（分节表单：基本信息 / 题干与选项 / 答案与解析；选项行项目增删排序）。
// 依赖：types/api/exam、demo/theme。被依赖：题库页。
// 约束：新增选项/子题行实时滚动入视野（企业级表单深度）；必填校验在保存时由父级触发。
import { computed, nextTick, reactive, ref, watch } from 'vue';
import type { Question, QuestionCategory, QuestionType } from '@/types/api/exam';
import { QUESTION_TYPE_LABEL } from '@/types/api/exam';
import { DIFFICULTY_LABEL } from '../demo/theme';
import ExQuestionFields from './ExQuestionFields.vue';

const props = defineProps<{ question: Question; categories: QuestionCategory[] }>();
const emit = defineEmits<{ save: [q: Question]; cancel: [] }>();

const draft = reactive<Question>(JSON.parse(JSON.stringify(props.question)));
watch(
  () => props.question,
  v => Object.assign(draft, JSON.parse(JSON.stringify(v))),
  { deep: true }
);

const typeOptions = (Object.keys(QUESTION_TYPE_LABEL) as QuestionType[]).map(t => ({
  label: QUESTION_TYPE_LABEL[t],
  value: t
}));
const diffOptions = [1, 2, 3, 4, 5].map(d => ({ label: `${d} · ${DIFFICULTY_LABEL[d]}`, value: d }));
const catOptions = props.categories.map(c => ({ label: c.name, value: c.id }));

const tagsText = computed({
  get: () => draft.tags.join(','),
  set: (v: string) => {
    draft.tags = v
      .split(/[,，]/)
      .map(s => s.trim())
      .filter(Boolean);
  }
});

const childrenEnd = ref<HTMLElement | null>(null);

function onTypeChange(t: QuestionType): void {
  draft.type = t;
  if (t === 'single' || t === 'multiple') {
    if (draft.options.length === 0) draft.options = ['A', 'B', 'C', 'D'].map(k => ({ key: k, text: '' }));
    draft.answer = [];
  } else if (t === 'judge') {
    draft.options = [];
    draft.answer = ['true'];
  } else if (t === 'blank') {
    draft.options = [];
    draft.answer = [''];
  } else {
    draft.options = [];
    draft.answer = [];
  }
}

function addChild(): void {
  draft.children.push({
    id: `tmp_${Date.now()}_${draft.children.length}`,
    type: 'single',
    categoryId: draft.categoryId,
    difficulty: draft.difficulty,
    stem: '',
    options: ['A', 'B', 'C', 'D'].map(k => ({ key: k, text: '' })),
    answer: [],
    referenceAnswer: '',
    analysis: '',
    score: 4,
    tags: [],
    status: 'approved',
    children: [],
    createdBy: draft.createdBy,
    createdAt: draft.createdAt,
    usageCount: 0
  });
  nextTick(() => childrenEnd.value?.scrollIntoView({ behavior: 'auto', block: 'nearest' }));
}

const errors = ref<string[]>([]);
function validate(): boolean {
  const e: string[] = [];
  if (!draft.stem.trim()) e.push('题干必填');
  if (!draft.categoryId) e.push('请选择分类');
  if (draft.score <= 0) e.push('分值必须大于 0');
  if (draft.type === 'single' || draft.type === 'multiple') {
    if (draft.options.some(o => !o.text.trim())) e.push('选项内容不能为空');
    if (draft.answer.length === 0) e.push('请设置正确答案');
    if (draft.type === 'single' && draft.answer.length !== 1) e.push('单选题答案只能有一个');
  }
  if (draft.type === 'blank' && draft.answer.every(a => !a.trim())) e.push('填空题至少一个空的答案');
  if (draft.type === 'material') {
    if (draft.children.length === 0) e.push('材料题至少一个子题');
    draft.children.forEach((c, i) => {
      if (!c.stem.trim()) e.push(`子题${i + 1}题干必填`);
      if ((c.type === 'single' || c.type === 'multiple') && c.answer.length === 0) e.push(`子题${i + 1}请设置答案`);
      if (c.type === 'blank' && c.answer.every(a => !a.trim())) e.push(`子题${i + 1}请设置答案`);
    });
  }
  errors.value = e;
  return e.length === 0;
}
function onSave(): void {
  if (validate()) emit('save', JSON.parse(JSON.stringify(draft)));
}
</script>

<template>
  <div class="ex-qeditor">
    <NAlert v-if="errors.length" type="error" :bordered="false" class="qe-errors">
      {{ errors.join('；') }}
    </NAlert>

    <section class="qe-section">
      <h4 class="qe-title">基本信息</h4>
      <NForm label-placement="left" label-width="80" size="small">
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="题型" required>
              <NSelect :value="draft.type" :options="typeOptions" @update:value="onTypeChange" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="分类" required>
              <NSelect
                :value="draft.categoryId"
                :options="catOptions"
                @update:value="(v: any) => (draft.categoryId = v)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="难度">
              <NSelect
                :value="draft.difficulty"
                :options="diffOptions"
                @update:value="(v: any) => (draft.difficulty = v)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="默认分值" required>
              <NInputNumber :value="draft.score" :min="0.5" :step="0.5" @update:value="(v: any) => (draft.score = v)" />
            </NFormItem>
          </NGi>
          <NGi :span="2">
            <NFormItem label="知识点">
              <NInput
                :value="tagsText"
                placeholder="多个标签用逗号分隔，如：消防,应急"
                @update:value="(v: any) => (tagsText = v)"
              />
            </NFormItem>
          </NGi>
        </NGrid>
      </NForm>
    </section>

    <section class="qe-section">
      <h4 class="qe-title">题干{{ draft.type === 'material' ? '（材料）' : '' }}与答案</h4>
      <ExQuestionFields :question="draft" />

      <div v-if="draft.type === 'material'" class="qe-children">
        <div v-for="(child, ci) in draft.children" :key="child.id" class="qe-child">
          <div class="qe-child-head">
            <strong>子题 {{ ci + 1 }}</strong>
            <NSelect
              :value="child.type"
              size="small"
              :options="typeOptions.filter(t => t.value !== 'material')"
              class="child-type"
              @update:value="(v: any) => (child.type = v)"
            />
            <NInputNumber
              :value="child.score"
              size="small"
              :min="0.5"
              :step="0.5"
              class="child-score"
              @update:value="(v: any) => (child.score = v)"
            />
            <NButton size="tiny" quaternary type="error" @click="draft.children.splice(ci, 1)">删除</NButton>
          </div>
          <ExQuestionFields :question="child" />
        </div>
        <div ref="childrenEnd">
          <NButton size="small" dashed @click="addChild">+ 添加子题</NButton>
        </div>
      </div>
    </section>

    <div class="qe-foot">
      <NButton size="small" @click="emit('cancel')">取消</NButton>
      <NButton size="small" type="primary" @click="onSave">保存题目</NButton>
    </div>
  </div>
</template>

<style scoped>
.ex-qeditor {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.qe-errors {
  border-radius: 6px;
}
.qe-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.qe-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--ex-text);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--ex-border-soft);
}
.qe-children {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 8px;
}
.qe-child {
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.qe-child-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.child-type {
  width: 110px;
}
.child-score {
  width: 100px;
}
.qe-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--ex-border-soft);
}
</style>

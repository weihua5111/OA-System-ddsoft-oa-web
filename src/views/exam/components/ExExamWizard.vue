<script setup lang="ts">
// 20261115-chenweihua：考试新建/编辑向导（六节：基本信息/试卷/时间/防作弊/参考范围/成绩与证书）。
// 依赖：types/api/exam、demo/store。被依赖：考试页、考试详情。
// 约束：分步必填校验；时间用时间戳绑定 NDatePicker，落库 ISO 字符串。
import { computed, reactive, ref, watch } from 'vue';
import type { Exam, ExamKind } from '@/types/api/exam';
import { EXAM_KIND_LABEL } from '@/types/api/exam';
import { db } from '../demo/store';

const props = defineProps<{ exam: Exam }>();
const emit = defineEmits<{ save: [e: Exam]; cancel: [] }>();

const draft = reactive<Exam>(JSON.parse(JSON.stringify(props.exam)));
watch(
  () => props.exam,
  v => Object.assign(draft, JSON.parse(JSON.stringify(v))),
  { deep: true }
);

const step = ref(1);
const steps = ['基本信息', '选择试卷', '考试时间', '防作弊', '参考范围', '成绩与证书'];

const kindOptions = (Object.keys(EXAM_KIND_LABEL) as ExamKind[]).map(k => ({ label: EXAM_KIND_LABEL[k], value: k }));
const paperOptions = computed(() => db.papers.map(p => ({ label: `${p.name}（${p.totalScore} 分）`, value: p.id })));
const certOptions = computed(() => [
  { label: '不颁发证书', value: '' },
  ...db.certTemplates.map(t => ({ label: t.name, value: t.id }))
]);
const deptOptions = computed(() => [...new Set(db.candidates.map(c => c.dept))].map(d => ({ label: d, value: d })));
const candidateOptions = computed(() => db.candidates.map(c => ({ label: `${c.name}（${c.empNo}）`, value: c.id })));
const selectedPaper = computed(() => db.papers.find(p => p.id === draft.paperId));

const startTs = computed({
  get: () => (draft.startTime ? new Date(draft.startTime).getTime() : null),
  set: (v: number | null) => {
    draft.startTime = v ? new Date(v).toISOString() : '';
  }
});
const endTs = computed({
  get: () => (draft.endTime ? new Date(draft.endTime).getTime() : null),
  set: (v: number | null) => {
    draft.endTime = v ? new Date(v).toISOString() : '';
  }
});

watch(
  () => draft.paperId,
  id => {
    const p = db.papers.find(x => x.id === id);
    if (p) draft.passScore = p.passScore;
  }
);

const stepError = ref('');
function validateStep(s: number): boolean {
  stepError.value = '';
  if (s === 1 && !draft.name.trim()) stepError.value = '请填写考试名称';
  if (s === 2 && !draft.paperId) stepError.value = '请选择试卷';
  if (s === 3) {
    if (!draft.startTime || !draft.endTime) stepError.value = '请设置开始与结束时间';
    else if (new Date(draft.endTime).getTime() <= new Date(draft.startTime).getTime())
      stepError.value = '结束时间必须晚于开始时间';
    else if (draft.duration <= 0) stepError.value = '作答时长必须大于 0';
  }
  if (s === 5) {
    if (draft.scope.type === 'dept' && draft.scope.depts.length === 0) stepError.value = '请选择参考部门';
    if (draft.scope.type === 'candidates' && draft.scope.candidateIds.length === 0) stepError.value = '请选择参考考生';
  }
  if (s === 6 && (draft.passScore <= 0 || (selectedPaper.value && draft.passScore > selectedPaper.value.totalScore))) {
    stepError.value = '及格分必须大于 0 且不超过试卷总分';
  }
  return !stepError.value;
}
function next(): void {
  if (validateStep(step.value)) step.value += 1;
}
function prev(): void {
  stepError.value = '';
  step.value -= 1;
}
function onSave(): void {
  // 保存前逐步校验，定位到第一个不合法的步骤
  for (let s = 1; s <= 6; s += 1) {
    if (!validateStep(s)) {
      step.value = s;
      return;
    }
  }
  emit('save', JSON.parse(JSON.stringify(draft)));
}
</script>

<template>
  <div class="ex-wizard">
    <NSteps :current="step" size="small" class="wz-steps">
      <NStep v-for="(s, i) in steps" :key="i" :title="s" />
    </NSteps>

    <NAlert v-if="stepError" type="error" :bordered="false" class="wz-error">{{ stepError }}</NAlert>

    <div class="wz-body">
      <!-- 1 基本信息 -->
      <NForm v-if="step === 1" label-placement="left" label-width="90" size="small">
        <NFormItem label="考试名称" required>
          <NInput
            :value="draft.name"
            placeholder="如：2026 第四季度安全生产上岗考核"
            @update:value="(v: any) => (draft.name = v)"
          />
        </NFormItem>
        <NFormItem label="考试类型">
          <NRadioGroup :value="draft.kind" @update:value="(v: any) => (draft.kind = v)">
            <NRadioButton v-for="k in kindOptions" :key="k.value" :value="k.value">{{ k.label }}</NRadioButton>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="考试说明">
          <NInput
            :value="draft.description"
            type="textarea"
            :rows="3"
            placeholder="考生可见的考试说明"
            @update:value="(v: any) => (draft.description = v)"
          />
        </NFormItem>
      </NForm>

      <!-- 2 试卷 -->
      <div v-else-if="step === 2" class="wz-paper">
        <NFormItem label="选择试卷" label-placement="top" required>
          <NSelect
            :value="draft.paperId"
            :options="paperOptions"
            placeholder="选择已组好的试卷"
            @update:value="(v: any) => (draft.paperId = v)"
          />
        </NFormItem>
        <div v-if="selectedPaper" class="wz-paper-info">
          <span>
            总分
            <strong>{{ selectedPaper.totalScore }}</strong>
          </span>
          <span>
            默认及格
            <strong>{{ selectedPaper.passScore }}</strong>
          </span>
          <span>
            大题
            <strong>{{ selectedPaper.sections.length }}</strong>
          </span>
          <span>
            模式
            <strong>{{ selectedPaper.mode }}</strong>
          </span>
        </div>
      </div>

      <!-- 3 时间 -->
      <NForm v-else-if="step === 3" label-placement="left" label-width="110" size="small">
        <NFormItem label="开始时间" required>
          <NDatePicker :value="startTs" type="datetime" class="wz-date" @update:value="(v: any) => (startTs = v)" />
        </NFormItem>
        <NFormItem label="结束时间" required>
          <NDatePicker :value="endTs" type="datetime" class="wz-date" @update:value="(v: any) => (endTs = v)" />
        </NFormItem>
        <NFormItem label="作答时长(分钟)" required>
          <NInputNumber :value="draft.duration" :min="1" :max="600" @update:value="(v: any) => (draft.duration = v)" />
        </NFormItem>
        <NFormItem label="迟到禁入(分钟)">
          <NInputNumber
            :value="draft.lateMinutes"
            :min="0"
            :max="120"
            @update:value="(v: any) => (draft.lateMinutes = v)"
          />
        </NFormItem>
        <NFormItem label="最大考试次数">
          <NInputNumber
            :value="draft.maxAttempts"
            :min="1"
            :max="5"
            @update:value="(v: any) => (draft.maxAttempts = v)"
          />
        </NFormItem>
      </NForm>

      <!-- 4 防作弊 -->
      <NForm v-else-if="step === 4" label-placement="left" label-width="150" size="small">
        <NFormItem label="切屏次数上限">
          <NInputNumber
            :value="draft.antiCheat.switchLimit"
            :min="0"
            :max="20"
            @update:value="(v: any) => (draft.antiCheat.switchLimit = v)"
          />
          <span class="wz-hint">0 = 不限制</span>
        </NFormItem>
        <NFormItem label="超限强制交卷">
          <NSwitch :value="draft.antiCheat.forceSubmit" @update:value="(v: any) => (draft.antiCheat.forceSubmit = v)" />
        </NFormItem>
        <NFormItem label="禁止复制粘贴">
          <NSwitch :value="draft.antiCheat.disableCopy" @update:value="(v: any) => (draft.antiCheat.disableCopy = v)" />
        </NFormItem>
        <NFormItem label="监控退出全屏">
          <NSwitch
            :value="draft.antiCheat.monitorFullscreen"
            @update:value="(v: any) => (draft.antiCheat.monitorFullscreen = v)"
          />
        </NFormItem>
        <NFormItem label="题目乱序">
          <NSwitch
            :value="draft.antiCheat.shuffleQuestions"
            @update:value="(v: any) => (draft.antiCheat.shuffleQuestions = v)"
          />
        </NFormItem>
        <NFormItem label="选项乱序">
          <NSwitch
            :value="draft.antiCheat.shuffleOptions"
            @update:value="(v: any) => (draft.antiCheat.shuffleOptions = v)"
          />
        </NFormItem>
      </NForm>

      <!-- 5 参考范围 -->
      <NForm v-else-if="step === 5" label-placement="left" label-width="90" size="small">
        <NFormItem label="范围类型">
          <NRadioGroup :value="draft.scope.type" @update:value="(v: any) => (draft.scope.type = v)">
            <NRadioButton value="all">全员</NRadioButton>
            <NRadioButton value="dept">按部门</NRadioButton>
            <NRadioButton value="candidates">指定考生</NRadioButton>
          </NRadioGroup>
        </NFormItem>
        <NFormItem v-if="draft.scope.type === 'dept'" label="参考部门" required>
          <NSelect
            :value="draft.scope.depts"
            :options="deptOptions"
            multiple
            placeholder="选择部门"
            @update:value="(v: any) => (draft.scope.depts = v)"
          />
        </NFormItem>
        <NFormItem v-if="draft.scope.type === 'candidates'" label="参考考生" required>
          <NSelect
            :value="draft.scope.candidateIds"
            :options="candidateOptions"
            multiple
            filterable
            placeholder="选择考生"
            @update:value="(v: any) => (draft.scope.candidateIds = v)"
          />
        </NFormItem>
        <NAlert v-if="draft.scope.type === 'all'" type="info" :bordered="false">
          发布时自动展开全部正常状态考生为参考名单。
        </NAlert>
      </NForm>

      <!-- 6 成绩与证书 -->
      <NForm v-else-if="step === 6" label-placement="left" label-width="110" size="small">
        <NFormItem label="及格分" required>
          <NInputNumber :value="draft.passScore" :min="1" @update:value="(v: any) => (draft.passScore = v)" />
        </NFormItem>
        <NFormItem label="成绩公布">
          <NRadioGroup :value="draft.publishMode" @update:value="(v: any) => (draft.publishMode = v)">
            <NRadioButton value="manual">手动公布</NRadioButton>
            <NRadioButton value="auto">阅卷完成自动公布</NRadioButton>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="证书模板">
          <NSelect
            :value="draft.certTemplateId"
            :options="certOptions"
            @update:value="(v: any) => (draft.certTemplateId = v)"
          />
        </NFormItem>
        <NAlert type="info" :bordered="false">
          绑定模板后，成绩公布且及格的考生自动颁发证书（编号含校验位可验真）。
        </NAlert>
      </NForm>
    </div>

    <div class="wz-foot">
      <NButton size="small" @click="emit('cancel')">取消</NButton>
      <NButton v-if="step > 1" size="small" @click="prev">上一步</NButton>
      <NButton v-if="step < 6" size="small" type="primary" @click="next">下一步</NButton>
      <NButton v-else size="small" type="primary" @click="onSave">保存考试</NButton>
    </div>
  </div>
</template>

<style scoped>
.ex-wizard {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.wz-steps {
  margin-bottom: 8px;
}
.wz-error {
  border-radius: 6px;
}
.wz-body {
  min-height: 280px;
}
.wz-date {
  width: 100%;
}
.wz-hint {
  margin-left: 8px;
  font-size: 12px;
  color: var(--ex-faint);
}
.wz-paper-info {
  display: flex;
  gap: 20px;
  padding: 12px;
  background: var(--ex-fill);
  border-radius: 6px;
  font-size: 13px;
  color: var(--ex-text-2);
}
.wz-paper-info strong {
  color: var(--ex-primary);
}
.wz-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--ex-border-soft);
}
</style>

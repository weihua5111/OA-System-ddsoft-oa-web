<script setup lang="ts">
// 20261229-chenweihua：控制规则新增/编辑弹窗（大白话配置：适用范围、控制方式、阈值、预算外要求）。
// 文案约束：不裸露 technical 键名；每个选项都说清改完影响什么；阈值校验与 adapter 同口径。
import { computed, reactive, ref, watch } from 'vue';
import { NAlert, NButton, NForm, NFormItem, NInputNumber, NModal, NSelect, NSpace, NSwitch } from 'naive-ui';
import type {
  ControlRule,
  ControlRuleSaveParams,
  DeptOption,
  ExpenseSubject,
  RuleScopeType
} from '@/types/api/expense-control';
import ExpBadge from '../../components/ExpBadge.vue';
import {
  CONTROL_MODE_LABEL,
  CONTROL_MODE_TONE,
  REQUIREMENT_LABEL,
  SCOPE_TYPE_LABEL,
  selectOptionsOf
} from '../../components/labels';
import { errorMessageOf, expenseDataSource } from '../../adapter';
import { controlModeDescription } from '../../ai-native/semantic';

const props = defineProps<{
  show: boolean;
  rule: ControlRule | null;
  depts: DeptOption[];
  subjects: ExpenseSubject[];
}>();
const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [rule: ControlRule] }>();

const saving = ref(false);
const error = ref('');
const form = reactive<ControlRuleSaveParams>({
  id: undefined,
  scopeType: 'GLOBAL',
  deptId: null,
  subjectId: null,
  mode: 'SOFT',
  warnThreshold: 80,
  overThreshold: 100,
  allowOutOfBudget: true,
  outOfBudgetRequirement: 'REASON',
  enabled: true
});

const isEdit = computed(() => Boolean(props.rule));
const scopeOptions = selectOptionsOf(SCOPE_TYPE_LABEL);
const modeOptions = selectOptionsOf(CONTROL_MODE_LABEL);
const requirementOptions = selectOptionsOf(REQUIREMENT_LABEL);
const deptOptions = computed(() =>
  props.depts.filter(d => d.parentId !== null).map(d => ({ label: d.name, value: d.id }))
);
const subjectOptions = computed(() =>
  props.subjects.map(s => ({ label: `${s.parentId ? '\u3000' : ''}${s.name}`, value: s.id }))
);

const scopeHint = computed(() => {
  if (form.scopeType === 'GLOBAL') return '全局默认规则：所有没有命中更具体规则的部门与科目都按这条执行。';
  if (form.scopeType === 'DEPT') {
    return form.subjectId
      ? '部门 + 科目规则（最高优先级）：只对所选部门下的所选科目生效。'
      : '部门规则：对该部门的所有科目生效（除非该部门某科目另有更具体的规则）。';
  }
  return '科目规则：对所有部门的该科目生效（除非某部门该科目另有更具体的规则）。';
});
const modeHint = computed(() => `${CONTROL_MODE_LABEL[form.mode]}：${controlModeDescription(form.mode)}`);
const impactText = computed(() => {
  let scope = '';
  if (form.scopeType === 'GLOBAL') {
    scope = '全局未命中其他规则的部门/科目';
  } else if (form.scopeType === 'SUBJECT') {
    const name = props.subjects.find(s => s.id === form.subjectId)?.name ?? '（未选科目）';
    scope = `全部部门的「${name}」`;
  } else {
    const deptName = props.depts.find(d => d.id === form.deptId)?.name ?? '（未选部门）';
    const subjectName = props.subjects.find(s => s.id === form.subjectId)?.name ?? '';
    scope = subjectName ? `${deptName} / ${subjectName}` : `${deptName} 的全部科目`;
  }
  return `保存后立即影响预算试算与费用提交判定，适用范围：${scope}。`;
});

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    error.value = '';
    if (props.rule) {
      Object.assign(form, {
        id: props.rule.id,
        scopeType: props.rule.scopeType,
        deptId: props.rule.deptId ?? null,
        subjectId: props.rule.subjectId ?? null,
        mode: props.rule.mode,
        warnThreshold: props.rule.warnThreshold,
        overThreshold: props.rule.overThreshold,
        allowOutOfBudget: props.rule.allowOutOfBudget,
        outOfBudgetRequirement: props.rule.outOfBudgetRequirement,
        enabled: props.rule.enabled
      });
    } else {
      Object.assign(form, {
        id: undefined,
        scopeType: 'GLOBAL',
        deptId: null,
        subjectId: null,
        mode: 'SOFT',
        warnThreshold: 80,
        overThreshold: 100,
        allowOutOfBudget: true,
        outOfBudgetRequirement: 'REASON',
        enabled: true
      });
    }
  }
);

function onScopeChange(value: RuleScopeType): void {
  form.scopeType = value;
  if (value === 'GLOBAL') {
    form.deptId = null;
    form.subjectId = null;
  } else if (value === 'SUBJECT') {
    form.deptId = null;
  } else {
    form.subjectId = null;
  }
}
function onAllowOutChange(value: boolean): void {
  form.allowOutOfBudget = value;
  if (!value) form.outOfBudgetRequirement = 'NONE';
  else if (form.outOfBudgetRequirement === 'NONE') form.outOfBudgetRequirement = 'REASON';
}

async function submit(): Promise<void> {
  error.value = '';
  const warn = Number(form.warnThreshold);
  const over = Number(form.overThreshold);
  if (!Number.isFinite(warn) || !Number.isFinite(over) || warn <= 0 || over <= warn || over > 200) {
    error.value = '阈值需要满足：0 < 预警阈值 < 超限阈值 ≤ 200（例如 80 / 100）。';
    return;
  }
  if (form.scopeType === 'DEPT' && !form.deptId) {
    error.value = '请选择适用部门。';
    return;
  }
  if (form.scopeType === 'SUBJECT' && !form.subjectId) {
    error.value = '请选择适用科目。';
    return;
  }
  saving.value = true;
  try {
    const saved = await expenseDataSource.saveRule({
      ...(props.rule ? { id: props.rule.id } : {}),
      scopeType: form.scopeType,
      deptId: form.scopeType === 'DEPT' ? form.deptId : null,
      subjectId: form.scopeType === 'SUBJECT' || (form.scopeType === 'DEPT' && form.subjectId) ? form.subjectId : null,
      mode: form.mode,
      warnThreshold: warn,
      overThreshold: over,
      allowOutOfBudget: form.allowOutOfBudget,
      outOfBudgetRequirement: form.allowOutOfBudget ? form.outOfBudgetRequirement : 'NONE',
      enabled: form.enabled
    });
    emit('saved', saved);
    emit('update:show', false);
  } catch (err) {
    error.value = errorMessageOf(err, '保存控制规则失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="isEdit ? '编辑控制规则' : '新增控制规则'"
    style="width: 640px; max-width: 94vw"
    :mask-closable="false"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <NForm label-placement="left" label-width="104" size="small">
      <div class="ec-form-grid">
        <NFormItem label="适用范围" required>
          <NSelect
            :value="form.scopeType"
            :options="scopeOptions"
            @update:value="(v: RuleScopeType) => onScopeChange(v)"
          />
        </NFormItem>
        <NFormItem label="是否启用">
          <NSwitch v-model:value="form.enabled">
            <template #checked>启用</template>
            <template #unchecked>停用</template>
          </NSwitch>
        </NFormItem>
        <NFormItem v-if="form.scopeType === 'DEPT'" label="适用部门" required>
          <NSelect v-model:value="form.deptId" :options="deptOptions" filterable clearable placeholder="选择部门" />
        </NFormItem>
        <NFormItem
          v-if="form.scopeType !== 'GLOBAL'"
          :label="form.scopeType === 'DEPT' ? '限定科目（选填）' : '适用科目'"
          :required="form.scopeType === 'SUBJECT'"
        >
          <NSelect
            v-model:value="form.subjectId"
            :options="subjectOptions"
            filterable
            clearable
            :placeholder="form.scopeType === 'DEPT' ? '不选=该部门全部科目' : '选择科目'"
          />
        </NFormItem>
        <NFormItem label="控制方式" required>
          <NSelect v-model:value="form.mode" :options="modeOptions" />
        </NFormItem>
        <NFormItem label="预警阈值（%）" required>
          <NInputNumber v-model:value="form.warnThreshold" :min="0" :max="200" :precision="0" style="width: 100%" />
        </NFormItem>
        <NFormItem label="超限阈值（%）" required>
          <NInputNumber v-model:value="form.overThreshold" :min="0" :max="200" :precision="0" style="width: 100%" />
        </NFormItem>
        <NFormItem label="允许预算外费用">
          <NSwitch :value="form.allowOutOfBudget" @update:value="onAllowOutChange">
            <template #checked>允许</template>
            <template #unchecked>不允许</template>
          </NSwitch>
        </NFormItem>
        <NFormItem v-if="form.allowOutOfBudget" label="预算外要求">
          <NSelect
            v-model:value="form.outOfBudgetRequirement"
            :options="requirementOptions"
            :disabled="!form.allowOutOfBudget"
          />
        </NFormItem>
      </div>

      <div class="hints">
        <p>
          <b>适用范围：</b>
          {{ scopeHint }}
        </p>
        <p>
          <b>控制方式：</b>
          <ExpBadge :text="CONTROL_MODE_LABEL[form.mode]" :tone="CONTROL_MODE_TONE[form.mode]" />
          {{ modeHint }}
        </p>
        <p>
          <b>阈值：</b>
          执行率达到预警阈值生成「阈值预警」，达到超限阈值生成「超限预警」；默认 80% / 100%。
        </p>
        <p>
          <b>预算外：</b>
          {{
            form.allowOutOfBudget
              ? `允许列支，要求：${REQUIREMENT_LABEL[form.outOfBudgetRequirement]}`
              : '不允许列支预算外费用，提交时会被直接拒绝。'
          }}
        </p>
      </div>
      <NAlert type="info" :bordered="false" style="margin-top: 10px">{{ impactText }}</NAlert>
      <p v-if="error" class="err" role="alert">{{ error }}</p>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="saving" @click="submit">保存规则</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.hints {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--ec-border-soft);
  border-radius: var(--ec-radius-sm);
  background: var(--ec-fill);
  font-size: 12px;
  line-height: 1.6;
  color: var(--ec-text-2);
}
.hints p {
  margin: 0;
}
.hints b {
  color: var(--ec-text);
}
.err {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--ec-error);
}
</style>

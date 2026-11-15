<script setup lang="ts">
/**
 * 指标在线动态监测 — 目标值编辑（FR-TARGET-01/02）
 * 依赖：../../data/service
 * 被依赖：alert/AlertTargets.vue
 * 约束：率指标月度计划固定等于年度目标值，输入框禁用而不是留空，
 *       避免用户误以为「没填 = 不分解」。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import type { TargetRow } from '@/types/api/indicator';
import { DS } from '../../data/service';

const props = defineProps<{ show: boolean; row: TargetRow | null }>();

const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [] }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const saving = ref(false);
const modalStyle = { width: '680px', maxHeight: '85vh' };

const form = reactive({ target: 0 as number | null, plan: [] as (number | null)[] });

const isRate = computed(() => props.row?.kind === 'rate');

const months = Array.from({ length: 12 }, (_, i) => `${i + 1}月`);

const rules: FormRules = {
  target: { required: true, type: 'number', message: '年度目标值须为数字', trigger: ['input', 'blur'] }
};

watch(
  () => props.show,
  open => {
    if (!open || !props.row) return;
    form.target = props.row.target;
    form.plan = Array.from({ length: 12 }, (_, i) => props.row?.plan[i] ?? null);
  }
);

function setMonth(index: number, value: number | null) {
  form.plan[index] = value;
}

function close() {
  emit('update:show', false);
}

function submit() {
  formRef.value?.validate(async errors => {
    if (errors || !props.row) return;
    const target = form.target ?? 0;
    const plan = isRate.value ? months.map(() => target) : form.plan.map(v => v ?? 0);
    if (!isRate.value && form.plan.includes(null)) {
      message.warning('月度计划须全部为数字');
      return;
    }
    saving.value = true;
    try {
      await DS.mutate('targetSave', { id: props.row.indicatorId, target, plan });
      message.success('目标值已保存，相关监测灯已重算');
      emit('saved');
      close();
    } catch (err) {
      message.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      saving.value = false;
    }
  });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="`目标值管理 · ${row?.name ?? ''}`"
    :style="modalStyle"
    @update:show="emit('update:show', $event)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="top" size="small">
      <NGrid :cols="2" :x-gap="12">
        <NFormItemGi :label="`年度目标值（${row?.unit ?? ''}）`" path="target">
          <NInputNumber :value="form.target" class="im-tform__full" @update:value="v => (form.target = v)" />
        </NFormItemGi>
        <NFormItemGi label="监测周期">
          <NInput :value="row?.cycle ?? ''" disabled />
        </NFormItemGi>
      </NGrid>

      <NAlert v-if="isRate" type="info" :bordered="false" class="im-tform__note">
        率指标月度计划固定为年度目标值，无需按月分解。
      </NAlert>

      <NDivider title-placement="left">月度计划分解</NDivider>
      <NGrid :cols="4" :x-gap="12">
        <NFormItemGi v-for="(m, i) in months" :key="m" :label="m">
          <NInputNumber
            :value="isRate ? form.target : form.plan[i]"
            :disabled="isRate"
            class="im-tform__full"
            @update:value="v => setMonth(i, v)"
          />
        </NFormItemGi>
      </NGrid>
    </NForm>

    <template #footer>
      <div class="im-tform__footer">
        <NButton @click="close">取消</NButton>
        <NButton type="primary" :loading="saving" @click="submit">保存目标</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.im-tform__full {
  width: 100%;
}

.im-tform__note {
  margin-bottom: 4px;
}

.im-tform__footer {
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  gap: 8px;
}
</style>

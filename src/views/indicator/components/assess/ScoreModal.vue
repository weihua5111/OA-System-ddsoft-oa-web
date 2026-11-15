<script setup lang="ts">
/**
 * 指标在线动态监测 — 领导在线打分（FR-ASSESS-03）
 * 依赖：../../data/service
 * 被依赖：assess/AssessPanel.vue
 * 约束：领导评分是定性留痕，不参与综合得分公式；评价意见与评分一起持久化，
 *       不做「填了但存不下」的假字段。
 */
import { reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import type { AssessRow } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { fmtNum } from '../../utils';

const props = defineProps<{ show: boolean; row: AssessRow | null }>();

const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [] }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const saving = ref(false);
const modalStyle = { width: '460px', maxHeight: '85vh' };

const form = reactive({ score: 85 as number | null, remark: '' });

const rules: FormRules = {
  score: {
    required: true,
    type: 'number',
    message: '评分须为 0~100 的数字',
    trigger: ['input', 'blur'],
    validator: (_rule, value: number | null) => value !== null && value >= 0 && value <= 100
  }
};

watch(
  () => props.show,
  open => {
    if (!open || !props.row) return;
    form.score = props.row.leaderScore ?? 85;
    form.remark = props.row.leaderRemark ?? '';
  }
);

function close() {
  emit('update:show', false);
}

function submit() {
  formRef.value?.validate(async errors => {
    if (errors || !props.row) return;
    saving.value = true;
    try {
      await DS.mutate('assessScoreSave', {
        unitId: props.row.unitId,
        score: form.score ?? 0,
        remark: form.remark.trim()
      });
      message.success(`已记录对「${props.row.unitName}」的评分 ${fmtNum(form.score, 1)}`);
      emit('saved');
      close();
    } catch (err) {
      message.error(err instanceof Error ? err.message : '评分保存失败');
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
    :title="`在线打分 · ${row?.unitName ?? ''}`"
    :style="modalStyle"
    @update:show="emit('update:show', $event)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="top" size="small">
      <NFormItem label="领导评分（0~100）" path="score">
        <NInputNumber
          :value="form.score"
          :min="0"
          :max="100"
          :step="0.5"
          class="im-score__full"
          @update:value="v => (form.score = v)"
        />
      </NFormItem>
      <NFormItem label="评价意见">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="3"
          placeholder="选填：总体评价与改进要求…"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>
    </NForm>
    <p class="im-score__note">
      领导评分作为定性评价留痕，不直接计入综合得分公式；综合得分＝(运营成效×60%＋数据质量×40%)×调整系数。
    </p>

    <template #footer>
      <div class="im-score__footer">
        <NButton @click="close">取消</NButton>
        <NButton type="primary" :loading="saving" @click="submit">提交评分</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.im-score__full {
  width: 100%;
}

.im-score__note {
  margin: 0;
  font-size: 11px;
  line-height: 1.7;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-score__footer {
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  gap: 8px;
}
</style>

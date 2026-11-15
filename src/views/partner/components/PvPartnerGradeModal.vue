<script setup lang="ts">
// 20261115-chenweihua：档案页「调整角色等级」弹窗（从 detail.vue 抽出）。
// 为什么要抽：detail.vue 一度 766 行，超出「新增 .vue ≤500 行」硬规则；
// 等级调整是独立写操作（走 store 的 adjustGrade），单独成组件后档案页只留调用点。
import { reactive, ref } from 'vue';
import { type Grade, adjustGrade, pushToast } from '../demo/store';
import { gradeLabel, roleLabel } from '../demo/theme';

const props = defineProps<{ partnerId: string }>();

const emit = defineEmits<{ close: [] }>();

defineOptions({ name: 'PvPartnerGradeModal' });

const gradeModal = ref(false);
const gradeForm = reactive({ roleType: '', grade: 'B', reason: '' });

const gradeOptions = Object.keys(gradeLabel).map(k => ({ label: gradeLabel[k], value: k }));

/** 打开弹窗并带入当前角色与等级 */
function open(roleType: string, current: string): void {
  gradeForm.roleType = roleType;
  gradeForm.grade = current;
  gradeForm.reason = '';
  gradeModal.value = true;
}

function submitGrade(): void {
  if (!gradeForm.roleType) {
    pushToast('warning', '未指定要调整的角色');
    return;
  }
  adjustGrade(props.partnerId, gradeForm.roleType, {
    grade: gradeForm.grade as Grade,
    reason: gradeForm.reason || '定期评审'
  });
  gradeModal.value = false;
  emit('close');
}

/** 20261115-chenweihua：弹框尺寸用脚本常量绑定（弹框 teleport 到 body，scoped 类够不到） */
const gradeModalStyle = { width: '420px' };

defineExpose({ open });
</script>

<template>
  <NModal
    :show="gradeModal"
    preset="card"
    title="调整角色等级"
    :style="gradeModalStyle"
    @update:show="(v: boolean) => (gradeModal = v)"
  >
    <NForm label-placement="left" label-width="70" size="small">
      <NFormItem label="角色"><NInput :value="roleLabel[gradeForm.roleType]" disabled /></NFormItem>
      <NFormItem label="新等级">
        <NSelect
          :value="gradeForm.grade"
          :options="gradeOptions"
          @update:value="(v: unknown) => (gradeForm.grade = v as string)"
        />
      </NFormItem>
      <NFormItem label="理由">
        <NInput
          :value="gradeForm.reason"
          type="textarea"
          :rows="2"
          placeholder="审批预留：对接 Flowable 后走等级调整流程"
          @update:value="(v: unknown) => (gradeForm.reason = v as string)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="gradeModal = false">取消</NButton>
        <NButton type="primary" @click="submitGrade">确认调整</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

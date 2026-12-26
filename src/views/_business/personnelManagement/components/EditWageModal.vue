<script setup lang="ts">
/**
 * 编辑工资弹窗
 * FlowEngine 人事管理模块
 * 功能：编辑工资单主信息（标题、月份、说明等）
 */
import { defineOptions } from 'vue';
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDatePicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';
import { saveWage } from '@/service/api/modules/personnel';
import type { WagePO } from '@/types/api/personnel';

// 服务层未迁移旧工资单更新接口 updateWage（现网 saveWage 为 { wage, items } 新契约），保留局部兼容声明维持失败语义
const updateWage = (_id: string | number, _data: Record<string, unknown>): Promise<never> =>
  Promise.reject(new Error('updateWage 服务接口尚未迁移'));

const props = defineProps<{
  visible: boolean;
  wage?: WagePO | null;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

defineOptions({ name: 'EditWageModal' });

const message = useMessage();
const submitting = ref(false);

// 表单数据
const formData = reactive({
  id: '',
  wageNo: '',
  title: '',
  wageMonth: '',
  description: '',
  status: '0' as '0' | '1'
});

// 监听props变化
watch(
  () => props.visible,
  val => {
    if (val && props.wage) {
      formData.id = props.wage.id || '';
      formData.wageNo = props.wage.wageNo || '';
      formData.title = props.wage.title || '';
      formData.wageMonth = props.wage.wageMonth || '';
      formData.description = props.wage.description || '';
      formData.status = props.wage.status || '0';
    }
  }
);

// 提交保存
async function handleSubmit() {
  if (!formData.id) {
    message.warning('缺少工资单ID');
    return;
  }
  if (!formData.title) {
    message.warning('请输入工资单标题');
    return;
  }
  if (!formData.wageMonth) {
    message.warning('请选择工资月份');
    return;
  }

  submitting.value = true;
  try {
    await updateWage(formData.id, {
      title: formData.title,
      wageMonth: formData.wageMonth,
      description: formData.description
    });
    message.success('保存成功');
    emit('success');
    handleClose();
  } catch (error) {
    message.error('保存失败');
  } finally {
    submitting.value = false;
  }
}

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
}
</script>

<template>
  <NModal :show="visible" preset="card" title="编辑工资单" style="width: 500px" @update:show="handleClose">
    <NForm :model="formData" label-placement="left" label-width="100">
      <NFormItem label="工资单号">
        <NInput v-model:value="formData.wageNo" disabled placeholder="系统自动生成" />
      </NFormItem>

      <NFormItem label="工资标题" required>
        <NInput v-model:value="formData.title" placeholder="如：2026年4月工资单" />
      </NFormItem>

      <NFormItem label="工资月份" required>
        <NInput v-model:value="formData.wageMonth" disabled placeholder="不可修改" />
      </NFormItem>

      <NFormItem label="状态">
        <NSelect
          v-model:value="formData.status"
          :options="[
            { label: '草稿', value: '0' },
            { label: '已发布', value: '1' }
          ]"
          disabled
        />
      </NFormItem>

      <NFormItem label="发放说明">
        <NInput v-model:value="formData.description" type="textarea" :rows="3" placeholder="填写本次工资发放说明..." />
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>

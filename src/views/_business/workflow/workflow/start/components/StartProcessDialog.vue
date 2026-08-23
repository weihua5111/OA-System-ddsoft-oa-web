/**
 * StartProcessDialog - 发起流程弹窗
 * @description 新建业务发起流程弹窗组件
 */
<script setup lang="ts">
import { ref, computed } from 'vue';
import {
  NModal,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NButton,
  NSpace,
  NSpin,
  useMessage
} from 'naive-ui';
import { getTimeUUID } from '@/utils';

defineOptions({ name: 'StartProcessDialog' });

const props = defineProps<{
  /** 流程定义信息 */
  flowInfo?: {
    id: string;
    name: string;
  };
}>();

const emit = defineEmits<{
  (e: 'ok', values: Record<string, unknown>, flowInfo: typeof props.flowInfo): void;
  (e: 'cancel'): void;
}>();

const message = useMessage();

// 弹窗显示状态
const visible = ref(false);

// 加载状态
const confirmLoading = ref(false);

// 表单数据
const formData = ref({
  name: '',
  sn: '',
  urgency: 'general'
});

// 紧急程度选项
const urgencyOptions = [
  { label: '一般', value: 'general' },
  { label: '紧急', value: 'urgent' }
];

// 显示弹窗
function show(flowInfo?: typeof props.flowInfo) {
  if (flowInfo) {
    formData.value.name = flowInfo.name;
  }
  formData.value.sn = 'NO' + getTimeUUID();
  formData.value.urgency = 'general';
  visible.value = true;
}

// 关闭弹窗
function handleCancel() {
  visible.value = false;
  emit('cancel');
}

// 提交表单
async function handleSubmit() {
  if (!formData.value.name || formData.value.name.length < 2) {
    message.warning('请输入工作名称，至少2个字符');
    return;
  }

  confirmLoading.value = true;
  try {
    const values = {
      ...formData.value,
      procId: props.flowInfo?.id
    };
    emit('ok', values, props.flowInfo);
    visible.value = false;
  } finally {
    confirmLoading.value = false;
  }
}

// 暴露方法
defineExpose({
  show
});
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="dialog"
    title="新建业务"
    :width="500"
    :loading="confirmLoading"
    positive-text="确认"
    negative-text="取消"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
  >
    <NSpin :show="confirmLoading">
      <NForm :model="formData" label-placement="left" label-width="80">
        <NFormItem label="工作名称" path="name">
          <NInput
            v-model:value="formData.name"
            placeholder="请输入工作名称"
            :disabled="!!flowInfo"
          />
        </NFormItem>

        <NFormItem label="流水号" path="sn">
          <NInput v-model:value="formData.sn" placeholder="流水号" readonly />
        </NFormItem>

        <NFormItem label="紧急程度" path="urgency">
          <NSelect
            v-model:value="formData.urgency"
            :options="urgencyOptions"
            placeholder="请选择紧急程度"
          />
        </NFormItem>
      </NForm>
    </NSpin>
  </NModal>
</template>

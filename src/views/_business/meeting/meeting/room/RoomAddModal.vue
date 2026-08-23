<script setup lang="ts">
/**
 * 会议室新增/编辑弹窗
 */
import { ref, computed, watch } from 'vue';
import {
  NModal,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NButton,
  NSpace,
  NSpin,
  NTreeSelect,
  useMessage
} from 'naive-ui';
import type { MeetingRoom } from '../types';
import { saveMeetingRoom } from '../api';

const props = defineProps<{
  visible: boolean;
  roomData?: MeetingRoom | null;
  companyTree: any[];
}>();

const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();

/** 弹窗标题 */
const title = computed(() => props.roomData ? '编辑会议室' : '新建会议室');

/** 提交状态 */
const loading = ref(false);

/** 表单数据 */
const formData = ref({
  id: '',
  name: '',
  address: '',
  type: '',
  capacity: 10,
  device: '',
  companyId: null as number | null,
  memo: ''
});

/** 会议室类型选项 */
const typeOptions = [
  { label: '小型会议室', value: '1' },
  { label: '中型会议室', value: '2' },
  { label: '大型会议室', value: '3' },
  { label: '多媒体会议室', value: '4' }
];

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
}

/** 提交 */
async function handleSubmit() {
  if (!formData.value.name) {
    message.error('请输入会议室名称');
    return;
  }
  if (!formData.value.companyId) {
    message.error('请选择归属公司');
    return;
  }

  loading.value = true;

  try {
    await saveMeetingRoom(formData.value);
    message.success('保存成功');
    emit('success');
    handleClose();
  } catch (error) {
    console.error('保存失败:', error);
    message.error('保存失败');
  } finally {
    loading.value = false;
  }
}

/** 监听编辑数据 */
watch(() => props.roomData, (data) => {
  if (data) {
    formData.value = {
      id: data.id,
      name: data.name,
      address: data.address || '',
      type: data.type || '',
      capacity: data.capacity || 10,
      device: data.device || '',
      companyId: data.companyId as number || null,
      memo: data.memo || ''
    };
  } else {
    formData.value = {
      id: '',
      name: '',
      address: '',
      type: '',
      capacity: 10,
      device: '',
      companyId: null,
      memo: ''
    };
  }
}, { immediate: true });
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    preset="card"
    :title="title"
    style="width: 500px;"
    @close="handleClose"
  >
    <NSpin :show="loading">
      <NForm :model="formData" label-placement="left" label-width="100">
        <NFormItem label="会议室名称" required>
          <NInput v-model:value="formData.name" placeholder="请输入会议室名称" />
        </NFormItem>

        <NFormItem label="归属公司" required>
          <NTreeSelect
            v-model:value="formData.companyId"
            :options="companyTree"
            placeholder="请选择归属公司"
            clearable
          />
        </NFormItem>

        <NFormItem label="会议室地点">
          <NInput v-model:value="formData.address" placeholder="请输入会议室地点" />
        </NFormItem>

        <NFormItem label="会议室类型">
          <NSelect
            v-model:value="formData.type"
            :options="typeOptions"
            placeholder="请选择会议室类型"
          />
        </NFormItem>

        <NFormItem label="会议室容量">
          <NInputNumber v-model:value="formData.capacity" :min="1" :max="1000" />
          <span style="margin-left: 8px;">人</span>
        </NFormItem>

        <NFormItem label="会议室设备">
          <NInput v-model:value="formData.device" placeholder="请输入会议室设备" />
        </NFormItem>

        <NFormItem label="备注">
          <NInput
            v-model:value="formData.memo"
            type="textarea"
            placeholder="请输入备注"
            :autosize="{ minRows: 2, maxRows: 4 }"
          />
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleClose">取消</NButton>
          <NButton type="primary" @click="handleSubmit">保存</NButton>
        </NSpace>
      </template>
    </NSpin>
  </NModal>
</template>

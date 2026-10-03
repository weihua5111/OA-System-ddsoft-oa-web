<script setup>
import { computed, ref, watch } from 'vue';
import { NButton, NColorPicker, NForm, NFormItem, NInput, NModal, NSpace, useMessage } from 'naive-ui';
import formVersionApi from '@/service/api/formDesign/formVersion';

const props = defineProps({
  visible: {
    type: Boolean,
    default: false
  },
  formId: {
    type: String,
    required: true
  },
  versionNo: {
    type: Number,
    required: true
  },
  tag: {
    type: Object,
    default: null
  }
});

const emit = defineEmits(['update:visible', 'success']);

defineOptions({
  name: 'VersionTagModalNew'
});

const message = useMessage();
const formRef = ref(null);
const saving = ref(false);

const formData = ref({
  tagName: '',
  tagColor: '#1890ff',
  description: ''
});

const rules = {
  tagName: [
    { required: true, message: '请输入标签名称', trigger: 'blur' },
    { max: 100, message: '标签名称最多100字符', trigger: 'blur' }
  ]
};

const colorSwatches = [
  '#2db7f5',
  '#1890ff',
  '#13c2c2',
  '#52c41a',
  '#faad14',
  '#fa8c16',
  '#f5222d',
  '#722ed1',
  '#eb2f96',
  '#a0d911',
  '#7b7b7b',
  '#000000'
];

const visible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

const isEdit = computed(() => Boolean(props.tag));

watch(
  () => props.visible,
  val => {
    if (val) {
      if (props.tag) {
        formData.value = {
          tagName: props.tag.tagName,
          tagColor: props.tag.tagColor || '#1890ff',
          description: props.tag.description || ''
        };
      } else {
        formData.value = {
          tagName: `v${props.versionNo}`,
          tagColor: '#1890ff',
          description: ''
        };
      }
    }
  }
);

async function handleSave() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  saving.value = true;
  try {
    const data = {
      formId: props.formId,
      versionNo: props.versionNo,
      tagName: formData.value.tagName,
      tagColor: formData.value.tagColor,
      description: formData.value.description
    };

    let res;
    if (isEdit.value) {
      data.id = props.tag.id;
      res = await formVersionApi.updateTag(data);
    } else {
      res = await formVersionApi.addTag(data);
    }

    if (res.code === 200) {
      message.success(isEdit.value ? '标签已更新' : '标签已添加');
      visible.value = false;
      emit('success');
    }
  } catch (e) {
    message.error(isEdit.value ? '更新标签失败' : '添加标签失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NModal v-model:show="visible" preset="card" title="版本标签" :style="{ width: '450px' }">
    <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top">
      <NFormItem label="标签名称" path="tagName">
        <NInput v-model:value="formData.tagName" placeholder="如: v1.0正式版" maxlength="100" show-count />
      </NFormItem>

      <NFormItem label="标签颜色" path="tagColor">
        <NColorPicker v-model:value="formData.tagColor" :swatches="colorSwatches" :modes="['hex']" size="medium" />
      </NFormItem>

      <NFormItem label="描述" path="description">
        <NInput
          v-model:value="formData.description"
          type="textarea"
          placeholder="标签描述(可选)"
          maxlength="500"
          show-count
          :rows="3"
        />
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="visible = false">取消</NButton>
        <NButton type="primary" :loading="saving" @click="handleSave">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

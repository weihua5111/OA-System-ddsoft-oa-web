<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';

const route = useRoute();
const formRef = ref();

const formData = reactive<Record<string, any>>({});
const formOption = ref({
  labelWidth: 120,
  column: [
    {
      label: '姓名',
      prop: 'name',
      span: 12
    },
    {
      label: '年龄',
      prop: 'age',
      span: 12
    }
  ]
});

onMounted(async () => {
  const formId = route.query.formId;
  const version = route.query.version;

  console.log('预览表单:', { formId, version });

  if (formId) {
    // TODO: 从API加载表单配置
    ElMessage.info('加载表单配置中...');
  }
});

const handleSubmit = () => {
  console.log('提交:', formData);
  ElMessage.success('提交成功');
};

const handlePrint = () => {
  window.print();
};
</script>

<template>
  <div class="element-save-preview">
    <ElForm ref="formRef" :model="formData" :label-width="formOption.labelWidth + 'px'" class="preview-form">
      <ElRow :gutter="20">
        <ElCol v-for="col in formOption.column" :key="col.prop" :span="col.span || 24">
          <ElFormItem :label="col.label" :prop="col.prop">
            <ElInput v-model="formData[col.prop]" :placeholder="`请输入${col.label}`" />
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElFormItem>
        <ElButton type="primary" @click="handlePrint">打印</ElButton>
        <ElButton type="primary" @click="handleSubmit">提交</ElButton>
      </ElFormItem>
    </ElForm>
  </div>
</template>

<style scoped>
.element-save-preview {
  padding: 20px;
  background: #fff;
  min-height: calc(100vh - 120px);
}
</style>

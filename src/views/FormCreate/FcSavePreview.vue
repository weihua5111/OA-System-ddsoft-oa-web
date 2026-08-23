<template>
  <div class="element-save-preview">
    <el-form
      ref="formRef"
      :model="formData"
      :label-width="formOption.labelWidth + 'px'"
      class="preview-form"
    >
      <el-row :gutter="20">
        <el-col
          v-for="col in formOption.column"
          :key="col.prop"
          :span="col.span || 24"
        >
          <el-form-item :label="col.label" :prop="col.prop">
            <el-input
              v-model="formData[col.prop]"
              :placeholder="`请输入${col.label}`"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item>
        <el-button type="primary" @click="handlePrint">打印</el-button>
        <el-button type="primary" @click="handleSubmit">提交</el-button>
      </el-form-item>
    </el-form>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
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

<style scoped>
.element-save-preview {
  padding: 20px;
  background: #fff;
  min-height: calc(100vh - 120px);
}
</style>

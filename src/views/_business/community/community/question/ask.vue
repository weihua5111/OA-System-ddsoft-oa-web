<script setup lang="ts">
/**
 * 提问页面
 * @author chenweihua
 */
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { fetchQuestionPublish } from '@/service/api/community';
import type { CommunityQuestionCreateDTO } from '@/service/api/community/types';

defineOptions({ name: 'CommunityQuestionAsk' });

const router = useRouter();

const submitting = ref(false);
const formRef = ref();

const formData = reactive<CommunityQuestionCreateDTO>({
  title: '',
  content: '',
  tag: '',
  columnId: '',
  classId: '',
  accessFlag: ''
});

const rules = {
  title: { required: true, message: '请输入问题标题', trigger: 'blur' },
  content: { required: true, message: '请输入问题详情', trigger: 'blur' }
};

async function handleSubmit() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  submitting.value = true;
  try {
    const id = await fetchQuestionPublish(formData);
    window.$message.success('提问发布成功');
    router.push(`/community/question/detail/${id}`);
  } catch {
    window.$message.error('发布失败，请重试');
  } finally {
    submitting.value = false;
  }
}

function handleCancel() {
  router.back();
}
</script>

<template>
  <div class="question-ask">
    <NCard title="发布问题">
      <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top">
        <NFormItem label="问题标题" path="title">
          <NInput v-model:value="formData.title" placeholder="请简洁描述你的问题..." maxlength="100" show-count />
        </NFormItem>

        <NFormItem label="问题详情" path="content">
          <NInput
            v-model:value="formData.content"
            type="textarea"
            placeholder="详细描述你的问题，包括已尝试的方法等..."
            :rows="8"
          />
        </NFormItem>

        <NFormItem label="问题标签" path="tag">
          <NInput v-model:value="formData.tag" placeholder="添加相关标签，用逗号分隔" />
        </NFormItem>

        <NSpace>
          <NButton type="primary" :loading="submitting" @click="handleSubmit">发布问题</NButton>
          <NButton @click="handleCancel">取消</NButton>
        </NSpace>
      </NForm>
    </NCard>
  </div>
</template>

<style scoped>
.question-ask {
  padding: 16px;
  max-width: 800px;
  margin: 0 auto;
}
</style>

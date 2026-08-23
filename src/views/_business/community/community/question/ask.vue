<script setup lang="ts">
/**
 * 提问页面
 * @author chenweihua
 */
import { ref, reactive } from 'vue';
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
    <n-card title="发布问题">
      <n-form
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-placement="top"
      >
        <n-form-item label="问题标题" path="title">
          <n-input
            v-model:value="formData.title"
            placeholder="请简洁描述你的问题..."
            maxlength="100"
            show-count
          />
        </n-form-item>

        <n-form-item label="问题详情" path="content">
          <n-input
            v-model:value="formData.content"
            type="textarea"
            placeholder="详细描述你的问题，包括已尝试的方法等..."
            :rows="8"
          />
        </n-form-item>

        <n-form-item label="问题标签" path="tag">
          <n-input
            v-model:value="formData.tag"
            placeholder="添加相关标签，用逗号分隔"
          />
        </n-form-item>

        <n-space>
          <n-button type="primary" :loading="submitting" @click="handleSubmit">
            发布问题
          </n-button>
          <n-button @click="handleCancel">取消</n-button>
        </n-space>
      </n-form>
    </n-card>
  </div>
</template>

<style scoped>
.question-ask {
  padding: 16px;
  max-width: 800px;
  margin: 0 auto;
}
</style>

<script setup lang="ts">
/**
 * 发布文章页面
 * @author chenweihua
 */
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { request } from '@/service/request';
import type { CommunityArticleCreateDTO } from '@/service/api/community/types';

// 20261226 p04：service 层尚未导出 fetchArticlePublish（见分区汇报），按 /community/article
// 约定在视图内补类型化适配，保持发布后跳转详情的既有流程。
async function fetchArticlePublish(data: CommunityArticleCreateDTO) {
  const { data: id, error } = await request<string>({
    url: '/community/article/publish',
    method: 'post',
    data
  });
  if (error || id === null) throw error ?? new Error('文章发布失败');
  return id;
}

defineOptions({ name: 'CommunityArticlePublish' });

const router = useRouter();

const submitting = ref(false);
const formRef = ref();

const formData = reactive<CommunityArticleCreateDTO>({
  articleTitle: '',
  articleContent: '',
  moduleId: '',
  columnId: '',
  classId: ''
});

const rules = {
  articleTitle: { required: true, message: '请输入文章标题', trigger: 'blur' },
  articleContent: { required: true, message: '请输入文章内容', trigger: 'blur' }
};

async function handleSubmit() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  submitting.value = true;
  try {
    const id = await fetchArticlePublish(formData);
    window.$message.success('文章发布成功');
    router.push(`/community/article/detail/${id}`);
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
  <div class="article-publish">
    <NCard title="发布文章">
      <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top">
        <NFormItem label="文章标题" path="articleTitle">
          <NInput v-model:value="formData.articleTitle" placeholder="请输入文章标题" maxlength="100" show-count />
        </NFormItem>

        <NFormItem label="文章内容" path="articleContent">
          <NInput
            v-model:value="formData.articleContent"
            type="textarea"
            placeholder="请输入文章内容，支持富文本..."
            :rows="12"
          />
        </NFormItem>

        <NSpace>
          <NButton type="primary" :loading="submitting" @click="handleSubmit">发布文章</NButton>
          <NButton @click="handleCancel">取消</NButton>
        </NSpace>
      </NForm>
    </NCard>
  </div>
</template>

<style scoped>
.article-publish {
  padding: 16px;
  max-width: 900px;
  margin: 0 auto;
}
</style>

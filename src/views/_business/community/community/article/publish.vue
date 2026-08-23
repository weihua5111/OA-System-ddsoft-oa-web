<script setup lang="ts">
/**
 * 发布文章页面
 * @author chenweihua
 */
import { ref, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { fetchArticlePublish } from '@/service/api/community';
import type { CommunityArticleCreateDTO } from '@/service/api/community/types';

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
    <n-card title="发布文章">
      <n-form
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-placement="top"
      >
        <n-form-item label="文章标题" path="articleTitle">
          <n-input
            v-model:value="formData.articleTitle"
            placeholder="请输入文章标题"
            maxlength="100"
            show-count
          />
        </n-form-item>

        <n-form-item label="文章内容" path="articleContent">
          <n-input
            v-model:value="formData.articleContent"
            type="textarea"
            placeholder="请输入文章内容，支持富文本..."
            :rows="12"
          />
        </n-form-item>

        <n-space>
          <n-button type="primary" :loading="submitting" @click="handleSubmit">
            发布文章
          </n-button>
          <n-button @click="handleCancel">取消</n-button>
        </n-space>
      </n-form>
    </n-card>
  </div>
</template>

<style scoped>
.article-publish {
  padding: 16px;
  max-width: 900px;
  margin: 0 auto;
}
</style>

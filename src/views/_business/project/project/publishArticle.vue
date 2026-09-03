<script setup lang="ts">
/**
 * 发布文章视图
 * j前端参考: publishArticle.vue
 * 
 * 功能说明：
 * 1. 文章发布表单
 * 2. 富文本编辑
 */
import { ref } from 'vue';
import { NCard, NForm, NFormItem, NInput, NButton, NIcon, NSelect, useMessage } from 'naive-ui';
;

const message = useMessage();

const form = ref({
  title: '',
  category: '',
  content: '',
  tags: [] as string[]
});

const categoryOptions = [
  { label: '技术', value: 'tech' },
  { label: '产品', value: 'product' },
  { label: '运营', value: 'operation' },
  { label: '其他', value: 'other' }
];

function handleSave() {
  message.success('保存成功');
}

function handlePublish() {
  message.success('发布成功');
}
</script>

<template>
  <div class="publish-article-view">
    <NCard title="发布文章" :bordered="false" style="border-radius: 8px;">
      <NForm :model="form" label-placement="top">
        <NFormItem label="标题" path="title">
          <NInput v-model:value="form.title" placeholder="请输入文章标题" />
        </NFormItem>
        <NFormItem label="分类" path="category">
          <NSelect
            v-model:value="form.category"
            :options="categoryOptions"
            placeholder="请选择分类"
          />
        </NFormItem>
        <NFormItem label="内容" path="content">
          <NInput
            v-model:value="form.content"
            type="textarea"
            placeholder="请输入文章内容"
            :rows="15"
          />
        </NFormItem>
      </NForm>
      
      <div class="form-actions">
        <NButton @click="handleSave">
          <template #icon>
            <NIcon :component="SaveOutline" aria-hidden="true" />
          </template>
          保存
        </NButton>
        <NButton type="primary" @click="handlePublish">
          <template #icon>
            <NIcon :component="SendOutline" aria-hidden="true" />
          </template>
          发布
        </NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.publish-article-view {
  padding: 16px;
  max-width: 800px;
  margin: 0 auto;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>

<script setup lang="ts">
// 20261220-chenweihua：知识文章阅读抽屉，展示摘要、标签、正文与关联问题单，并提供发布 / 退回草稿 / 编辑入口。
// 依赖：naive-ui、demo/itsm-demo。被依赖：itsm.vue。
// 约束：仅演示态可切换发布状态；后台态由父页拦截。
import { computed } from 'vue';
import type { ItsmKnowledge } from '../demo/itsm-demo';

const props = defineProps<{ show: boolean; article: ItsmKnowledge | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'edit', article: ItsmKnowledge): void;
  (e: 'toggleStatus', article: ItsmKnowledge): void;
}>();
defineOptions({ name: 'KnowledgeDrawer' });

const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});
</script>

<template>
  <NDrawer v-model:show="showProxy" :width="560" placement="right">
    <NDrawerContent v-if="article" closable :native-scrollbar="false">
      <template #header>
        <div class="kb-head">
          <span class="kb-no">{{ article.kbNo }}</span>
          <NTag size="small" :bordered="false" type="info">{{ article.category }}</NTag>
          <NTag size="small" :bordered="false" :type="article.status === '已发布' ? 'success' : 'warning'">
            {{ article.status }}
          </NTag>
        </div>
      </template>

      <div class="kb-title">{{ article.title }}</div>
      <div class="kb-meta">
        {{ article.author }} · 浏览 {{ article.views }} · 更新 {{ article.updatedAt }}
        <template v-if="article.linkedProblemNo">· 关联问题 {{ article.linkedProblemNo }}</template>
      </div>
      <div class="kb-summary">{{ article.summary }}</div>
      <div v-if="article.tags?.length" class="kb-tags">
        <NTag v-for="tag in article.tags" :key="tag" size="tiny" :bordered="false">{{ tag }}</NTag>
      </div>
      <div class="kb-content">{{ article.content || '暂无正文内容' }}</div>

      <template #footer>
        <NSpace justify="end">
          <NButton size="small" secondary @click="emit('edit', article)">编辑</NButton>
          <NButton
            size="small"
            :type="article.status === '已发布' ? 'warning' : 'primary'"
            @click="emit('toggleStatus', article)"
          >
            {{ article.status === '已发布' ? '退回草稿' : '发布文章' }}
          </NButton>
          <NButton size="small" @click="showProxy = false">关闭</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.kb-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.kb-no {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.kb-title {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--text-1);
}
.kb-meta {
  margin-top: 6px;
  font-size: 11.5px;
  color: var(--text-3);
}
.kb-summary {
  padding: 8px 10px;
  margin-top: 12px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--text-2);
  background: var(--hover-bg-color);
  border-radius: 6px;
}
.kb-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.kb-content {
  padding-top: 14px;
  margin-top: 14px;
  font-size: 13px;
  line-height: 1.75;
  color: var(--text-1);
  white-space: pre-wrap;
  border-top: 1px solid var(--line-color);
}
</style>

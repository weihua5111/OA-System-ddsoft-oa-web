<script setup lang="ts">
// 20261126-chenweihua：问答管理端——分类/标签/问题三页签（照 app-classify 表格+弹窗形态）。
// 路由 meta 权限 answer:admin:list 由 T19 接线；治理按钮统一走 answer:admin:edit（perms.ts 常量 + v-auth/hasAuth）。
// 单文件超 500 行红线，按 brief 拆到 components/Admin*Tab.vue；show:lazy 切签不丢已加载数据。
import { ref } from 'vue';
import AdminCategoryTab from './components/AdminCategoryTab.vue';
import AdminTagTab from './components/AdminTagTab.vue';
import AdminQuestionTab from './components/AdminQuestionTab.vue';
import AnswerDemoBar from './demo/AnswerDemoBar.vue';

defineOptions({ name: 'AnswerAdmin' });

type AdminTab = 'category' | 'tag' | 'question';

const activeTab = ref<AdminTab>('category');
</script>

<template>
  <div class="answer-admin">
    <AnswerDemoBar title="问答管理" />
    <NTabs v-model:value="activeTab" type="line" animated display-directive="show:lazy">
      <NTabPane name="category" tab="分类管理">
        <AdminCategoryTab />
      </NTabPane>
      <NTabPane name="tag" tab="标签管理">
        <AdminTagTab />
      </NTabPane>
      <NTabPane name="question" tab="问题管理">
        <AdminQuestionTab />
      </NTabPane>
    </NTabs>
  </div>
</template>

<style scoped>
.answer-admin {
  padding: 16px;
}
</style>

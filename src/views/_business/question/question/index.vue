<script setup lang="ts">
import { ref } from 'vue';
import ClassList from './components/ClassList.vue';
import ColumnList from './components/ColumnList.vue';

const activeTab = ref('class');

const handleTabChange = (tab: string) => {
  activeTab.value = tab;
};

const handleClassRefresh = () => {
  // 刷新分类列表
};

const handleColumnRefresh = () => {
  // 刷新栏目列表
};
</script>

<template>
  <div class="question-container">
    <NTabs v-model:value="activeTab" type="line" class="question-tabs" @update:value="handleTabChange">
      <NTabPane name="class" tab="分类管理" />
      <NTabPane name="column" tab="栏目管理" />
    </NTabs>

    <div class="tab-content">
      <ClassList v-if="activeTab === 'class'" @refresh="handleClassRefresh" />
      <ColumnList v-else-if="activeTab === 'column'" @refresh="handleColumnRefresh" />
    </div>
  </div>
</template>

<style scoped>
.question-container {
  height: 100%;
  display: flex;
  flex-direction: column;
}

/* Tab 栏自身卡片化：跟随主题圆角，加细描边，避免与下方内容连成一片 */
.question-tabs {
  margin-bottom: 16px;
  border-radius: var(--app-radius, var(--n-border-radius, 8px));
  background: rgb(var(--container-bg-color));
}

/* 内容卡片：加深色边框让卡片层次清晰；圆角跟主题；高度撑满剩余空间 */
.tab-content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color));
  border-radius: var(--app-radius, var(--n-border-radius, 8px));
  border: 1px solid rgba(128, 128, 128, 0.16);
  padding: 16px;
  overflow: hidden;
}

/* 让 NDataTable 与 .class-list/.column-list 在 tab-content 内撑满父级高度，不再底部留空 */
.tab-content :deep(.n-data-table),
.tab-content > * {
  flex: 1;
  min-height: 0;
}
</style>

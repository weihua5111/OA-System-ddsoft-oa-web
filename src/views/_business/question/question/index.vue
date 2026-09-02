<template>
  <div class="question-container">
    <n-tabs v-model:value="activeTab" type="line" class="question-tabs" @update:value="handleTabChange">
      <n-tab-pane name="class" tab="分类管理" />
      <n-tab-pane name="column" tab="栏目管理" />
    </n-tabs>

    <div class="tab-content">
      <ClassList v-if="activeTab === 'class'" @refresh="handleClassRefresh" />
      <ColumnList v-else-if="activeTab === 'column'" @refresh="handleColumnRefresh" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import ClassList from './components/ClassList.vue'
import ColumnList from './components/ColumnList.vue'

const activeTab = ref('class')

const handleTabChange = (tab: string) => {
  activeTab.value = tab
}

const handleClassRefresh = () => {
  // 刷新分类列表
}

const handleColumnRefresh = () => {
  // 刷新栏目列表
}
</script>

<style scoped>
.question-container {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.question-tabs {
  margin-bottom: 16px;
  border-radius: var(--n-border-radius);
  background: rgb(var(--container-bg-color));
}

.tab-content {
  flex: 1;
  min-height: 0;
  background: rgb(var(--container-bg-color));
  border-radius: var(--n-border-radius);
  padding: 16px;
}
</style>

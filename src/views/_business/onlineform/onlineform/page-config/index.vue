<template>
  <n-card :bordered="false" class="page-config-wrapper">
    <template #header>
      <div class="page-header">
        <n-space align="center">
          <n-icon size="24" color="#18a058" aria-hidden="true">
            <grid />
          </n-icon>
          <span class="title">页面配置</span>
        </n-space>
      </div>
    </template>
    <n-tabs type="line" animated>
      <n-tab-pane name="list" tab="配置列表">
        <PageConfigList />
      </n-tab-pane>
      <n-tab-pane name="templates" tab="组件模板">
        <ComponentTemplateList />
      </n-tab-pane>
    </n-tabs>
  </n-card>
</template>

<script setup lang="ts">
import PageConfigList from './PageConfigList.vue'
import ComponentTemplateList from './ComponentTemplateList.vue'
</script>

<style scoped>
.page-config-wrapper {
  height: 100%;
}

.page-header {
  display: flex;
  align-items: center;
}

.title {
  font-size: 18px;
  font-weight: 600;
  color: #333;
}
</style>

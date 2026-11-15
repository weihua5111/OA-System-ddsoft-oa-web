<script setup lang="ts">
import PageConfigList from './PageConfigList.vue';
import ComponentTemplateList from './ComponentTemplateList.vue';
</script>

<template>
  <NCard :bordered="false" class="page-config-wrapper">
    <template #header>
      <div class="page-header">
        <NSpace align="center">
          <NIcon size="24" color="#18a058" aria-hidden="true">
            <Grid />
          </NIcon>
          <span class="title">页面配置</span>
        </NSpace>
      </div>
    </template>
    <NTabs type="line" animated>
      <NTabPane name="list" tab="配置列表">
        <PageConfigList />
      </NTabPane>
      <NTabPane name="templates" tab="组件模板">
        <ComponentTemplateList />
      </NTabPane>
    </NTabs>
  </NCard>
</template>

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
  color: var(--text-1);
}
</style>

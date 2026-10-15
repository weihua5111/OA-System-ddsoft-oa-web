<script setup lang="ts">
import { NCard, NTabPane, NTabs } from 'naive-ui';
import LevelManager from './LevelManager.vue';

defineOptions({ name: 'UserControl' });
</script>

<template>
  <div class="user-control-container">
    <NCard :bordered="false" title="用户上下级管理">
      <NTabs type="line" animated>
        <NTabPane name="superior" tab="上级用户">
          <LevelManager :level-type="1" main-label="选择用户" rel-label="选择上级用户" rel-add-label="添加上级" />
        </NTabPane>
        <NTabPane name="lower" tab="下级用户">
          <LevelManager :level-type="2" main-label="选择用户" rel-label="选择下级用户" rel-add-label="添加下级" />
        </NTabPane>
        <NTabPane name="peer" tab="同级用户">
          <LevelManager :level-type="3" main-label="选择用户" rel-label="选择同级用户" rel-add-label="添加同级" />
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.user-control-container {
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  min-height: calc(100vh - 64px);
}
</style>

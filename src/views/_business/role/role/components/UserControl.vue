<template>
  <div class="user-control-container">
    <NCard :bordered="false" title="用户上下级管理">
      <NTabs type="line" animated>
        <NTabPane name="superior" tab="上级用户">
          <SuperiorLevel :level-type="1" />
        </NTabPane>
        <NTabPane name="lower" tab="下级用户">
          <LowerLevel :level-type="2" />
        </NTabPane>
        <NTabPane name="peer" tab="同级用户">
          <PeerLevel :level-type="3" />
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<script setup lang="ts">
import { NCard, NTabs, NTabPane } from 'naive-ui';

import SuperiorLevel from './SuperiorLevel.vue';
import LowerLevel from './LowerLevel.vue';
import PeerLevel from './PeerLevel.vue';

defineOptions({ name: 'UserControl' });
</script>

<style scoped lang="scss">
.user-control-container {
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  min-height: calc(100vh - 64px);
}
</style>

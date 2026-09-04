<script setup lang="ts">
/**
 * 面板设置入口页面
 * j前端参考: 旧tr/src/views/panelSettings/settingList.vue
 */
import { ref, onMounted } from 'vue';
import { NCard, NButton, NIcon, useMessage, useDialog } from 'naive-ui';

import {
  RefreshOutline,
  AddOutline
} from '@vicons/ionicons5';;;
import SettingList from './SettingList.vue';

const message = useMessage();
const dialog = useDialog();
const settingListRef = ref<InstanceType<typeof SettingList> | null>(null);

function handleRefresh() {
  settingListRef.value?.loadData();
  message.success('刷新成功');
}
</script>

<template>
  <div class="panel-settings-container">
    <NCard :bordered="false" class="header-card">
      <div class="header-actions">
        <NSpace>
          <NButton type="primary" @click="settingListRef?.openAddModal()">
            <template #icon>
              <NIcon aria-hidden="true"><AddOutline /></NIcon>
            </template>
            新建
          </NButton>
          <NButton @click="handleRefresh">
            <template #icon>
              <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
            </template>
            刷新
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <SettingList ref="settingListRef" />
  </div>
</template>

<style scoped>
.panel-settings-container {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.header-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.header-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>

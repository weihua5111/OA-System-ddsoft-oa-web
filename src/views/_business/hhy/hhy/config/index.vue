<script setup lang="ts">
import { ref } from 'vue';
import { NButton, NCard, NIcon, NInput, NSpace } from 'naive-ui';
import { AddOutline, SearchOutline } from '@vicons/ionicons5';
import ConfigList from './components/ConfigList.vue';
import ConfigForm from './components/ConfigForm.vue';

const configListRef = ref<InstanceType<typeof ConfigList> | null>(null);
const searchKeyword = ref('');
const formVisible = ref(false);
const currentConfig = ref<any>(null);

const handleSearch = () => {
  configListRef.value?.reload();
};

const handleAdd = () => {
  currentConfig.value = null;
  formVisible.value = true;
};

const handleEdit = (record: any) => {
  currentConfig.value = record;
  formVisible.value = true;
};

const handleDelete = () => {
  configListRef.value?.reload();
};

const handleFormSuccess = () => {
  formVisible.value = false;
  configListRef.value?.reload();
};

const handleRefresh = () => {
  configListRef.value?.reload();
};
</script>

<template>
  <div class="config-container">
    <NCard :bordered="false" class="page-card">
      <template #header>
        <div class="card-header">
          <span class="page-title">管理中心配置</span>
          <NSpace>
            <NInput
              v-model:value="searchKeyword"
              placeholder="搜索配置名称..."
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <NIcon :component="SearchOutline" aria-hidden="true" />
              </template>
            </NInput>
            <NButton type="primary" @click="handleAdd">
              <template #icon><NIcon :component="AddOutline" aria-hidden="true" /></template>
              新建
            </NButton>
          </NSpace>
        </div>
      </template>

      <ConfigList
        ref="configListRef"
        :keyword="searchKeyword"
        @edit="handleEdit"
        @delete="handleDelete"
        @refresh="handleRefresh"
      />
    </NCard>

    <!-- 配置表单弹窗 -->
    <ConfigForm v-model:visible="formVisible" :edit-data="currentConfig" @success="handleFormSuccess" />
  </div>
</template>

<style scoped>
.config-container {
  padding: 16px;
  max-width: 1400px;
  margin: 0 auto;
  min-height: calc(100vh - 120px);
}

.page-card {
  border-radius: 12px;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.page-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}
</style>

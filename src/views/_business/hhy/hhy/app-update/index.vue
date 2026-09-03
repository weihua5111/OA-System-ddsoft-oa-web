<template>
  <div class="app-update-container">
    <n-card :bordered="false" class="page-card" v-if="mounted">
      <template #header>
        <div class="card-header">
          <span class="page-title">APP版本更新管理</span>
          <n-space>
            <n-input
              v-model:value="searchKeyword"
              placeholder="搜索版本号或平台..."
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <n-icon :component="SearchOutline" aria-hidden="true" />
              </template>
            </n-input>
            <n-button type="primary" @click="handleAdd">
              <template #icon><n-icon :component="AddOutline" aria-hidden="true" /></template>
              新增版本
            </n-button>
          </n-space>
        </div>
      </template>

      <n-tabs v-model:value="activePlatform" @update:value="handlePlatformChange">
        <n-tab name="all">全部平台</n-tab>
        <n-tab name="android">Android</n-tab>
        <n-tab name="ios">iOS</n-tab>
        <n-tab name="windows">Windows</n-tab>
        <n-tab name="mac">macOS</n-tab>
      </n-tabs>

      <version-list
        ref="versionListRef"
        :platform="activePlatform"
        :keyword="searchKeyword"
        @edit="handleEdit"
        @delete="handleDelete"
        @refresh="handleRefresh"
      />
    </n-card>

    <!-- 版本表单弹窗 -->
    <version-form
      v-model:visible="formVisible"
      :edit-data="currentVersion"
      @success="handleFormSuccess"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import {
  NCard, NButton, NInput, NIcon, NSpace, NTabs, NTab
} from 'naive-ui';
;
import VersionList from './components/VersionList.vue';
import VersionForm from './components/VersionForm.vue';
import {
  SearchOutline,
  AddOutline
} from '@vicons/ionicons5';

const mounted = ref(false);
const versionListRef = ref<InstanceType<typeof VersionList> | null>(null);
const searchKeyword = ref('');
const activePlatform = ref('all');
const formVisible = ref(false);
const currentVersion = ref<any>(null);

const handleSearch = () => {
  versionListRef.value?.reload();
};

const handlePlatformChange = () => {
  versionListRef.value?.reload();
};

const handleAdd = () => {
  currentVersion.value = null;
  formVisible.value = true;
};

const handleEdit = (record: any) => {
  currentVersion.value = record;
  formVisible.value = true;
};

const handleDelete = (record: any) => {
  versionListRef.value?.reload();
};

const handleFormSuccess = () => {
  formVisible.value = false;
  versionListRef.value?.reload();
};

const handleRefresh = () => {
  versionListRef.value?.reload();
};

onMounted(() => {
  mounted.value = true;
});
</script>

<style scoped>
.app-update-container {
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
  color: #333;
}
</style>

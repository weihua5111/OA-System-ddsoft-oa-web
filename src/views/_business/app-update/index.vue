<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NIcon, NInput, NSpace, NTab, NTabs, useMessage } from 'naive-ui';
import { AddOutline, DownloadOutline, SearchOutline } from '@vicons/ionicons5';
import { useAuthStore } from '@/store/modules/auth';
import VersionList from './components/VersionList.vue';
import VersionForm from './components/VersionForm.vue';

const router = useRouter();
const message = useMessage();
const authStore = useAuthStore();

/** 版本维护页仅超级管理员角色可进入，其余用户回到下载页 */
const isSuperAdmin = computed(() => authStore.userInfo.roles.includes('superadmin'));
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

const handleDelete = (_record: any) => {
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
  if (!isSuperAdmin.value) {
    message.warning('仅超级管理员可维护版本');
    router.replace('/app-download');
    return;
  }
  mounted.value = true;
});
</script>

<template>
  <div class="app-update-container">
    <NCard v-if="mounted && isSuperAdmin" :bordered="false" class="page-card">
      <template #header>
        <div class="card-header">
          <span class="page-title">APP版本更新管理</span>
          <NSpace>
            <NInput
              v-model:value="searchKeyword"
              placeholder="搜索版本号或平台..."
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <NIcon :component="SearchOutline" aria-hidden="true" />
              </template>
            </NInput>
            <NButton @click="router.push('/app-download')">
              <template #icon><NIcon :component="DownloadOutline" aria-hidden="true" /></template>
              下载页
            </NButton>
            <NButton type="primary" @click="handleAdd">
              <template #icon><NIcon :component="AddOutline" aria-hidden="true" /></template>
              新增版本
            </NButton>
          </NSpace>
        </div>
      </template>

      <NTabs v-model:value="activePlatform" @update:value="handlePlatformChange">
        <NTab name="all">全部平台</NTab>
        <NTab name="android">Android</NTab>
        <NTab name="ios">iOS</NTab>
        <NTab name="windows">Windows</NTab>
        <NTab name="mac">macOS</NTab>
      </NTabs>

      <VersionList
        ref="versionListRef"
        :platform="activePlatform"
        :keyword="searchKeyword"
        @edit="handleEdit"
        @delete="handleDelete"
        @refresh="handleRefresh"
      />
    </NCard>

    <!-- 版本表单弹窗 -->
    <VersionForm v-model:visible="formVisible" :edit-data="currentVersion" @success="handleFormSuccess" />
  </div>
</template>

<style scoped>
.app-update-container {
  /* 按视觉要求去掉容器四周留白，仅作用于本组件（scoped），不影响全局 page-root */
  padding: 0;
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

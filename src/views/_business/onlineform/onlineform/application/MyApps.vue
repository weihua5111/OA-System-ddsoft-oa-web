<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useMessage } from 'naive-ui';
import { deleteMyApp, fetchMyAppList, fetchUsedApplication, saveMyApp } from '@/service/api/onlineform/application';
import type { FormApplication } from '@/service/api/onlineform/application-types';

const message = useMessage();

const activeTab = ref('myApps');
const myApps = ref<FormApplication[]>([]);
const recentApps = ref<FormApplication[]>([]);
const loading = ref(false);

async function loadMyApps() {
  loading.value = true;
  try {
    const { data, error } = await fetchMyAppList();
    if (error) {
      message.error('加载我的应用失败');
      return;
    }
    myApps.value = data ?? [];
  } catch {
    message.error('加载我的应用失败');
  } finally {
    loading.value = false;
  }
}

async function loadRecentApps() {
  loading.value = true;
  try {
    const { data, error } = await fetchUsedApplication();
    if (error) {
      message.error('加载最近使用应用失败');
      return;
    }
    recentApps.value = data ?? [];
  } catch {
    message.error('加载最近使用应用失败');
  } finally {
    loading.value = false;
  }
}

function handleTabChange(tab: string) {
  if (tab === 'myApps') {
    loadMyApps();
  } else if (tab === 'recentApps') {
    loadRecentApps();
  }
}

function handleRefresh() {
  if (activeTab.value === 'myApps') {
    loadMyApps();
  } else {
    loadRecentApps();
  }
  message.success('刷新成功');
}

function handleOpenApp(app: FormApplication) {
  if (app.appUrl) {
    window.open(app.appUrl, '_blank');
  } else if (app.linkUrl) {
    window.open(app.linkUrl, '_blank');
  } else {
    message.info('该应用暂无链接');
  }
}

async function handleRemoveMyApp(app: FormApplication) {
  try {
    await deleteMyApp(app.id!);
    message.success('已取消收藏');
    loadMyApps();
  } catch {
    message.error('取消收藏失败');
  }
}

async function handleAddToMyApps(app: FormApplication) {
  try {
    await saveMyApp(app.id!);
    message.success('已添加到我的应用');
  } catch {
    message.error('添加失败');
  }
}

function handleGoToMarket() {
  // 跳转到应用市场
  message.info('跳转到应用市场');
}

onMounted(() => {
  loadMyApps();
});
</script>

<template>
  <div class="my-apps-container">
    <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
      <NTabPane name="myApps" tab="我的应用">
        <NCard :bordered="false" class="card-container">
          <template #header>
            <NSpace justify="space-between">
              <NText strong>我的收藏应用</NText>
              <NButton size="small" @click="handleRefresh">
                <template #icon>
                  <NIcon aria-hidden="true"><Refresh /></NIcon>
                </template>
                刷新
              </NButton>
            </NSpace>
          </template>
          <NEmpty v-if="myApps.length === 0" description="暂无收藏的应用">
            <template #extra>
              <NButton size="small" type="primary" @click="handleGoToMarket">去应用市场</NButton>
            </template>
          </NEmpty>
          <NGrid v-else :cols="4" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
            <NGi v-for="app in myApps" :key="app.id">
              <NCard hoverable class="app-card" @click="handleOpenApp(app)">
                <div class="app-card-content">
                  <div class="app-icon">
                    <img v-if="app.icon" :src="app.icon" :alt="app.appName" />
                    <NIcon v-else size="40" aria-hidden="true"><Apps /></NIcon>
                  </div>
                  <div class="app-info">
                    <NText strong class="app-name">{{ app.appName }}</NText>
                    <NText depth="3" class="app-desc">{{ app.description || '暂无描述' }}</NText>
                    <NBadge v-if="app.badgeCount && app.badgeCount > 0" :value="app.badgeCount" :max="99" />
                  </div>
                </div>
                <template #footer>
                  <NSpace justify="end">
                    <NButton size="tiny" quaternary type="error" @click.stop="handleRemoveMyApp(app)">取消收藏</NButton>
                  </NSpace>
                </template>
              </NCard>
            </NGi>
          </NGrid>
        </NCard>
      </NTabPane>

      <NTabPane name="recentApps" tab="最近使用">
        <NCard :bordered="false" class="card-container">
          <template #header>
            <NSpace justify="space-between">
              <NText strong>最近使用的应用</NText>
              <NButton size="small" @click="handleRefresh">
                <template #icon>
                  <NIcon aria-hidden="true"><Refresh /></NIcon>
                </template>
                刷新
              </NButton>
            </NSpace>
          </template>
          <NEmpty v-if="recentApps.length === 0" description="暂无最近使用的应用" />
          <NGrid v-else :cols="4" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
            <NGi v-for="app in recentApps" :key="app.id">
              <NCard hoverable class="app-card" @click="handleOpenApp(app)">
                <div class="app-card-content">
                  <div class="app-icon">
                    <img v-if="app.icon" :src="app.icon" :alt="app.appName" />
                    <NIcon v-else size="40" aria-hidden="true"><Apps /></NIcon>
                  </div>
                  <div class="app-info">
                    <NText strong class="app-name">{{ app.appName }}</NText>
                    <NText depth="3" class="app-desc">{{ app.description || '暂无描述' }}</NText>
                    <NBadge v-if="app.badgeCount && app.badgeCount > 0" :value="app.badgeCount" :max="99" />
                  </div>
                </div>
                <template #footer>
                  <NSpace justify="space-between">
                    <NText depth="3" style="font-size: 12px">{{ app.createTime }}</NText>
                    <NButton size="tiny" quaternary type="primary" @click.stop="handleAddToMyApps(app)">收藏</NButton>
                  </NSpace>
                </template>
              </NCard>
            </NGi>
          </NGrid>
        </NCard>
      </NTabPane>
    </NTabs>
  </div>
</template>

<style scoped>
.my-apps-container {
  padding: 16px;
}

.card-container {
  margin-bottom: 16px;
}

.app-card {
  height: 100%;
  cursor: pointer;
  transition: transform 0.2s;
}

.app-card:hover {
  transform: translateY(-2px);
}

.app-card-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 12px;
}

.app-icon {
  width: 60px;
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--n-card-color);
  border-radius: 12px;
  overflow: hidden;
}

.app-icon img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.app-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.app-name {
  font-size: 14px;
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-desc {
  font-size: 12px;
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

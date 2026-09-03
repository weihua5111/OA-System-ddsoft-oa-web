<template>
  <div class="my-apps-container">
    <n-tabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
      <n-tab-pane name="myApps" tab="我的应用">
        <n-card :bordered="false" class="card-container">
          <template #header>
            <n-space justify="space-between">
              <n-text strong>我的收藏应用</n-text>
              <n-button size="small" @click="handleRefresh">
                <template #icon>
                  <n-icon aria-hidden="true"><refresh /></n-icon>
                </template>
                刷新
              </n-button>
            </n-space>
          </template>
          <n-empty v-if="myApps.length === 0" description="暂无收藏的应用">
            <template #extra>
              <n-button size="small" type="primary" @click="handleGoToMarket">去应用市场</n-button>
            </template>
          </n-empty>
          <n-grid v-else :cols="4" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
            <n-gi v-for="app in myApps" :key="app.id">
              <n-card hoverable class="app-card" @click="handleOpenApp(app)">
                <div class="app-card-content">
                  <div class="app-icon">
                    <img v-if="app.icon" :src="app.icon" :alt="app.appName" />
                    <n-icon v-else size="40" aria-hidden="true"><apps /></n-icon>
                  </div>
                  <div class="app-info">
                    <n-text strong class="app-name">{{ app.appName }}</n-text>
                    <n-text depth="3" class="app-desc">{{ app.description || '暂无描述' }}</n-text>
                    <n-badge v-if="app.badgeCount && app.badgeCount > 0" :value="app.badgeCount" :max="99" />
                  </div>
                </div>
                <template #footer>
                  <n-space justify="end">
                    <n-button size="tiny" quaternary type="error" @click.stop="handleRemoveMyApp(app)">
                      取消收藏
                    </n-button>
                  </n-space>
                </template>
              </n-card>
            </n-gi>
          </n-grid>
        </n-card>
      </n-tab-pane>

      <n-tab-pane name="recentApps" tab="最近使用">
        <n-card :bordered="false" class="card-container">
          <template #header>
            <n-space justify="space-between">
              <n-text strong>最近使用的应用</n-text>
              <n-button size="small" @click="handleRefresh">
                <template #icon>
                  <n-icon aria-hidden="true"><refresh /></n-icon>
                </template>
                刷新
              </n-button>
            </n-space>
          </template>
          <n-empty v-if="recentApps.length === 0" description="暂无最近使用的应用" />
          <n-grid v-else :cols="4" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
            <n-gi v-for="app in recentApps" :key="app.id">
              <n-card hoverable class="app-card" @click="handleOpenApp(app)">
                <div class="app-card-content">
                  <div class="app-icon">
                    <img v-if="app.icon" :src="app.icon" :alt="app.appName" />
                    <n-icon v-else size="40" aria-hidden="true"><apps /></n-icon>
                  </div>
                  <div class="app-info">
                    <n-text strong class="app-name">{{ app.appName }}</n-text>
                    <n-text depth="3" class="app-desc">{{ app.description || '暂无描述' }}</n-text>
                    <n-badge v-if="app.badgeCount && app.badgeCount > 0" :value="app.badgeCount" :max="99" />
                  </div>
                </div>
                <template #footer>
                  <n-space justify="space-between">
                    <n-text depth="3" style="font-size: 12px">{{ app.createTime }}</n-text>
                    <n-button size="tiny" quaternary type="primary" @click.stop="handleAddToMyApps(app)">
                      收藏
                    </n-button>
                  </n-space>
                </template>
              </n-card>
            </n-gi>
          </n-grid>
        </n-card>
      </n-tab-pane>
    </n-tabs>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useMessage } from 'naive-ui';
;
import {
  fetchMyAppList,
  fetchUsedApplication,
  saveMyApp,
  deleteMyApp
} from '@/service/api/onlineform/application';
import type { FormApplication } from '@/service/api/onlineform/application-types';

const message = useMessage();

const activeTab = ref('myApps');
const myApps = ref<FormApplication[]>([]);
const recentApps = ref<FormApplication[]>([]);
const loading = ref(false);

async function loadMyApps() {
  loading.value = true;
  try {
    myApps.value = await fetchMyAppList();
  } catch {
    message.error('加载我的应用失败');
  } finally {
    loading.value = false;
  }
}

async function loadRecentApps() {
  loading.value = true;
  try {
    recentApps.value = await fetchUsedApplication();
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

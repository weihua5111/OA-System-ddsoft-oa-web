<!--
  应用管理示例组件
  20260515-陈伟华-展示如何使用应用管理API
-->
<script setup lang="ts">
import { onMounted } from 'vue';
import { useAppManagement } from '@/composables/useAppManagement';

// 使用应用管理Hook
const {
  // 状态
  quickApps,
  quickAppsLoading,
  recentApps,
  recentAppsLoading,
  myApps,
  myAppsLoading,
  appBadges,

  // 快捷应用操作
  loadQuickApps,
  addToQuickApps,
  removeFromQuickApps,
  saveQuickApps,

  // 最近使用操作
  loadRecentApps,
  recordUse,
  clearRecent,

  // 我的应用操作
  loadMyApps,
  collect,
  uncollect,
  checkCollected,
  setTop,
  cancelTop,

  // 角标操作
  loadBatchBadges,
  getBadgeCount,

  // 计算属性
  hasQuickApps,
  hasRecentApps,
  hasMyApps
} = useAppManagement();

// 组件挂载时加载数据
onMounted(async () => {
  // 加载快捷应用
  await loadQuickApps('pc');

  // 加载最近使用应用
  await loadRecentApps('pc', 20);

  // 加载我的应用
  await loadMyApps();

  // 加载应用角标
  const appIds = quickApps.value.map(app => app.appId);
  if (appIds.length > 0) {
    await loadBatchBadges(appIds);
  }
});

// 打开应用
async function openApp(appId: number) {
  // 记录使用
  await recordUse(appId, 'pc');

  // 跳转到应用页面
  // router.push(`/app/${appId}`);
}

// 添加到快捷应用
async function handleAddQuickApp(appId: number) {
  await addToQuickApps(appId, 'pc');
}

// 从快捷应用移除
async function handleRemoveQuickApp(id: number) {
  await removeFromQuickApps(id, 'pc');
}

// 收藏应用
async function handleCollect(appId: number) {
  await collect(appId);
}

// 取消收藏
async function handleUncollect(appId: number) {
  await uncollect(appId);
}

// 置顶应用
async function handleSetTop(appId: number) {
  await setTop(appId);
}

// 取消置顶
async function handleCancelTop(appId: number) {
  await cancelTop(appId);
}

// 清空最近使用
async function handleClearRecent() {
  await clearRecent('pc');
}

// 拖拽排序结束
async function handleDragEnd() {
  // 更新排序号
  const sortedApps = quickApps.value.map((app, index) => ({
    ...app,
    sortNo: index
  }));

  // 保存排序
  await saveQuickApps(sortedApps, 'pc');
}
</script>

<template>
  <div class="app-management-demo">
    <!-- 快捷应用 -->
    <NCard title="快捷应用" class="mb-4">
      <NSpin :show="quickAppsLoading">
        <div v-if="hasQuickApps" class="app-grid">
          <div
            v-for="app in quickApps"
            :key="app.id"
            class="app-item"
            role="button"
            tabindex="0"
            @click="openApp(app.appId)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="app-icon">
              <NBadge :value="getBadgeCount(app.appId)" :show="getBadgeCount(app.appId) > 0">
                <div class="icon-wrapper">
                  {{ app.appIcon || '📱' }}
                </div>
              </NBadge>
            </div>
            <div class="app-name">{{ app.appName }}</div>
            <div class="app-actions">
              <NButton size="tiny" @click.stop="handleRemoveQuickApp(app.id!)">移除</NButton>
            </div>
          </div>
        </div>
        <NEmpty v-else description="暂无快捷应用" />
      </NSpin>
    </NCard>

    <!-- 最近使用 -->
    <NCard title="最近使用" class="mb-4">
      <template #header-extra>
        <NButton size="small" @click="handleClearRecent">清空</NButton>
      </template>
      <NSpin :show="recentAppsLoading">
        <div v-if="hasRecentApps" class="app-list">
          <div
            v-for="app in recentApps"
            :key="app.id"
            class="app-list-item"
            role="button"
            tabindex="0"
            @click="openApp(app.appId)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="app-icon-small">{{ app.appIcon || '📱' }}</div>
            <div class="app-info">
              <div class="app-name">{{ app.appName }}</div>
              <div class="app-meta">使用 {{ app.useCount }} 次 · {{ app.lastUseTime }}</div>
            </div>
            <div class="app-actions">
              <NButton size="tiny" @click.stop="handleAddQuickApp(app.appId)">添加到快捷应用</NButton>
            </div>
          </div>
        </div>
        <NEmpty v-else description="暂无最近使用" />
      </NSpin>
    </NCard>

    <!-- 我的应用 -->
    <NCard title="我的应用" class="mb-4">
      <NSpin :show="myAppsLoading">
        <div v-if="hasMyApps" class="app-grid">
          <div
            v-for="app in myApps"
            :key="app.id"
            class="app-item"
            role="button"
            tabindex="0"
            @click="openApp(app.appId)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="app-icon">
              <NBadge :value="getBadgeCount(app.appId)" :show="getBadgeCount(app.appId) > 0">
                <div class="icon-wrapper">
                  {{ app.appIcon || '📱' }}
                </div>
              </NBadge>
            </div>
            <div class="app-name">{{ app.appName }}</div>
            <div class="app-actions">
              <NButton size="tiny" @click.stop="handleSetTop(app.appId)">置顶</NButton>
              <NButton size="tiny" @click.stop="handleUncollect(app.appId)">取消收藏</NButton>
            </div>
          </div>
        </div>
        <NEmpty v-else description="暂无收藏应用" />
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.app-management-demo {
  padding: 16px;
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
  gap: 16px;
}

.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;

  &:hover {
    background-color: var(--n-color-hover);
  }

  .app-icon {
    margin-bottom: 8px;

    .icon-wrapper {
      width: 48px;
      height: 48px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 32px;
      border-radius: 8px;
      background-color: var(--n-color);
    }
  }

  .app-name {
    font-size: 14px;
    text-align: center;
    margin-bottom: 8px;
  }

  .app-actions {
    display: flex;
    gap: 4px;
  }
}

.app-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.app-list-item {
  display: flex;
  align-items: center;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;

  &:hover {
    background-color: var(--n-color-hover);
  }

  .app-icon-small {
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 24px;
    margin-right: 12px;
  }

  .app-info {
    flex: 1;

    .app-name {
      font-size: 14px;
      font-weight: 500;
      margin-bottom: 4px;
    }

    .app-meta {
      font-size: 12px;
      color: var(--n-text-color-3);
    }
  }

  .app-actions {
    display: flex;
    gap: 4px;
  }
}
</style>

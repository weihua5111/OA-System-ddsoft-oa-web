<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { Loading, Refresh } from '@element-plus/icons-vue';
import { deleteFavorite, getFavorites } from '@/views/design/api/globalSearch';
import { getSharedToMe, markShareAsRead } from '@/views/design/api/user';
import { bizErrorMessage, isBizSuccess } from '@/views/design/utils/apiResponse';
import ResultCard from './components/ResultCard.vue';

const activeTab = ref('favorites');
const loading = ref(false);
const favorites = ref<any[]>([]);
const sharedToMe = ref<any[]>([]);
const unreadCount = ref(0);

// 加载收藏列表
const loadFavorites = async () => {
  try {
    loading.value = true;
    const response = await getFavorites();
    favorites.value = response.data || [];
  } catch (error) {
    console.error('加载收藏失败:', error);
    ElMessage.error('加载收藏失败');
  } finally {
    loading.value = false;
  }
};

// 加载分享给我的列表
const loadSharedToMe = async () => {
  try {
    loading.value = true;
    const response = await getSharedToMe();
    sharedToMe.value = response.data?.shares || [];
    unreadCount.value = response.data?.unreadCount || 0;
  } catch (error) {
    console.error('加载分享失败:', error);
    ElMessage.error('加载分享失败');
  } finally {
    loading.value = false;
  }
};

// 转换收藏为搜索结果格式
const convertToSearchResult = (favorite: any) => {
  return {
    _index: favorite.indexName,
    _id: favorite.docId,
    _score: 1.0,
    _source: {
      title: favorite.title,
      content: favorite.content,
      url: favorite.url,
      type: 'favorite'
    }
  };
};

// 转换分享为搜索结果格式
const convertShareToSearchResult = (share: any) => {
  return {
    _index: share.indexName,
    _id: share.docId,
    _score: 1.0,
    _source: {
      title: share.title,
      content: share.content,
      url: share.url,
      type: 'shared',
      readFlag: share.readFlag
    }
  };
};

// 处理收藏变化
// 20260811-陈伟华-修复：成功消息必须来自后端，不允许前端"假装成功"。
const handleFavoriteChange = async (id: number, isFavorite: boolean) => {
  if (!isFavorite) {
    try {
      const response: any = await deleteFavorite(id);
      if (!isBizSuccess(response)) {
        ElMessage.error(`取消收藏失败: ${bizErrorMessage(response)}`);
        return;
      }
      ElMessage.success('已取消收藏');
      loadFavorites();
    } catch (error) {
      console.error('取消收藏失败:', error);
      ElMessage.error('取消收藏失败');
    }
  }
};

// 处理分享点击
const handleShareClick = async (share: any) => {
  if (share.readFlag === '0') {
    try {
      await markShareAsRead(share.id);
      share.readFlag = '1';
      unreadCount.value = Math.max(0, unreadCount.value - 1);
    } catch (error) {
      console.error('标记已读失败:', error);
    }
  }
};

// 处理标签切换
const handleTabChange = (tabName: string) => {
  if (tabName === 'favorites') {
    loadFavorites();
  } else if (tabName === 'shared') {
    loadSharedToMe();
  }
};

// 刷新
const handleRefresh = () => {
  if (activeTab.value === 'favorites') {
    loadFavorites();
  } else if (activeTab.value === 'shared') {
    loadSharedToMe();
  }
};

onMounted(() => {
  loadFavorites();
});
</script>

<template>
  <div class="my-favorites-page">
    <div class="page-header">
      <h2>我的收藏</h2>
      <ElButton :icon="Refresh" @click="handleRefresh">刷新</ElButton>
    </div>

    <ElTabs v-model="activeTab" @tab-change="handleTabChange">
      <ElTabPane label="收藏" name="favorites">
        <div v-if="loading" class="loading-container">
          <ElIcon class="is-loading"><Loading /></ElIcon>
          <span>加载中...</span>
        </div>

        <div v-else-if="favorites.length === 0" class="empty-container">
          <ElEmpty description="暂无收藏" />
        </div>

        <div v-else class="favorites-list">
          <ResultCard
            v-for="item in favorites"
            :key="item.id"
            :result="convertToSearchResult(item)"
            keyword=""
            @favorite="handleFavoriteChange(item.id, $event)"
          />
        </div>
      </ElTabPane>

      <ElTabPane label="分享给我" name="shared">
        <div v-if="loading" class="loading-container">
          <ElIcon class="is-loading"><Loading /></ElIcon>
          <span>加载中...</span>
        </div>

        <div v-else-if="sharedToMe.length === 0" class="empty-container">
          <ElEmpty description="暂无分享" />
        </div>

        <div v-else class="favorites-list">
          <ResultCard
            v-for="item in sharedToMe"
            :key="item.id"
            :result="convertShareToSearchResult(item)"
            keyword=""
            @click="handleShareClick(item)"
          />
        </div>
      </ElTabPane>
    </ElTabs>
  </div>
</template>

<style scoped lang="scss">
.my-favorites-page {
  padding: 20px;
  max-width: 1200px;
  margin: 0 auto;

  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;

    h2 {
      margin: 0;
      font-size: 24px;
      font-weight: 600;
      color: #303133;
    }
  }

  .loading-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 60px 20px;
    color: #909399;

    .el-icon {
      font-size: 32px;
      margin-bottom: 12px;
    }
  }

  .empty-container {
    padding: 40px 20px;
  }

  .favorites-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
}
</style>

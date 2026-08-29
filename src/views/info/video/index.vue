<script setup lang="ts">
/**
 * 信息平台 - 视频列表页
 * 路由：/info/video
 * 功能：按 videoFlag='1' 查询视频文章，网格卡片展示，点击进详情
 */
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { NSpin, NEmpty, NButton } from 'naive-ui';
import { fetchInfoArticlePage } from '@/service/api/info/article';
import type { InfoArticle } from '@/service/api/info/types';
import { formatTime, resolveMediaUrl, stripHtml } from '@/utils/info';

defineOptions({ name: 'InfoVideoList' });

const router = useRouter();

const list = ref<InfoArticle[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 20;
const loading = ref(true);

/** 视频封面：无封面字段时用渐变底色占位 */
function coverStyle(item: InfoArticle): Record<string, string> {
  return {
    background: 'linear-gradient(135deg, #2080f0, #7c3aed)'
  };
}

/** 视频地址（在线地址优先，其次本地上传） */
function videoUrl(item: InfoArticle): string {
  return resolveMediaUrl(item.onlineVideo || item.videoUrl || '');
}

async function loadList(reset = false) {
  if (reset) page.value = 1;
  loading.value = true;
  try {
    const res = await fetchInfoArticlePage({
      videoFlag: '1',
      queryType: 'portal',
      pageNo: page.value,
      pageSize
    });
    list.value = reset ? res.list : [...list.value, ...res.list];
    total.value = res.total;
  } catch (error) {
    console.error('视频列表加载失败', error);
    window.$message.error('视频加载失败');
  } finally {
    loading.value = false;
  }
}

/** 触底加载更多 */
function handleLoadMore() {
  if (loading.value || list.value.length >= total.value) return;
  page.value += 1;
  loadList();
}

onMounted(() => {
  loadList(true);
});
</script>

<template>
  <div class="video-page">
    <div class="page-header">
      <h2 class="page-title">信息视频</h2>
      <span class="page-sub">共 {{ total }} 个视频</span>
    </div>

    <n-spin :show="loading && list.length === 0">
      <n-empty v-if="list.length === 0 && !loading" description="暂无视频" />
      <div v-else class="video-grid">
        <div
          v-for="item in list"
          :key="item.id"
          class="video-card"
          @click="router.push(`/info/article/detail/${item.id}`)"
        >
          <div class="video-cover" :style="coverStyle(item)">
            <i class="i-ant-design-play-circle-filled video-play-icon" />
            <span class="video-duration">视频</span>
          </div>
          <div class="video-body">
            <div class="video-title">{{ item.articleTitle }}</div>
            <div class="video-desc">{{ stripHtml(item.articleContent, 80) }}</div>
            <div class="video-meta">
              <span>{{ item.createByName || '匿名' }}</span>
              <span>{{ formatTime(item.createTime) }}</span>
              <span>播放 {{ item.readCount || 0 }}</span>
            </div>
          </div>
        </div>
      </div>
      <div v-if="list.length > 0 && list.length < total" class="load-more">
        <n-button :loading="loading" @click="handleLoadMore">加载更多</n-button>
      </div>
    </n-spin>
  </div>
</template>

<style scoped>
.video-page {
  max-width: 1100px;
  margin: 0 auto;
  padding: 24px 16px;
}

.page-header {
  margin-bottom: 20px;
}

.page-title {
  font-size: 22px;
  font-weight: 700;
  margin: 0 0 4px;
}

.page-sub {
  color: #888;
  font-size: 13px;
}

.video-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.video-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition: box-shadow 0.2s;
}

.video-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.video-cover {
  height: 160px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

.video-play-icon {
  font-size: 44px;
  color: rgba(255, 255, 255, 0.9);
}

.video-duration {
  position: absolute;
  right: 8px;
  bottom: 8px;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;
}

.video-body {
  padding: 12px 14px 14px;
}

.video-title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.video-desc {
  color: #888;
  font-size: 12px;
  line-height: 1.5;
  margin-bottom: 8px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.video-meta {
  display: flex;
  gap: 10px;
  color: #999;
  font-size: 12px;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}
</style>
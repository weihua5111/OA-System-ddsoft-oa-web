<script setup lang="ts">
/**
 * 信息平台 - 视频列表页
 * 路由：/info/video
 * 功能：左侧栏目导航（videoFlag 过滤）+ 网格视频卡片 + 触底加载
 * 对齐旧系统 videoBody.vue 的栏目导航+角标+视频网格
 */
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NEmpty, NSpin, useMessage } from 'naive-ui';
import { fetchInfoHomeIndex, fetchInfoPortalArticles } from '@/service/api/info/home';
import type { InfoArticle, InfoColumn } from '@/service/api/info/types';
import { activateByKeyboard, formatTime, resolveMediaUrl, stripHtml } from '@/utils/info';
import InfoColumnTree from '@/components/Info/InfoColumnTree.vue';

defineOptions({ name: 'InfoVideoList' });

const router = useRouter();
const message = useMessage();

/** 栏目树 */
const columnList = ref<InfoColumn[]>([]);

/** 视频列表 */
const list = ref<InfoArticle[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 20;
const loading = ref(true);

/** 筛选条件 */
const query = reactive({
  columnId: '',
  classId: ''
});

/** 视频封面：有 videoCover 用之，否则用 article.image，都没有用渐变色 */
function coverUrl(item: InfoArticle): string {
  if (item.videoCover) return resolveMediaUrl(item.videoCover);
  if (item.image) return resolveMediaUrl(item.image);
  return '';
}

/** 视频时长格式化（秒 -> mm:ss） */
function formatDuration(sec?: number): string {
  if (!sec || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** 加载栏目树 */
async function loadColumns() {
  try {
    const { data } = await fetchInfoHomeIndex();
    columnList.value = data?.columnList || [];
  } catch {
    // 静默失败，不影响视频列表
  }
}

/** 加载视频列表 */
async function loadList(reset = false) {
  if (reset) page.value = 1;
  loading.value = true;
  try {
    const { data } = await fetchInfoPortalArticles({
      videoFlag: '1',
      columnId: query.columnId || undefined,
      classId: query.classId || undefined,
      pageNo: page.value,
      pageSize
    });
    const rows = data?.list ?? [];
    list.value = reset ? rows : [...list.value, ...rows];
    total.value = Number(data?.total) || 0;
  } catch (error) {
    console.error('视频列表加载失败', error);
    message.error('视频加载失败');
  } finally {
    loading.value = false;
  }
}

/** 栏目切换 */
function handleColumnChange(val: string) {
  query.columnId = val;
  loadList(true);
}

/** 分类切换 */
function handleClassChange(val: string) {
  query.classId = val;
  loadList(true);
}

/** 触底加载更多 */
function handleLoadMore() {
  if (loading.value || list.value.length >= total.value) return;
  page.value += 1;
  loadList();
}

onMounted(() => {
  loadColumns();
  loadList(true);
});
</script>

<template>
  <div class="video-page">
    <div class="page-header">
      <h2 class="page-title">信息视频</h2>
      <span class="page-sub">共 {{ total }} 个视频</span>
    </div>

    <div class="main-layout">
      <!-- 左侧栏目导航 -->
      <div class="left-panel">
        <NCard :bordered="false" class="panel-card">
          <InfoColumnTree
            :columns="columnList"
            :column-id="query.columnId"
            :class-id="query.classId"
            video-flag
            @update:column-id="handleColumnChange"
            @update:class-id="handleClassChange"
          />
        </NCard>
      </div>

      <!-- 视频网格 -->
      <div class="center-panel">
        <NSpin :show="loading && list.length === 0">
          <NEmpty v-if="list.length === 0 && !loading" description="暂无视频" />
          <div v-else class="video-grid">
            <template v-for="item in list" :key="item.id">
              <div
                v-if="item"
                class="video-card"
                role="button"
                tabindex="0"
                @click="router.push(`/info/news/detail/${item.id}`)"
                @keydown.enter.prevent="activateByKeyboard($event)"
                @keydown.space.prevent="activateByKeyboard($event)"
              >
                <div
                  class="video-cover"
                  :style="!coverUrl(item) ? { background: 'linear-gradient(135deg, #2080f0, #7c3aed)' } : {}"
                >
                  <img v-if="coverUrl(item)" :src="coverUrl(item)" alt="" class="video-cover-img" />
                  <i class="video-play-icon i-ant-design-play-circle-filled" />
                  <span v-if="formatDuration(item.videoDuration)" class="video-duration">
                    {{ formatDuration(item.videoDuration) }}
                  </span>
                </div>
                <div class="video-body">
                  <div class="video-title">{{ item.articleTitle }}</div>
                  <div class="video-desc">{{ stripHtml(item.articleContent, 80) }}</div>
                  <div class="video-meta">
                    <span v-if="item.createByName">{{ item.createByName }}</span>
                    <span>{{ formatTime(item.createTime) }}</span>
                    <span>播放 {{ item.readCount || 0 }}</span>
                  </div>
                </div>
              </div>
            </template>
          </div>
          <div v-if="list.length > 0 && list.length < total" class="load-more">
            <NButton :loading="loading" @click="handleLoadMore">加载更多</NButton>
          </div>
        </NSpin>
      </div>
    </div>
  </div>
</template>

<style scoped>
.video-page {
  max-width: 1200px;
  margin: 0 auto;
  /* 20261119-chenweihua：外层容器已有内边距，这里再留 24px/16px 会双层留白，故去掉自身四周内边距 */
  padding: 0;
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
  color: var(--text-3);
  font-size: 13px;
}

.main-layout {
  display: flex;
  gap: 16px;
}

.left-panel {
  flex-shrink: 0;
  width: 240px;
}

.center-panel {
  flex: 1;
  min-width: 0;
}

.panel-card {
  border-radius: 8px;
}

.video-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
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
  overflow: hidden;
}

.video-cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.video-play-icon {
  font-size: 44px;
  color: rgba(255, 255, 255, 0.9);
  position: absolute;
  z-index: 1;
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
  z-index: 1;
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
  color: var(--text-3);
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
  color: var(--text-3);
  font-size: 12px;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}
</style>

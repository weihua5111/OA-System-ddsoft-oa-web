<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { NEmpty, NIcon, NRate } from 'naive-ui';
import {
  type LibraryClassItem,
  type LibraryFileItem,
  fetchLibraryClasses,
  fetchLibraryColumns,
  fetchLibraryFileList,
  fetchLibraryRanking
} from '@/service/api/market';
import FileTypeIcon from './FileTypeIcon.vue';

const props = defineProps<{
  columnId?: string;
}>();

const router = useRouter();

const sectionTitle = ref('收藏排行');
const tabList = ref<LibraryClassItem[]>([]);
const activeTabId = ref('');
const docList = ref<LibraryFileItem[]>([]);
const rankingList = ref<LibraryFileItem[]>([]);

const API_BASE = '/api';

const buildImgUrl = (path: string) => {
  if (!path) return '';
  return path.startsWith('http') ? path : `${API_BASE}${path}`;
};

const formatNum = (num?: number) => {
  if (!num) return '0';
  if (num >= 10000) return `${(num / 10000).toFixed(1)}w`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
  return num.toString();
};

const loadTabs = async (columnId: string) => {
  try {
    const columns = await fetchLibraryColumns(7, 2);
    if (columns.length > 0) {
      // 找收藏排行栏目
      const col = columns.find(c => c.name.includes('收藏')) || columns[1] || columns[0];
      if (columnId) {
        const found = columns.find(c => c.id === columnId);
        if (found) col.id = found.id;
      }
      sectionTitle.value = col.name;
      const classes = await fetchLibraryClasses(7, col.id);
      tabList.value = classes;
      if (classes.length > 0) {
        activeTabId.value = classes[0].id;
        await loadDocs(classes[0].id);
      }
    }
  } catch (e) {
    console.error('loadTabs error', e);
  }
};

const loadDocs = async (classId: string) => {
  try {
    const res = await fetchLibraryFileList({ mold: classId, pageSize: 5 });
    docList.value = res.fileDatas || [];
    const rankRes = await fetchLibraryRanking('hot');
    rankingList.value = rankRes.slice(0, 9);
  } catch (e) {
    console.error('loadDocs error', e);
  }
};

const handleTabClick = async (tab: LibraryClassItem) => {
  activeTabId.value = tab.id;
  await loadDocs(tab.id);
};

const goToDetail = (id: string | number) => {
  router.push(`/market/library/detail/${id}`);
};

const formatRating = (score?: number | string) => {
  const num = typeof score === 'string' ? Number.parseFloat(score) : score;
  return ((num as number) || 0).toFixed(1);
};

// 默认加载
loadTabs('');
</script>

<template>
  <div class="doc-ranking">
    <!-- 收藏排行 + Tab切换 + 评分卡片 + 右侧排行榜 -->
    <div class="section-card">
      <!-- 标题区 -->
      <div class="section-header">
        <div class="section-title">
          <span class="icon">🏆</span>
          <span>{{ sectionTitle || '收藏排行' }}</span>
        </div>
        <div class="tab-nav">
          <span
            v-for="tab in tabList"
            :key="tab.id"
            class="tab-btn"
            :class="[{ active: activeTabId === tab.id }]"
            role="button"
            tabindex="0"
            @click="handleTabClick(tab)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            {{ tab.name }}
          </span>
        </div>
      </div>

      <!-- 内容区 -->
      <div class="section-body">
        <!-- 左侧文档卡片 -->
        <div class="content-left">
          <div v-if="docList.length" class="doc-card-list">
            <div
              v-for="(item, i) in docList"
              :key="item.id"
              class="doc-card"
              role="button"
              tabindex="0"
              @click="goToDetail(item.id)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="doc-cover">
                <img
                  v-if="item.cover || item.thumbnailPath"
                  :src="buildImgUrl(item.cover || item.thumbnailPath)"
                  :alt="item.title || item.fileName"
                />
                <div v-else class="doc-placeholder">
                  <NIcon size="28" aria-hidden="true"><DocumentIcon /></NIcon>
                </div>
                <div class="file-badge">
                  <FileTypeIcon :type="item.fileShowNames || item.fileType" />
                </div>
              </div>
              <div class="doc-info">
                <div class="doc-name">{{ item.title || item.fileName }}</div>
                <div class="doc-meta">
                  <div class="meta-rating">
                    <NRate :value="Number(item.score || 0) / 2" readonly size="small" />
                    <span class="rating-val">{{ formatRating(item.score) }}</span>
                  </div>
                  <div class="meta-download">
                    <span class="dl-icon">⬇</span>
                    <span>{{ formatNum(item.download as number) }}下载</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div v-else class="empty-state">
            <NEmpty description="暂无文档内容" />
          </div>
        </div>

        <!-- 右侧热门文档排行榜 -->
        <div class="content-right">
          <div class="rank-title">热门文档排行榜</div>
          <div
            v-for="(item, i) in rankingList"
            :key="item.id"
            class="rank-item"
            role="button"
            tabindex="0"
            @click="goToDetail(item.id)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <template v-if="i === 0">
              <!-- 第一名特殊布局 -->
              <div class="rank-first">
                <div class="rank-first-num">{{ i + 1 }}</div>
                <div class="rank-first-img">
                  <img v-if="item.cover" :src="buildImgUrl(item.cover)" :alt="item.title" />
                  <div class="rank-first-icon">
                    <FileTypeIcon :type="item.fileShowNames || item.fileType" />
                  </div>
                </div>
                <div class="rank-first-info">
                  <div class="rank-first-name">{{ item.title || item.fileName }}</div>
                  <div class="rank-first-stats">
                    <span>⭐ {{ formatRating(item.score) }}</span>
                    <span>⬇ {{ formatNum(item.download as number) }}</span>
                  </div>
                </div>
              </div>
            </template>
            <template v-else>
              <div class="rank-num" :class="`rank-${i >= 3 ? 'other' : i + 1}`">{{ i + 1 }}</div>
              <div class="rank-name">{{ item.title || item.fileName }}</div>
            </template>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.doc-ranking {
  margin-bottom: 20px;
}

.section-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

.section-header {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-bottom: 20px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 18px;
  font-weight: 600;
  color: #333;
  flex-shrink: 0;
}

.section-title .icon {
  font-size: 22px;
}

.tab-nav {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.tab-btn {
  padding: 6px 16px;
  background: var(--hover-bg-color);
  border-radius: 20px;
  font-size: 14px;
  color: #222;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.tab-btn.active {
  background: #667eea;
  color: #fff;
}

.tab-btn:hover:not(.active) {
  background: #e8e8ff;
  color: #667eea;
}

.section-body {
  display: flex;
  gap: 32px;
}

.content-left {
  flex: 1;
  min-width: 0;
}

.doc-card-list {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
}

.doc-card {
  width: calc(20% - 16px);
  cursor: pointer;
  transition: transform 0.2s;
}

.doc-card:hover {
  transform: translateY(-4px);
}

.doc-cover {
  position: relative;
  width: 100%;
  height: 160px;
  border-radius: 8px;
  overflow: hidden;
  background: #e6e6e6;
}

.doc-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.doc-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #999;
}

.file-badge {
  position: absolute;
  bottom: 0;
  right: 0;
  z-index: 1;
}

.doc-info {
  margin-top: 10px;
}

.doc-name {
  font-size: 13px;
  color: #444;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 6px;
}

.doc-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: #999;
}

.meta-rating {
  display: flex;
  align-items: center;
  gap: 4px;
}

.rating-val {
  color: #ff9800;
  font-size: 11px;
}

.meta-download {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
}

.dl-icon {
  font-size: 10px;
}

/* 右侧排行榜 */
.content-right {
  width: 280px;
  flex-shrink: 0;
  border-left: 1px solid #f0f0f0;
  padding-left: 24px;
}

.rank-title {
  font-size: 16px;
  font-weight: 500;
  color: #333;
  margin-bottom: 16px;
}

.rank-item {
  margin-bottom: 16px;
  cursor: pointer;
}

.rank-first {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  padding: 10px;
}

.rank-first-num {
  width: 22px;
  height: 22px;
  background: #ffd700;
  color: #fff;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
}

.rank-first-img {
  position: relative;
  width: 80px;
  height: 100px;
  border-radius: 6px;
  overflow: hidden;
  background: #e6e6e6;
  flex-shrink: 0;
}

.rank-first-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.rank-first-icon {
  position: absolute;
  bottom: 0;
  right: 0;
  z-index: 1;
}

.rank-first-info {
  flex: 1;
  min-width: 0;
}

.rank-first-name {
  font-size: 13px;
  color: #333;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 6px;
}

.rank-first-stats {
  display: flex;
  gap: 10px;
  font-size: 11px;
  color: #999;
}

.rank-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 22px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  flex-shrink: 0;
  margin-right: 10px;
  vertical-align: middle;
}

.rank-num.rank-1 {
  background: #ffd700;
}
.rank-num.rank-2 {
  background: #c0c0c0;
}
.rank-num.rank-other {
  background: #eee;
  color: #666;
}

.rank-name {
  display: inline;
  font-size: 13px;
  color: #444;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.rank-item:hover .rank-name {
  color: #667eea;
}

.empty-state {
  padding: 40px 0;
}
</style>

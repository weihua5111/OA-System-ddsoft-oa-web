<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NIcon } from 'naive-ui';
import {
  type LibraryFileItem,
  type LibraryUserInfo,
  fetchLibraryFileList,
  fetchLibraryUserInfo
} from '@/service/api/market';

interface FollowItem {
  id: string;
  name: string;
  desc: string;
  photo?: string;
}

const router = useRouter();
const API_BASE = '/api';

const userInfo = ref<LibraryUserInfo>({
  fansCount: 0,
  followCount: 0,
  browseCount: 0,
  user: { name: '', photo: '' }
});
const authorDocs = ref<LibraryFileItem[]>([]);
const followRecommend = ref<FollowItem[]>([]);
const showActions = ref(true);
const favoriteActive = ref(false);
const followActive = ref(false);
const favoriteBadge = ref('1');
const followBadge = ref('1');
const fileCount = ref(0);

const buildImgUrl = (path: string) => {
  if (!path) return '';
  return path.startsWith('http') ? path : `${API_BASE}${path}`;
};

const formatCount = (num?: number) => {
  if (!num) return '0';
  if (num >= 10000) return `${(num / 10000).toFixed(1)}w`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
  return num.toString();
};

const userLevel = ref(1);

const handleAction = (type: string) => {
  if (type === 'favorite') {
    favoriteActive.value = !favoriteActive.value;
    if (favoriteActive.value) favoriteBadge.value = '';
  } else if (type === 'follow') {
    followActive.value = !followActive.value;
    if (followActive.value) followBadge.value = '';
  }
};

const goToDetail = (id: string | number) => {
  router.push(`/market/library/detail/${id}`);
};

const formatRating = (score?: number | string) => {
  const num = typeof score === 'string' ? Number.parseFloat(score) : score;
  return ((num as number) || 0).toFixed(1);
};

const loadData = async () => {
  try {
    const [userRes, fileRes] = await Promise.all([fetchLibraryUserInfo(), fetchLibraryFileList({ pageSize: 2 })]);
    userInfo.value = userRes;
    authorDocs.value = fileRes.fileDatas || [];
    fileCount.value = fileRes.fileDatas?.length || 0;
  } catch (e) {
    console.error('loadData error', e);
  }
};

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="recommend">
    <!-- 优质作者推荐侧边栏（对应旧 recommend.vue） -->
    <div class="recommend-card">
      <div class="card-title">优质作者推荐</div>
      <!-- 作者信息 -->
      <div class="author-profile">
        <div class="author-avatar">
          <img v-if="userInfo.user?.photo" :src="buildImgUrl(userInfo.user.photo)" alt="avatar" />
          <div v-else class="avatar-placeholder">
            <NIcon size="20" aria-hidden="true"><PersonIcon /></NIcon>
          </div>
        </div>
        <div class="author-info">
          <div class="author-name">{{ userInfo.user?.name || '未登录' }}</div>
          <div class="author-company">
            {{ userInfo.user?.company?.name || '' }}
            <span v-if="userInfo.user?.postName">- {{ userInfo.user.postName }}</span>
          </div>
        </div>
      </div>

      <!-- 作者统计 -->
      <div class="author-stats">
        <div class="stat-item">
          <span class="stat-label">文档</span>
          <span class="stat-value">{{ fileCount }}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">粉丝</span>
          <span class="stat-value">{{ userInfo.fansCount || 0 }}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">等级</span>
          <span class="stat-value">{{ userLevel }}</span>
        </div>
      </div>

      <!-- 操作图标行 -->
      <div v-if="showActions" class="action-icons">
        <div
          class="icon-btn"
          role="button"
          tabindex="0"
          @click="handleAction('favorite')"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="action-icon" :class="[favoriteActive ? 'active' : '']">⭐</span>
          <span v-if="favoriteBadge" class="icon-badge">{{ favoriteBadge }}</span>
        </div>
        <div
          class="icon-btn"
          role="button"
          tabindex="0"
          @click="handleAction('follow')"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="action-icon" :class="[followActive ? 'active' : '']">👤</span>
          <span v-if="followBadge" class="icon-badge">{{ followBadge }}</span>
        </div>
        <div
          class="icon-btn"
          role="button"
          tabindex="0"
          @click="handleAction('browse')"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="action-icon">🏠</span>
        </div>
      </div>

      <!-- 作者文档列表 -->
      <div v-if="authorDocs.length" class="author-docs">
        <div
          v-for="doc in authorDocs"
          :key="doc.id"
          class="doc-item"
          role="button"
          tabindex="0"
          @click="goToDetail(doc.id)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <div class="doc-left">
            <div class="doc-title">{{ doc.title || doc.fileName }}</div>
            <div class="doc-meta">
              <span>⭐ {{ formatRating(doc.score) }}</span>
              <span>{{ formatCount(doc.readCount as number) }}阅读</span>
            </div>
          </div>
          <div class="doc-cover">
            <img v-if="doc.cover" :src="buildImgUrl(doc.cover)" :alt="doc.title" />
          </div>
        </div>
      </div>

      <!-- 关注推荐 -->
      <div v-if="followRecommend.length" class="follow-recommend">
        <div class="follow-title">你可能感兴趣</div>
        <div v-for="item in followRecommend" :key="item.id" class="follow-item">
          <div class="follow-avatar">
            <img v-if="item.photo" :src="buildImgUrl(item.photo)" alt="avatar" />
            <div v-else class="avatar-placeholder">
              <NIcon size="14" aria-hidden="true"><PersonIcon /></NIcon>
            </div>
          </div>
          <div class="follow-info">
            <div class="follow-name">{{ item.name }}</div>
            <div class="follow-desc">{{ item.desc }}</div>
          </div>
          <div class="follow-btn">关注</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.recommend {
  margin-bottom: 16px;
}

.recommend-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 18px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

.card-title {
  font-size: 15px;
  font-weight: 500;
  color: #222;
  padding-bottom: 14px;
  border-bottom: 2px solid #eee;
  margin-bottom: 14px;
}

.author-profile {
  display: flex;
  gap: 14px;
  margin-bottom: 16px;
}

.author-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  overflow: hidden;
  background: #e6e6e6;
  flex-shrink: 0;
}

.author-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #999;
}

.author-info {
  flex: 1;
  min-width: 0;
}

.author-name {
  font-size: 14px;
  font-weight: 500;
  color: #222;
  margin-bottom: 4px;
}

.author-company {
  font-size: 12px;
  color: #999;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.author-stats {
  display: flex;
  justify-content: space-between;
  padding: 14px 0;
  border-top: 1px solid #eee;
  border-bottom: 1px solid #eee;
  margin-bottom: 14px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  flex: 1;
}

.stat-label {
  font-size: 12px;
  color: #999;
}

.stat-value {
  font-size: 18px;
  font-weight: 700;
  color: #222;
}

.action-icons {
  display: flex;
  justify-content: space-around;
  margin-bottom: 16px;
  padding: 0 20px;
}

.icon-btn {
  position: relative;
  cursor: pointer;
}

.action-icon {
  font-size: 22px;
  transition: transform 0.2s;
  display: inline-block;
}

.action-icon.active {
  transform: scale(1.2);
}

.icon-badge {
  position: absolute;
  top: -4px;
  right: -6px;
  min-width: 14px;
  height: 14px;
  background: #fc372b;
  color: #fff;
  border-radius: 7px;
  font-size: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 3px;
}

.author-docs {
  border-top: 1px solid #eee;
  padding-top: 14px;
}

.doc-item {
  display: flex;
  gap: 10px;
  margin-bottom: 16px;
  cursor: pointer;
}

.doc-left {
  flex: 1;
  min-width: 0;
}

.doc-title {
  font-size: 13px;
  color: #666;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 6px;
}

.doc-meta {
  display: flex;
  gap: 10px;
  font-size: 11px;
  color: #999;
}

.doc-cover {
  width: 48px;
  height: 60px;
  border-radius: 4px;
  overflow: hidden;
  background: #e6e6e6;
  flex-shrink: 0;
}

.doc-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.follow-recommend {
  border-top: 1px solid #eee;
  padding-top: 14px;
}

.follow-title {
  font-size: 13px;
  color: #999;
  margin-bottom: 12px;
}

.follow-item {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.follow-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  overflow: hidden;
  background: #e6e6e6;
  flex-shrink: 0;
}

.follow-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.follow-info {
  flex: 1;
  min-width: 0;
}

.follow-name {
  font-size: 13px;
  font-weight: 500;
  color: #333;
  margin-bottom: 2px;
}

.follow-desc {
  font-size: 11px;
  color: #999;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.follow-btn {
  font-size: 12px;
  color: #667eea;
  border: 1px solid #667eea;
  border-radius: 8px;
  padding: 2px 10px;
  cursor: pointer;
  white-space: nowrap;
}
</style>

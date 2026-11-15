<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NCarousel,
  NDivider,
  NEmpty,
  NIcon,
  NList,
  NListItem,
  NRate,
  NTabPane,
  NTabs,
  NTag,
  NThing,
  NTimeline,
  NTimelineItem,
  useMessage
} from 'naive-ui';
import { fetchMarketAppDetail } from '@/service/api/market/hhy';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

const route = useRoute();
const router = useRouter();
const message = useMessage();

const appDetail = ref<any>({});
const screenshots = ref<string[]>([]);
const versionList = ref<any[]>([]);
const commentList = ref<any[]>([]);
const activeTab = ref('intro');

const loadDetail = async () => {
  const id = route.params.id as string;
  try {
    const res = await fetchMarketAppDetail(id);
    appDetail.value = res?.data || res || {};
    screenshots.value = appDetail.value.screenshots || [
      'https://picsum.photos/800/400?random=10',
      'https://picsum.photos/800/400?random=11',
      'https://picsum.photos/800/400?random=12'
    ];
    versionList.value = appDetail.value.versions || [];
    commentList.value = appDetail.value.comments || [];
  } catch (e) {
    appDetail.value = {};
  }
};

const handleInstall = () => {
  message.success('安装请求已提交，请在应用管理中查看进度');
};

const handleTrial = () => {
  message.info('试用已开通，请到我的应用中使用');
};

const handleCustomer = () => {
  message.info('正在连接客服，请稍候...');
};

const handleLikeComment = (comment: any) => {
  message.success('点赞成功');
};

const formatCount = (count?: number) => {
  if (!count) return '0';
  if (count >= 10000) return `${(count / 10000).toFixed(1)}w`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return String(count);
};

const formatRating = (rating?: number) => {
  return rating?.toFixed(1) || '0.0';
};

const handleImgError = (e: Event) => {
  const img = e.target as HTMLImageElement;
  img.src = 'https://placehold.co/80x80/e5e7eb/9ca3af?text=App';
};

onMounted(() => {
  loadDetail();
});
</script>

<template>
  <div class="app-detail-container">
    <!-- 顶部信息卡片 -->
    <NCard class="app-header-card" :bordered="false">
      <template #header>
        <div class="app-header">
          <div class="app-icon-wrap">
            <NAvatar :src="appDetail.appIcon" :size="80" round @error="handleImgError" />
            <NBadge
              v-if="appDetail.price && appDetail.price > 0"
              :value="`¥${appDetail.price}`"
              type="warning"
              class="price-badge"
            />
          </div>
          <div class="app-info">
            <h2 class="app-name">{{ appDetail.appName }}</h2>
            <div class="app-meta">
              <NTag v-if="appDetail.categoryName" size="small">{{ appDetail.categoryName }}</NTag>
              <span class="meta-item">
                <NIcon :component="StarOutline" aria-hidden="true" />
                {{ formatRating(appDetail.rating) }} 分
              </span>
              <span class="meta-item">
                <NIcon :component="DownloadOutline" aria-hidden="true" />
                {{ formatCount(appDetail.downloadCount) }} 次下载
              </span>
              <span class="meta-item">
                <NIcon :component="TimeOutline" aria-hidden="true" />
                {{ appDetail.createTime?.slice(0, 10) || '-' }}
              </span>
            </div>
            <div class="app-desc">{{ appDetail.appDesc || '暂无描述' }}</div>
          </div>
          <div class="app-actions">
            <NButton type="primary" size="large" :disabled="appDetail.installed" @click="handleInstall">
              <template #icon>
                <NIcon :component="CloudDownloadOutline" aria-hidden="true" />
              </template>
              {{ appDetail.installed ? '已安装' : '立即安装' }}
            </NButton>
            <NButton v-if="appDetail.trialDay" size="large" @click="handleTrial">
              试用 {{ appDetail.trialDay }} 天
            </NButton>
            <NButton size="large" @click="handleCustomer">
              <template #icon>
                <NIcon :component="ChatbubblesOutline" aria-hidden="true" />
              </template>
              在线客服
            </NButton>
          </div>
        </div>
      </template>
      <template #extra>
        <NButton text @click="$router.go(-1)">
          <NIcon :component="ArrowBackOutline" aria-hidden="true" />
          返回
        </NButton>
      </template>
    </NCard>

    <!-- 截图轮播 -->
    <NCard v-if="screenshots.length > 0" class="screenshot-card" :bordered="false">
      <NCarousel
        :interval="3000"
        autoplay
        :show-arrow="screenshots.length > 1"
        :show-dots="screenshots.length > 1"
        effect="card"
      >
        <div v-for="(img, index) in screenshots" :key="index" class="screenshot-item">
          <img :src="img" alt="" @error="handleImgError" />
        </div>
      </NCarousel>
    </NCard>

    <!-- 应用详情 -->
    <NCard class="app-content-card" :bordered="false">
      <NTabs v-model:value="activeTab" type="line">
        <NTabPane name="intro" tab="应用介绍">
          <div class="intro-content" v-html="sanitizeRichTextHtml(appDetail.appDescription)"></div>
        </NTabPane>
        <NTabPane name="version" tab="版本历史">
          <NTimeline v-if="versionList.length > 0">
            <NTimelineItem
              v-for="v in versionList"
              :key="v.id"
              :type="v.latest ? 'success' : 'default'"
              :title="`V${v.version}`"
              :content="v.changeLog"
              :time="v.createTime?.slice(0, 10)"
            />
          </NTimeline>
          <NEmpty v-else description="暂无版本记录" />
        </NTabPane>
        <NTabPane name="comment" tab="用户评价">
          <div class="comment-section">
            <div class="comment-stats">
              <div class="rating-overview">
                <div class="rating-score">{{ formatRating(appDetail.rating) }}</div>
                <NRate :value="appDetail.rating || 0" readonly />
                <div class="rating-count">{{ appDetail.commentCount || 0 }} 条评价</div>
              </div>
            </div>
            <NDivider />
            <NList v-if="commentList.length > 0" hoverable clickable>
              <NListItem v-for="c in commentList" :key="c.id">
                <!-- NComment 在 naive-ui 2.45 不存在，改用 NThing 还原头像+作者+内容+点赞的评论样式 -->
                <NThing :title="c.userName" :description="c.createTime?.slice(0, 16)">
                  <template #avatar>
                    <NAvatar :src="c.userPhoto" round />
                  </template>
                  <template #default>
                    <div>{{ c.content }}</div>
                  </template>
                  <template #action>
                    <span
                      key="like"
                      role="button"
                      tabindex="0"
                      @click.stop="handleLikeComment(c)"
                      @keydown.enter.prevent="$event.currentTarget?.click()"
                      @keydown.space.prevent="$event.currentTarget?.click()"
                    >
                      <NIcon :component="ThumbsUpOutline" aria-hidden="true" />
                      {{ c.likeCount || 0 }}
                    </span>
                  </template>
                </NThing>
              </NListItem>
            </NList>
            <NEmpty v-else description="暂无评价" />
          </div>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.app-detail-container {
  padding: 16px;
  max-width: 1200px;
  margin: 0 auto;
  min-height: calc(100vh - 120px);
}

.app-header-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.app-header {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}

.app-icon-wrap {
  position: relative;
  flex-shrink: 0;
}

.price-badge {
  position: absolute;
  bottom: -8px;
  right: -8px;
}

.app-info {
  flex: 1;
  min-width: 0;
}

.app-name {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 8px 0;
}

.app-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
  color: var(--text-2);
  font-size: 13px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.app-desc {
  font-size: 14px;
  color: var(--text-2);
  line-height: 1.6;
}

.app-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex-shrink: 0;
}

.screenshot-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.screenshot-item {
  height: 400px;
  border-radius: 12px;
  overflow: hidden;
  background: #000;
}

.screenshot-item img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.app-content-card {
  border-radius: 12px;
}

.intro-content {
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-1);
  padding: 8px 0;
}

.intro-content :deep(p) {
  margin-bottom: 12px;
}

.intro-content :deep(img) {
  max-width: 100%;
  border-radius: 8px;
}

.comment-section {
  padding: 8px 0;
}

.comment-stats {
  display: flex;
  gap: 40px;
  align-items: center;
}

.rating-overview {
  display: flex;
  align-items: center;
  gap: 12px;
}

.rating-score {
  font-size: 36px;
  font-weight: 700;
  color: #f59e0b;
}

.rating-count {
  font-size: 13px;
  color: var(--text-3);
}
</style>

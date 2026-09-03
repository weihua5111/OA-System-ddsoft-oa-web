<script setup lang="ts">
/**
 * 服务评价组件 - ServiceReviews.vue
 * @author chenweihua
 */
import { ref, computed, onMounted } from 'vue';
import {
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NImageGroup,
  NInput,
  NPagination,
  NRate,
  NSpace,
  NSpin,
  NTag,
  NText
} from 'naive-ui';
import type { PaginationProps } from 'naive-ui';
import {
  fetchServiceReviews,
  submitServiceReview
} from '@/service/api/modules/service';
import { getLocale } from '@/utils/format';
import type { ServiceReviewDTO } from '../types';

defineOptions({
  name: 'ServiceReviews'
});

interface Props {
  serviceId?: string | number;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  reviewSubmit: [];
}>();

const loading = ref(false);
const submitting = ref(false);
const reviewList = ref<ServiceReviewDTO[]>([]);
const total = ref(0);
const ratingFilter = ref<number | undefined>(undefined);
const hasReviewed = ref(false);

const pagination = ref<PaginationProps>({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  onUpdatePage: (page: number) => {
    pagination.value.page = page;
    loadReviews();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.value.pageSize = pageSize;
    pagination.value.page = 1;
    loadReviews();
  }
});

// 新评价表单
const newReview = ref({
  rating: 5,
  content: '',
  images: [] as string[]
});

const ratingStats = computed(() => {
  const stats = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  reviewList.value.forEach((review) => {
    if (review.rating && review.rating >= 1 && review.rating <= 5) {
      stats[review.rating as keyof typeof stats]++;
    }
  });
  return stats;
});

const averageRating = computed(() => {
  if (reviewList.value.length === 0) return 0;
  const sum = reviewList.value.reduce((acc, review) => acc + (review.rating || 0), 0);
  return Math.round((sum / reviewList.value.length) * 10) / 10;
});

async function loadReviews() {
  if (!props.serviceId) return;
  loading.value = true;
  try {
    const res = await fetchServiceReviews({
      serviceId: props.serviceId,
      pageNo: pagination.value.page,
      pageSize: pagination.value.pageSize,
      rating: ratingFilter.value
    });
    if (res.data) {
      reviewList.value = res.data.rows || [];
      total.value = res.data.total || 0;
    }
  } catch (error) {
    console.error('Failed to load reviews', error);
  } finally {
    loading.value = false;
  }
}

async function handleSubmitReview() {
  if (!newReview.value.content.trim()) {
    return;
  }
  submitting.value = true;
  try {
    await submitServiceReview({
      serviceId: props.serviceId!,
      rating: newReview.value.rating,
      content: newReview.value.content,
      images: newReview.value.images
    });
    hasReviewed.value = true;
    newReview.value = { rating: 5, content: '', images: [] };
    loadReviews();
    emit('reviewSubmit');
  } catch (error) {
    console.error('Failed to submit review', error);
  } finally {
    submitting.value = false;
  }
}

function handleFilterByRating(rating: number | undefined) {
  ratingFilter.value = rating;
  pagination.value.page = 1;
  loadReviews();
}

function formatDate(dateStr?: string) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString(getLocale(), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

onMounted(() => {
  loadReviews();
});
</script>

<template>
  <div class="service-reviews">
    <!-- 评价概览 -->
    <NCard :bordered="false" class="review-overview">
      <NGrid :cols="4" :x-gap="24" :y-gap="16">
        <NGi>
          <div class="overview-score">
            <div class="score-number">{{ averageRating }}</div>
            <NRate :value="averageRating" readonly />
            <div class="score-label">综合评分</div>
          </div>
        </NGi>
        <NGi :span="3">
          <div class="rating-breakdown">
            <div class="rating-bar">
              <NText>5星</NText>
              <div class="bar-track">
                <div
                  class="bar-fill"
                  :style="{ width: `${total > 0 ? (ratingStats[5] / total) * 100 : 0}%` }"
                ></div>
              </div>
              <NText>{{ ratingStats[5] }}</NText>
            </div>
            <div class="rating-bar">
              <NText>4星</NText>
              <div class="bar-track">
                <div
                  class="bar-fill"
                  :style="{ width: `${total > 0 ? (ratingStats[4] / total) * 100 : 0}%` }"
                ></div>
              </div>
              <NText>{{ ratingStats[4] }}</NText>
            </div>
            <div class="rating-bar">
              <NText>3星</NText>
              <div class="bar-track">
                <div
                  class="bar-fill"
                  :style="{ width: `${total > 0 ? (ratingStats[3] / total) * 100 : 0}%` }"
                ></div>
              </div>
              <NText>{{ ratingStats[3] }}</NText>
            </div>
            <div class="rating-bar">
              <NText>2星</NText>
              <div class="bar-track">
                <div
                  class="bar-fill"
                  :style="{ width: `${total > 0 ? (ratingStats[2] / total) * 100 : 0}%` }"
                ></div>
              </div>
              <NText>{{ ratingStats[2] }}</NText>
            </div>
            <div class="rating-bar">
              <NText>1星</NText>
              <div class="bar-track">
                <div
                  class="bar-fill"
                  :style="{ width: `${total > 0 ? (ratingStats[1] / total) * 100 : 0}%` }"
                ></div>
              </div>
              <NText>{{ ratingStats[1] }}</NText>
            </div>
          </div>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 筛选区域 -->
    <div class="review-filters">
      <NSpace>
        <NTag
          :type="ratingFilter === undefined ? 'primary' : 'default'"
          clickable
          @click="handleFilterByRating(undefined)"
        >
          全部 ({{ total }})
        </NTag>
        <NTag
          v-for="rating in [5, 4, 3, 2, 1]"
          :key="rating"
          :type="ratingFilter === rating ? 'primary' : 'default'"
          clickable
          @click="handleFilterByRating(rating)"
        >
          {{ rating }}星 ({{ ratingStats[rating as keyof typeof ratingStats] }})
        </NTag>
      </NSpace>
    </div>

    <!-- 评价列表 -->
    <div class="review-list">
      <NSpin :show="loading">
        <template v-if="reviewList.length > 0">
          <div v-for="review in reviewList" :key="review.id" class="review-item">
            <div class="review-header">
              <div class="user-info">
                <NAvatar
                  :size="40"
                  :src="review.userAvatar"
                  round
                />
                <div class="user-detail">
                  <div class="user-name">{{ review.userName || '匿名用户' }}</div>
                  <NRate :value="review.rating || 5" readonly size="small" />
                </div>
              </div>
              <div class="review-time">{{ formatDate(review.createTime) }}</div>
            </div>

            <div class="review-content">
              <NText>{{ review.content }}</NText>
            </div>

            <NImageGroup v-if="review.images && review.images.length > 0" class="review-images">
              <NSpace>
                <NImage
                  v-for="(img, imgIndex) in review.images"
                  :key="imgIndex"
                  :src="img"
                  :width="80"
                  :height="80"
                  object-fit="cover"
                  style="border-radius: 4px"
                />
              </NSpace>
            </NImageGroup>

            <div v-if="review.reply" class="review-reply">
              <div class="reply-label">商家回复：</div>
              <NText depth="3">{{ review.reply }}</NText>
              <div class="reply-time">{{ formatDate(review.replyTime) }}</div>
            </div>
          </div>
        </template>
        <NEmpty v-else description="暂无评价" />
      </NSpin>
    </div>

    <!-- 分页 -->
    <div v-if="total > 0" class="review-pagination">
      <NPagination
        v-model:page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :page-sizes="[10, 20, 50]"
        :item-count="total"
        show-size-picker
        @update:page="(page: number) => { pagination.page = page; loadReviews(); }"
        @update:page-size="(pageSize: number) => { pagination.pageSize = pageSize; loadReviews(); }"
      />
    </div>

    <!-- 撰写评价 -->
    <NCard v-if="!hasReviewed" :bordered="false" class="write-review">
      <template #header>
        <NText strong>撰写评价</NText>
      </template>
      <div class="write-form">
        <div class="form-item">
          <NText>服务评分：</NText>
          <NRate v-model:value="newReview.rating" />
        </div>
        <div class="form-item">
          <NInput
            v-model:value="newReview.content"
            type="textarea"
            placeholder="请分享您的使用体验..."
            :rows="4"
            :maxlength="500"
            show-count
          />
        </div>
        <div class="form-actions">
          <NButton
            type="primary"
            :loading="submitting"
            :disabled="!newReview.content.trim()"
            @click="handleSubmitReview"
          >
            提交评价
          </NButton>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.service-reviews {
  padding: 16px 0;
}

.review-overview {
  margin-bottom: 16px;
  border-radius: 12px;

  .overview-score {
    text-align: center;
    padding: 16px;

    .score-number {
      font-size: 48px;
      font-weight: 700;
      color: #f5a623;
      line-height: 1.2;
    }

    .score-label {
      margin-top: 8px;
      color: #666;
      font-size: 14px;
    }
  }

  .rating-breakdown {
    padding: 16px;

    .rating-bar {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 8px;

      &:last-child {
        margin-bottom: 0;
      }

      > span:first-child {
        width: 40px;
        color: #666;
        font-size: 14px;
      }

      > span:last-child {
        width: 40px;
        text-align: right;
        color: #999;
        font-size: 14px;
      }
    }

    .bar-track {
      flex: 1;
      height: 8px;
      background: #f0f0f0;
      border-radius: 4px;
      overflow: hidden;
    }

    .bar-fill {
      height: 100%;
      background: linear-gradient(90deg, #f5a623, #ffcc00);
      border-radius: 4px;
      transition: width 0.3s ease;
    }
  }
}

.review-filters {
  margin-bottom: 16px;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.review-list {
  min-height: 200px;
}

.review-item {
  padding: 20px 0;
  border-bottom: 1px solid #f0f0f0;

  &:last-child {
    border-bottom: none;
  }
}

.review-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12px;

  .user-info {
    display: flex;
    gap: 12px;

    .user-detail {
      .user-name {
        font-weight: 500;
        margin-bottom: 4px;
      }
    }
  }

  .review-time {
    color: #999;
    font-size: 12px;
  }
}

.review-content {
  margin-bottom: 12px;
  line-height: 1.6;
}

.review-images {
  margin-bottom: 12px;
}

.review-reply {
  background: var(--hover-bg-color);
  padding: 12px 16px;
  border-radius: 8px;
  margin-top: 12px;

  .reply-label {
    color: #1890ff;
    font-weight: 500;
    margin-bottom: 4px;
  }

  .reply-time {
    margin-top: 8px;
    color: #999;
    font-size: 12px;
  }
}

.review-pagination {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.write-review {
  margin-top: 24px;
  border-radius: 12px;

  .write-form {
    .form-item {
      margin-bottom: 16px;

      &:last-child {
        margin-bottom: 0;
      }
    }

    .form-actions {
      display: flex;
      justify-content: flex-end;
    }
  }
}
</style>

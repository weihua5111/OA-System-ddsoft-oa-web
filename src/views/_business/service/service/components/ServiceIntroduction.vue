<script setup lang="ts">
/**
 * 服务介绍组件 - ServiceIntroduction.vue
 * @author chenweihua
 */
import { computed } from 'vue';
import {
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NImageGroup,
  NSpace,
  NStatistic,
  NTag,
  NText
} from 'naive-ui';
import type { ServiceBaseInfo } from '../types';

const props = withDefaults(defineProps<Props>(), {
  serviceInfo: () => ({})
});

const emit = defineEmits<{
  apply: [];
}>();

defineOptions({
  name: 'ServiceIntroduction'
});

interface Props {
  serviceInfo?: ServiceBaseInfo;
}

// 计算属性 - 替换模板中的toFixed方法调用
const serviceRatingDisplay = computed(() => props.serviceInfo.rating?.toFixed(1) || '0.0');

function formatPrice(price?: number) {
  if (price === undefined || price === null) return '面议';
  return `¥${price.toFixed(2)}`;
}

function getStatusTagType(status?: number) {
  const statusMap: Record<number, 'success' | 'warning' | 'error' | 'info'> = {
    0: 'warning',
    1: 'success',
    2: 'error',
    3: 'info'
  };
  return statusMap[status ?? 1] || 'success';
}

function getStatusLabel(status?: number) {
  const statusMap: Record<number, string> = {
    0: '未启用',
    1: '正常',
    2: '已下架',
    3: '草稿'
  };
  return statusMap[status ?? 1] || '正常';
}
</script>

<template>
  <div class="service-introduction">
    <!-- 服务基本信息卡片 -->
    <NCard :bordered="false" class="info-card">
      <NGrid :cols="3" :x-gap="24" :y-gap="16">
        <!-- 封面图片 -->
        <NGi>
          <div class="cover-section">
            <NImageGroup v-if="serviceInfo.images && serviceInfo.images.length > 0">
              <NSpace vertical>
                <NImage
                  :src="serviceInfo.images[0]"
                  :width="280"
                  :height="200"
                  object-fit="cover"
                  style="border-radius: 8px"
                  preview
                />
                <NSpace v-if="serviceInfo.images.length > 1">
                  <NImage
                    v-for="(img, index) in serviceInfo.images.slice(1, 5)"
                    :key="index"
                    :src="img"
                    :width="64"
                    :height="64"
                    object-fit="cover"
                    style="border-radius: 4px; cursor: pointer"
                    preview
                  />
                  <NImage
                    v-if="serviceInfo.images.length > 5"
                    :width="64"
                    :height="64"
                    style="
                      border-radius: 4px;
                      background: var(--hover-bg-color);
                      display: flex;
                      align-items: center;
                      justify-content: center;
                    "
                  >
                    <template #placeholder>
                      <NText>+{{ serviceInfo.images.length - 4 }}</NText>
                    </template>
                  </NImage>
                </NSpace>
              </NSpace>
            </NImageGroup>
            <div v-else class="cover-placeholder">
              <NIcon :size="64" depth="4" aria-hidden="true">
                <icon-material-symbols-image-outline />
              </NIcon>
              <NText depth="3">暂无封面</NText>
            </div>
          </div>
        </NGi>

        <!-- 服务信息 -->
        <NGi :span="2">
          <div class="info-section">
            <div class="info-header">
              <div class="service-name">
                <NText strong style="font-size: 24px">{{ serviceInfo.name || '服务名称' }}</NText>
                <NTag :type="getStatusTagType(serviceInfo.status)" size="small">
                  {{ getStatusLabel(serviceInfo.status) }}
                </NTag>
              </div>
              <div v-if="serviceInfo.tags && serviceInfo.tags.length > 0" class="service-tags">
                <NTag v-for="(tag, index) in serviceInfo.tags" :key="index" size="small" round>
                  {{ tag }}
                </NTag>
              </div>
            </div>

            <NDivider />

            <div class="info-stats">
              <NSpace :size="32">
                <NStatistic label="综合评分">
                  <template #default>
                    <span class="stat-rating">{{ serviceRatingDisplay }}</span>
                    <span class="stat-unit">/ 5.0</span>
                  </template>
                </NStatistic>
                <NStatistic label="评价数" :value="serviceInfo.reviewCount || 0" />
                <NStatistic label="浏览量" :value="serviceInfo.viewCount || 0" />
                <NStatistic label="收藏数" :value="serviceInfo.favoriteCount || 0" />
              </NSpace>
            </div>

            <NDivider />

            <div class="info-details">
              <NDescriptions :column="2" label-placement="top">
                <NDescriptionsItem label="服务分类">
                  {{ serviceInfo.categoryName || '-' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="服务价格">
                  <span class="price-text">{{ formatPrice(serviceInfo.price) }}</span>
                  <NText depth="3" style="margin-left: 8px; font-size: 12px">
                    {{ serviceInfo.priceUnit || '/次' }}
                  </NText>
                </NDescriptionsItem>
                <NDescriptionsItem label="服务时间">
                  {{ serviceInfo.serviceHours || '-' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="服务提供方">
                  {{ serviceInfo.provider || '-' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="联系人">
                  {{ serviceInfo.contactPerson || '-' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="联系电话">
                  <NText v-if="serviceInfo.contactPhone" style="color: #1890ff">
                    {{ serviceInfo.contactPhone }}
                  </NText>
                  <NText v-else depth="3">-</NText>
                </NDescriptionsItem>
              </NDescriptions>
            </div>

            <div class="info-actions">
              <NSpace>
                <NButton type="primary" size="large" @click="emit('apply')">
                  <template #icon>
                    <NIcon aria-hidden="true"><icon-material-symbols-check /></NIcon>
                  </template>
                  立即申请
                </NButton>
              </NSpace>
            </div>
          </div>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 服务详情描述 -->
    <NCard :bordered="false" class="description-card" title="服务介绍">
      <div class="description-content">
        <NText v-if="serviceInfo.description">{{ serviceInfo.description }}</NText>
        <NText v-else depth="3">暂无服务介绍</NText>
      </div>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.service-introduction {
  padding: 16px 0;
}

.info-card {
  margin-bottom: 16px;
  border-radius: 12px;
}

.cover-section {
  .cover-placeholder {
    width: 280px;
    height: 200px;
    background: var(--hover-bg-color);
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }
}

.info-section {
  .info-header {
    margin-bottom: 16px;

    .service-name {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 8px;
    }

    .service-tags {
      margin-top: 8px;
    }
  }

  .info-stats {
    .stat-rating {
      font-size: 24px;
      font-weight: 700;
      color: #f5a623;
    }

    .stat-unit {
      font-size: 14px;
      color: var(--text-3);
    }
  }

  .info-details {
    .price-text {
      font-size: 24px;
      font-weight: 700;
      color: #ff4d4f;
    }
  }

  .info-actions {
    margin-top: 24px;
  }
}

.description-card {
  border-radius: 12px;

  .description-content {
    line-height: 1.8;
    color: var(--text-1);
    font-size: 14px;
    white-space: pre-wrap;
  }
}
</style>

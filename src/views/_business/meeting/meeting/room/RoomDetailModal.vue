<script setup lang="ts">
/**
 * 会议室详情弹窗
 *
 * 展示会议室的详细信息，包括图片轮播
 */
import { computed } from 'vue';
import { NModal, NCard, NDescriptions, NDescriptionsItem, NCarousel, NImage } from 'naive-ui';

import type { MeetingRoom } from '../types';

const props = defineProps<{
  visible: boolean;
  roomData?: MeetingRoom | null;
}>();

const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
}>();

/** 会议室类型映射 */
const typeValMap: Record<string, string> = {
  '1': '小型会议室',
  '2': '中型会议室',
  '3': '大型会议室',
  '4': '多媒体会议室'
};

/** 星期映射 */
const weekDayMap = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

/** 格式化开放日 */
const openDaysText = computed(() => {
  if (!props.roomData?.openDays) return '-';
  const days = props.roomData.openDays.split(',');
  return days
    .map(d => {
      const dayNum = parseInt(d);
      return weekDayMap[dayNum] || d;
    })
    .join('、');
});

/** 格式化可用时间段 */
const openTimeText = computed(() => {
  if (!props.roomData?.beginOpenTime || !props.roomData?.endOpenTime) return '-';
  return `${props.roomData.beginOpenTime} - ${props.roomData.endOpenTime}`;
});

/** 获取会议室类型名称 */
const typeName = computed(() => {
  if (!props.roomData?.type) return '-';
  return typeValMap[props.roomData.type] || props.roomData.typeVal || '-';
});

/** 图片列表 */
const picList = computed(() => {
  if (!props.roomData?.picList || props.roomData.picList.length === 0) {
    return [];
  }
  return props.roomData.picList.map(pic => ({
    id: pic.id,
    url: '/api' + pic.filePath
  }));
});

function handleClose() {
  emit('update:visible', false);
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="会议室详情"
    style="width: 800px;"
    @close="handleClose"
  >
    <div class="room-detail-content" v-if="roomData">
      <div class="detail-grid">
        <!-- 左侧信息 -->
        <div class="info-section">
          <NDescriptions label-placement="left" column="1" size="small">
            <NDescriptionsItem label="会议室名称">
              <span class="highlight">{{ roomData.name }}</span>
            </NDescriptionsItem>
            <NDescriptionsItem label="归属公司">
              {{ roomData.company?.name || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="会议室地点">
              {{ roomData.address || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="会议室类型">
              {{ typeName }}
            </NDescriptionsItem>
            <NDescriptionsItem label="会议室容量">
              {{ roomData.capacity || 0 }} 人
            </NDescriptionsItem>
            <NDescriptionsItem label="会议室设备">
              {{ roomData.device || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="开放日">
              {{ openDaysText }}
            </NDescriptionsItem>
            <NDescriptionsItem label="可用时间段">
              {{ openTimeText }}
            </NDescriptionsItem>
            <NDescriptionsItem label="会议室说明">
              {{ roomData.memo || '-' }}
            </NDescriptionsItem>
          </NDescriptions>
        </div>

        <!-- 右侧图片轮播 -->
        <div class="image-section" v-if="picList.length > 0">
          <NCarousel autoplay :dots="picList.length > 1 ? 'outside' : false">
            <div v-for="pic in picList" :key="pic.id" class="carousel-item">
              <NImage
                :src="pic.url"
                object-fit="cover"
                alt="会议室图片"
                style="width: 100%; height: 280px; border-radius: 8px;"
              />
            </div>
          </NCarousel>
        </div>
        <div class="image-section empty" v-else>
          <div class="empty-placeholder">
            <span>暂无会议室图片</span>
          </div>
        </div>
      </div>
    </div>
  </NModal>
</template>

<style scoped lang="scss">
.room-detail-content {
  padding: 8px 0;
}

.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;

  @media (max-width: 600px) {
    grid-template-columns: 1fr;
  }
}

.info-section {
  .highlight {
    font-size: 16px;
    font-weight: 600;
    color: #0376f6;
  }
}

.image-section {
  border-radius: 8px;
  overflow: hidden;

  &.empty {
    height: 280px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--hover-bg-color);
    border-radius: 8px;

    .empty-placeholder {
      color: #999;
      font-size: 14px;
    }
  }
}

.carousel-item {
  width: 100%;
  height: 280px;
}
</style>

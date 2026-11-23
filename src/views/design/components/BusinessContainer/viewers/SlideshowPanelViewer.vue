<script setup lang="ts">
import { computed, ref } from 'vue';
import type { CarouselInstance } from 'element-plus';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true }),
    title: '工作小组轮播',
    autoplay: true,
    interval: 5000
  }
);

const carouselRef = ref<CarouselInstance>();
const currentSlide = ref(0);

interface Member {
  id: number;
  name: string;
  role: string;
  avatar: string;
}

interface Slide {
  id: number;
  groupName: string;
  memberCount: number;
  members: Member[];
  activity: number;
}

const slides = ref<Slide[]>([
  {
    id: 1,
    groupName: '前端开发组',
    memberCount: 5,
    members: [
      {
        id: 1,
        name: '张明',
        role: '组长',
        avatar:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23667eea"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">张</text></svg>'
      },
      {
        id: 2,
        name: '李华',
        role: '工程师',
        avatar:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23764ba2"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">李</text></svg>'
      },
      {
        id: 3,
        name: '王芳',
        role: '工程师',
        avatar:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23f56c6c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">王</text></svg>'
      },
      {
        id: 4,
        name: '刘强',
        role: '工程师',
        avatar:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2367c23c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">刘</text></svg>'
      }
    ],
    activity: 92
  },
  {
    id: 2,
    groupName: '后端研发组',
    memberCount: 6,
    members: [
      {
        id: 5,
        name: '陈静',
        role: '组长',
        avatar:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23e6a23c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">陈</text></svg>'
      },
      {
        id: 6,
        name: '赵伟',
        role: '架构师',
        avatar:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2309c3fc"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">赵</text></svg>'
      },
      {
        id: 7,
        name: '周敏',
        role: '工程师',
        avatar:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23909eff"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">周</text></svg>'
      },
      {
        id: 8,
        name: '吴涛',
        role: '工程师',
        avatar:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23f56c6c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">吴</text></svg>'
      }
    ],
    activity: 88
  },
  {
    id: 3,
    groupName: '产品设计组',
    memberCount: 4,
    members: [
      {
        id: 9,
        name: '孙丽',
        role: '组长',
        avatar:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23667eea"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">孙</text></svg>'
      },
      {
        id: 10,
        name: '郑刚',
        role: '设计师',
        avatar:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23764ba2"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">郑</text></svg>'
      },
      {
        id: 11,
        name: '钱伟',
        role: '设计师',
        avatar:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2367c23c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">钱</text></svg>'
      },
      {
        id: 12,
        name: '冯敏',
        role: '产品经理',
        avatar:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23e6a23c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">冯</text></svg>'
      }
    ],
    activity: 85
  }
]);

const totalSlides = computed(() => slides.value.length);

const handleChange = (index: number) => {
  currentSlide.value = index;
};

const prevSlide = () => {
  carouselRef.value?.prev();
};

const nextSlide = () => {
  carouselRef.value?.next();
};

const goToSlide = (index: number) => {
  carouselRef.value?.setActiveItem(index);
};
</script>

<template>
  <div class="slideshow-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || title }}</span>
      <div class="slide-indicator">
        <span>{{ currentSlide + 1 }}</span>
        <span class="separator">/</span>
        <span>{{ totalSlides }}</span>
      </div>
    </div>
    <div class="panel-content">
      <ElCarousel
        ref="carouselRef"
        :interval="interval"
        :autoplay="autoplay"
        indicator-position="outside"
        arrow="hover"
        height="200px"
        class="team-carousel"
        @change="handleChange"
      >
        <ElCarouselItem v-for="(slide, index) in slides" :key="slide.id">
          <div class="slide-content">
            <div class="slide-header">
              <span class="group-name">{{ slide.groupName }}</span>
              <span class="member-count">{{ slide.memberCount }}人</span>
            </div>
            <div class="members-grid">
              <div v-for="member in slide.members" :key="member.id" class="member-card">
                <img :src="member.avatar" :alt="member.name" class="member-avatar" />
                <div class="member-info">
                  <div class="member-name">{{ member.name }}</div>
                  <div class="member-role">{{ member.role }}</div>
                </div>
              </div>
            </div>
            <div class="slide-footer">
              <div class="activity-info">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                <span>本周活跃度: {{ slide.activity }}%</span>
              </div>
              <ElButton type="primary" size="small" text>查看详情</ElButton>
            </div>
          </div>
        </ElCarouselItem>
      </ElCarousel>

      <div class="slide-nav">
        <ElButton circle :disabled="currentSlide === 0" @click="prevSlide">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </ElButton>
        <div class="slide-dots">
          <span
            v-for="(_, index) in slides"
            :key="index"
            class="dot"
            :class="{ active: index === currentSlide }"
            role="button"
            tabindex="0"
            @click="goToSlide(index)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          ></span>
        </div>
        <ElButton circle :disabled="currentSlide === totalSlides - 1" @click="nextSlide">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </ElButton>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.slideshow-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));

  .title {
    font-size: 16px;
    font-weight: 600;
    color: var(--text-1, rgb(26, 26, 26));
  }
}

.slide-indicator {
  font-size: 13px;
  color: #999;

  .separator {
    margin: 0 4px;
  }
}

.panel-content {
  padding: 16px;
}

.team-carousel {
  :deep(.el-carousel__item) {
    border-radius: 12px;
  }
}

.slide-content {
  height: 100%;
  padding: 20px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
}

.slide-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.group-name {
  font-size: 18px;
  font-weight: 600;
  color: #fff;
}

.member-count {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.8);
  background: rgba(255, 255, 255, 0.2);
  padding: 4px 10px;
  border-radius: 12px;
}

.members-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}

.member-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 10px;
  transition: transform 0.2s;

  &:hover {
    transform: translateY(-2px);
  }
}

.member-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
}

.member-info {
  text-align: center;
}

.member-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}

.member-role {
  font-size: 11px;
  color: #999;
}

.slide-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.activity-info {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.9);
}

.slide-nav {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 16px;
  margin-top: 16px;
}

.slide-dots {
  display: flex;
  gap: 8px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #d9d9d9;
  cursor: pointer;
  transition: all 0.2s;

  &.active {
    width: 24px;
    border-radius: 4px;
    background: #667eea;
  }

  &:hover {
    background: #667eea;
  }
}
</style>

<script setup lang="ts">
/**
 * 幻灯片面板组件
 * 展示轮播内容
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NCarousel, NIcon, NImage } from 'naive-ui';
import { ChevronBackOutline, ChevronForwardOutline } from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

// 状态
const loading = ref(false);
const carouselRef = ref();

// 轮播数据
const slides = ref([
  {
    id: '1',
    title: '企业岗位知识技能提升培训',
    description: '企业相关岗位知识与时俱进实时更新补充，为企业人才提供知识粮食',
    image: '/image/slide1.jpg',
    link: ''
  },
  {
    id: '2',
    title: '你的分享会丰富他人的人生',
    description: '您可以分享您在日常生活中、工作中的一些小经验，以提高大家的生活质量和工作效率',
    image: '/image/slide2.jpg',
    link: ''
  },
  {
    id: '3',
    title: '知识管理平台上线',
    description: '全新的知识管理平台，帮助企业更好地管理和分享知识',
    image: '/image/slide3.jpg',
    link: ''
  }
]);

// 每页显示数量
const pageSize = ref(3);

// 计算分页
const pages = computed(() => {
  const result: (typeof slides.value)[] = [];
  for (let i = 0; i < slides.value.length; i += pageSize.value) {
    result.push(slides.value.slice(i, i + pageSize.value));
  }
  return result;
});

const currentPage = ref(0);

// 方法
function prev() {
  if (carouselRef.value) {
    carouselRef.value.prev();
    currentPage.value = Math.max(0, currentPage.value - 1);
  }
}

function next() {
  if (carouselRef.value) {
    carouselRef.value.next();
    currentPage.value = Math.min(pages.value.length - 1, currentPage.value + 1);
  }
}

function goToSlide(slide: any) {
  if (slide.link) {
    window.open(slide.link, '_blank');
  }
}

function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    emit('refresh');
  }, 500);
}

onMounted(() => {
  if (props.config?.slides) {
    slides.value = props.config.slides;
  }
  if (props.config?.pageSize) {
    pageSize.value = props.config.pageSize;
  }
});
</script>

<template>
  <PanelContainer title="工作小组" icon="i-carbon-group-presentation" :loading="loading" @refresh="handleRefresh">
    <div class="slideshow-panel">
      <NCarousel
        ref="carouselRef"
        :loop="true"
        :autoplay="true"
        :interval="5000"
        :arrow="true"
        dot-type="line"
        dots-placement="inside"
        :show-arrow="true"
        @update:current="currentPage = $event"
      >
        <div v-for="(page, pageIndex) in pages" :key="pageIndex" class="slide-page">
          <div
            v-for="slide in page"
            :key="slide.id"
            class="slide-item"
            role="button"
            tabindex="0"
            @click="goToSlide(slide)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="slide-image">
              <NImage v-if="slide.image" :src="slide.image" :alt="slide.title" object-fit="cover" preview-disabled />
              <div v-else class="slide-placeholder">
                <NIcon :size="48" :depth="3" aria-hidden="true">
                  <span class="i-carbon-image" />
                </NIcon>
              </div>
            </div>
            <div class="slide-content">
              <div class="slide-title">{{ slide.title }}</div>
              <div class="slide-description">{{ slide.description }}</div>
            </div>
          </div>
        </div>
      </NCarousel>

      <!-- 自定义箭头 -->
      <div class="custom-arrows">
        <NButton text circle size="small" :disabled="currentPage === 0" @click="prev">
          <template #icon>
            <NIcon :component="ChevronBackOutline" :size="18" aria-hidden="true" />
          </template>
        </NButton>
        <span class="page-indicator">{{ currentPage + 1 }} / {{ pages.length }}</span>
        <NButton text circle size="small" :disabled="currentPage === pages.length - 1" @click="next">
          <template #icon>
            <NIcon :component="ChevronForwardOutline" :size="18" aria-hidden="true" />
          </template>
        </NButton>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.slideshow-panel {
  position: relative;
  padding-bottom: 40px;
}

.slideshow-panel :deep(.n-carousel) {
  border-radius: 8px;
  overflow: hidden;
}

.slide-page {
  display: flex;
  gap: 16px;
  padding: 0 20px;
}

.slide-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: var(--hover-bg-color);
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.slide-item:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.slide-image {
  width: 100%;
  height: 150px;
  overflow: hidden;
  background: var(--fill-3);
}

.slide-image :deep(.n-image) {
  width: 100%;
  height: 100%;
}

.slide-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
}

.slide-content {
  padding: 16px;
}

.slide-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 8px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.slide-description {
  font-size: 12px;
  color: #878f9e;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.custom-arrows {
  position: absolute;
  bottom: 10px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-indicator {
  font-size: 12px;
  color: var(--text-3);
  min-width: 40px;
  text-align: center;
}
</style>

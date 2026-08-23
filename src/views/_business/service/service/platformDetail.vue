<script setup lang="ts">
/**
 * 工作专题(平台)详情页面 - PlatformDetail.vue
 * @author chenweihua
 */
import { ref, onMounted, computed } from 'vue';
import { useRoute } from 'vue-router';
import {
  NButton,
  NCard,
  NEmpty,
  NGrid,
  NGi,
  NSpace
} from 'naive-ui';
import {
  fetchWorkDetail,
  fetchWorkSpecialById
} from '@/service/api/modules/service';
import TopHeader from './components/TopHeader.vue';
import LeftNav from './components/LeftNav.vue';
import CarouselBanner from './components/CarouselBanner.vue';
import type {
  WorkSpecialDTO,
  HeadSettingItem,
  TabSettingItem,
  RightSettingItem
} from './types';

defineOptions({
  name: 'PlatformDetail'
});

interface Props {
  id?: string | number;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  close: [];
}>();

const route = useRoute();
const loading = ref(false);
const detailData = ref<WorkSpecialDTO | null>(null);

// 头部设置
const headSetting = computed<HeadSettingItem[]>(() => {
  if (!detailData.value?.headType) return [];
  try {
    return JSON.parse(detailData.value.headType);
  } catch {
    return [];
  }
});

// Tab设置
const tabSetting = computed<TabSettingItem[]>(() => {
  if (!detailData.value?.tabType) return [];
  try {
    return JSON.parse(detailData.value.tabType);
  } catch {
    return [];
  }
});

// 右区设置
const rightSetting = computed<RightSettingItem[]>(() => {
  if (!detailData.value?.rightType) return [];
  try {
    return JSON.parse(detailData.value.rightType);
  } catch {
    return [];
  }
});

// 背景样式
const backgroundStyle = computed(() => {
  if (!detailData.value) return '';
  if (detailData.value.backgroundType === '0') {
    if (detailData.value.gradient) {
      try {
        const gradient = JSON.parse(detailData.value.gradient);
        return gradient.style || '';
      } catch {
        return '';
      }
    }
    return '';
  } else {
    return detailData.value.backgroundImage
      ? `url(${detailData.value.backgroundImage})`
      : '';
  }
});

// 头部背景样式
const headBackgroundStyle = computed(() => {
  if (!detailData.value) return '';
  if (detailData.value.headBackgroundType === '0') {
    if (detailData.value.headGradient) {
      try {
        const gradient = JSON.parse(detailData.value.headGradient);
        return gradient.style || '';
      } catch {
        return '';
      }
    }
    return '';
  } else {
    return detailData.value.headImage
      ? `url(${detailData.value.headImage})`
      : '';
  }
});

// 右区按钮列表（用于轮播）
const rightBtnList = computed(() => {
  const btns: HeadSettingItem[] = [];
  rightSetting.value.forEach((item) => {
    item.btnList?.forEach((btn: HeadSettingItem) => {
      btns.push(btn);
    });
  });
  return btns;
});

async function loadData() {
  loading.value = true;
  try {
    const id = props.id || route.query.id;
    if (!id) return;

    // 获取所有专题数据
    const res = await fetchWorkDetail(id);
    if (res.data && res.data.length > 0) {
      detailData.value = res.data[0];
    } else {
      // 获取单个专题详情
      const detailRes = await fetchWorkSpecialById(id);
      if (detailRes.data) {
        detailData.value = detailRes.data;
      }
    }
  } catch (error) {
    console.error('Failed to load platform detail', error);
  } finally {
    loading.value = false;
  }
}

function handleAppClick(appId: string) {
  console.log('App clicked:', appId);
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div
    class="platform-detail"
    :style="{
      background: backgroundStyle,
      backgroundSize: 'cover',
      minHeight: 'calc(100vh - 200px)'
    }"
  >
    <!-- 顶部导航 -->
    <TopHeader
      v-if="headSetting.length > 0"
      :head-setting="headSetting"
      :head-title="detailData?.headTitle"
      :head-color="detailData?.headColor"
      :head-content="detailData?.headContent"
      :head-background-style="headBackgroundStyle"
      @app-click="handleAppClick"
    />

    <!-- 主内容区域 -->
    <div class="main-content">
      <NGrid :cols="detailData?.showRight === '1' ? 3 : 4" :x-gap="16">
        <!-- 左侧Tab区域 -->
        <NGi :span="detailData?.showRight === '1' ? 16 : 24">
          <LeftNav
            v-if="tabSetting.length > 0"
            :tab-setting="tabSetting"
            @app-click="handleAppClick"
          />
          <NEmpty v-else description="暂无内容" />
        </NGi>

        <!-- 右侧区域 -->
        <NGi v-if="detailData?.showRight === '1'" :span="8">
          <NCard
            v-for="(item, index) in rightSetting"
            :key="index"
            :title="item.title"
            :bordered="false"
            class="right-card"
          >
            <div v-html="item.content"></div>
            <CarouselBanner
              v-if="item.btnList && item.btnList.length > 0"
              :list="item.btnList"
              @app-click="handleAppClick"
            />
          </NCard>
        </NGi>
      </NGrid>
    </div>

    <!-- 底部操作 -->
    <div class="footer-actions">
      <NSpace justify="end">
        <NButton @click="emit('close')">关闭</NButton>
      </NSpace>
    </div>
  </div>
</template>

<style scoped lang="scss">
.platform-detail {
  border-radius: 12px;
  padding: 16px;
  overflow: hidden;
}

.main-content {
  margin: 16px 0;
}

.right-card {
  margin-bottom: 16px;
  border-radius: 12px;
}

.footer-actions {
  margin-top: 16px;
}
</style>

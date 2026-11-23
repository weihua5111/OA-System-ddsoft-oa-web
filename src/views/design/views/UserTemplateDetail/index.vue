<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Document, Edit } from '@element-plus/icons-vue';
import { duplicateUserTemplate, getUserTemplateDetail } from '@/views/design/api/userTemplate';
import { bizErrorMessage, isBizSuccess } from '@/views/design/utils/apiResponse';
import { normalizeTemplateCategory } from '@/views/design/configs/templateCategories';
import {
  type UserTemplateAttachment,
  downloadUserAttachment,
  parseUserTemplateExtra
} from '@/views/design/utils/userTemplateExtra';
import { useUserStore } from '@/views/design/store';
import ImageViewer from './components/ImageViewer.vue';

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const isSkeletion = ref(true);
const detail = ref<any>(null);
const carouselRef = ref<HTMLElement | null>(null);
const imgViewerRef = ref<InstanceType<typeof ImageViewer> | null>(null);
// 复制按钮：增加 duplicateLoading 状态，请求期间禁用按钮，防止用户连点重复触发复制动作，产生多条重复记录
const duplicateLoading = ref(false);

const extra = computed(() => parseUserTemplateExtra(detail.value?.extraJson ?? detail.value?.extra_json ?? null));
const introImages = computed(() => extra.value.introImages.filter(Boolean));
const brief = computed(() => (extra.value.brief || '').trim());
const attachments = computed(() => extra.value.attachments as UserTemplateAttachment[]);

// 底部介绍正文：优先extra.brief，否则description；用于与附件同区展示，不在轮播图下方单独占据
const introBodyText = computed(() => {
  const b = brief.value;
  const d = (detail.value?.description || '').trim();
  return b || d || '';
});

// 底部占位图显示条件：有介绍文字或有附件时渲染，避免空色块
const showDetailBottomBlock = computed(() => introBodyText.value.length > 0 || attachments.value.length > 0);

// 仅创建人或可见人可编辑按钮；ownerUserId 为空或0时保持可编辑（兼容旧数据）
const canEditThisTemplate = computed(() => {
  const oid = detail.value?.ownerUserId;
  if (oid == null || oid === 0) return true;
  return userStore.id === oid;
});

const categoryLabel = computed(() => normalizeTemplateCategory(detail.value?.category));

// 打开图片查看器：点击轮播卡片时触发
const openImgViewer = (index: number) => {
  imgViewerRef.value?.open(index);
};

const scrollCarousel = (dir: number) => {
  const el = carouselRef.value;
  if (!el) return;
  el.scrollBy({ left: dir * Math.min(320, el.clientWidth * 0.85), behavior: 'smooth' });
};

const goHome = () => {
  router.push('/design/home');
};

const goPreview = () => {
  const id = route.params.id as string;
  const { href } = router.resolve({
    path: '/design/preview',
    query: { templateId: id }
  });
  window.open(href, '_blank');
};

// 编辑：以当前模板ID 打开编辑器，保存仍写回该条记录（内容更新为新版本）；仅创建人可见
const doEdit = () => {
  const id = route.params.id as string;
  const { href } = router.resolve({
    path: '/design/editor',
    query: { templateId: id }
  });
  window.open(href, '_blank');
};

const doDuplicate = async () => {
  if (duplicateLoading.value) return;
  const id = route.params.id as string;
  duplicateLoading.value = true;
  try {
    const res: any = await duplicateUserTemplate(id);
    if (isBizSuccess(res)) {
      ElMessage.success(res.message || '已复制为新模板');
      const nid =
        typeof res.data === 'string'
          ? res.data
          : res.data && typeof res.data === 'object' && 'id' in res.data
            ? String((res.data as { id: string }).id)
            : '';
      if (nid) {
        router.replace({ name: 'userTemplateDetail', params: { id: nid } });
      }
    } else {
      ElMessage.error(bizErrorMessage(res, '复制失败'));
    }
  } catch (e: any) {
    ElMessage.error(e?.message || '复制失败');
  } finally {
    duplicateLoading.value = false;
  }
};

onMounted(async () => {
  const id = route.params.id as string;
  if (!id) {
    isSkeletion.value = false;
    return;
  }
  try {
    const res: any = await getUserTemplateDetail(id);
    if (isBizSuccess(res) && res.data) {
      detail.value = res.data;
    }
  } catch (e) {
    console.error(e);
  } finally {
    isSkeletion.value = false;
  }
});
</script>

<template>
  <div class="utd-page">
    <ElHeader class="utd-header-bar">
      <div class="utd-header-inner">
        <img src="@/assets/logo.svg" alt="" class="utd-site-logo" @click="goHome" />
      </div>
    </ElHeader>
    <div class="utd-body">
      <!-- 骨架屏占位：数据加载中时占位，与真实内容布局一致 -->
      <template v-if="isSkeletion">
        <!-- 标题区占位符 -->
        <div class="utd-head utd-head-skeleton">
          <div class="utd-brand">
            <div class="skeleton-thumb utd-cover-skel"></div>
            <div class="utd-titles">
              <div class="skeleton-pill utd-category-skel"></div>
              <div class="skeleton-line utd-name-skel"></div>
              <div class="skeleton-line utd-name-skel mt-2 w-1/2"></div>
            </div>
          </div>
          <div class="utd-actions">
            <div class="skeleton-btn"></div>
            <div class="skeleton-btn"></div>
            <div class="skeleton-btn"></div>
          </div>
        </div>
        <!-- 轮播骨架 -->
        <div class="utd-carousel-skeleton">
          <div v-for="i in 3" :key="i" class="skeleton-car-card"></div>
        </div>
        <!-- 附件区占位 -->
        <div class="utd-attach-block-skeleton">
          <div class="skeleton-line utd-attach-title-skel"></div>
          <div class="skeleton-line utd-attach-line-skel"></div>
          <div class="skeleton-line utd-attach-line-skel w-3/4"></div>
        </div>
      </template>

      <template v-else-if="detail">
        <!-- 标题区域：左侧显示分类标签+模板名称+简介，右侧显示操作按钮 -->
        <div class="utd-head">
          <div class="utd-brand">
            <div class="utd-cover-wrap">
              <img v-if="detail.preview" :src="detail.preview" alt="" class="utd-cover" />
              <div v-else class="utd-cover utd-cover-ph">
                <ElIcon :size="36"><Document /></ElIcon>
              </div>
            </div>
            <!-- 左侧信息区域：分类标签+名称+简介 -->
            <div class="utd-titles">
              <!-- 分类标签 -->
              <span class="utd-category-tag">{{ categoryLabel }}</span>
              <h1 class="utd-name">{{ detail.name || '未命名模板' }}</h1>
              <!-- 简介长文字移至底部、附件同属一块区域展示，标签区仅保留分类+名称，避免简介卡在轮播图上方 -->
            </div>
          </div>
          <!-- 右侧操作按钮 -->
          <div class="utd-actions">
            <ElButton round @click="goPreview">预览</ElButton>
            <ElButton v-if="canEditThisTemplate" round type="primary" @click="doEdit">
              <ElIcon class="el-icon--left"><Edit /></ElIcon>
              编辑
            </ElButton>
            <ElButton round :loading="duplicateLoading" @click="doDuplicate">复制</ElButton>
          </div>
        </div>

        <!-- 模板介绍图片轮播区域 -->
        <div v-if="introImages.length" class="utd-carousel-section">
          <button type="button" class="utd-car-nav" aria-label="上一张" @click="scrollCarousel(-1)">‹</button>
          <!-- 注意：图片少时utd-carousel-fill 类占比分配，3张固定横向滚动；注释必须用HTML格式，拿在template 里写 // 否则会当作文本截取导致图片区显示异常 -->
          <div ref="carouselRef" class="utd-carousel" :class="{ 'utd-carousel-fill': introImages.length <= 3 }">
            <div
              v-for="(src, i) in introImages"
              :key="i"
              class="utd-car-card"
              role="button"
              tabindex="0"
              @click="openImgViewer(i)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <img :src="src" alt="" />
            </div>
          </div>
          <button type="button" class="utd-car-nav utd-car-nav-next" aria-label="下一张" @click="scrollCarousel(1)">
            ›
          </button>
        </div>

        <!-- 底部区：模板介绍文字+附件下载（简介不在轮播图下方单独成块，与附件同属一块白色卡片） -->
        <div v-if="showDetailBottomBlock" class="utd-attach-block">
          <p v-if="introBodyText" class="utd-intro-body">{{ introBodyText }}</p>
          <template v-if="attachments.length">
            <p class="utd-attach-title">附件下载</p>
            <a
              v-for="(a, i) in attachments"
              :key="i"
              href="#"
              class="utd-attach-link"
              @click.prevent="downloadUserAttachment(a)"
            >
              {{ a.name }}
            </a>
          </template>
        </div>
      </template>
      <ElEmpty v-else description="模板不存在或无权查看" />

      <!-- 介绍图懒加载查看器：基于原<dialog> 实现，无需第三方库 -->
      <ImageViewer ref="imgViewerRef" :images="introImages" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.utd-page {
  min-height: 100vh;
  background: #f5f6f8;
}

.utd-header-bar {
  height: 52px;
  background: #fff;
  border-bottom: 1px solid #e8e8e8;
  padding: 0 20px;
  display: flex;
  align-items: center;
}

.utd-header-inner {
  max-width: 1100px;
  margin: 0 auto;
  width: 100%;
}

.utd-site-logo {
  height: 28px;
  cursor: pointer;
}

.utd-body {
  max-width: 1100px;
  margin: 0 auto;
  padding: 20px 20px 48px;
  min-height: 400px;
}

// 标题区域：flex 布局，左侧信息+ 右侧操作按钮
.utd-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  background: #fff;
  border-radius: 12px;
  padding: 24px 28px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}

// 左侧品牌区域：封面图 + 文字信息
.utd-brand {
  display: flex;
  gap: 20px;
  min-width: 0;
  flex: 1;
}

.utd-cover-wrap {
  flex-shrink: 0;
}

.utd-cover {
  width: 80px;
  height: 80px;
  border-radius: 12px;
  object-fit: cover;
  display: block;
  border: 1px solid #eee;
}

.utd-cover-ph {
  background: #e8f0fe;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #409eff;
}

// 右侧操作按钮
.utd-actions {
  flex-shrink: 0;
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

// 文字信息区域：分类标签+ 模板名称+ 简介
.utd-titles {
  min-width: 0;
  padding-top: 4px;
}

// 分类标签：圆胶囊样式
.utd-category-tag {
  display: inline-block;
  padding: 3px 12px;
  font-size: 12px;
  color: #666;
  background: #f0f0f0;
  border-radius: 999px;
  margin-bottom: 10px;
}

.utd-name {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  color: #1a1a1a;
  line-height: 1.3;
  // 长名称截断显示省略号
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 600px;
}

// 底部介绍正文（与附件同块）：多行换行展示
.utd-intro-body {
  margin: 0 0 16px;
  font-size: 14px;
  color: #666;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}

.utd-attach-block .utd-intro-body:last-child {
  margin-bottom: 0;
}

// 模板介绍图片轮播区域
.utd-carousel-section {
  margin-top: 20px;
  display: flex;
  align-items: center;
  gap: 8px;
  position: relative;
}

.utd-carousel {
  flex: 1;
  display: flex;
  gap: 14px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  padding: 4px 0 12px;
  scrollbar-width: thin;
  &::-webkit-scrollbar {
    height: 6px;
  }
}

.utd-car-card {
  flex: 0 0 260px;
  height: 200px;
  border-radius: 12px;
  overflow: hidden;
  background: #e3f2fd;
  scroll-snap-align: start;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  cursor: pointer;
  transition: box-shadow 0.15s;
  &:hover {
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
}

// 图片少时占比分配横向区域，避免右侧大片留白
.utd-carousel-fill .utd-car-card {
  flex: 1 1 0;
  min-width: 0;
}

.utd-car-nav {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid #dcdfe6;
  background: #fff;
  cursor: pointer;
  font-size: 20px;
  line-height: 1;
  color: #606266;
  &:hover {
    border-color: $themeColor;
    color: $themeColor;
  }
}

// 附件下载区域
.utd-attach-block {
  margin-top: 20px;
  padding: 20px 24px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}

.utd-attach-title {
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 600;
  color: #1a1a1a;
}

.utd-attach-link {
  display: block;
  color: #409eff;
  font-size: 14px;
  text-decoration: none;
  margin-bottom: 8px;
  &:hover {
    text-decoration: underline;
  }
}

/* 骨架屏占位样式：与utd-head / utd-carousel / utd-attach-block 布局一致 */
.utd-head-skeleton {
  .skeleton-thumb {
    width: 80px;
    height: 80px;
    border-radius: 12px;
    background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
    background-size: 200% 100%;
    animation: utd-skeleton-shimmer 1.5s infinite;
    flex-shrink: 0;
  }
}
.utd-cover-skel {
  width: 80px;
  height: 80px;
  border-radius: 12px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: utd-skeleton-shimmer 1.5s infinite;
  flex-shrink: 0;
}
.utd-category-skel {
  height: 22px;
  width: 72px;
  border-radius: 999px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: utd-skeleton-shimmer 1.5s infinite;
  margin-bottom: 10px;
}
.utd-name-skel {
  height: 24px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: utd-skeleton-shimmer 1.5s infinite;
}
.utd-actions {
  flex-shrink: 0;
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: flex-start;
}
.skeleton-btn {
  width: 72px;
  height: 32px;
  border-radius: 16px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: utd-skeleton-shimmer 1.5s infinite;
}
.utd-carousel-skeleton {
  margin-top: 20px;
  display: flex;
  gap: 14px;
  overflow: hidden;
}
.skeleton-car-card {
  flex: 0 0 260px;
  height: 200px;
  border-radius: 12px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: utd-skeleton-shimmer 1.5s infinite;
}
.utd-attach-block-skeleton {
  margin-top: 20px;
  padding: 20px 24px;
  background: #fff;
  border-radius: 12px;
}
.utd-attach-title-skel {
  height: 18px;
  width: 80px;
  margin-bottom: 14px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: utd-skeleton-shimmer 1.5s infinite;
  border-radius: 4px;
}
.utd-attach-line-skel {
  height: 14px;
  margin-bottom: 10px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: utd-skeleton-shimmer 1.5s infinite;
  border-radius: 4px;
}

@keyframes utd-skeleton-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}
</style>

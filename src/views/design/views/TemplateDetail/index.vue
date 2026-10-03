<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Document } from '@element-plus/icons-vue';
import { getTemplateInfoPages } from '@/views/design/api/template';
import { isBizSuccess } from '@/views/design/utils/apiResponse';

const route = useRoute();
const router = useRouter();
const loading = ref(true);
const detail = ref<any>(null);

const categoryLabel = '设计推荐';
const recommendLabel = '官方推荐模板';

const description = computed(() => (detail.value?.text || '').trim());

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

const useTemplate = () => {
  const id = route.params.id as string;
  const { href } = router.resolve({
    path: '/',
    query: { template: id }
  });
  window.open(href, '_blank');
};

onMounted(async () => {
  const id = route.params.id as string;
  if (!id) {
    loading.value = false;
    return;
  }
  try {
    const res: any = await getTemplateInfoPages({ page: 1, size: 100 });
    if (isBizSuccess(res)) {
      const items = Array.isArray(res.data) ? res.data : res.data?.items || [];
      detail.value = items.find((item: any) => String(item.id) === String(id));
    }
  } catch (e) {
    console.error(e);
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="tpl-page">
    <ElHeader class="tpl-header-bar">
      <div class="tpl-header-inner">
        <img src="@/assets/logo.svg" alt="" class="tpl-site-logo" @click="goHome" />
      </div>
    </ElHeader>
    <div v-loading="loading" class="tpl-body">
      <template v-if="detail">
        <!-- 20260322-新增：标题区域，左侧显示分类标签+模板名称+简介，右侧显示操作按钮 -->
        <div class="tpl-head">
          <div class="tpl-brand">
            <div class="tpl-cover-wrap">
              <img v-if="detail.preview" :src="detail.preview" alt="" class="tpl-cover" />
              <div v-else class="tpl-cover tpl-cover-ph">
                <ElIcon :size="36"><Document /></ElIcon>
              </div>
            </div>
            <!-- 20260322-新增：左侧信息区域，分类标签+名称+简介 -->
            <div class="tpl-titles">
              <!-- 20260322-新增：分类标签 -->
              <span class="tpl-category-tag">{{ categoryLabel }}</span>
              <h1 class="tpl-name">{{ detail.title || '未命名模板' }}</h1>
              <!-- 20260322-新增：模板简介 -->
              <p class="tpl-brief-text">{{ description || '暂无简介' }}</p>
            </div>
          </div>
          <!-- 20260322-新增：右侧操作按钮 -->
          <div class="tpl-actions">
            <ElButton round @click="goPreview">预览</ElButton>
            <ElButton round type="primary" @click="useTemplate">使用模板</ElButton>
          </div>
        </div>
      </template>
      <ElEmpty v-else-if="!loading" description="模板不存在" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.tpl-page {
  min-height: 100vh;
  background: #f5f6f8;
}

.tpl-header-bar {
  height: 52px;
  background: #fff;
  border-bottom: 1px solid #e8e8e8;
  padding: 0 20px;
  display: flex;
  align-items: center;
}

.tpl-header-inner {
  max-width: 1100px;
  margin: 0 auto;
  width: 100%;
}

.tpl-site-logo {
  height: 28px;
  cursor: pointer;
}

.tpl-body {
  max-width: 1100px;
  margin: 0 auto;
  padding: 20px 20px 48px;
  min-height: 400px;
}

// 20260322-新增：标题区域，用flex布局，左侧信息+右侧操作按钮
.tpl-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  background: #fff;
  border-radius: 12px;
  padding: 24px 28px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}

// 20260322-新增：左侧模板区域，含封面图+文字信息
.tpl-brand {
  display: flex;
  gap: 20px;
  min-width: 0;
  flex: 1;
}

.tpl-cover-wrap {
  flex-shrink: 0;
}

.tpl-cover {
  width: 80px;
  height: 80px;
  border-radius: 12px;
  object-fit: cover;
  display: block;
  border: 1px solid #eee;
}

.tpl-cover-ph {
  background: #e8f0fe;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #409eff;
}

// 20260322-新增：右侧操作按钮
.tpl-actions {
  flex-shrink: 0;
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

// 20260322-新增：文字信息区域，分类标签+模板名称+简介
.tpl-titles {
  min-width: 0;
  padding-top: 4px;
}

// 20260322-新增：分类标签，圆角样式
.tpl-category-tag {
  display: inline-block;
  padding: 3px 12px;
  font-size: 12px;
  color: #666;
  background: #f0f0f0;
  border-radius: 999px;
  margin-bottom: 10px;
}

.tpl-name {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  color: #1a1a1a;
  line-height: 1.3;
  // 20260322-新增：长名称截断显示省略号
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 600px;
}

// 20260322-新增：模板简介，单行显示省略
.tpl-brief-text {
  margin: 10px 0 0;
  font-size: 14px;
  color: #666;
  line-height: 1.6;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 600px;
}
</style>

<script setup lang="ts">
/**
 * 轮播图管理首页
 * FlowEngine 工具与配置模块
 * 功能：轮播图入口页面，展示轮播图管理功能
 */
import { defineOptions } from 'vue';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NEmpty, NGi, NGrid, NIcon, NSpin, NStatistic, NTag, useMessage } from 'naive-ui';
import { fetchActiveCarousels, fetchAllCarousels, getCarouselShareUrl } from '@/service/api/carousel';
import { getLocale } from '@/utils/format';
import type { HomeCarousel } from '@/types/api/carousel';

defineOptions({ name: 'CarouselIndex' });

const router = useRouter();
const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const stats = ref({
  total: 0,
  active: 0,
  inactive: 0
});

// 轮播图列表（预览用）
const previewList = ref<HomeCarousel[]>([]);

// 计算属性
const hasData = computed(() => stats.value.total > 0);

// ==================== 方法 ====================

/** 加载统计数据 */
async function loadStats() {
  loading.value = true;
  try {
    const [allRes, activeRes] = await Promise.all([fetchAllCarousels(), fetchActiveCarousels()]);

    const allList = allRes || [];
    const activeList = activeRes || [];

    stats.value = {
      total: allList.length,
      active: activeList.length,
      inactive: allList.length - activeList.length
    };

    // 按排序值排序后取前5个用于预览
    previewList.value = [...allList].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)).slice(0, 5);
  } catch (error) {
    console.error('加载统计数据失败:', error);
    message.error('加载统计数据失败');
  } finally {
    loading.value = false;
  }
}

/** 跳转到列表页面 */
function goToList() {
  router.push('/carousel/list');
}

/** 跳转到创建页面 */
function goToCreate() {
  router.push('/carousel/edit');
}

/** 跳转到编辑页面 */
function goToEdit(item: HomeCarousel) {
  router.push(`/carousel/edit?id=${item.id}`);
}

/** 复制分享链接 */
async function copyShareUrl(id: number | undefined) {
  if (!id) return;
  const url = getCarouselShareUrl(id);
  try {
    await navigator.clipboard.writeText(url);
    message.success('链接已复制到剪贴板');
  } catch {
    message.error('复制失败，请手动复制');
  }
}

/** 格式化时间 */
function formatTime(time: string | undefined) {
  if (!time) return '-';
  const date = new Date(time);
  return date.toLocaleDateString(getLocale(), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
}

onMounted(() => {
  loadStats();
});
</script>

<template>
  <div class="carousel-index-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <div class="header-left">
        <h1 class="page-title">
          <NIcon size="28" color="#667eea" aria-hidden="true">
            <i class="i-ant-design-picture-outlined" />
          </NIcon>
          轮播图管理
        </h1>
        <p class="page-subtitle">管理首页轮播图、banner等图片资源，支持拖拽排序</p>
      </div>
      <NButton type="primary" size="large" @click="goToCreate">
        <template #icon>
          <Icon icon="material-symbols:add" aria-hidden="true" />
        </template>
        创建轮播图
      </NButton>
    </div>

    <!-- 统计卡片 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stat-cards">
      <NGi>
        <NCard class="stat-card stat-primary" hoverable @click="goToList">
          <div class="stat-content">
            <NIcon size="40" color="#667eea" aria-hidden="true">
              <i class="i-ant-design-picture-outlined" />
            </NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.total }}</div>
              <div class="stat-label">轮播图总数</div>
            </div>
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-success" hoverable @click="goToList">
          <div class="stat-content">
            <NIcon size="40" color="#18a058" aria-hidden="true">
              <i class="i-ant-design-check-circle-outlined" />
            </NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.active }}</div>
              <div class="stat-label">启用中</div>
            </div>
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-warning" hoverable>
          <div class="stat-content">
            <NIcon size="40" color="#d46b08" aria-hidden="true">
              <i class="i-ant-design-close-circle-outlined" />
            </NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.inactive }}</div>
              <div class="stat-label">已禁用</div>
            </div>
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-info" hoverable @click="goToCreate">
          <div class="stat-content">
            <NIcon size="40" color="#667eea" aria-hidden="true">
              <i class="i-ant-design-plus-circle-outlined" />
            </NIcon>
            <div class="stat-info">
              <div class="stat-value">+</div>
              <div class="stat-label">新增轮播图</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 主内容区域 -->
    <NGrid :cols="2" :x-gap="24" class="main-content">
      <!-- 轮播图列表 -->
      <NGi>
        <NCard title="轮播图列表" class="action-card">
          <template #header-extra>
            <NTag type="info" size="small">{{ stats.total }} 个</NTag>
          </template>

          <div v-if="hasData" class="preview-list">
            <div
              v-for="item in previewList"
              :key="item.id"
              class="preview-item"
              role="button"
              tabindex="0"
              @click="goToEdit(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="preview-image-wrapper">
                <img
                  :src="item.imageUrl"
                  :alt="item.title"
                  class="preview-image"
                  @error="e => ((e.target as HTMLImageElement).src = '/placeholder.png')"
                />
                <div class="preview-overlay">
                  <NTag :type="item.status === 1 ? 'success' : 'default'" size="tiny">
                    {{ item.status === 1 ? '启用' : '禁用' }}
                  </NTag>
                </div>
              </div>
              <div class="preview-info">
                <div class="preview-title">{{ item.title || '未命名' }}</div>
                <div class="preview-meta">
                  <span class="sort-order">排序: {{ item.sortOrder ?? 0 }}</span>
                  <span class="create-time">{{ formatTime(item.createTime) }}</span>
                </div>
              </div>
              <div class="preview-actions">
                <NButton size="tiny" quaternary :aria-label="$t('common.ariaLabel.edit')" @click.stop="goToEdit(item)">
                  <template #icon>
                    <i class="i-ant-design-edit-outlined" />
                  </template>
                </NButton>
                <NButton size="tiny" quaternary @click.stop="copyShareUrl(item.id)">
                  <template #icon>
                    <i class="i-ant-design-link-outlined" />
                  </template>
                </NButton>
              </div>
            </div>
          </div>

          <NEmpty v-else description="暂无轮播图" size="small">
            <template #extra>
              <NButton type="primary" size="small" @click="goToCreate">立即创建</NButton>
            </template>
          </NEmpty>

          <template v-if="hasData" #action>
            <div class="card-actions">
              <NButton type="primary" block @click="goToList">管理列表</NButton>
            </div>
          </template>
        </NCard>
      </NGi>

      <!-- 快捷操作 -->
      <NGi>
        <NCard title="快捷操作" class="action-card">
          <div class="quick-actions">
            <div
              class="action-item"
              role="button"
              tabindex="0"
              @click="goToCreate"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="action-icon bg-primary">
                <NIcon size="28" color="#fff" aria-hidden="true">
                  <i class="i-ant-design-plus-outlined" />
                </NIcon>
              </div>
              <span class="action-label">新增轮播图</span>
              <span class="action-desc">创建新的轮播图</span>
            </div>

            <div
              class="action-item"
              role="button"
              tabindex="0"
              @click="goToList"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="action-icon bg-success">
                <NIcon size="28" color="#fff" aria-hidden="true">
                  <i class="i-ant-design-ordered-list-outlined" />
                </NIcon>
              </div>
              <span class="action-label">查看全部</span>
              <span class="action-desc">管理所有轮播图</span>
            </div>

            <div
              class="action-item"
              @click="
                () => {
                  router.push('/system/oss');
                }
              "
            >
              <div class="action-icon bg-warning">
                <NIcon size="28" color="#fff" aria-hidden="true">
                  <i class="i-ant-design-cloud-upload-outlined" />
                </NIcon>
              </div>
              <span class="action-label">文件管理</span>
              <span class="action-desc">上传和管理图片</span>
            </div>

            <div
              class="action-item"
              @click="
                () => {
                  router.push('/portal/portal-home');
                }
              "
            >
              <div class="action-icon bg-info">
                <NIcon size="28" color="#fff" aria-hidden="true">
                  <i class="i-ant-design-home-outlined" />
                </NIcon>
              </div>
              <span class="action-label">门户设置</span>
              <span class="action-desc">配置首页布局</span>
            </div>
          </div>
        </NCard>

        <!-- 使用提示 -->
        <NCard title="使用提示" class="tips-card">
          <template #header-extra>
            <NIcon color="#888" aria-hidden="true">
              <i class="i-ant-design-info-circle-outlined" />
            </NIcon>
          </template>
          <div class="tips-list">
            <div class="tip-item">
              <span class="tip-icon">1</span>
              <span class="tip-text">点击列表中的编辑按钮可修改轮播图内容</span>
            </div>
            <div class="tip-item">
              <span class="tip-icon">2</span>
              <span class="tip-text">拖拽列表可调整轮播图显示顺序</span>
            </div>
            <div class="tip-item">
              <span class="tip-icon">3</span>
              <span class="tip-text">点击链接按钮可复制分享链接</span>
            </div>
            <div class="tip-item">
              <span class="tip-icon">4</span>
              <span class="tip-text">启用/禁用状态控制图片是否显示</span>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 加载状态 -->
    <NSpin :show="loading" class="loading-spinner" />
  </div>
</template>

<style scoped>
.carousel-index-container {
  padding: 24px;
  max-width: 1400px;
  margin: 0 auto;
  min-height: calc(100vh - 120px);
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 24px 32px;
  border-radius: 16px;
  color: #fff;
}

.header-left {
  display: flex;
  flex-direction: column;
}

.page-title {
  font-size: 28px;
  font-weight: 600;
  color: #fff;
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 8px 0;
}

.page-subtitle {
  color: rgba(255, 255, 255, 0.85);
  font-size: 14px;
  margin: 0;
}

.stat-cards {
  margin-bottom: 24px;
}

.stat-card {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border-radius: 12px;
  overflow: hidden;
}

.stat-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px 0;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 32px;
  font-weight: 700;
  color: #1a1a2e;
  line-height: 1.2;
}

.stat-label {
  font-size: 14px;
  color: var(--text-3);
  margin-top: 4px;
}

/* 卡片颜色变体 */
.stat-primary :deep(.n-card__content) {
  background: linear-gradient(135deg, #667eea15 0%, #764ba215 100%);
}

.stat-success :deep(.n-card__content) {
  background: linear-gradient(135deg, #18a05815 0%, #36b37115 100%);
}

.stat-warning :deep(.n-card__content) {
  background: linear-gradient(135deg, #d46b0815 0%, #eb8c1915 100%);
}

.stat-info :deep(.n-card__content) {
  background: linear-gradient(135deg, #667eea15 0%, #764ba215 100%);
}

.main-content {
  margin-bottom: 24px;
}

.action-card {
  height: 100%;
  border-radius: 12px;
}

.preview-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 16px;
}

.preview-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  background: var(--surface-bg-color);
}

.preview-item:hover {
  background: #e8f0fe;
  transform: translateX(4px);
}

.preview-image-wrapper {
  position: relative;
  width: 100px;
  height: 60px;
  border-radius: 6px;
  overflow: hidden;
  flex-shrink: 0;
}

.preview-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: var(--hover-bg-color);
}

.preview-overlay {
  position: absolute;
  top: 4px;
  right: 4px;
}

.preview-info {
  flex: 1;
  min-width: 0;
}

.preview-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 4px;
}

.preview-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3);
}

.preview-actions {
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.2s;
}

.preview-item:hover .preview-actions {
  opacity: 1;
}

.card-actions {
  padding-top: 12px;
}

.tips-card {
  margin-top: 16px;
  border-radius: 12px;
}

.tips-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tip-item {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
  color: var(--text-2);
}

.tip-icon {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #667eea;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  flex-shrink: 0;
}

.quick-actions {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.action-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 24px 16px;
  border-radius: 12px;
  background: var(--surface-bg-color);
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.action-item:hover {
  background: #667eea15;
  transform: translateY(-2px);
}

.action-icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.action-icon.bg-primary {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.action-icon.bg-success {
  background: linear-gradient(135deg, #18a058 0%, #36b371 100%);
}

.action-icon.bg-warning {
  background: linear-gradient(135deg, #d46b08 0%, #eb8c19 100%);
}

.action-icon.bg-info {
  background: linear-gradient(135deg, #0c8adb 0%, #3498db 100%);
}

.action-label {
  font-size: 14px;
  font-weight: 500;
  color: #1a1a2e;
}

.action-desc {
  font-size: 12px;
  color: var(--text-3);
}

.loading-spinner {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 1000;
}
</style>

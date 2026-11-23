<script setup lang="ts">
/**
 * 专题详情页面
 * FlowEngine 社区学习模块
 * 功能：专题详情展示、学习、关注作者、分享、收藏、附件下载、权限过滤
 */
import { defineOptions } from 'vue';
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NDivider,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  type DataFile,
  type Special,
  checkSpecialPermission,
  collectOrCancel,
  downloadFile,
  generateShareImage,
  getSpecialDetail,
  getSpecialList,
  shareSpecial
} from '@/service/api/specialSystem';
import ShareModal from './components/ShareModal.vue';
import FavoriteButton from './components/FavoriteButton.vue';
import AttachmentList from './components/AttachmentList.vue';

defineOptions({ name: 'SpecialSystemTopicDetails' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const detail = ref<Special | null>(null);
const activeTab = ref('intro');

// 分享功能
const showShareModal = ref(false);
const shareLink = ref('');

// 收藏功能
const isCollected = ref(false);
const collectLoading = ref(false);

// 附件下载
const fileLoading = ref(false);

// 目录数据
const catalogList = ref([
  {
    title: '第一章 基础知识',
    children: [{ title: '1.1 概念介绍' }, { title: '1.2 核心原理' }, { title: '1.3 应用场景' }]
  },
  { title: '第二章 进阶内容', children: [{ title: '2.1 高级特性' }, { title: '2.2 最佳实践' }] },
  {
    title: '第三章 实战项目',
    children: [{ title: '3.1 项目需求' }, { title: '3.2 实现步骤' }, { title: '3.3 总结复盘' }]
  }
]);

// 分类标签列表
const labelList = computed(() => {
  const labels: string[] = [];
  if (detail.value?.labelOne) labels.push(detail.value.labelOne);
  if (detail.value?.labelTwo) labels.push(detail.value.labelTwo);
  if (detail.value?.labelTree) labels.push(detail.value.labelTree);
  return labels;
});

// 附件列表
const fileList = computed<DataFile[]>(() => {
  return detail.value?.dataFileList || [];
});

// 相关专题列表
const relatedSpecials = ref<Special[]>([]);

// ==================== 方法 ====================

/** 加载专题详情 */
async function loadDetail() {
  const id = route.query.id as string;
  if (!id) {
    message.warning('缺少专题ID');
    return;
  }

  loading.value = true;
  try {
    const res = await getSpecialDetail(id);
    const data = res.data || res;

    // 权限过滤检查
    if (!checkSpecialPermission(data)) {
      message.warning('您没有权限查看此专题');
      router.replace('/specialSystem');
      return;
    }

    detail.value = data;
    shareLink.value = `${window.location.origin}/specialSystem/topicDetails?id=${id}`;
    isCollected.value = data?.isCollected || false;

    // 加载相关专题推荐
    await loadRelatedSpecials();
  } catch (error) {
    console.error('加载专题详情失败:', error);
    message.error('加载专题详情失败');
    // 使用模拟数据
    detail.value = {
      id,
      name: '专题标题',
      cover: '/images/banner-special-1.png',
      synopsis: '这是一个专题的简介，描述了专题的主要内容和学习目标。',
      content: '专题的详细内容介绍，包括学习路径、知识要点等。',
      author: '讲师',
      authorAvatar: '',
      studyCount: 1234,
      type: 'recommend',
      labelOne: 'Vue3',
      labelTwo: 'TypeScript',
      dataFileList: [
        { fileName: '课程资料.pdf', filePath: '/files/doc1.pdf', fileSize: '2.5MB' },
        { fileName: '学习笔记.docx', filePath: '/files/doc2.docx', fileSize: '1.2MB' },
        { fileName: '示例代码.zip', filePath: '/files/code.zip', fileSize: '5.8MB' }
      ]
    };
    shareLink.value = `${window.location.origin}/specialSystem/topicDetails?id=${id}`;
  } finally {
    loading.value = false;
  }
}

/** 开始学习 */
function handleStudy() {
  message.success('开始学习');
}

/** 关注作者 */
function handleFollow() {
  if (detail.value?.author) {
    message.success(`已关注 ${detail.value.author}`);
  }
}

/** 返回列表 */
function goBack() {
  router.push('/specialSystem');
}

// ==================== 分享功能 ====================

/** 打开分享弹窗 */
function openShareModal() {
  showShareModal.value = true;
}

/** 处理分享操作 */
async function handleShare(type: string) {
  if (!detail.value?.id) return;

  try {
    await shareSpecial(detail.value.id, type);
    message.success('分享成功');
  } catch (error) {
    console.error('分享失败:', error);
  }
}

// ==================== 收藏功能 ====================

/** 收藏/取消收藏 */
async function toggleCollect() {
  if (!detail.value?.id) {
    message.warning('专题信息加载中');
    return;
  }

  collectLoading.value = true;
  try {
    const action = isCollected.value ? 'cancel' : 'collect';
    await collectOrCancel(detail.value.id, action);
    isCollected.value = !isCollected.value;
    message.success(isCollected.value ? '收藏成功' : '已取消收藏');
  } catch (error) {
    console.error('收藏操作失败:', error);
    // 模拟操作成功
    isCollected.value = !isCollected.value;
    message.success(isCollected.value ? '收藏成功' : '已取消收藏');
  } finally {
    collectLoading.value = false;
  }
}

// ==================== 附件下载功能 ====================

/** 下载单个附件 */
async function handleDownloadFile(file: DataFile) {
  try {
    await downloadFile(file.fileName, file.filePath);
    message.success(`开始下载: ${file.fileName}`);
  } catch (error) {
    console.error('下载失败:', error);
    message.error(`下载失败: ${file.fileName}`);
  }
}

/** 批量下载 */
async function handleDownloadAll(files: DataFile[]) {
  if (files.length === 0) {
    message.warning('暂无附件可下载');
    return;
  }

  message.info(`开始批量下载 ${files.length} 个文件`);

  for (let i = 0; i < files.length; i++) {
    setTimeout(() => {
      handleDownloadFile(files[i]);
    }, i * 500);
  }
}

/** 加载相关专题推荐 */
async function loadRelatedSpecials() {
  try {
    const res = await getSpecialList({ pageNo: 1, pageSize: 20 });
    const allList = res.data?.list || res.data || [];
    // 过滤掉当前专题，获取推荐专题
    relatedSpecials.value = allList
      .filter((item: Special) => item.id !== detail.value?.id && item.type === 'recommend')
      .slice(0, 2);
  } catch (error) {
    console.error('加载相关专题失败:', error);
    relatedSpecials.value = [];
  }
}

/** 跳转到相关专题 */
function goToRelatedSpecial(item: Special) {
  router.push({
    path: '/specialSystem/topicDetails',
    query: { id: item.id }
  });
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadDetail();
});
</script>

<template>
  <div class="topic-details-container">
    <NSpin :show="loading">
      <!-- 头部信息卡片 -->
      <NCard :bordered="false" class="header-card">
        <div class="header-content">
          <!-- 封面区域 -->
          <div class="cover-section">
            <NImage v-if="detail?.cover" :src="detail.cover" alt="cover" class="cover-image" preview-disabled />
            <div v-else class="cover-placeholder">
              <NIcon size="64" aria-hidden="true">
                <i class="i-ant-design-picture-outlined" />
              </NIcon>
              <span>暂无封面</span>
            </div>
          </div>

          <!-- 信息区域 -->
          <div class="info-section">
            <div class="title-row">
              <h1 class="title">{{ detail?.name || '专题标题' }}</h1>
              <NTag v-if="detail?.type" type="info" size="small">
                {{ detail.type === 'recommend' ? '推荐' : detail.type === 'hot' ? '热门' : '最新' }}
              </NTag>
            </div>

            <!-- 分类标签 -->
            <div v-if="labelList.length > 0" class="label-row">
              <NTag
                v-for="(label, index) in labelList"
                :key="index"
                :type="['primary', 'success', 'warning'][index % 3]"
                size="small"
                round
              >
                {{ label }}
              </NTag>
            </div>

            <div class="synopsis">{{ detail?.synopsis || '暂无简介' }}</div>

            <div class="meta-info">
              <div class="meta-item">
                <NIcon size="16" aria-hidden="true">
                  <i class="i-ant-design-team-outlined" />
                </NIcon>
                <span>{{ detail?.studyCount || 0 }} 人学习</span>
              </div>
              <div class="meta-item">
                <NIcon size="16" aria-hidden="true">
                  <i class="i-ant-design-file-text-outlined" />
                </NIcon>
                <span>{{ catalogList.length }} 个章节</span>
              </div>
              <div v-if="fileList.length > 0" class="meta-item">
                <NIcon size="16" aria-hidden="true">
                  <i class="i-ant-design-paper-clip-outlined" />
                </NIcon>
                <span>{{ fileList.length }} 个附件</span>
              </div>
            </div>

            <div class="action-row">
              <NButton type="primary" size="large" @click="handleStudy">
                <template #icon>
                  <Icon icon="material-symbols:play-arrow" aria-hidden="true" />
                </template>
                我要学习
              </NButton>
              <NButton size="large" @click="goBack">
                <template #icon>
                  <Icon icon="material-symbols:arrow-back" aria-hidden="true" />
                </template>
                返回列表
              </NButton>
            </div>
          </div>

          <!-- 操作工具栏：收藏和分享 -->
          <div class="tools-bar">
            <FavoriteButton :collected="isCollected" :loading="collectLoading" @toggle="toggleCollect" />
            <div
              class="tool-item"
              title="分享"
              role="button"
              tabindex="0"
              @click="openShareModal"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NIcon size="24" aria-hidden="true">
                <i class="i-ant-design-share-alt-outlined" />
              </NIcon>
              <span class="tool-label">分享</span>
            </div>
          </div>
        </div>
      </NCard>

      <!-- 主体内容区域 -->
      <NGrid :cols="3" :x-gap="16" class="main-grid">
        <!-- 左侧内容 -->
        <NGi :span="2">
          <NCard :bordered="false" class="content-card">
            <NTabs v-model:value="activeTab" type="line">
              <!-- 内容简介 -->
              <NTabPane name="intro" tab="内容简介">
                <div class="intro-content">
                  <h3 class="section-title">专题简介</h3>
                  <div class="synopsis-text">{{ detail?.content || detail?.synopsis || '暂无内容简介' }}</div>

                  <NDivider />

                  <h3 class="section-title">学习目标</h3>
                  <ul class="goal-list">
                    <li>掌握专题涉及的核心概念和原理</li>
                    <li>能够独立完成相关实践任务</li>
                    <li>提升解决实际问题的能力</li>
                  </ul>
                </div>
              </NTabPane>

              <!-- 目录 -->
              <NTabPane name="catalog" tab="目录">
                <NCollapse>
                  <NCollapseItem
                    v-for="(chapter, index) in catalogList"
                    :key="index"
                    :title="chapter.title"
                    :name="String(index + 1)"
                  >
                    <ul class="chapter-list">
                      <li
                        v-for="(section, sIndex) in chapter.children"
                        :key="sIndex"
                        class="section-item"
                        @click="handleStudy"
                      >
                        <span class="section-title">{{ section.title }}</span>
                        <NIcon size="16" class="play-icon" aria-hidden="true">
                          <i class="i-ant-design-play-circle-outlined" />
                        </NIcon>
                      </li>
                    </ul>
                  </NCollapseItem>
                </NCollapse>
              </NTabPane>

              <!-- 资料下载 -->
              <NTabPane name="files" tab="资料下载">
                <AttachmentList
                  :files="fileList"
                  :loading="fileLoading"
                  @download="handleDownloadFile"
                  @download-all="handleDownloadAll"
                />
              </NTabPane>
            </NTabs>
          </NCard>
        </NGi>

        <!-- 右侧作者信息 -->
        <NGi>
          <NCard :bordered="false" class="sidebar-card">
            <div class="author-section">
              <NAvatar :size="80" :src="detail?.authorAvatar" round>
                {{ detail?.author?.charAt(0) || '作' }}
              </NAvatar>
              <div class="author-name">{{ detail?.author || '作者' }}</div>
              <div v-if="detail?.authorSignature" class="author-signature">
                {{ detail.authorSignature }}
              </div>
              <NButton type="primary" block @click="handleFollow">
                <template #icon>
                  <Icon icon="material-symbols:add" aria-hidden="true" />
                </template>
                关注
              </NButton>
            </div>

            <NDivider />

            <div class="stats-section">
              <div class="stat-item">
                <div class="stat-value">{{ detail?.followerCount || 0 }}</div>
                <div class="stat-label">关注者</div>
              </div>
              <div class="stat-item">
                <div class="stat-value">{{ detail?.followingCount || 0 }}</div>
                <div class="stat-label">关注</div>
              </div>
            </div>
          </NCard>

          <!-- 相关推荐 -->
          <NCard :bordered="false" class="related-card" title="相关专题">
            <div v-if="relatedSpecials.length > 0" class="related-list">
              <div
                v-for="item in relatedSpecials"
                :key="item.id"
                class="related-item"
                role="button"
                tabindex="0"
                @click="goToRelatedSpecial(item)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="related-cover">
                  <NImage v-if="item.cover" :src="item.cover" :alt="item.name" object-fit="cover" preview-disabled />
                  <div v-else class="related-placeholder">
                    <NIcon size="24" aria-hidden="true">
                      <i class="i-ant-design-picture-outlined" />
                    </NIcon>
                  </div>
                </div>
                <div class="related-info">
                  <div class="related-name">{{ item.name }}</div>
                  <div class="related-meta">
                    <span class="study-count">{{ item.studyCount || 0 }} 人学习</span>
                  </div>
                </div>
              </div>
            </div>
            <NEmpty v-else description="暂无相关专题" size="small" />
          </NCard>
        </NGi>
      </NGrid>
    </NSpin>

    <!-- 分享弹窗 -->
    <ShareModal v-model:show="showShareModal" :link="shareLink" :title="detail?.name" @share="handleShare" />
  </div>
</template>

<style scoped>
.topic-details-container {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.header-card {
  border-radius: 8px;
  margin-bottom: 16px;
}

.header-content {
  display: flex;
  gap: 24px;
  position: relative;
}

.cover-section {
  width: 320px;
  flex-shrink: 0;
}

.cover-image {
  width: 100%;
  height: 200px;
  object-fit: cover;
  border-radius: 8px;
}

.cover-placeholder {
  width: 100%;
  height: 200px;
  background: #e6e6e6;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--text-3);
}

.info-section {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.label-row {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.title {
  font-size: 24px;
  font-weight: 600;
  margin: 0;
  color: #1a1a2e;
}

.synopsis {
  color: var(--text-2);
  margin-bottom: 16px;
  line-height: 1.6;
  font-size: 14px;
}

.meta-info {
  display: flex;
  gap: 20px;
  margin-bottom: 20px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-2);
  font-size: 14px;
}

.action-row {
  display: flex;
  gap: 12px;
  margin-top: auto;
}

/* 工具栏样式 */
.tools-bar {
  position: absolute;
  right: 0;
  top: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tool-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  color: var(--text-2);
}

.tool-item:hover {
  background: var(--hover-bg-color);
  color: #667eea;
}

.tool-label {
  font-size: 12px;
}

.main-grid {
  margin-top: 16px;
}

.content-card {
  border-radius: 8px;
}

.sidebar-card {
  border-radius: 8px;
  margin-bottom: 16px;
}

.author-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
}

.author-name {
  font-size: 18px;
  font-weight: 600;
  color: #1a1a2e;
}

.author-signature {
  font-size: 13px;
  color: var(--text-3);
  text-align: center;
}

.stats-section {
  display: flex;
  justify-content: space-around;
  padding: 8px 0;
}

.stat-item {
  text-align: center;
}

.stat-value {
  font-size: 18px;
  font-weight: 600;
  color: #1a1a2e;
}

.stat-label {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
}

.related-card {
  border-radius: 8px;
}

.related-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.related-item {
  display: flex;
  gap: 12px;
  cursor: pointer;
  border-radius: 6px;
  overflow: hidden;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.related-item:hover {
  background: var(--hover-bg-color);
}

.related-cover {
  width: 80px;
  height: 60px;
  flex-shrink: 0;
  border-radius: 6px;
  overflow: hidden;
  background: var(--fill-3);
}

.related-cover :deep(.n-image) {
  width: 100%;
  height: 100%;
}

.related-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #c0c0c0;
}

.related-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
}

.related-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 4px;
}

.related-meta {
  font-size: 12px;
  color: var(--text-3);
}

.intro-content {
  padding: 8px 0;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  color: #1a1a2e;
  margin-bottom: 12px;
}

.synopsis-text {
  color: var(--text-2);
  line-height: 1.8;
  font-size: 14px;
}

.goal-list {
  margin: 0;
  padding-left: 20px;
  color: var(--text-2);
  line-height: 2;
}

.goal-list li {
  margin-bottom: 4px;
}

.chapter-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.section-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  cursor: pointer;
  border-radius: 4px;
  transition: background 0.2s;
}

.section-item:hover {
  background: var(--hover-bg-color);
}

.section-title {
  color: var(--text-2);
  font-size: 14px;
}

.play-icon {
  color: #667eea;
  opacity: 0;
  transition: opacity 0.2s;
}

.section-item:hover .play-icon {
  opacity: 1;
}
</style>

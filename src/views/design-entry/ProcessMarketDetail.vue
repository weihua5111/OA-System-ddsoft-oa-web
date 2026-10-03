/** * 流程详情页面 * 展示流程模板详细信息，支持安装和试用 */
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NButton, NCard, NCarousel, NEmpty, NImage, NImageGroup, NSpin, NTag, useMessage } from 'naive-ui';
import { fetchGetProcessDetails, fetchInstallProcess, fetchLoadProcates } from '@/service/api/flow';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

defineOptions({ name: 'ProcessMarketDetail' });

const route = useRoute();
const message = useMessage();

// 状态
const loading = ref(false);
const installLoading = ref(false);

// 流程数据
const processData = ref<ProcessDetails | null>(null);

// 预览图列表
const previewImages = ref<string[]>([]);

// 分类名称
const groupName = ref('');

// 市场分类数据
const marketClassOptions = ref<{ value: string; title: string }[]>([]);

// 图片基础URL
const imgUrl = '/api';

// 接口类型
interface ProcessDetails {
  id: number;
  name: string;
  group: string;
  version: string;
  introduce: string;
  description: string;
  cover: string;
  preview: string;
  pricing: string;
  pricingTime: string;
  canTry: number;
}

interface TreeNode {
  value?: string;
  title?: string;
  children?: TreeNode[];
}

// 计算属性
const hasPreview = computed(() => previewImages.value.length > 0);

// 方法
async function loadMarketClass() {
  try {
    const res = await fetchLoadProcates();
    if (res.code === 200) {
      flattenClassData(res.data || [], marketClassOptions.value);
    }
  } catch {
    console.error('加载市场分类失败');
  }
}

function flattenClassData(data: TreeNode[], result: { value: string; title: string }[]) {
  for (const item of data) {
    result.push({ value: item.value || '', title: item.title || '' });
    if (item.children && item.children.length > 0) {
      flattenClassData(item.children, result);
    }
  }
}

function findGroupName(group: string): string {
  const classItem = marketClassOptions.value.find(c => c.value === group);
  return classItem?.title || '';
}

async function loadProcessDetails() {
  const id = route.query.id;
  if (!id) {
    message.warning('缺少流程ID参数');
    return;
  }

  loading.value = true;
  try {
    const res = await fetchGetProcessDetails({ id: Number(id) });
    if (res.code === 200) {
      processData.value = res.data;
      groupName.value = findGroupName(res.data?.group || '');
      if (res.data?.preview) {
        previewImages.value = res.data.preview.split(',').filter(Boolean);
      }
    } else {
      message.error(res.msg || '加载流程详情失败');
    }
  } catch {
    message.error('加载流程详情失败');
  } finally {
    loading.value = false;
  }
}

async function handleInstall() {
  if (!processData.value) return;
  installLoading.value = true;
  try {
    const res = await fetchInstallProcess({ id: processData.value.id });
    if (res.code === 200) {
      message.success('安装成功');
    } else {
      message.error(res.msg || '安装失败');
    }
  } catch {
    message.error('安装失败');
  } finally {
    installLoading.value = false;
  }
}

function handleTrial() {
  message.info('试用功能开发中');
}

function openCustomerService() {
  window.open('https://chat.example.com', '_blank');
}

function formatPrice(): string {
  if (!processData.value?.pricing || processData.value.pricing === '') {
    return processData.value?.pricingTime === '1' ? '免费/年' : '免费/永久';
  }
  const timeText = processData.value.pricingTime === '1' ? '年' : '永久';
  return `${processData.value.pricing}元/${timeText}`;
}

function formatTrial(): string {
  if (!processData.value?.canTry || processData.value.canTry <= 0) return '不支持试用';
  return `试用${processData.value.canTry}次`;
}

// 生命周期
onMounted(async () => {
  await loadMarketClass();
  loadProcessDetails();
});
</script>

<template>
  <div class="process-detail-container">
    <NSpin :show="loading">
      <template v-if="processData">
        <!-- 顶部信息 -->
        <NCard :bordered="false" class="mb-4">
          <div class="process-header">
            <div class="process-icon">
              <img v-if="processData.cover" :src="imgUrl + processData.cover" alt="流程封面" class="icon-img" />
              <div v-else class="icon-placeholder">
                <NIcon aria-hidden="true"><i class="i-material-symbols:account-tree-outline" /></NIcon>
              </div>
            </div>
            <div class="process-info">
              <div class="process-name-row">
                <span class="process-name">{{ processData.name }}</span>
                <NTag v-if="processData.version" type="success" size="small">V{{ processData.version }}</NTag>
                <span class="process-price">{{ formatPrice() }}</span>
              </div>
              <div class="process-desc">{{ processData.introduce }}</div>
              <div class="process-tags">
                <NTag v-if="groupName" type="warning">{{ groupName }}</NTag>
              </div>
            </div>
            <div class="process-actions">
              <NButton type="primary" size="large" :loading="installLoading" @click="handleInstall">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols:download" /></NIcon>
                </template>
                安装
              </NButton>
              <NButton v-if="processData.canTry && processData.canTry > 0" size="large" @click="handleTrial">
                {{ formatTrial() }}
              </NButton>
              <NButton size="large" @click="openCustomerService">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols:chat-outline" /></NIcon>
                </template>
                在线客服
              </NButton>
            </div>
          </div>
        </NCard>

        <!-- 预览图 -->
        <NCard v-if="hasPreview" :bordered="false" class="mb-4">
          <template #header>
            <span class="section-title">流程预览</span>
          </template>
          <NCarousel show-arrow autoplay>
            <NImageGroup>
              <div v-for="(img, index) in previewImages" :key="index" class="preview-item">
                <NImage
                  :src="imgUrl + img"
                  object-fit="contain"
                  class="preview-image"
                  :preview-src-list="previewImages.map(i => imgUrl + i)"
                />
              </div>
            </NImageGroup>
          </NCarousel>
        </NCard>

        <!-- 详细介绍 -->
        <NCard :bordered="false">
          <template #header>
            <span class="section-title">软件介绍</span>
          </template>
          <div
            v-if="processData.description"
            class="process-introduce"
            v-html="sanitizeRichTextHtml(processData.description)"
          ></div>
          <NEmpty v-else description="暂无详细介绍" />
        </NCard>
      </template>
      <NEmpty v-else description="流程不存在" />
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.process-detail-container {
  padding: 16px;
  max-width: 1440px;
  margin: 0 auto;
}

.mb-4 {
  margin-bottom: 16px;
}

.process-header {
  display: flex;
  align-items: center;
  gap: 20px;
}

.process-icon {
  flex-shrink: 0;

  .icon-img {
    width: 80px;
    height: 80px;
    border-radius: 12px;
    object-fit: cover;
  }

  .icon-placeholder {
    width: 80px;
    height: 80px;
    border-radius: 12px;
    background: #f5f5f5;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #999;
  }
}

.process-info {
  flex: 1;
  min-width: 0;

  .process-name-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 8px;
  }

  .process-name {
    font-size: 20px;
    font-weight: 600;
    color: #333;
  }

  .process-price {
    font-size: 16px;
    font-weight: 600;
    color: #ff4d4f;
  }

  .process-desc {
    font-size: 14px;
    color: #666;
    margin-bottom: 12px;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .process-tags {
    display: flex;
    gap: 8px;
  }
}

.process-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.section-title {
  font-size: 18px;
  font-weight: 600;
  color: #007bff;
}

.preview-item {
  height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fafafa;
  border-radius: 8px;
}

.preview-image {
  max-width: 100%;
  max-height: 100%;
}

.process-introduce {
  font-size: 14px;
  line-height: 1.8;
  color: #333;

  :deep(p) {
    margin-bottom: 12px;
  }

  :deep(img) {
    max-width: 100%;
    height: auto;
  }
}
</style>

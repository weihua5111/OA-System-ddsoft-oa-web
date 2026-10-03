/** * 表单详情页面 * 展示表单模板详细信息，支持安装和试用 */
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NButton, NCard, NCarousel, NEmpty, NImage, NImageGroup, NSpin, NTag, useMessage } from 'naive-ui';
import { getFormDetails } from '@/service/api/formDesign/formDesign';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

defineOptions({ name: 'FormMarketDetail' });

const route = useRoute();
const message = useMessage();

// 状态
const loading = ref(false);
const installLoading = ref(false);

// 表单数据
const formData = ref<FormDetails | null>(null);

// 预览图列表
const previewImages = ref<string[]>([]);

// 图片基础URL
const imgUrl = '/api';

// 接口类型
interface FormDetails {
  formId: number;
  formName: string;
  formGroupName: string;
  description: string;
  introduce: string;
  cover: string;
  preview: string;
  pricing: string;
  pricingTime: string;
  formVersion: string;
  canTry: number;
}

// 计算属性
const hasPreview = computed(() => previewImages.value.length > 0);

// 方法
async function loadFormDetails() {
  const formId = route.query.formId;
  if (!formId) {
    message.warning('缺少表单ID参数');
    return;
  }

  loading.value = true;
  try {
    const res = await getFormDetails({ formId: Number(formId) });
    if (res.code === 200) {
      formData.value = res.data;
      if (res.data?.preview) {
        previewImages.value = res.data.preview.split(',').filter(Boolean);
      }
    } else {
      message.error(res.msg || '加载表单详情失败');
    }
  } catch {
    message.error('加载表单详情失败');
  } finally {
    loading.value = false;
  }
}

async function handleInstall() {
  // TODO: 表单市场功能待迁移到旧版 API 后重新接入
  message.warning('安装功能暂未启用');
  installLoading.value = false;
}

function handleTrial() {
  message.info('试用功能开发中');
}

function openCustomerService() {
  window.open('https://chat.example.com', '_blank');
}

function formatPrice(): string {
  if (!formData.value?.pricing || formData.value.pricing === '0' || formData.value.pricing === '') {
    return formData.value?.pricingTime === '1' ? '免费/年' : '免费/永久';
  }
  const timeText = formData.value.pricingTime === '1' ? '年' : '永久';
  return `${formData.value.pricing}元/${timeText}`;
}

function formatTrial(): string {
  if (!formData.value?.canTry || formData.value.canTry <= 0) return '不支持试用';
  return `试用${formData.value.canTry}次`;
}

// 生命周期
onMounted(() => {
  loadFormDetails();
});
</script>

<template>
  <div class="form-detail-container">
    <NSpin :show="loading">
      <template v-if="formData">
        <!-- 顶部信息 -->
        <NCard :bordered="false" class="mb-4">
          <div class="form-header">
            <div class="form-icon">
              <img v-if="formData.cover" :src="imgUrl + formData.cover" alt="表单封面" class="icon-img" />
              <div v-else class="icon-placeholder">
                <NIcon aria-hidden="true"><i class="i-material-symbols:article-outline" /></NIcon>
              </div>
            </div>
            <div class="form-info">
              <div class="form-name-row">
                <span class="form-name">{{ formData.formName }}</span>
                <NTag v-if="formData.formVersion" type="success" size="small">V{{ formData.formVersion }}</NTag>
                <span class="form-price">{{ formatPrice() }}</span>
              </div>
              <div class="form-desc">{{ formData.description }}</div>
              <div class="form-tags">
                <NTag v-if="formData.formGroupName" type="warning">{{ formData.formGroupName }}</NTag>
              </div>
            </div>
            <div class="form-actions">
              <NButton type="primary" size="large" :loading="installLoading" @click="handleInstall">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols:download" /></NIcon>
                </template>
                安装
              </NButton>
              <NButton v-if="formData.canTry && formData.canTry > 0" size="large" @click="handleTrial">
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
            <span class="section-title">表单预览</span>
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
          <div v-if="formData.introduce" class="form-introduce" v-html="sanitizeRichTextHtml(formData.introduce)"></div>
          <NEmpty v-else description="暂无详细介绍" />
        </NCard>
      </template>
      <NEmpty v-else description="表单不存在" />
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.form-detail-container {
  padding: 16px;
  max-width: 1440px;
  margin: 0 auto;
}

.mb-4 {
  margin-bottom: 16px;
}

.form-header {
  display: flex;
  align-items: center;
  gap: 20px;
}

.form-icon {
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

.form-info {
  flex: 1;
  min-width: 0;

  .form-name-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 8px;
  }

  .form-name {
    font-size: 20px;
    font-weight: 600;
    color: #333;
  }

  .form-price {
    font-size: 16px;
    font-weight: 600;
    color: #ff4d4f;
  }

  .form-desc {
    font-size: 14px;
    color: #666;
    margin-bottom: 12px;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .form-tags {
    display: flex;
    gap: 8px;
  }
}

.form-actions {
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

.form-introduce {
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

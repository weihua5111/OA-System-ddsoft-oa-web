<template>
  <div class="form-market-detail">
    <n-spin :show="loading">
      <n-empty v-if="!loading && !formData.id" description="表单不存在" />

      <template v-else-if="formData.id">
        <!-- 返回按钮 -->
        <n-button quaternary @click="handleBack" style="margin-bottom: 16px">
          <template #icon>
            <n-icon aria-hidden="true"><NIcon aria-hidden="true"><ArrowBackOutline /></NIcon></n-icon>
          </template>
          返回
        </n-button>

        <n-grid :x-gap="24" :cols="3">
          <!-- 左侧表单预览 -->
          <n-gi :span="2">
            <n-card class="preview-card">
              <div class="form-preview">
                <div class="cover-wrapper">
                  <img v-if="formData.coverImage" :src="formData.coverImage" :alt="formData.formName" />
                  <div v-else class="default-cover">
                    <n-icon size="64" aria-hidden="true"><Icon icon="ion:apps" aria-hidden="true" /></n-icon>
                    <n-text>表单封面</n-text>
                  </div>
                </div>
              </div>
            </n-card>
          </n-gi>

          <!-- 右侧信息 -->
          <n-gi>
            <n-card class="info-card">
              <template #header>
                <n-space vertical :size="8">
                  <n-text strong style="font-size: 20px">{{ formData.formName }}</n-text>
                  <n-space>
                    <n-tag v-if="formData.isFree" type="success" size="small">免费</n-tag>
                    <n-tag v-if="formData.recommend === '1'" type="warning" size="small">推荐</n-tag>
                    <n-tag v-if="formData.boutique === '1'" type="info" size="small">精品</n-tag>
                    <n-tag v-if="formData.selected === '1'" type="error" size="small">精选</n-tag>
                  </n-space>
                </n-space>
              </template>

              <n-space vertical :size="12">
                <!-- 价格 -->
                <n-space align="center">
                  <n-text depth="3">价格:</n-text>
                  <n-text strong type="error" style="font-size: 18px">
                    {{ formData.price > 0 ? `¥${formData.price}` : '免费' }}
                  </n-text>
                </n-space>

                <!-- 评分 -->
                <n-space align="center">
                  <n-text depth="3">评分:</n-text>
                  <n-rate :value="formData.score || 5" readonly size="small" />
                  <n-text>{{ formatScore(formData.score) }}</n-text>
                </n-space>

                <!-- 浏览量 -->
                <n-space align="center">
                  <n-text depth="3">浏览量:</n-text>
                  <n-text>{{ formData.viewCount || 0 }}</n-text>
                </n-space>

                <!-- 使用量 -->
                <n-space align="center">
                  <n-text depth="3">使用量:</n-text>
                  <n-text>{{ formData.useCount || 0 }}</n-text>
                </n-space>

                <!-- 收藏数 -->
                <n-space align="center">
                  <n-text depth="3">收藏数:</n-text>
                  <n-text>{{ formData.favoriteCount || 0 }}</n-text>
                </n-space>

                <!-- 描述 -->
                <n-divider />
                <n-text depth="3">描述:</n-text>
                <n-text>{{ formData.description || '暂无描述' }}</n-text>

                <!-- 操作按钮 -->
                <n-divider />
                <n-space vertical :size="8" style="width: 100%">
                  <n-button type="primary" block @click="handleUse">立即使用</n-button>
                  <n-button block @click="handleFavorite">
                    <template #icon>
                      <n-icon aria-hidden="true">
                        <Heart v-if="formData.isFavorited" />
                        <HeartOutline v-else />
                      </n-icon>
                    </template>
                    {{ formData.isFavorited ? '已收藏' : '收藏' }}
                  </n-button>
                  <n-button block @click="handlePreview">预览表单</n-button>
                </n-space>
              </n-space>
            </n-card>
          </n-gi>
        </n-grid>
      </template>
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  ArrowBackOutline
} from '@vicons/ionicons5';;;
import { useMessage } from 'naive-ui';

import {
  fetchFormMarketDetail,
  toggleFormMarketFavorite,
  useFormFromMarket
} from '@/service/api/onlineform/formMarket';
import type { FormMarketVo } from '@/service/api/onlineform/formMarket';

const router = useRouter();
const route = useRoute();
const message = useMessage();

const loading = ref(false);
const formData = reactive<Partial<FormMarketVo>>({});

async function loadFormDetail() {
  const id = route.params.id as string;
  if (!id) return;

  loading.value = true;
  try {
    const res = await fetchFormMarketDetail(id);
    Object.assign(formData, res.data);
  } catch {
    message.error('加载表单详情失败');
  } finally {
    loading.value = false;
  }
}

function handleBack() {
  router.back();
}

async function handleFavorite() {
  if (!formData.id) return;
  try {
    await toggleFormMarketFavorite(formData.id);
    formData.isFavorited = !formData.isFavorited;
    message.success(formData.isFavorited ? '已收藏' : '已取消收藏');
  } catch {
    message.error('操作失败');
  }
}

async function handleUse() {
  if (!formData.id) return;
  try {
    await useFormFromMarket(formData.id);
    message.success('已添加到我的应用');
  } catch {
    message.error('使用失败');
  }
}

function handlePreview() {
  message.info('预览功能开发中');
}

onMounted(() => {
  loadFormDetail();
});

const formatScore = (score?: number) => {
  return (score || 5.0).toFixed(1);
};
</script>

<style scoped>
.form-market-detail {
  padding: 16px;
}

.preview-card {
  height: 100%;
}

.form-preview {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 400px;
}

.cover-wrapper {
  width: 100%;
  max-width: 400px;
  border-radius: 8px;
  overflow: hidden;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.cover-wrapper img {
  width: 100%;
  height: auto;
  display: block;
}

.default-cover {
  height: 300px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.8);
  gap: 16px;
}

.info-card {
  position: sticky;
  top: 16px;
}
</style>

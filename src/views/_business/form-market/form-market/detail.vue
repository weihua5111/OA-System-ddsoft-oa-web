<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { ArrowBackOutline } from '@vicons/ionicons5';
import {
  fetchFormMarketDetail,
  favoriteFormMarket,
  unfavoriteFormMarket,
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
    // service 层收藏/取消收藏是两个端点，按当前收藏状态分别调用
    if (formData.isFavorited) {
      await unfavoriteFormMarket(String(formData.id));
      formData.isFavorited = false;
      message.success('已取消收藏');
    } else {
      await favoriteFormMarket(String(formData.id));
      formData.isFavorited = true;
      message.success('已收藏');
    }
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

<template>
  <div class="form-market-detail">
    <NSpin :show="loading">
      <NEmpty v-if="!loading && !formData.id" description="表单不存在" />

      <template v-else-if="formData.id">
        <!-- 返回按钮 -->
        <NButton quaternary style="margin-bottom: 16px" @click="handleBack">
          <template #icon>
            <NIcon aria-hidden="true">
              <NIcon aria-hidden="true"><ArrowBackOutline /></NIcon>
            </NIcon>
          </template>
          返回
        </NButton>

        <NGrid :x-gap="24" :cols="3">
          <!-- 左侧表单预览 -->
          <NGi :span="2">
            <NCard class="preview-card">
              <div class="form-preview">
                <div class="cover-wrapper">
                  <img v-if="formData.coverImage" :src="formData.coverImage" :alt="formData.formName" />
                  <div v-else class="default-cover">
                    <NIcon size="64" aria-hidden="true"><Icon icon="ion:apps" aria-hidden="true" /></NIcon>
                    <NText>表单封面</NText>
                  </div>
                </div>
              </div>
            </NCard>
          </NGi>

          <!-- 右侧信息 -->
          <NGi>
            <NCard class="info-card">
              <template #header>
                <NSpace vertical :size="8">
                  <NText strong style="font-size: 20px">{{ formData.formName }}</NText>
                  <NSpace>
                    <NTag v-if="formData.isFree" type="success" size="small">免费</NTag>
                    <NTag v-if="formData.recommend === '1'" type="warning" size="small">推荐</NTag>
                    <NTag v-if="formData.boutique === '1'" type="info" size="small">精品</NTag>
                    <NTag v-if="formData.selected === '1'" type="error" size="small">精选</NTag>
                  </NSpace>
                </NSpace>
              </template>

              <NSpace vertical :size="12">
                <!-- 价格 -->
                <NSpace align="center">
                  <NText depth="3">价格:</NText>
                  <NText strong type="error" style="font-size: 18px">
                    {{ (formData.price ?? 0) > 0 ? `¥${formData.price}` : '免费' }}
                  </NText>
                </NSpace>

                <!-- 评分 -->
                <NSpace align="center">
                  <NText depth="3">评分:</NText>
                  <NRate :value="formData.score || 5" readonly size="small" />
                  <NText>{{ formatScore(formData.score) }}</NText>
                </NSpace>

                <!-- 浏览量 -->
                <NSpace align="center">
                  <NText depth="3">浏览量:</NText>
                  <NText>{{ formData.viewCount || 0 }}</NText>
                </NSpace>

                <!-- 使用量 -->
                <NSpace align="center">
                  <NText depth="3">使用量:</NText>
                  <NText>{{ formData.useCount || 0 }}</NText>
                </NSpace>

                <!-- 收藏数 -->
                <NSpace align="center">
                  <NText depth="3">收藏数:</NText>
                  <NText>{{ formData.favoriteCount || 0 }}</NText>
                </NSpace>

                <!-- 描述 -->
                <NDivider />
                <NText depth="3">描述:</NText>
                <NText>{{ formData.description || '暂无描述' }}</NText>

                <!-- 操作按钮 -->
                <NDivider />
                <NSpace vertical :size="8" style="width: 100%">
                  <NButton type="primary" block @click="handleUse">立即使用</NButton>
                  <NButton block @click="handleFavorite">
                    <template #icon>
                      <NIcon aria-hidden="true">
                        <Heart v-if="formData.isFavorited" />
                        <HeartOutline v-else />
                      </NIcon>
                    </template>
                    {{ formData.isFavorited ? '已收藏' : '收藏' }}
                  </NButton>
                  <NButton block @click="handlePreview">预览表单</NButton>
                </NSpace>
              </NSpace>
            </NCard>
          </NGi>
        </NGrid>
      </template>
    </NSpin>
  </div>
</template>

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

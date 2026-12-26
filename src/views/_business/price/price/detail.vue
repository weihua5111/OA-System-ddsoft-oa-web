<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NDescriptions, NDescriptionsItem, NEmpty, NSpace, NTable, NTag, useMessage } from 'naive-ui';
import { fetchPriceDetail } from '@/service/api/modules/product';
import type { PriceDetail } from '@/types/api/product';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
const router = useRouter();
const route = useRoute();
const message = useMessage();

const priceData = ref<PriceDetail>({});

const loadData = async () => {
  const priceId = (route.params.priceId as string) || (route.query.priceId as string);
  if (!priceId) {
    message.error('参数错误');
    return;
  }
  try {
    const res = await fetchPriceDetail(priceId);
    if (res) {
      // 历史代码直接把 flat 响应对象赋给详情模型（运行时实际取的是信封对象，属存量缺陷）；
      // 本次仅做类型收敛，不改变赋值路径，修复需另开任务。
      priceData.value = res as unknown as PriceDetail;
    }
  } catch {
    message.error('加载商品详情失败');
  }
};

const formatDate = (date?: string | null) => {
  if (!date) return '-';
  return date.replace('T', ' ').substring(0, 19);
};

const goToProduct = () => {
  if (priceData.value.selectedProductId) {
    router.push(`/product/detail/${priceData.value.selectedProductId}`);
  }
};

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="price-detail-container">
    <div v-if="priceData.priceId" class="detail-main">
      <!-- 商品信息卡片 -->
      <NCard title="商品信息" class="info-card">
        <NDescriptions :column="3" label-placement="left">
          <NDescriptionsItem label="商品名称">{{ priceData.name || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="关联产品">{{ priceData.productName || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="版本">{{ priceData.selectedVersionName || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="状态">
            <NTag :type="priceData.state === 0 ? 'success' : 'warning'" size="small">
              {{ priceData.state === 0 ? '上线' : '下线' }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="新建人">{{ priceData.createBy || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="创建时间">{{ formatDate(priceData.createDate) }}</NDescriptionsItem>
        </NDescriptions>
      </NCard>

      <!-- 规格参数 -->
      <NCard v-if="priceData.params?.length" title="规格参数" class="info-card">
        <ElTable :data="priceData.params" :bordered="false" size="small">
          <ElTableColumn key="paramName" title="规格名称" />
          <ElTableColumn key="paramPrice" title="单价">
            <template #default="{ row }">¥{{ row.paramPrice || 0 }}</template>
          </ElTableColumn>
          <ElTableColumn key="paramUnit" title="单位" />
        </ElTable>
      </NCard>

      <!-- 用户价格等级 -->
      <NCard v-if="priceData.userCoefficient?.length" title="用户价格等级" class="info-card">
        <ElTable :data="priceData.userCoefficient" :bordered="false" size="small">
          <ElTableColumn key="userStarLevel" title="等级名称" />
          <ElTableColumn title="单价">
            <template #default="{ row }">¥{{ row.userLevelPrice || 0 }}</template>
          </ElTableColumn>
        </ElTable>
      </NCard>

      <!-- 商品文案 -->
      <NCard v-if="priceData.copywriting" title="商品文案" class="info-card">
        <div v-if="priceData.copywriting.title" class="copywriting-title">{{ priceData.copywriting.title }}</div>
        <div
          v-if="priceData.copywriting.content"
          class="copywriting-content"
          v-html="sanitizeRichTextHtml(priceData.copywriting.content)"
        ></div>
      </NCard>

      <!-- 操作 -->
      <div class="action-bar">
        <NSpace>
          <NButton @click="router.back()">返回</NButton>
          <NButton type="primary" @click="goToProduct">查看产品</NButton>
        </NSpace>
      </div>
    </div>

    <NEmpty v-else description="加载中..." style="margin-top: 80px" />
  </div>
</template>

<style scoped>
.price-detail-container {
  padding: 20px;
  max-width: 1200px;
  margin: 0 auto;
}

.detail-main {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.info-card {
  border-radius: 8px;
}

.copywriting-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
}

.copywriting-content {
  color: var(--text-2);
  line-height: 1.8;
}

.action-bar {
  display: flex;
  justify-content: flex-end;
  padding: 8px 0;
}
</style>

<template>
  <div class="price-detail-container">
    <div class="detail-main" v-if="priceData.priceId">
      <!-- 商品信息卡片 -->
      <n-card title="商品信息" class="info-card">
        <n-descriptions :column="3" label-placement="left">
          <n-descriptions-item label="商品名称">{{ priceData.name || '-' }}</n-descriptions-item>
          <n-descriptions-item label="关联产品">{{ priceData.productName || '-' }}</n-descriptions-item>
          <n-descriptions-item label="版本">{{ priceData.selectedVersionName || '-' }}</n-descriptions-item>
          <n-descriptions-item label="状态">
            <n-tag :type="priceData.state === 0 ? 'success' : 'warning'" size="small">
              {{ priceData.state === 0 ? '上线' : '下线' }}
            </n-tag>
          </n-descriptions-item>
          <n-descriptions-item label="新建人">{{ priceData.createBy || '-' }}</n-descriptions-item>
          <n-descriptions-item label="创建时间">{{ formatDate(priceData.createDate) }}</n-descriptions-item>
        </n-descriptions>
      </n-card>

      <!-- 规格参数 -->
      <n-card title="规格参数" class="info-card" v-if="priceData.params?.length">
        <n-table :data="priceData.params" :bordered="false" size="small">
          <n-table-column title="规格名称" key="paramName" />
          <n-table-column title="单价" key="paramPrice">
            <template #default="{ row }">¥{{ row.paramPrice || 0 }}</template>
          </n-table-column>
          <n-table-column title="单位" key="paramUnit" />
        </n-table>
      </n-card>

      <!-- 用户价格等级 -->
      <n-card title="用户价格等级" class="info-card" v-if="priceData.userCoefficient?.length">
        <n-table :data="priceData.userCoefficient" :bordered="false" size="small">
          <n-table-column title="等级名称" key="userStarLevel" />
          <n-table-column title="单价">
            <template #default="{ row }">¥{{ row.userLevelPrice || 0 }}</template>
          </n-table-column>
        </n-table>
      </n-card>

      <!-- 商品文案 -->
      <n-card title="商品文案" class="info-card" v-if="priceData.copywriting">
        <div v-if="priceData.copywriting.title" class="copywriting-title">{{ priceData.copywriting.title }}</div>
        <div v-if="priceData.copywriting.content" class="copywriting-content" v-html="priceData.copywriting.content"></div>
      </n-card>

      <!-- 操作 -->
      <div class="action-bar">
        <n-space>
          <n-button @click="$router.back()">返回</n-button>
          <n-button type="primary" @click="goToProduct">查看产品</n-button>
        </n-space>
      </div>
    </div>

    <n-empty v-else description="加载中..." style="margin-top: 80px" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { NCard, NDescriptions, NDescriptionsItem, NTag, NTable, NTableColumn, NSpace, NButton, NEmpty, useMessage } from 'naive-ui';
import { fetchPriceDetail } from '@/service/api/modules/product';
import type { PriceDetail } from '@/types/api/product';

const router = useRouter();
const route = useRoute();
const message = useMessage();

const priceData = ref<PriceDetail>({});

const loadData = async () => {
  const priceId = route.params.priceId as string || route.query.priceId as string;
  if (!priceId) {
    message.error('参数错误');
    return;
  }
  try {
    const res = await fetchPriceDetail(priceId);
    if (res) {
      priceData.value = res;
    }
  } catch {
    message.error('加载商品详情失败');
  }
};

const formatDate = (date: string) => {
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
  color: #333;
  margin-bottom: 12px;
}

.copywriting-content {
  color: #666;
  line-height: 1.8;
}

.action-bar {
  display: flex;
  justify-content: flex-end;
  padding: 8px 0;
}
</style>

/**
 * 表单市场页面
 * 提供表单模板的浏览、筛选和安装功能
 */
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NEmpty,
  NGrid,
  NGridItem,
  NImage,
  NInput,
  NPagination,
  NSpace,
  NSpin,
  NTag,
  NCarousel,
  useMessage
} from 'naive-ui';
import { fetchGetFormDesignPage, fetchGetSubclassListValue } from '@/service/api/formDesign';

defineOptions({ name: 'FormMarket' });

const route = useRoute();
const message = useMessage();

// 状态
const loading = ref(false);

// 筛选条件
const categoryIndex = ref('all');
const tagIndex = ref('all');
const industryIndex = ref('all');
const payIndex = ref('all');

// 搜索
const searchValue = ref('');
const lastSearchTimer = ref<number | null>(null);

// 分类选项
const categoryOptions = ref<{ value: string; name: string }[]>([{ value: 'all', name: '全部' }]);
const tagOptions = ref<{ value: string; name: string }[]>([{ value: 'all', name: '全部' }]);
const industryOptions = ref<{ value: string; name: string }[]>([{ value: 'all', name: '全部' }]);
const payOptions = [
  { value: 'all', name: '全部' },
  { value: '0', name: '免费' },
  { value: '1', name: '付费' }
];

// 分页
const pageNo = ref(1);
const pageSize = ref(15);
const total = ref(0);

// 数据
const formList = ref<FormItem[]>([]);
const carouselList = ref<{ img: string; imgUrl?: string }[]>([]);

// 图片基础URL
const imgUrl = '/api';

// 接口类型
interface FormItem {
  formId: number;
  formName: string;
  formGroupName: string;
  description: string;
  cover: string;
  photo: string;
  createUserName: string;
  pricing: string;
  pricingTime: string;
}

// 计算属性
const filteredList = computed(() => formList.value);

// 方法
async function loadCategoryOptions() {
  try {
    const marketId = route.query.markId;
    const params: Record<string, unknown> = marketId ? { value: 'form_market_classification', marketId } : { value: 'form_market_classification' };
    const res = await fetchGetSubclassListValue(params);
    if (res.code === 200) {
      res.data?.forEach((item: { value: string; name: string }) => {
        categoryOptions.value.push({ value: item.value, name: item.name });
      });
    }
  } catch {
    message.error('加载分类选项失败');
  }
}

async function loadTagOptions() {
  try {
    const marketId = route.query.markId;
    const params: Record<string, unknown> = marketId ? { value: 'form_types', marketId } : { value: 'form_types' };
    const res = await fetchGetSubclassListValue(params);
    if (res.code === 200) {
      res.data?.forEach((item: { value: string; name: string }) => {
        tagOptions.value.push({ value: item.value, name: item.name });
      });
    }
  } catch {
    message.error('加载标签选项失败');
  }
}

async function loadIndustryOptions() {
  try {
    const marketId = route.query.markId;
    const params: Record<string, unknown> = marketId ? { value: 'form_industry', marketId } : { value: 'form_industry' };
    const res = await fetchGetSubclassListValue(params);
    if (res.code === 200) {
      res.data?.forEach((item: { value: string; name: string }) => {
        industryOptions.value.push({ value: item.value, name: item.name });
      });
    }
  } catch {
    message.error('加载行业选项失败');
  }
}

async function loadFormList() {
  loading.value = true;
  try {
    const params: Record<string, unknown> = {
      pageNo: pageNo.value,
      pageSize: pageSize.value
    };
    if (categoryIndex.value !== 'all') {
      params.marketGroup = categoryIndex.value;
    }
    if (tagIndex.value !== 'all') {
      params.type = tagIndex.value;
    }
    if (industryIndex.value !== 'all') {
      params.industry = industryIndex.value;
    }
    if (payIndex.value !== 'all') {
      params.pricing = payIndex.value;
    }
    if (searchValue.value) {
      params.formName = searchValue.value;
    }
    const res = await fetchGetFormDesignPage(params);
    if (res.code === 200) {
      formList.value = res.data || [];
      total.value = res.totalCount || 0;
    }
  } catch {
    message.error('加载表单列表失败');
  } finally {
    loading.value = false;
  }
}

function handleCategoryChange(value: string) {
  categoryIndex.value = value;
  pageNo.value = 1;
  loadFormList();
}

function handleTagChange(value: string) {
  tagIndex.value = value;
  pageNo.value = 1;
  loadFormList();
}

function handleIndustryChange(value: string) {
  industryIndex.value = value;
  pageNo.value = 1;
  loadFormList();
}

function handlePayChange(value: string) {
  payIndex.value = value;
  pageNo.value = 1;
  loadFormList();
}

function handleSearch() {
  if (lastSearchTimer.value) {
    clearTimeout(lastSearchTimer.value);
  }
  lastSearchTimer.value = window.setTimeout(() => {
    pageNo.value = 1;
    loadFormList();
  }, 1200);
}

function handlePageChange(page: number) {
  pageNo.value = page;
  loadFormList();
}

function showFormDetail(formId: number) {
  window.open(`/design-entry/form-market-detail?formId=${formId}`, '_blank');
}

function formatPrice(item: FormItem): string {
  if (!item.pricing || item.pricing === '0' || item.pricing === '') {
    return item.pricingTime === '0' || !item.pricingTime ? '免费/永久' : '免费/年';
  }
  const timeText = item.pricingTime === '0' || !item.pricingTime ? '永久' : '年';
  return `${item.pricing}元/${timeText}`;
}

function handleCarouselClick(url?: string) {
  if (url) {
    window.open(url, '_blank');
  }
}

// 生命周期
onMounted(() => {
  loadCategoryOptions();
  loadTagOptions();
  loadIndustryOptions();
  loadFormList();
});
</script>

<template>
  <div class="form-market-container">
    <!-- 轮播图 -->
    <NCard v-if="carouselList.length > 0" :bordered="false" class="mb-4">
      <NCarousel autoplay>
        <div
          v-for="(img, index) in carouselList"
          :key="index"
          class="carousel-item"
          @click="handleCarouselClick(img.imgUrl)"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <NImage :src="imgUrl + img.img" object-fit="cover" class="carousel-image" preview-disabled />
        </div>
      </NCarousel>
    </NCard>

    <!-- 筛选条件 -->
    <NCard :bordered="false" class="mb-4">
      <div class="filter-section">
        <div class="filter-row">
          <span class="filter-label">分类：</span>
          <NSpace>
            <NTag
              v-for="item in categoryOptions"
              :key="item.value"
              :type="categoryIndex === item.value ? 'primary' : 'default'"
              checkable
              :checked="categoryIndex === item.value"
              @click="handleCategoryChange(item.value)"
            >
              {{ item.name }}
            </NTag>
          </NSpace>
        </div>
        <Ndivider />
        <div class="filter-row">
          <span class="filter-label">标签：</span>
          <NSpace>
            <NTag
              v-for="item in tagOptions"
              :key="item.value"
              :type="tagIndex === item.value ? 'primary' : 'default'"
              checkable
              :checked="tagIndex === item.value"
              @click="handleTagChange(item.value)"
            >
              {{ item.name }}
            </NTag>
          </NSpace>
        </div>
        <Ndivider />
        <div class="filter-row">
          <span class="filter-label">行业：</span>
          <NSpace>
            <NTag
              v-for="item in industryOptions"
              :key="item.value"
              :type="industryIndex === item.value ? 'primary' : 'default'"
              checkable
              :checked="industryIndex === item.value"
              @click="handleIndustryChange(item.value)"
            >
              {{ item.name }}
            </NTag>
          </NSpace>
        </div>
        <Ndivider />
        <div class="filter-row">
          <span class="filter-label">付费：</span>
          <NSpace>
            <NTag
              v-for="item in payOptions"
              :key="item.value"
              :type="payIndex === item.value ? 'primary' : 'default'"
              checkable
              :checked="payIndex === item.value"
              @click="handlePayChange(item.value)"
            >
              {{ item.name }}
            </NTag>
          </NSpace>
        </div>
      </div>
    </NCard>

    <!-- 搜索框 -->
    <NCard :bordered="false" class="mb-4">
      <NSpace justify="end">
        <NInput
          v-model:value="searchValue"
          placeholder="请输入搜索名称"
          clearable
          style="width: 300px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <n-icon aria-hidden="true"><i class="i-material-symbols:search" /></n-icon>
          </template>
        </NInput>
      </NSpace>
    </NCard>

    <!-- 表单列表 -->
    <NCard :bordered="false" class="form-list-card">
      <NSpin :show="loading">
        <NGrid v-if="filteredList.length > 0" :cols="5" :x-gap="20" :y-gap="20" item-responsive>
          <NGridItem v-for="item in filteredList" :key="item.formId">
            <NCard class="form-card" hoverable @click="showFormDetail(item.formId)">
              <template #cover>
                <NImage
                  :src="imgUrl + item.cover"
                  object-fit="cover"
                  height="140"
                  preview-disabled
                />
              </template>
              <div class="form-info">
                <div class="form-name" :title="item.formName">{{ item.formName }}</div>
                <div class="form-meta">
                  <span class="form-price">{{ formatPrice(item) }}</span>
                  <NTag v-if="item.formGroupName" size="small" type="warning">
                    {{ item.formGroupName }}
                  </NTag>
                </div>
                <div class="form-user">
                  <NAvatar :src="imgUrl + item.photo" :size="36" round />
                  <span class="user-name">{{ item.createUserName }}</span>
                </div>
              </div>
            </NCard>
          </NGridItem>
        </NGrid>
        <NEmpty v-else description="暂无表单模板" />
      </NSpin>

      <!-- 分页 -->
      <div v-if="total > pageSize" class="pagination-wrapper">
        <NPagination
          v-model:page="pageNo"
          :page-size="pageSize"
          :total="total"
          @update:page="handlePageChange"
        />
      </div>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.form-market-container {
  padding: 16px;
  max-width: 1440px;
  margin: 0 auto;
}

.mb-4 {
  margin-bottom: 16px;
}

.filter-section {
  .filter-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .filter-label {
    font-weight: 600;
    color: #333;
    min-width: 50px;
  }
}

.carousel-item {
  height: 120px;
  cursor: pointer;
  border-radius: 12px;
  overflow: hidden;

  .carousel-image {
    width: 100%;
    height: 120px;
  }
}

.form-list-card {
  :deep(.n-card__content) {
    padding-bottom: 16px;
  }
}

.form-card {
  cursor: pointer;
  border-radius: 12px;
  transition: all 0.3s;

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
  }

  :deep(.n-card__content) {
    padding: 16px 12px;
  }
}

.form-info {
  padding: 12px 0 0;

  .form-name {
    font-size: 14px;
    font-weight: 600;
    color: #34365f;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-bottom: 8px;
  }

  .form-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;

    .form-price {
      font-size: 14px;
      font-weight: 600;
      color: #ff0e00;
    }
  }

  .form-user {
    display: flex;
    align-items: center;
    gap: 8px;

    .user-name {
      font-size: 14px;
      font-weight: 600;
      color: #34365f;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}
</style>

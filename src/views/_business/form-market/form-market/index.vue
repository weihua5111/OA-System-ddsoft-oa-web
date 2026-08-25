<template>
  <div class="form-market-index">
    <!-- 搜索和筛选区域 -->
    <n-card class="search-card">
      <n-space vertical :size="16">
        <n-space justify="space-between" align="center">
          <n-input
            v-model:value="searchKeyword"
            placeholder="搜索表单名称、描述..."
            clearable
            style="width: 360px"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <n-icon><NIcon><SearchOutline /></NIcon></n-icon>
            </template>
          </n-input>
          <n-space>
            <n-button @click="loadFormList">
              <template #icon>
                <n-icon><NIcon><RefreshOutline /></NIcon></n-icon>
              </template>
              刷新
            </n-button>
            <n-button type="primary" @click="handleOpenFormManage">
              <template #icon>
                <n-icon><NIcon><SettingsOutline /></NIcon></n-icon>
              </template>
              表单管理
            </n-button>
          </n-space>
        </n-space>

        <n-space align="center" wrap>
          <!-- 分类 -->
          <n-space align="center" :wrap="false">
            <span class="filter-label">分类:</span>
            <n-button
              v-for="cat in categoryOptions"
              :key="cat.value"
              :type="selectedCategory === cat.value ? 'primary' : 'default'"
              size="small"
              @click="handleCategoryChange(cat.value)"
            >
              {{ cat.label }}
            </n-button>
          </n-space>

          <!-- 价格 -->
          <n-space align="center" :wrap="false">
            <span class="filter-label">价格:</span>
            <n-button
              v-for="pt in priceTypeOptions"
              :key="pt.value"
              :type="selectedPriceType === pt.value ? 'primary' : 'default'"
              size="small"
              @click="handlePriceTypeChange(pt.value)"
            >
              {{ pt.label }}
            </n-button>
          </n-space>

          <!-- 排序 -->
          <n-space align="center" :wrap="false">
            <span class="filter-label">排序:</span>
            <n-select
              v-model:value="selectedSort"
              :options="sortOptions"
              style="width: 140px"
              size="small"
              @update:value="handleSortChange"
            />
          </n-space>

          <n-text depth="3">共 {{ pagination.total }} 个表单</n-text>
        </n-space>
      </n-space>
    </n-card>

    <!-- 表单列表区域 -->
    <n-card class="list-card">
      <n-spin :show="loading">
        <n-empty v-if="!loading && formList.length === 0" description="暂无表单" />
        <n-grid v-else :x-gap="16" :y-gap="16" :cols="4">
          <n-gi v-for="form in formList" :key="form.formId">
            <FormMarketCard :form="form" @click="handleFormClick" @use="handleFormUse" />
          </n-gi>
        </n-grid>
      </n-spin>
    </n-card>

    <!-- 分页 -->
    <div v-if="pagination.total > 0" class="pagination">
      <n-pagination
        v-model:page="pagination.pageNum"
        :page-size="pagination.pageSize"
        :page-sizes="[12, 24, 36, 48]"
        :total="pagination.total"
        show-size-picker
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { SearchOutline, SettingsOutline, RefreshOutline } from '@vicons/ionicons5';
import { useMessage } from 'naive-ui';
import {
  fetchFormMarketList,
  useFormFromMarket
} from '@/service/api/onlineform/formMarket';
import type { FormMarketQuery, FormMarketVo } from '@/service/api/onlineform/formMarket';
import FormMarketCard from './components/FormMarketCard.vue';

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const formList = ref<FormMarketVo[]>([]);

const searchKeyword = ref('');
const selectedCategory = ref('');
const selectedPriceType = ref('');
const selectedSort = ref<'latest' | 'hot' | 'score' | 'useMost' | 'justIn'>('latest');

const pagination = reactive({
  pageNum: 1,
  pageSize: 12,
  total: 0
});

// 20260730-表单市场分类：与"新建表单"的"市场属性"映射
//   - recommend  → recommend='1'
//   - boutique   → boutique='1'
//   - selected   → selected='1'
//   - useMost    → useMost='1'（按 use_count desc 排序）
//   - justIn     → justIn='1'（按 create_time desc 排序）
//   - 全部       → 不带筛选
const categoryOptions = [
  { label: '全部', value: '' },
  { label: '小编推荐', value: 'recommend' },
  { label: '精品表单', value: 'boutique' },
  { label: '行业精选', value: 'selected' },
  { label: '使用最多', value: 'useMost' },
  { label: '最新上架', value: 'justIn' }
];

const priceTypeOptions = [
  { label: '全部', value: '' },
  { label: '免费', value: 'free' },
  { label: '付费', value: 'paid' }
];

const sortOptions = [
  { label: '最新上架', value: 'latest' },
  { label: '使用最多', value: 'hot' },
  { label: '评分最高', value: 'score' }
];

function buildQueryParams(): FormMarketQuery {
  const params: FormMarketQuery = {
    sortBy: selectedSort.value,
    sortDirection: 'desc',
    pageNum: pagination.pageNum,
    pageSize: pagination.pageSize
  };

  if (searchKeyword.value) params.keyword = searchKeyword.value;

  // 分类 → 设置对应属性筛选
  if (selectedCategory.value) {
    params.category = selectedCategory.value as
      | 'recommend' | 'boutique' | 'selected' | 'useMost' | 'justIn';
    params.marketGroup = selectedCategory.value;
  }

  if (selectedPriceType.value) {
    params.priceType = selectedPriceType.value as 'free' | 'paid';
  }

  return params;
}

async function loadFormList() {
  loading.value = true;
  try {
    const res: any = await fetchFormMarketList(buildQueryParams());
    // 后端返回 R<Map> { code, msg, data: { records, total, pageNum, pageSize } }
    // 也可能直接是 { records, total, pageNum, pageSize }（取决于 request 包装层 transform）
    const data = res?.data ?? res;
    formList.value = (data?.records ?? []) as FormMarketVo[];
    pagination.total = Number(data?.total ?? 0);
    if (data?.pageNum) pagination.pageNum = Number(data.pageNum);
    if (data?.pageSize) pagination.pageSize = Number(data.pageSize);
  } catch {
    message.error('加载表单列表失败');
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.pageNum = 1;
  loadFormList();
}

function handleCategoryChange(category: string) {
  selectedCategory.value = category;
  pagination.pageNum = 1;
  loadFormList();
}

function handlePriceTypeChange(priceType: string) {
  selectedPriceType.value = priceType;
  pagination.pageNum = 1;
  loadFormList();
}

function handleSortChange() {
  pagination.pageNum = 1;
  loadFormList();
}

function handlePageChange(page: number) {
  pagination.pageNum = page;
  loadFormList();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.pageNum = 1;
  loadFormList();
}

function handleFormClick(form: FormMarketVo) {
  router.push(`/form-market/detail/${form.id}`);
}

async function handleFormUse(form: FormMarketVo) {
  try {
    await useFormFromMarket(form.id);
    message.success('已添加到我的应用');
    loadFormList();
  } catch {
    message.error('添加失败');
  }
}

function handleOpenFormManage() {
  // 通过路由 key 跳转 → Soybean 的路由 guard + tab 系统会自动
  //   1) 切换路由到 /formdesign
  //   2) 把该路由注册为新 tab（如果还没有）并激活（如果已有则只激活）
  // 路由名 'formdesign' 见 src/router/elegant/routes.ts
  router.push({ name: 'formdesign' });
}

onMounted(() => {
  loadFormList();
});
</script>

<style scoped>
.form-market-index {
  padding: 16px;
}

.search-card {
  margin-bottom: 16px;
}

.filter-label {
  color: var(--primary-color, #0E42D2);
  font-size: 14px;
  font-weight: 700;
  margin-right: 8px;
  white-space: nowrap;
}

.list-card {
  min-height: 400px;
}

.pagination {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
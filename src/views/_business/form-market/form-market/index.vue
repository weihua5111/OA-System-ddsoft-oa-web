<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { RefreshOutline, SearchOutline, SettingsOutline } from '@vicons/ionicons5';
import {
  fetchFormMarketCategoryCounts,
  fetchFormMarketList,
  useFormFromMarket
} from '@/service/api/onlineform/formMarket';
import type { FormMarketCategoryCount, FormMarketQuery, FormMarketVo } from '@/service/api/onlineform/formMarket';
import { fetchGetAppClassifyTreeByBusinessType } from '@/service/api/app-classify';
import FormMarketCard from './components/FormMarketCard.vue';

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const formList = ref<FormMarketVo[]>([]);

const searchKeyword = ref('');
const selectedCategory = ref('');
const selectedPriceType = ref('');
const selectedSort = ref<'latest' | 'hot' | 'score' | 'useMost' | 'justIn'>('latest');

// 20260825-市场属性分类数量统计：从后端获取各分类（推荐/精品/精选/最多/最新）下的表单数量
const categoryCounts = ref<FormMarketCategoryCount[]>([]);

// 20260825-表单分类（来自应用分类）树数据 + 选中的分类 ID
const formCategoryTreeData = ref<any[]>([]);
const selectedFormCategory = ref<string | null>(null);

/**
 * 根据分类编码获取对应数量。
 * 用于模板中显示"精品表单(4)"这类角标。
 */
function getCategoryCount(code: string): number {
  const item = categoryCounts.value.find(c => c.code === code);
  return item?.count ?? 0;
}

/**
 * 所有分类的计数总和（用于"全部"按钮显示总数量）。
 */
const totalCount = computed(() => {
  return categoryCounts.value.reduce((sum, item) => sum + item.count, 0);
});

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

  // 分类（市场属性）→ 设置对应属性筛选
  if (selectedCategory.value) {
    params.category = selectedCategory.value as 'recommend' | 'boutique' | 'selected' | 'useMost' | 'justIn';
    params.marketGroup = selectedCategory.value;
  }

  // 20260825-表单分类筛选：与"新建表单"弹框的分类选择器同源
  if (selectedFormCategory.value) {
    params.categoryId = selectedFormCategory.value;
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

/** 20260825-表单分类筛选变更：重置页码并重新加载列表 */
function handleFormCategoryChange(value: string | null) {
  selectedFormCategory.value = value;
  pagination.pageNum = 1;
  loadFormList();
}

/**
 * 20260825-加载各市场属性分类下的表单数量统计（用于"精品表单(4)"角标显示）。
 * 独立于分页列表，每次页面加载时调用一次即可。
 */
async function loadCategoryCounts() {
  try {
    const res: any = await fetchFormMarketCategoryCounts();
    const data = res?.data ?? res;
    if (Array.isArray(data)) {
      categoryCounts.value = data as FormMarketCategoryCount[];
    }
  } catch {
    // 分类统计接口不可用时静默失败，不影响主列表
    console.warn('加载分类统计失败（接口可能未实现）');
  }
}

/**
 * 20260825-加载表单分类树（与"新建表单"弹框 / 表单列表页同源）。
 * 数据来自 /app-classify 中业务类型为 form 的分类。
 */
async function loadFormCategoryTree() {
  try {
    const res: any = await fetchGetAppClassifyTreeByBusinessType('form');
    // 兼容 request 包装层 transform 前后两种响应结构
    const data = Array.isArray(res) ? res : res?.data || res?.rows || [];
    formCategoryTreeData.value = convertTreeData(Array.isArray(data) ? data : []);
  } catch {
    console.warn('加载表单分类树失败');
  }
}

/**
 * 将后端返回的原始树节点转换为 naive-ui tree-select 需要的格式。
 * 与 createForm.vue / List.vue 中的 convertTreeData 逻辑一致。
 */
function convertTreeData(data: any[]): any[] {
  return data.map(item => {
    const rawKey = item.id ?? item.classifyId ?? item.value;
    return {
      key: rawKey != null ? String(rawKey) : rawKey,
      label: item.classifyName || item.groupName || item.name || item.label || '',
      children: item.children && item.children.length > 0 ? convertTreeData(item.children) : undefined
    };
  });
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
  loadCategoryCounts();
  loadFormCategoryTree();
});
</script>

<template>
  <div class="form-market-index">
    <!-- 搜索和筛选区域 -->
    <NCard class="search-card">
      <NSpace vertical :size="16">
        <NSpace justify="space-between" align="center">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索表单名称、描述..."
            clearable
            style="width: 360px"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon aria-hidden="true">
                <NIcon aria-hidden="true"><SearchOutline /></NIcon>
              </NIcon>
            </template>
          </NInput>
          <NSpace>
            <NButton @click="loadFormList">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                </NIcon>
              </template>
              刷新
            </NButton>
            <NButton type="primary" @click="handleOpenFormManage">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><SettingsOutline /></NIcon>
                </NIcon>
              </template>
              表单管理
            </NButton>
          </NSpace>
        </NSpace>

        <NSpace align="center" wrap>
          <!-- 分类（市场属性）：显示各分类数量角标，如"精品表单(4)" -->
          <NSpace align="center" :wrap="false">
            <span class="filter-label">分类:</span>
            <NButton
              v-for="cat in categoryOptions"
              :key="cat.value"
              :type="selectedCategory === cat.value ? 'primary' : 'default'"
              size="small"
              @click="handleCategoryChange(cat.value)"
            >
              <!-- 20260825-需求：勾了哪个市场属性，分类按钮就显示对应数量 (5) 标记 -->
              {{ cat.label }}
              <template v-if="cat.value && getCategoryCount(cat.value) > 0">
                ({{ getCategoryCount(cat.value) }})
              </template>
              <template v-if="!cat.value && totalCount > 0">({{ totalCount }})</template>
            </NButton>
          </NSpace>

          <!-- 表单分类：与"新建表单"弹框中的分类选择器数据同源 -->
          <NSpace align="center" :wrap="false">
            <span class="filter-label">表单分类:</span>
            <NTreeSelect
              v-model:value="selectedFormCategory"
              :options="formCategoryTreeData"
              placeholder="选择表单分类"
              clearable
              style="width: 200px"
              size="small"
              :show-path="true"
              :cascade="false"
              check-strategy="child"
              @update:value="handleFormCategoryChange"
            />
          </NSpace>

          <!-- 价格 -->
          <NSpace align="center" :wrap="false">
            <span class="filter-label">价格:</span>
            <NButton
              v-for="pt in priceTypeOptions"
              :key="pt.value"
              :type="selectedPriceType === pt.value ? 'primary' : 'default'"
              size="small"
              @click="handlePriceTypeChange(pt.value)"
            >
              {{ pt.label }}
            </NButton>
          </NSpace>

          <!-- 排序 -->
          <NSpace align="center" :wrap="false">
            <span class="filter-label">排序:</span>
            <NSelect
              v-model:value="selectedSort"
              :options="sortOptions"
              style="width: 140px"
              size="small"
              @update:value="handleSortChange"
            />
          </NSpace>

          <NText depth="3">共 {{ pagination.total }} 个表单</NText>
        </NSpace>
      </NSpace>
    </NCard>

    <!-- 表单列表区域 -->
    <NCard class="list-card">
      <NSpin :show="loading">
        <NEmpty v-if="!loading && formList.length === 0" description="暂无表单" />
        <NGrid v-else :x-gap="16" :y-gap="16" :cols="4">
          <NGi v-for="form in formList" :key="form.formId">
            <FormMarketCard :form="form" @click="handleFormClick" @use="handleFormUse" />
          </NGi>
        </NGrid>
      </NSpin>
    </NCard>

    <!-- 分页 -->
    <div v-if="pagination.total > 0" class="pagination">
      <NPagination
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

<style scoped>
.form-market-index {
  padding: 16px;
}

.search-card {
  margin-bottom: 16px;
}

.filter-label {
  color: var(--primary-color, #0e42d2);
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

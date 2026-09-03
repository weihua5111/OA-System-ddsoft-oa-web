<template>
  <div class="market-container">
    <!-- 搜索和筛选 -->
    <n-card :bordered="false" class="search-card">
      <n-space vertical :size="16">
        <n-space justify="space-between" align="center">
          <n-input
            v-model:value="searchKeyword"
            placeholder="搜索模板名称..."
            clearable
            style="width: 300px"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <n-icon aria-hidden="true"><search /></n-icon>
            </template>
          </n-input>
          <n-button type="primary" @click="handleSearch">
            搜索
          </n-button>
        </n-space>

        <!-- 分类标签 -->
        <n-space>
          <n-tag
            :type="selectedCategory === '' ? 'primary' : 'default'"
            clickable
            @click="handleCategoryChange('')"
          >
            全部
          </n-tag>
          <n-tag
            v-for="cat in categories"
            :key="cat.categoryCode"
            :type="selectedCategory === cat.categoryCode ? 'primary' : 'default'"
            clickable
            @click="handleCategoryChange(cat.categoryCode)"
          >
            {{ cat.categoryName }}
          </n-tag>
        </n-space>
      </n-space>
    </n-card>

    <!-- 模板列表 -->
    <n-card :bordered="false" class="template-list-card">
      <template #header>
        <n-space justify="space-between">
          <n-text strong>模板市场</n-text>
          <n-text depth="3">{{ total }} 个模板</n-text>
        </n-space>
      </template>

      <n-spin :show="loading">
        <n-empty v-if="templates.length === 0 && !loading" description="暂无模板">
          <template #extra>
            <n-button size="small" type="primary" @click="handleCreate">
              创建模板
            </n-button>
          </template>
        </n-empty>

        <n-grid v-else :cols="4" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
          <n-gi v-for="template in templates" :key="template.id">
            <template-card
              :template="template"
              @click="handleTemplateClick"
              @collect="handleCollect"
              @preview="handlePreview"
              @use="handleUse"
            />
          </n-gi>
        </n-grid>
      </n-spin>

      <!-- 分页 -->
      <div v-if="total > pageSize" class="pagination-wrapper">
        <n-pagination
          v-model:page="pageNo"
          :page-size="pageSize"
          :page-sizes="[8, 16, 24, 32]"
          :total="total"
          show-size-picker
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </n-card>

    <!-- 详情窗口 -->
    <detail-modal
      v-model:show="showDetail"
      :template-id="currentTemplateId"
      @use="handleUseTemplate"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useMessage } from 'naive-ui';
;
import {
  getPublicTemplates,
  getCategories,
  toggleCollect,
  type DesignTemplate,
  type DesignTemplateCategory,
} from '../api/designTemplate';
import TemplateCard from './components/TemplateCard.vue';
import DetailModal from './components/DetailModal.vue';

const message = useMessage();

const loading = ref(false);
const templates = ref<DesignTemplate[]>([]);
const categories = ref<DesignTemplateCategory[]>([]);
const searchKeyword = ref('');
const selectedCategory = ref('');
const pageNo = ref(1);
const pageSize = ref(16);
const total = ref(0);

const showDetail = ref(false);
const currentTemplateId = ref<string>();

const loadCategories = async () => {
  try {
    const res = await getCategories();
    categories.value = res || [];
  } catch (error) {
    console.error('加载分类失败', error);
  }
};

const loadTemplates = async () => {
  loading.value = true;
  try {
    const res = await getPublicTemplates({
      templateName: searchKeyword.value || undefined,
      category: selectedCategory.value || undefined,
    });
    templates.value = res || [];
    total.value = res?.length || 0;
  } catch (error) {
    message.error('加载模板失败');
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  pageNo.value = 1;
  loadTemplates();
};

const handleCategoryChange = (category: string) => {
  selectedCategory.value = category;
  pageNo.value = 1;
  loadTemplates();
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadTemplates();
};

const handlePageSizeChange = (size: number) => {
  pageSize.value = size;
  pageNo.value = 1;
  loadTemplates();
};

const handleTemplateClick = (template: DesignTemplate) => {
  currentTemplateId.value = template.id;
  showDetail.value = true;
};

const handleCollect = async (template: DesignTemplate) => {
  try {
    await toggleCollect(template.id!, !template.collected);
    template.collected = !template.collected;
    message.success(template.collected ? '收藏成功' : '取消收藏成功');
  } catch (error: any) {
    message.error(error.message || '操作失败');
  }
};

const handlePreview = (template: DesignTemplate) => {
  currentTemplateId.value = template.id;
  showDetail.value = true;
};

const handleUse = (template: DesignTemplate) => {
  currentTemplateId.value = template.id;
  showDetail.value = true;
};

const handleUseTemplate = (template: DesignTemplate) => {
  message.success('模板使用成功，即将跳转到表单设计器');
};

const handleCreate = () => {
  // 跳转到创建模板页面
};

onMounted(() => {
  loadCategories();
  loadTemplates();
});
</script>

<style scoped>
.market-container {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.search-card {
  flex-shrink: 0;
}

.template-list-card {
  flex: 1;
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>

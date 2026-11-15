<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NPagination,
  NTag,
  useMessage
} from 'naive-ui';
import {
  HeartOutlined as HeartIcon,
  UnorderedListOutlined as ListIcon,
  TeamOutlined as PeopleIcon,
  SearchOutlined as SearchIcon
} from '@vicons/antd';

const router = useRouter();
const message = useMessage();

// 20260605-修复表单市场页 500：将图标组件显式绑定到模板使用的 kebab-case 标签，避免运行时动态导入阶段编译失败
const searchIcon = SearchIcon;
const heartIcon = HeartIcon;
const listIcon = ListIcon;
const peopleIcon = PeopleIcon;

const categoryList = [
  { label: '全部', value: 'all' },
  { label: '信息登记', value: 'info' },
  { label: '申请表单', value: 'apply' },
  { label: '调查问卷', value: 'survey' },
  { label: '订单表单', value: 'order' },
  { label: '反馈表单', value: 'feedback' }
];

const mockForms = [
  { id: 'f1', name: '客户信息登记表', icon: '📋', description: '收集客户基本信息', fieldCount: 15, usageCount: 2341 },
  { id: 'f2', name: '员工入职申请表', icon: '👤', description: '新员工入职办理', fieldCount: 20, usageCount: 1567 },
  { id: 'f3', name: '产品满意度调查', icon: '📝', description: '客户满意度调研', fieldCount: 10, usageCount: 987 },
  { id: 'f4', name: '订单申请表', icon: '📦', description: '采购订单申请', fieldCount: 18, usageCount: 1234 },
  { id: 'f5', name: '设备借用申请', icon: '🔧', description: '办公设备借用', fieldCount: 12, usageCount: 654 },
  { id: 'f6', name: '会议室预约表', icon: '🏢', description: '会议室预订', fieldCount: 8, usageCount: 1876 },
  { id: 'f7', name: '意见反馈表', icon: '💬', description: '收集用户意见', fieldCount: 6, usageCount: 2134 },
  { id: 'f8', name: '费用报销单', icon: '💰', description: '差旅费报销', fieldCount: 16, usageCount: 1456 }
];

const searchKeyword = ref('');
const selectedCategory = ref('all');
const pageNo = ref(1);
const pageSize = ref(8);
const totalCount = ref(0);
const formList = ref<any[]>([]);

const loadFormList = () => {
  let filtered = [...mockForms];

  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    filtered = filtered.filter(
      f => f.name.toLowerCase().includes(keyword) || f.description.toLowerCase().includes(keyword)
    );
  }

  totalCount.value = filtered.length;
  const start = (pageNo.value - 1) * pageSize.value;
  formList.value = filtered.slice(start, start + pageSize.value);
};

const handleSearch = () => {
  pageNo.value = 1;
  loadFormList();
};

const handleCategoryChange = (category: string) => {
  selectedCategory.value = category;
  pageNo.value = 1;
  loadFormList();
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadFormList();
};

const goToDetail = (id: string) => {
  router.push(`/market/hhy/formMarket/detail?id=${id}`);
};

const useForm = (form: any) => {
  message.success(`正在使用表单「${form.name}」...`);
};

const handleFavorite = (form: any) => {
  message.info('已添加到收藏');
};

onMounted(() => {
  loadFormList();
});
</script>

<template>
  <div class="form-market-container">
    <!-- 顶部搜索 -->
    <NCard class="search-card" :bordered="false">
      <NInputGroup>
        <NInput v-model:value="searchKeyword" placeholder="搜索表单名称..." clearable @keyup.enter="handleSearch" />
        <NButton type="primary" @click="handleSearch">
          <!-- 20260605-修复表单市场页动态导入 500：正确闭合图标插槽，并直接使用已导入的 PascalCase 图标组件 -->
          <template #icon>
            <NIcon aria-hidden="true"><SearchIcon /></NIcon>
          </template>
          搜索
        </NButton>
      </NInputGroup>

      <!-- 表单分类 -->
      <div class="category-tags">
        <NTag
          v-for="cat in categoryList"
          :key="cat.value"
          :type="selectedCategory === cat.value ? 'primary' : 'default'"
          checkable
          @update:checked="handleCategoryChange(cat.value)"
        >
          {{ cat.label }}
        </NTag>
      </div>
    </NCard>

    <!-- 表单模板网格 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="form-grid">
      <NGi v-for="form in formList" :key="form.id">
        <NCard class="form-card" hoverable @click="goToDetail(form.id)">
          <div class="form-icon">{{ form.icon }}</div>
          <div class="form-name">{{ form.name }}</div>
          <div class="form-desc">{{ form.description }}</div>
          <div class="form-meta">
            <span class="meta-item">
              <!-- 20260605-修复表单市场页动态导入 500：直接使用已导入的 PascalCase 图标组件，避免模板解析异常 -->
              <NIcon size="14" aria-hidden="true"><ListIcon /></NIcon>
              {{ form.fieldCount }} 字段
            </span>
            <span class="meta-item">
              <!-- 20260605-修复表单市场页动态导入 500：直接使用已导入的 PascalCase 图标组件，避免模板解析异常 -->
              <NIcon size="14" aria-hidden="true"><PeopleIcon /></NIcon>
              {{ form.usageCount }} 使用
            </span>
          </div>
          <div class="form-footer">
            <NButton type="primary" size="small" @click.stop="useForm(form)">立即使用</NButton>
            <NButton size="small" @click.stop="handleFavorite(form)">
              <!-- 20260605-修复表单市场页动态导入 500：正确闭合图标插槽，并直接使用已导入的 PascalCase 图标组件 -->
              <template #icon>
                <NIcon aria-hidden="true"><HeartIcon /></NIcon>
              </template>
            </NButton>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 空状态 -->
    <NEmpty v-if="formList.length === 0" description="暂无表单模板" class="empty-state" />

    <!-- 分页 -->
    <div v-if="formList.length > 0" class="pagination-wrapper">
      <NPagination
        v-model:page="pageNo"
        :page-size="pageSize"
        :item-count="totalCount"
        show-quick-jumper
        @update:page="handlePageChange"
      />
    </div>
  </div>
</template>

<style scoped>
.form-market-container {
  padding: 20px;
  min-height: calc(100vh - 60px);
}

.search-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.category-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

.form-grid {
  margin-bottom: 20px;
}

.form-card {
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.2s,
    box-shadow 0.2s;
}

.form-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(102, 126, 234, 0.2);
}

.form-icon {
  font-size: 48px;
  text-align: center;
  margin-bottom: 12px;
}

.form-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  text-align: center;
  margin-bottom: 8px;
}

.form-desc {
  font-size: 12px;
  color: var(--text-2);
  text-align: center;
  margin-bottom: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.form-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 12px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.form-footer {
  display: flex;
  justify-content: space-between;
}

.empty-state {
  margin: 60px 0;
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}
</style>

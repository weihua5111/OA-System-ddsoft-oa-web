<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDivider,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTable,
  NTree,
  NTreeSelect,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  deleteFormTemplate,
  fetchFormCategoryTree,
  fetchFormTemplatePage,
  fetchFormVersionHistory,
  saveFormTemplate
} from '@/service/api/modules/formTemplate';
import type { FormCategoryTreeNode, FormTemplateItem, FormVersionHistory } from '@/types/api/formTemplate';
import CategoryDrawer from './components/CategoryDrawer.vue';

/**
 * 市场编辑弹窗使用的扩展字段：共享 FormTemplateItem 未声明这些标记/价格字段，
 * 但列表接口实际返回，这里在视图内补齐本地类型，不改共享 typings。
 */
type TemplateMarketRow = FormTemplateItem & {
  marketFlag?: number;
  recommendFlag?: number;
  boutiqueFlag?: number;
  selectedFlag?: number;
  mostUsedFlag?: number;
  newFlag?: number;
  priceType?: number;
  price?: number;
  trialDays?: number;
};

/** NTree / NTreeSelect 的 render-label 入参为 { option }，分类节点标签为字符串 */
function renderCategoryLabel(info: { option: { label?: unknown } }): string {
  const label = info.option.label;
  if (typeof label === 'function' || label == null) return '';
  return String(label);
}

const message = useMessage();
const dialog = useDialog();

// 搜索
const searchFormName = ref('');
const searchDescription = ref('');
const selectedCategory = ref<string[]>([]);
const pageNo = ref(1);
const pageSize = ref(20);
const totalCount = ref(0);
const loading = ref(false);
const tableData = ref<FormTemplateItem[]>([]);

// 分类
const categoryTree = ref<FormCategoryTreeNode[]>([]);
const categoryDrawerVisible = ref(false);

// 分类管理
const openCategoryDrawer = () => {
  categoryDrawerVisible.value = true;
};

// 分类选择
const handleCategorySelect = (keys: string[]) => {
  selectedCategory.value = keys;
  pageNo.value = 1;
  loadData();
};

// 加载分类树
const loadCategoryTree = async () => {
  try {
    const res = await fetchFormCategoryTree();
    if (!res.error) {
      categoryTree.value = res.data ?? [];
    }
  } catch {
    /* ignore */
  }
};

// 统计
const stats = reactive({
  total: 0,
  version: '-',
  recentlyUpdated: 0,
  marketCount: 0
});

// 表格列
const columns = [
  { title: '#', width: 60, slot: 'serial' },
  { title: '表单ID', key: 'formId', width: 100 },
  { title: '表单分类', key: 'formGroupName', width: 150, slot: 'formGroupName' },
  { title: '表单名称', key: 'formName', minWidth: 160 },
  { title: '表单版本', key: 'formVersion', width: 120 },
  { title: '描述', key: 'description', width: 200, ellipsis: { tooltip: true } },
  { title: '更新时间', key: 'updateTime', width: 180, slot: 'updateTime' },
  { title: '操作', key: 'action', width: 420, slot: 'action', fixed: 'right' }
];

// 版本历史
const versionHistoryVisible = ref(false);
const versionList = ref<FormVersionHistory[]>([]);
const currentFormTemplate = ref<FormTemplateItem | null>(null);
const versionColumns = [
  { title: '表单ID', key: 'formId', width: 100 },
  { title: '版本', key: 'formVersion', width: 120 },
  { title: '描述', key: 'description', ellipsis: { tooltip: true } },
  { title: '创建人', key: 'createUserName', width: 120 },
  { title: '创建时间', key: 'createTime', width: 180, slot: 'createTime' },
  { title: '操作', key: 'action', width: 100, slot: 'action' }
];

// 新建/编辑弹窗
const createModalVisible = ref(false);
const isEditMode = ref(false);
const submitting = ref(false);
const formRef = ref();
const currentFormId = ref<string | undefined>();

const formData = reactive({
  formName: '',
  formGroup: undefined as string | undefined,
  description: '',
  marketFlag: 0,
  recommendFlag: 0,
  boutiqueFlag: 0,
  selectedFlag: 0,
  mostUsedFlag: 0,
  newFlag: 0,
  priceType: 0,
  price: 0,
  trialDays: 0
});

const marketFlags = reactive({
  marketFlag: false,
  recommendFlag: false,
  boutiqueFlag: false,
  newFlag: false
});

const rules = {
  formName: { required: true, message: '请输入表单名称', trigger: 'blur' }
};

const priceTypeOptions = [
  { label: '免费', value: 0 },
  { label: '永久付费', value: 1 },
  { label: '年度付费', value: 2 }
];

// 加载数据
const loadData = async () => {
  loading.value = true;
  try {
    const res = await fetchFormTemplatePage({
      pageNum: pageNo.value,
      pageSize: pageSize.value,
      formName: searchFormName.value || undefined,
      description: searchDescription.value || undefined,
      formGroup: selectedCategory.value[0] || undefined
    });
    if (res) {
      tableData.value = (res as any).data || [];
      totalCount.value = (res as any).totalCount || 0;
      stats.total = (res as any).totalCount || 0;
    }
  } catch {
    message.error('加载表单列表失败');
  } finally {
    loading.value = false;
  }
};

// 搜索
const handleSearch = () => {
  pageNo.value = 1;
  loadData();
};

// 重置
const resetSearch = () => {
  searchFormName.value = '';
  searchDescription.value = '';
  selectedCategory.value = [];
  pageNo.value = 1;
  loadData();
};

// 分页
const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadData();
};

const handlePageSizeChange = (size: number) => {
  pageSize.value = size;
  pageNo.value = 1;
  loadData();
};

// 打开新建弹窗
const openCreateModal = () => {
  currentFormId.value = undefined;
  isEditMode.value = false;
  Object.assign(formData, {
    formName: '',
    formGroup: undefined,
    description: '',
    marketFlag: 0,
    recommendFlag: 0,
    boutiqueFlag: 0,
    selectedFlag: 0,
    mostUsedFlag: 0,
    newFlag: 0,
    priceType: 0,
    price: 0,
    trialDays: 0
  });
  Object.assign(marketFlags, { marketFlag: false, recommendFlag: false, boutiqueFlag: false, newFlag: false });
  createModalVisible.value = true;
};

// 打开编辑弹窗
const openEditModal = (row: TemplateMarketRow) => {
  currentFormId.value = row.formId;
  isEditMode.value = true;
  Object.assign(formData, {
    formName: row.formName || '',
    formGroup: row.formGroup || undefined,
    description: row.description || '',
    marketFlag: row.marketFlag || 0,
    recommendFlag: row.recommendFlag || 0,
    boutiqueFlag: row.boutiqueFlag || 0,
    selectedFlag: row.selectedFlag || 0,
    mostUsedFlag: row.mostUsedFlag || 0,
    newFlag: row.newFlag || 0,
    priceType: row.priceType || 0,
    price: row.price || 0,
    trialDays: row.trialDays || 0
  });
  Object.assign(marketFlags, {
    marketFlag: Boolean(row.marketFlag),
    recommendFlag: Boolean(row.recommendFlag),
    boutiqueFlag: Boolean(row.boutiqueFlag),
    newFlag: Boolean(row.newFlag)
  });
  createModalVisible.value = true;
};

// 提交
const handleSubmit = async () => {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  submitting.value = true;
  try {
    const data = {
      ...formData,
      formId: currentFormId.value,
      marketFlag: marketFlags.marketFlag ? 1 : 0,
      recommendFlag: marketFlags.recommendFlag ? 1 : 0,
      boutiqueFlag: marketFlags.boutiqueFlag ? 1 : 0,
      newFlag: marketFlags.newFlag ? 1 : 0
    };
    await saveFormTemplate(data);
    message.success(isEditMode.value ? '更新成功' : '创建成功');
    createModalVisible.value = false;
    loadData();
  } catch {
    message.error(isEditMode.value ? '更新失败' : '创建失败');
  } finally {
    submitting.value = false;
  }
};

// 删除
const handleDelete = async (row: FormTemplateItem) => {
  try {
    await deleteFormTemplate(row.formId!);
    message.success('删除成功');
    loadData();
  } catch {
    message.error('删除失败');
  }
};

// 打开表单设计器
const openFormDesigner = (row: FormTemplateItem) => {
  window.open(`/form-create/designer?formId=${row.formId}&formName=${row.formName}`, '_blank');
};

// 表单预览
const openPreview = (row: FormTemplateItem) => {
  window.open(`/form-create/designer?formId=${row.formId}&preview=true`, '_blank');
};

// 表格设计
const openTableDesigner = (row: FormTemplateItem) => {
  window.open(`/avuetable/crud/index?formId=${row.formId}`, '_blank');
};

// 历史版本
const openVersionHistory = async (row: FormTemplateItem) => {
  currentFormTemplate.value = row;
  try {
    const res = await fetchFormVersionHistory(row.formId!);
    if (res) {
      versionList.value = (res as any) || [];
    }
  } catch {
    versionList.value = [];
  }
  versionHistoryVisible.value = true;
};

// 预览版本
const previewVersion = (row: FormVersionHistory) => {
  window.open(`/form-create/designer?formId=${row.formId}&preview=true&version=${row.formVersion}`, '_blank');
};

// 格式化日期
const formatDate = (date: string) => {
  if (!date) return '-';
  return date.substring(0, 19).replace('T', ' ');
};

onMounted(() => {
  loadData();
  loadCategoryTree();
});
</script>

<template>
  <div class="form-template-container">
    <!-- 左侧分类树 -->
    <div class="category-sidebar">
      <div class="sidebar-header">
        <span class="sidebar-title">表单分类</span>
        <NButton text type="primary" @click="openCategoryDrawer">
          <template #icon>
            <NIcon aria-hidden="true"><SettingsIcon /></NIcon>
          </template>
          管理分类
        </NButton>
      </div>
      <NTree
        block-line
        :data="categoryTree"
        :selected-keys="selectedCategory"
        :render-label="renderCategoryLabel"
        default-expand-all
        @update:selected-keys="handleCategorySelect"
      />
    </div>

    <!-- 右侧主内容 -->
    <div class="main-content">
      <!-- 搜索区域 -->
      <div class="search-area">
        <NInputGroup>
          <NInput
            v-model:value="searchFormName"
            placeholder="表单名称..."
            clearable
            style="width: 180px"
            @keyup.enter="handleSearch"
          />
          <NInput
            v-model:value="searchDescription"
            placeholder="表单描述..."
            clearable
            style="width: 180px"
            @keyup.enter="handleSearch"
          />
          <NButton type="primary" @click="handleSearch">
            <template #icon>
              <NIcon aria-hidden="true"><SearchIcon /></NIcon>
            </template>
            搜索
          </NButton>
        </NInputGroup>
        <NButton style="margin-left: 8px" @click="resetSearch">重置</NButton>
        <NButton type="primary" style="float: right" @click="openCreateModal">
          <template #icon>
            <NIcon aria-hidden="true"><AddIcon /></NIcon>
          </template>
          新建
        </NButton>
      </div>

      <!-- 统计卡片 -->
      <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stat-cards">
        <NGi>
          <NCard class="stat-card" hoverable>
            <div class="stat-content">
              <NIcon size="32" color="#18a058" aria-hidden="true"><DocumentTextIcon /></NIcon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.total }}</div>
                <div class="stat-label">表单总数</div>
              </div>
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard class="stat-card" hoverable>
            <div class="stat-content">
              <NIcon size="32" color="#2080f0" aria-hidden="true"><LayersIcon /></NIcon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.version }}</div>
                <div class="stat-label">最新版本</div>
              </div>
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard class="stat-card" hoverable>
            <div class="stat-content">
              <NIcon size="32" color="#f0a020" aria-hidden="true"><TimeIcon /></NIcon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.recentlyUpdated }}</div>
                <div class="stat-label">本月更新</div>
              </div>
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard class="stat-card" hoverable>
            <div class="stat-content">
              <NIcon size="32" color="#d03050" aria-hidden="true"><StarIcon /></NIcon>
              <div class="stat-info">
                <div class="stat-value">{{ stats.marketCount }}</div>
                <div class="stat-label">上架市场</div>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 数据表格 -->
      <NCard class="table-card">
        <NTable :columns="columns" :data="tableData" :loading="loading" :bordered="false" size="large">
          <template #formGroupName="{ row }">
            <span>{{ row.formGroupName || row.formGroup || '-' }}</span>
          </template>
          <template #updateTime="{ row }">
            {{ formatDate(row.updateTime) }}
          </template>
          <template #action="{ row }">
            <NSpace>
              <NButton size="small" quaternary type="primary" @click="openEditModal(row)">编辑</NButton>
              <NPopconfirm @positive-click="handleDelete(row)">
                <template #trigger>
                  <NButton size="small" quaternary type="error">删除</NButton>
                </template>
                删除表单将会删除所有与表单有关的数据，确定要删除吗？
              </NPopconfirm>
              <NButton size="small" quaternary type="primary" @click="openFormDesigner(row)">设计表单</NButton>
              <NButton size="small" quaternary type="primary" @click="openPreview(row)">预览</NButton>
              <NButton size="small" quaternary type="primary" @click="openTableDesigner(row)">设计表格</NButton>
              <NButton size="small" quaternary type="primary" @click="openVersionHistory(row)">历史版本</NButton>
            </NSpace>
          </template>
        </NTable>

        <!-- 分页 -->
        <div class="pagination-wrapper">
          <NPagination
            v-model:page="pageNo"
            :page-size="pageSize"
            :page-sizes="[10, 20, 30, 50]"
            :item-count="totalCount"
            show-size-changer
            show-quick-jumper
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
          />
        </div>
      </NCard>
    </div>

    <!-- 分类管理抽屉 -->
    <CategoryDrawer v-model:visible="categoryDrawerVisible" @refresh="loadCategoryTree" />

    <!-- 新建/编辑表单弹窗 -->
    <NModal
      v-model:show="createModalVisible"
      preset="card"
      :title="isEditMode ? '编辑表单' : '新建表单'"
      style="width: 700px; max-width: 95vw"
      :mask-closable="false"
    >
      <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top">
        <NGrid :cols="2" :x-gap="24">
          <NGi>
            <NFormItem label="表单名称" path="formName">
              <NInput v-model:value="formData.formName" placeholder="请输入表单名称" maxlength="50" show-count />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="表单分类" path="formGroup">
              <NTreeSelect
                v-model:value="formData.formGroup"
                :options="categoryTree"
                placeholder="选择表单分类"
                clearable
                :render-label="renderCategoryLabel"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="表单描述" path="description">
          <NInput
            v-model:value="formData.description"
            type="textarea"
            placeholder="请输入表单描述"
            :autosize="{ minRows: 2, maxRows: 6 }"
            maxlength="500"
            show-count
          />
        </NFormItem>
        <!-- 市场配置 -->
        <NDivider title-placement="left">市场配置</NDivider>
        <NGrid :cols="4" :x-gap="16">
          <NGi>
            <NFormItem label="上架市场">
              <NSwitch v-model:value="marketFlags.marketFlag" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="推荐">
              <NSwitch v-model:value="marketFlags.recommendFlag" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="精品">
              <NSwitch v-model:value="marketFlags.boutiqueFlag" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="新品">
              <NSwitch v-model:value="marketFlags.newFlag" />
            </NFormItem>
          </NGi>
        </NGrid>
        <NGrid :cols="3" :x-gap="16">
          <NGi>
            <NFormItem label="定价方式">
              <NSelect v-model:value="formData.priceType" :options="priceTypeOptions" placeholder="选择定价" />
            </NFormItem>
          </NGi>
          <NGi v-if="formData.priceType && formData.priceType > 0">
            <NFormItem label="价格">
              <NInputNumber v-model:value="formData.price" :min="0" :precision="2" style="width: 100%" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="试用天数">
              <NInputNumber
                v-model:value="formData.trialDays"
                :min="0"
                :max="365"
                placeholder="0表示不试用"
                style="width: 100%"
              />
            </NFormItem>
          </NGi>
        </NGrid>
      </NForm>
      <template #footer>
        <div class="modal-footer">
          <NButton @click="createModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSubmit">确定</NButton>
        </div>
      </template>
    </NModal>

    <!-- 版本历史弹窗 -->
    <NModal v-model:show="versionHistoryVisible" preset="card" title="历史版本" style="width: 800px">
      <NTable :columns="versionColumns" :data="versionList" size="small">
        <template #createTime="{ row }">
          {{ formatDate(row.createTime) }}
        </template>
        <template #action="{ row }">
          <NButton size="small" @click="previewVersion(row)">预览</NButton>
        </template>
      </NTable>
    </NModal>
  </div>
</template>

<style scoped>
.form-template-container {
  display: flex;
  gap: 16px;
  padding: 20px;
  height: 100%;
  max-width: 1600px;
  margin: 0 auto;
}

.category-sidebar {
  width: 220px;
  flex-shrink: 0;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  overflow-y: auto;
}

.sidebar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.sidebar-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.main-content {
  flex: 1;
  min-width: 0;
}

.search-area {
  background: rgb(var(--container-bg-color));
  padding: 16px 20px;
  border-radius: 8px;
  margin-bottom: 16px;
  display: flex;
  gap: 12px;
  align-items: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.stat-cards {
  margin-bottom: 16px;
}

.stat-card {
  border-radius: 8px;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-1);
  line-height: 1.2;
}

.stat-label {
  font-size: 14px;
  color: var(--text-2);
  margin-top: 4px;
}

.table-card {
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

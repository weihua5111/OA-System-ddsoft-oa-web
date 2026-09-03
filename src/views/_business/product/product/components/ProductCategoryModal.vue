<script setup lang="ts">
/**
 * 产品管理 - 产品分类管理弹窗组件
 * @author chenweihua
 * @description 产品分类的增删改查管理
 */
import { ref, reactive, watch, h } from 'vue';
import {
  NModal,
  NCard,
  NTree,
  NButton,
  NInput,
  NSpace,
  NIcon,
  NForm,
  NFormItem,
  NSelect,
  NPopconfirm,
  useMessage,
  NSpin,
  NEmpty,
  NGrid,
  NGi
} from 'naive-ui';
import type { TreeOption, SelectOption } from 'naive-ui';
;
import type { ProductCategory } from '@/types/api/product';
import { $t } from '@/locales';

defineOptions({
  name: 'ProductCategoryModal'
});

interface Props {
  visible: boolean;
  operateType?: 'add' | 'edit';
  categoryData?: ProductCategory | null;
  categoryTree?: ProductCategory[];
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted', data: ProductCategory): void;
  (e: 'delete', id: string): void;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  operateType: 'add',
  categoryData: null,
  categoryTree: () => []
});

const emit = defineEmits<Emits>();

const message = useMessage();

// 状态
const loading = ref(false);
const submitting = ref(false);
const expandedKeys = ref<string[]>([]);
const selectedKeys = ref<string[]>([]);

// 表单数据
const formData = reactive<ProductCategory>({
  name: '',
  parentId: undefined,
  sort: 0,
  status: 1,
  remark: ''
});

const formRef = ref();

// 分类选项
const categoryOptions = computedSelectOptions();

// 计算分类选项（排除自己和子分类）
function computedSelectOptions(): SelectOption[] {
  const options: SelectOption[] = [
    { label: $t('page.product.rootCategory'), value: '' }
  ];

  function traverse(nodes: ProductCategory[], level = 0) {
    for (const node of nodes) {
      if (props.categoryData && node.id === props.categoryData.id) {
        continue;
      }
      options.push({
        label: `${'　'.repeat(level)}├─ ${node.name}`,
        value: node.id
      });
      if (node.children && node.children.length > 0) {
        traverse(node.children, level + 1);
      }
    }
  }

  traverse(props.categoryTree);
  return options;
}

// 监听 visible 变化
watch(
  () => props.visible,
  (val) => {
    if (val) {
      initForm();
    }
  }
);

// 初始化表单
function initForm() {
  if (props.operateType === 'edit' && props.categoryData) {
    Object.assign(formData, {
      id: props.categoryData.id,
      name: props.categoryData.name,
      parentId: props.categoryData.parentId,
      sort: props.categoryData.sort || 0,
      status: props.categoryData.status ?? 1,
      remark: props.categoryData.remark || ''
    });
    if (props.categoryData.parentId) {
      selectedKeys.value = [props.categoryData.parentId];
    }
  } else {
    Object.assign(formData, {
      id: undefined,
      name: '',
      parentId: '',
      sort: 0,
      status: 1,
      remark: ''
    });
    selectedKeys.value = [];
  }
}

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
}

// 提交表单
async function handleSubmit() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  submitting.value = true;
  try {
    const submitData: ProductCategory = {
      ...formData,
      parentId: formData.parentId || undefined
    };
    emit('submitted', submitData);
  } finally {
    submitting.value = false;
  }
}

// 树节点点击
function handleSelect(keys: string[], option: TreeOption[]) {
  if (keys.length > 0) {
    selectedKeys.value = keys;
  }
}

// 获取节点路径
function getNodePath(id: string, nodes: ProductCategory[], path: string[] = []): string[] | null {
  for (const node of nodes) {
    if (node.id === id) {
      return [...path, node.name];
    }
    if (node.children && node.children.length > 0) {
      const result = getNodePath(id, node.children, [...path, node.name]);
      if (result) return result;
    }
  }
  return null;
}

// 转换为树组件需要的格式
function transformToTreeOptions(nodes: ProductCategory[], level = 0): TreeOption[] {
  return nodes.map((node) => ({
    key: node.id,
    label: node.name,
    children: node.children ? transformToTreeOptions(node.children, level + 1) : undefined,
    isLeaf: !node.children || node.children.length === 0,
    data: node
  }));
}

// 渲染树节点操作按钮
function renderTreeNode(node: TreeOption) {
  const category = node.data as ProductCategory;
  return h(NSpace, { size: 'small', noWrap: true }, () => [
    h(
      NButton,
      {
        size: 'tiny',
        text: true,
        type: 'primary',
        onClick: (e: Event) => {
          e.stopPropagation();
          handleEditCategory(category);
        }
      },
      {
        icon: () => h(NIcon, null, { default: () => h(EditIcon) })
      }
    ),
    h(
      NPopconfirm,
      {
        onPositiveClick: (e: Event) => {
          e.stopPropagation();
          emit('delete', category.id!);
        }
      },
      {
        trigger: () =>
          h(
            NButton,
            {
              size: 'tiny',
              text: true,
              type: 'error',
              onClick: (e: Event) => e.stopPropagation()
            },
            {
              icon: () => h(NIcon, null, { default: () => h(DeleteIcon) })
            }
          ),
        default: () => $t('common.confirmDelete')
      }
    )
  ]);
}

// 编辑分类
function handleEditCategory(category: ProductCategory) {
  Object.assign(formData, {
    id: category.id,
    name: category.name,
    parentId: category.parentId,
    sort: category.sort || 0,
    status: category.status ?? 1,
    remark: category.remark || ''
  });
  if (category.parentId) {
    selectedKeys.value = [category.parentId];
  }
}

// 新增分类
function handleAddCategory() {
  Object.assign(formData, {
    id: undefined,
    name: '',
    parentId: selectedKeys.value[0] || '',
    sort: 0,
    status: 1,
    remark: ''
  });
}
</script>

<template>
  <n-modal
    :show="visible"
    :mask-closable="false"
    preset="card"
    :title="$t('page.product.categoryManage')"
    style="width: 900px; max-width: 95vw"
    :segmented="{ content: true, footer: true }"
    @update:show="(val) => emit('update:visible', val)"
  >
    <n-grid :cols="2" :x-gap="24" class="category-grid">
      <!-- 左侧：分类树 -->
      <n-gi>
        <n-card :title="$t('page.product.categoryList')" size="small" class="category-tree-card">
          <template #header-extra>
            <n-button size="small" type="primary" @click="handleAddCategory">
              <template #icon>
                <n-icon aria-hidden="true"><add-icon /></n-icon>
              </template>
              {{ $t('common.add') }}
            </n-button>
          </template>

          <n-spin :show="loading">
            <div v-if="categoryTree && categoryTree.length > 0">
              <n-tree
                :data="transformToTreeOptions(categoryTree)"
                :expanded-keys="expandedKeys"
                :selected-keys="selectedKeys"
                block-line
                selectable
                expand-on-click
                virtual-scroll
                :max-height="400"
                @update:expanded-keys="(keys) => (expandedKeys = keys)"
                @update:selected-keys="handleSelect"
              >
                <template #render-label="{ option }">
                  <span class="tree-node-label">{{ option.label }}</span>
                </template>
              </n-tree>
            </div>
            <n-empty v-else :description="$t('common.noData')" />
          </n-spin>
        </n-card>
      </n-gi>

      <!-- 右侧：分类表单 -->
      <n-gi>
        <n-card :title="$t('page.product.categoryForm')" size="small" class="category-form-card">
          <n-form
            ref="formRef"
            :model="formData"
            label-placement="left"
            label-width="100"
            require-mark-placement="right-hanging"
          >
            <n-form-item :label="$t('page.product.categoryName')" path="name">
              <n-input
                v-model:value="formData.name"
                :placeholder="$t('page.product.categoryNamePlaceholder')"
                maxlength="50"
                show-count
              />
            </n-form-item>

            <n-form-item :label="$t('page.product.parentCategory')">
              <n-select
                v-model:value="formData.parentId"
                :options="categoryOptions"
                :placeholder="$t('page.product.selectParentCategory')"
                clearable
              />
            </n-form-item>

            <n-form-item :label="$t('page.product.sort')">
              <n-input-number
                v-model:value="formData.sort"
                :min="0"
                :max="9999"
                style="width: 100%"
              />
            </n-form-item>

            <n-form-item :label="$t('page.product.status')">
              <n-select
                v-model:value="formData.status"
                :options="[
                  { label: $t('common.enable'), value: 1 },
                  { label: $t('common.disable'), value: 0 }
                ]"
              />
            </n-form-item>

            <n-form-item :label="$t('page.product.remark')">
              <n-input
                v-model:value="formData.remark"
                type="textarea"
                :placeholder="$t('page.product.remarkPlaceholder')"
                :rows="3"
              />
            </n-form-item>
          </n-form>
        </n-card>
      </n-gi>
    </n-grid>

    <template #footer>
      <div class="modal-footer">
        <n-button @click="handleClose">{{ $t('common.cancel') }}</n-button>
        <n-button type="primary" :loading="submitting" @click="handleSubmit">
          {{ $t('common.submit') }}
        </n-button>
      </div>
    </template>
  </n-modal>
</template>

<style scoped>
.category-grid {
  min-height: 500px;
}

.category-tree-card {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.category-tree-card :deep(.n-card__content) {
  flex: 1;
  overflow: hidden;
}

.category-form-card {
  height: 100%;
}

.tree-node-label {
  flex: 1;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

:deep(.n-tree-node) {
  padding: 4px 0;
}

:deep(.n-tree-node-content) {
  padding: 4px 8px;
  border-radius: 4px;
}

:deep(.n-tree-node-content:hover) {
  background: var(--hover-bg-color);
}
</style>

<script setup lang="ts">
import { computed, ref, watch, h } from 'vue';
import type { TreeOption } from 'naive-ui';
import {
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NIcon,
  NInput,
  NPopconfirm,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NTooltip,
  NTree
} from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  fetchCreateCategory,
  fetchDeleteCategory,
  fetchGetCategoryDetail,
  fetchGetCategoryTree,
  fetchUpdateCategory
} from '@/service/api/cms';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import SvgIcon from '@/components/custom/svg-icon.vue';
import ButtonIcon from '@/components/custom/button-icon.vue';
import CategoryOperateDrawer from './modules/category-operate-drawer.vue';

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();
const { bool: drawerVisible, setTrue: openDrawer, setFalse: closeDrawer } = useBoolean();
const { loading: detailLoading } = useLoading();

const defaultSiteId = ref<CommonType.IdType>(1);
const expandedKeys = ref<CommonType.IdType[]>([]);
const selectedKeys = ref<CommonType.IdType[]>([]);
const searchName = ref('');
const operateType = ref<NaiveUI.TableOperateType>('add');
const editingData = ref<Api.Cms.Category | null>(null);
const currentDetail = ref<Api.Cms.Category | null>(null);
const showDetail = ref(false);

const treeData = ref<Api.Cms.Category[]>([]);
const allCategoryList = ref<Api.Cms.Category[]>([]);

function flattenTree(nodes: Api.Cms.Category[], filterText = ''): Api.Cms.Category[] {
  const result: Api.Cms.Category[] = [];
  function traverse(list: Api.Cms.Category[]) {
    for (const node of list) {
      if (!filterText || node.categoryName.includes(filterText)) {
        result.push(node);
      }
      if (node.children?.length) {
        traverse(node.children);
      }
    }
  }
  traverse(nodes);
  return result;
}

const filteredData = computed(() => {
  if (!searchName.value) return allCategoryList.value;
  return flattenTree(treeData.value, searchName.value);
});

const statusColorMap: Record<string, NaiveUI.ThemeColor> = {
  '0': 'success',
  '1': 'warning'
};

async function fetchTree() {
  startLoading();
  try {
    const { data, error } = await fetchGetCategoryTree(defaultSiteId.value);
    if (error) return;
    treeData.value = data || [];
    allCategoryList.value = flattenTree(treeData.value);
  } finally {
    endLoading();
  }
}

async function handleSelectCategory(keys: string[]) {
  if (keys.length === 0) {
    currentDetail.value = null;
    return;
  }
  const id = Number(keys[0]);
  selectedKeys.value = [id];
  const { data } = await fetchGetCategoryDetail(id);
  currentDetail.value = data || null;
}

function handleAddRoot() {
  operateType.value = 'add';
  editingData.value = null;
  openDrawer();
}

function handleAddChild(parentId?: CommonType.IdType) {
  operateType.value = 'add';
  editingData.value = {
    id: parentId || 0,
    parentId: parentId || 0,
    categoryName: '',
    siteId: defaultSiteId.value
  } as Api.Cms.Category;
  openDrawer();
}

function handleEdit(row?: Api.Cms.Category) {
  operateType.value = 'edit';
  editingData.value = row || currentDetail.value;
  openDrawer();
}

async function handleDelete(id: CommonType.IdType) {
  const { error } = await fetchDeleteCategory(id);
  if (error) return;
  window.$message?.success($t('common.deleteSuccess'));
  if (selectedKeys.value[0] === id) {
    selectedKeys.value = [];
    currentDetail.value = null;
  }
  fetchTree();
}

function handleSubmitted() {
  closeDrawer();
  fetchTree();
  if (selectedKeys.value.length > 0) {
    handleSelectCategory(selectedKeys.value);
  }
}

function renderPrefix({ option }: { option: TreeOption }) {
  return h(SvgIcon, { icon: 'material-symbols:folder-open-outline' });
}

function renderSuffix({ option }: { option: TreeOption }) {
  if (!hasAuth('cms:category:add')) return null;
  return h('div', { class: 'flex-center gap-4px' }, [
    h(ButtonIcon, {
      text: true,
      size: 'tiny',
      icon: 'ic:round-plus',
      tooltipContent: '添加子分类',
      onClick: (e: Event) => {
        e.stopPropagation();
        handleAddChild(option.id as CommonType.IdType);
      }
    })
  ]);
}

fetchTree();
</script>

<template>
  <div class="h-full flex gap-16px">
    <!-- 左侧分类树 -->
    <NCard :bordered="false" size="small" class="w-380px flex-shrink-0 card-wrapper">
      <template #header>
        <div class="flex items-center justify-between">
          <span>{{ $t('page.cms.category.title') || '栏目列表' }}</span>
          <NSpace v-if="hasAuth('cms:category:add')">
            <ButtonIcon
              size="small"
              icon="material-symbols:add-rounded"
              tooltip-content="添加顶级分类"
              @click="handleAddRoot"
            />
            <ButtonIcon
              size="small"
              icon="material-symbols:refresh"
              tooltip-content="刷新"
              @click="fetchTree"
            />
          </NSpace>
        </div>
      </template>
      <template #header-extra>
        <NInput
          v-model:value="searchName"
          size="small"
          placeholder="搜索分类名称"
          clearable
          class="w-180px"
        />
      </template>

      <NSpin :show="loading" class="h-full">
        <NScrollbar v-if="treeData.length > 0" style="max-height: calc(100vh - 220px)">
          <NTree
            v-model:expanded-keys="expandedKeys"
            v-model:selected-keys="selectedKeys"
            :data="treeData as []"
            :show-irrelevant-nodes="false"
            :render-prefix="renderPrefix"
            :render-suffix="renderSuffix"
            block-node
            selectable
            :checkable="false"
            virtual-scroll
            class="category-tree"
            @update:selected-keys="handleSelectCategory"
          >
            <template #empty>
              <NEmpty description="暂无分类数据" class="py-60px" />
            </template>
          </NTree>
        </NScrollbar>
        <NEmpty v-else description="暂无分类数据" class="py-60px" />
      </NSpin>
    </NCard>

    <!-- 右侧详情 -->
    <NCard :bordered="false" size="small" class="flex-1 card-wrapper">
      <template #header>
        <span>{{ $t('page.cms.category.detail') || '栏目详情' }}</span>
      </template>
      <template #header-extra>
        <NSpace v-if="currentDetail">
          <NButton
            v-if="hasAuth('cms:category:edit')"
            size="small"
            type="primary"
            ghost
            @click="handleEdit"
          >
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols:edit-outline" /></NIcon>
            </template>
            {{ $t('common.edit') }}
          </NButton>
          <NPopconfirm
            v-if="hasAuth('cms:category:remove')"
            @positive-click="() => handleDelete(currentDetail!.id!)"
          >
            <template #trigger>
              <NButton size="small" type="error" ghost>
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols:delete-outline" /></NIcon>
                </template>
                {{ $t('common.delete') }}
              </NButton>
            </template>
            {{ $t('common.confirmDelete') }}
          </NPopconfirm>
        </NSpace>
      </template>

      <NSpin :show="detailLoading">
        <NEmpty v-if="!currentDetail" description="请选择左侧分类查看详情" class="py-60px" />
        <NDescriptions v-else label-placement="left" bordered size="small" :column="2">
          <NDescriptionsItem label="分类名称">
            <NTag type="primary">{{ currentDetail.categoryName }}</NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="分类编码">{{ currentDetail.categoryCode || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="上级分类">{{ currentDetail.parentName || '顶级分类' }}</NDescriptionsItem>
          <NDescriptionsItem label="分类类型">{{ currentDetail.categoryType || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="是否导航显示">
            <NTag :type="currentDetail.inMenu === '0' ? 'success' : 'default'" size="small">
              {{ currentDetail.inMenu === '0' ? '显示' : '隐藏' }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="是否列表显示">
            <NTag :type="currentDetail.inList === '0' ? 'success' : 'default'" size="small">
              {{ currentDetail.inList === '0' ? '显示' : '隐藏' }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="允许评论">
            <NTag :type="currentDetail.allowComment === '0' ? 'success' : 'default'" size="small">
              {{ currentDetail.allowComment === '0' ? '允许' : '禁止' }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="需要审核">
            <NTag :type="currentDetail.isAudit === '0' ? 'success' : 'default'" size="small">
              {{ currentDetail.isAudit === '0' ? '需要' : '不需要' }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="是否公开">
            <NTag :type="currentDetail.isPublic === '0' ? 'success' : 'default'" size="small">
              {{ currentDetail.isPublic === '0' ? '公开' : '私有' }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="状态">
            <NTag :type="statusColorMap[currentDetail.status!]" size="small">
              {{ currentDetail.status === '0' ? '正常' : '停用' }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="排序">{{ currentDetail.sortOrder }}</NDescriptionsItem>
          <NDescriptionsItem label="权重">{{ currentDetail.weight }}</NDescriptionsItem>
          <NDescriptionsItem label="文章数量">{{ currentDetail.articleCount || 0 }}</NDescriptionsItem>
          <NDescriptionsItem label="外链地址" :span="2">{{ currentDetail.href || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="分类描述" :span="2">{{ currentDetail.categoryDesc || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="创建人">{{ currentDetail.createBy }}</NDescriptionsItem>
          <NDescriptionsItem label="创建时间">{{ currentDetail.createTime }}</NDescriptionsItem>
        </NDescriptions>
      </NSpin>
    </NCard>

    <CategoryOperateDrawer
      v-model:visible="drawerVisible"
      :operate-type="operateType"
      :row-data="editingData"
      :site-id="defaultSiteId"
      @submitted="handleSubmitted"
    />
  </div>
</template>

<style scoped lang="scss">
.category-tree {
  :deep(.n-tree-node) {
    padding: 4px 0;
  }
}
</style>

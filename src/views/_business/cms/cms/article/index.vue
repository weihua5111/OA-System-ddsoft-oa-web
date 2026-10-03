<script setup lang="ts">
import { computed, h, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NCol,
  NDataTable,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
  NDropdown,
  NForm,
  NFormItem,
  NGrid,
  NImage,
  NInput,
  NModal,
  NPageHeader,
  NPagination,
  NPopconfirm,
  NRow,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NText,
  NTooltip
} from 'naive-ui';
import type { DataTableColumns, FormRule, SelectOption } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import { fetchDeleteArticle, fetchGetArticlePage } from '@/service/api/cms';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import SvgIcon from '@/components/custom/svg-icon.vue';
import ButtonIcon from '@/components/custom/button-icon.vue';
import ArticleOperateDrawer from './modules/article-operate-drawer.vue';

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();
const { bool: drawerVisible, setTrue: openDrawer, setFalse: closeDrawer } = useBoolean();
const { loading: detailLoading, startLoading: startDetailLoading, endLoading: endDetailLoading } = useLoading();

const defaultSiteId = ref<CommonType.IdType>(1);
const operateType = ref<NaiveUI.TableOperateType>('add');
const editingData = ref<Api.Cms.Article | null>(null);
const selectedRowKeys = ref<CommonType.IdType[]>([]);
const currentDetail = ref<Api.Cms.Article | null>(null);
const showDetail = ref(false);

// 搜索参数
const searchParams = reactive({
  siteId: defaultSiteId.value,
  categoryId: null as CommonType.IdType | null,
  keyword: '',
  publishStatus: null as Api.Cms.PublishStatus | null,
  isTop: null as Api.Cms.YesOrNo | null,
  isRecommend: null as Api.Cms.YesOrNo | null,
  isHot: null as Api.Cms.YesOrNo | null
});

// 分页参数
const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

// 列表数据
const tableData = ref<Api.Cms.Article[]>([]);

// 状态选项
const publishStatusOptions: SelectOption[] = [
  { label: '草稿', value: '0' },
  { label: '已发布', value: '1' },
  { label: '已下线', value: '2' }
];

const yesOrNoOptions: SelectOption[] = [
  { label: '是', value: '0' },
  { label: '否', value: '1' }
];

// 状态颜色映射
const statusColorMap: Record<string, NaiveUI.ThemeColor> = {
  '0': 'default',
  '1': 'success',
  '2': 'warning'
};

const statusTextMap: Record<string, string> = {
  '0': '草稿',
  '1': '已发布',
  '2': '已下线'
};

// 表格列定义
const columns: DataTableColumns<Api.Cms.Article> = [
  {
    type: 'selection',
    width: 50,
    fixed: 'left'
  },
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => (pagination.page - 1) * pagination.pageSize + index + 1
  },
  {
    title: '标题',
    key: 'articleTitle',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: row => {
      const color = row.color ? { style: { color: row.color } } : {};
      const tags: string[] = [];
      if (row.isTop === '0') tags.push('置顶');
      if (row.isRecommend === '0') tags.push('推荐');
      if (row.isHot === '0') tags.push('热门');
      const children: ReturnType<typeof h>[] = [];
      if (row.articleImage) {
        children.push(h(NImage, { width: 40, height: 40, src: row.articleImage, style: { borderRadius: '4px' } }));
      }
      children.push(
        h('div', color, [
          h('div', {}, row.articleTitle),
          ...(tags.length > 0
            ? [
                h(
                  'div',
                  { class: 'flex gap-4px mt-4px' },
                  tags.map(tag => h(NTag, { size: 'tiny', type: 'info' }, () => tag))
                )
              ]
            : [])
        ])
      );
      return h('div', { class: 'flex items-center gap-8px' }, children);
    }
  },
  {
    title: '分类',
    key: 'categoryName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '来源',
    key: 'copyfrom',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'publishStatus',
    width: 90,
    align: 'center',
    render: row =>
      h(NTag, { type: statusColorMap[row.publishStatus], size: 'small' }, () => statusTextMap[row.publishStatus])
  },
  {
    title: '阅读数',
    key: 'viewCount',
    width: 80,
    align: 'center'
  },
  {
    title: '点赞数',
    key: 'likeCount',
    width: 80,
    align: 'center'
  },
  {
    title: '评论数',
    key: 'commentCount',
    width: 80,
    align: 'center'
  },
  {
    title: '发布时间',
    key: 'publishTime',
    width: 160,
    render: row => row.publishTime || '-'
  },
  {
    title: '创建人',
    key: 'createByName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    fixed: 'right',
    align: 'center',
    render: row => {
      const items: ReturnType<typeof h>[] = [];
      if (hasAuth('cms:article:edit')) {
        items.push(
          h(
            NTooltip,
            null,
            {
              default: () => $t('common.edit')
            },
            h(ButtonIcon, {
              text: true,
              type: 'primary',
              icon: 'material-symbols:drive-file-rename-outline-outline',
              onClick: () => handleEdit(row)
            })
          )
        );
      }
      if (hasAuth('cms:article:query')) {
        items.push(
          h(
            NTooltip,
            null,
            {
              default: () => '查看'
            },
            h(ButtonIcon, {
              text: true,
              type: 'info',
              icon: 'material-symbols:visibility-outline',
              onClick: () => handleView(row)
            })
          )
        );
      }
      if (hasAuth('cms:article:remove')) {
        items.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => handleDelete(row.id) },
            {
              trigger: () =>
                h(
                  NTooltip,
                  null,
                  {
                    default: () => $t('common.delete')
                  },
                  h(ButtonIcon, {
                    text: true,
                    type: 'error',
                    icon: 'material-symbols:delete-outline'
                  })
                ),
              default: () => $t('common.confirmDelete')
            }
          )
        );
      }
      return h('div', { class: 'flex-center gap-8px' }, items);
    }
  }
];

// 获取列表数据
async function fetchData() {
  startLoading();
  try {
    const params = {
      ...searchParams,
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    };
    const { data, error } = await fetchGetArticlePage(params);
    if (error) return;
    tableData.value = data?.records || [];
    pagination.total = data?.total || 0;
  } finally {
    endLoading();
  }
}

// 搜索
function handleSearch() {
  pagination.page = 1;
  fetchData();
}

// 重置
function handleReset() {
  searchParams.keyword = '';
  searchParams.categoryId = null;
  searchParams.publishStatus = null;
  searchParams.isTop = null;
  searchParams.isRecommend = null;
  searchParams.isHot = null;
  handleSearch();
}

// 分页变化
function handlePageChange(page: number) {
  pagination.page = page;
  fetchData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  fetchData();
}

// 新增
function handleAdd() {
  operateType.value = 'add';
  editingData.value = null;
  openDrawer();
}

// 编辑
function handleEdit(row: Api.Cms.Article) {
  operateType.value = 'edit';
  editingData.value = row;
  openDrawer();
}

// 查看详情
async function handleView(row: Api.Cms.Article) {
  currentDetail.value = row;
  showDetail.value = true;
}

// 删除
async function handleDelete(id: CommonType.IdType) {
  const { error } = await fetchDeleteArticle(id);
  if (error) return;
  window.$message?.success($t('common.deleteSuccess'));
  fetchData();
}

// 批量删除
async function handleBatchDelete() {
  if (selectedRowKeys.value.length === 0) {
    window.$message?.warning('请选择要删除的数据');
    return;
  }
  const { error } = await fetchDeleteArticle(selectedRowKeys.value[0]);
  if (error) return;
  window.$message?.success($t('common.deleteSuccess'));
  selectedRowKeys.value = [];
  fetchData();
}

// 操作成功回调
function handleSubmitted() {
  closeDrawer();
  fetchData();
}

// 初始化
fetchData();
</script>

<template>
  <div class="h-full flex-col-stretch gap-16px">
    <NCard :bordered="false" size="small" class="card-wrapper">
      <NForm inline label-placement="left" :show-feedback="false">
        <NGrid :cols="6" :x-gap="12" :collapsed="false" item-responsive>
          <NFormItem label="关键词" path="keyword" class="w-full">
            <NInput
              v-model:value="searchParams.keyword"
              placeholder="请输入标题关键字"
              clearable
              @keyup.enter="handleSearch"
            />
          </NFormItem>
          <NFormItem label="发布状态" path="publishStatus">
            <NSelect
              v-model:value="searchParams.publishStatus"
              :options="publishStatusOptions"
              placeholder="请选择状态"
              clearable
              class="w-full"
            />
          </NFormItem>
          <NFormItem label="是否置顶" path="isTop">
            <NSelect
              v-model:value="searchParams.isTop"
              :options="yesOrNoOptions"
              placeholder="请选择"
              clearable
              class="w-full"
            />
          </NFormItem>
          <NFormItem label="是否推荐" path="isRecommend">
            <NSelect
              v-model:value="searchParams.isRecommend"
              :options="yesOrNoOptions"
              placeholder="请选择"
              clearable
              class="w-full"
            />
          </NFormItem>
          <NFormItem label="是否热门" path="isHot">
            <NSelect
              v-model:value="searchParams.isHot"
              :options="yesOrNoOptions"
              placeholder="请选择"
              clearable
              class="w-full"
            />
          </NFormItem>
          <NFormItem>
            <NSpace>
              <NButton type="primary" @click="handleSearch">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols:search" /></NIcon>
                </template>
                {{ $t('common.search') }}
              </NButton>
              <NButton @click="handleReset">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols:refresh" /></NIcon>
                </template>
                {{ $t('common.reset') }}
              </NButton>
            </NSpace>
          </NFormItem>
        </NGrid>
      </NForm>
    </NCard>

    <NCard :bordered="false" size="small" class="flex-1 overflow-auto card-wrapper">
      <template #header>
        <NSpace align="center">
          <span>{{ $t('page.cms.article.title') || '文章列表' }}</span>
          <NTag type="info" size="small">{{ pagination.total }} 条</NTag>
        </NSpace>
      </template>
      <template #header-extra>
        <NSpace>
          <NButton v-if="hasAuth('cms:article:add')" type="primary" size="small" @click="handleAdd">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols:add-rounded" /></NIcon>
            </template>
            {{ $t('common.add') }}
          </NButton>
          <NPopconfirm v-if="hasAuth('cms:article:remove')" @positive-click="handleBatchDelete">
            <template #trigger>
              <NButton type="error" size="small" :disabled="selectedRowKeys.length === 0">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols:delete-outline" /></NIcon>
                </template>
                {{ $t('common.batchDelete') }}
              </NButton>
            </template>
            <template #default>
              <span>{{ $t('common.confirmDelete') }}</span>
            </template>
          </NPopconfirm>
        </NSpace>
      </template>

      <NDataTable
        v-model:checked-row-keys="selectedRowKeys"
        :loading="loading"
        :columns="columns"
        :data="tableData"
        :row-key="(row: Api.Cms.Article) => row.id"
        :scroll-x="1200"
        :pagination="{
          pageSlot: 5
        }"
      />

      <div class="flex justify-end pt-16px">
        <NPagination
          :page="pagination.page"
          :page-size="pagination.pageSize"
          :item-count="pagination.total"
          :page-sizes="[10, 20, 50, 100]"
          show-quick-jumper
          show-size-picker
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NCard>

    <ArticleOperateDrawer
      v-model:visible="drawerVisible"
      :operate-type="operateType"
      :row-data="editingData"
      :site-id="searchParams.siteId"
      @submitted="handleSubmitted"
    />

    <NModal
      v-model:show="showDetail"
      preset="card"
      :title="'文章详情 - ' + (currentDetail?.articleTitle || '')"
      style="width: 800px; max-width: 90vw"
      :bordered="false"
    >
      <NSpin :show="detailLoading">
        <NDescriptions v-if="currentDetail" label-placement="left" bordered size="small">
          <NDescriptionsItem label="文章标题">{{ currentDetail.articleTitle }}</NDescriptionsItem>
          <NDescriptionsItem label="分类">{{ currentDetail.categoryName }}</NDescriptionsItem>
          <NDescriptionsItem label="来源">{{ currentDetail.copyfrom || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="状态">
            <NTag :type="statusColorMap[currentDetail.publishStatus]" size="small">
              {{ statusTextMap[currentDetail.publishStatus] }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="是否置顶">{{ currentDetail.isTop === '0' ? '是' : '否' }}</NDescriptionsItem>
          <NDescriptionsItem label="是否推荐">{{ currentDetail.isRecommend === '0' ? '是' : '否' }}</NDescriptionsItem>
          <NDescriptionsItem label="是否热门">{{ currentDetail.isHot === '0' ? '是' : '否' }}</NDescriptionsItem>
          <NDescriptionsItem label="阅读数">{{ currentDetail.viewCount }}</NDescriptionsItem>
          <NDescriptionsItem label="点赞数">{{ currentDetail.likeCount }}</NDescriptionsItem>
          <NDescriptionsItem label="评论数">{{ currentDetail.commentCount }}</NDescriptionsItem>
          <NDescriptionsItem label="发布时间">{{ currentDetail.publishTime || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="创建人">{{ currentDetail.createByName }}</NDescriptionsItem>
          <NDescriptionsItem label="创建时间">{{ currentDetail.createTime }}</NDescriptionsItem>
          <NDescriptionsItem label="摘要" :span="2">{{ currentDetail.articleDescription || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="关键字">{{ currentDetail.articleKeyword || '-' }}</NDescriptionsItem>
        </NDescriptions>
      </NSpin>
    </NModal>
  </div>
</template>

<style scoped lang="scss">
.card-wrapper {
  :deep(.n-card-header) {
    padding-bottom: 8px;
  }
}
</style>

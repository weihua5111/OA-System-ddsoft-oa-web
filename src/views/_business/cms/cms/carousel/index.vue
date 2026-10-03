<script setup lang="ts">
import { h, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NForm,
  NFormItem,
  NGrid,
  NIcon,
  NImage,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NPopover,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NText,
  NTooltip
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  fetchCreateCarousel,
  fetchDeleteCarousel,
  fetchGetCarouselPage,
  fetchToggleCarouselEnabled,
  fetchUpdateCarousel
} from '@/service/api/cms';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import CarouselOperateDrawer from './modules/carousel-operate-drawer.vue';

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();
const { bool: drawerVisible, setTrue: openDrawer, setFalse: closeDrawer } = useBoolean();

const defaultSiteId = ref<CommonType.IdType>(1);
const selectedRowKeys = ref<CommonType.IdType[]>([]);
const editingData = ref<Api.Cms.Carousel | null>(null);
const operateType = ref<NaiveUI.TableOperateType>('add');

const searchParams = reactive({
  siteId: defaultSiteId.value,
  keyword: '',
  isEnabled: null as string | null
});

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

const tableData = ref<Api.Cms.Carousel[]>([]);

function renderIndex(_, index: number) {
  return (pagination.page - 1) * pagination.pageSize + index + 1;
}

function renderImage(row: Api.Cms.Carousel) {
  if (row.imageUrl) {
    return h(NImage, { width: 80, height: 60, src: row.imageUrl, 'object-fit': 'cover' });
  }
  return h(NText, { type: 'info' }, () => '暂无图片');
}

function renderLink(row: Api.Cms.Carousel) {
  if (row.linkUrl) {
    return h('a', { href: row.linkUrl, target: '_blank', class: 'text-primary hover:underline' }, row.linkUrl);
  }
  return h(NText, { type: 'info' }, () => '无跳转');
}

function renderTimeRange(row: Api.Cms.Carousel) {
  if (!row.startTime && !row.endTime) {
    return h(NText, { type: 'info' }, () => '永久有效');
  }
  return h(NText, { depth: '3' }, () => `${row.startTime || '无'} ~ ${row.endTime || '无'}`);
}

function renderSwitch(row: Api.Cms.Carousel) {
  return h(NSwitch, {
    size: 'small',
    value: row.isEnabled === '1',
    'onUpdate:value': () => handleToggleEnabled(row.id!)
  });
}

function renderActions(row: Api.Cms.Carousel) {
  const actions = [];

  if (hasAuth('cms:carousel:edit')) {
    actions.push(
      h(
        NTooltip,
        null,
        {
          default: () => $t('common.edit')
        },
        h(ButtonIcon, {
          text: true,
          type: 'primary',
          icon: 'material-symbols:drive-file-rename-outline',
          onClick: () => handleEdit(row)
        })
      )
    );
  }

  if (hasAuth('cms:carousel:remove')) {
    actions.push(
      h(
        NPopconfirm,
        { onPositiveClick: () => handleDelete(row.id!) },
        {
          trigger: () =>
            h(
              NTooltip,
              null,
              {
                default: () => $t('common.delete')
              },
              h(ButtonIcon, { text: true, type: 'error', icon: 'material-symbols:delete-outline' })
            ),
          default: () => $t('common.confirmDelete')
        }
      )
    );
  }

  return h('div', { class: 'flex-center gap-8px' }, actions);
}

const columns: DataTableColumns<Api.Cms.Carousel> = [
  { type: 'selection', width: 50, fixed: 'left' },
  { title: '序号', key: 'index', width: 60, render: renderIndex },
  { title: '轮播图片', key: 'imageUrl', width: 120, align: 'center', render: renderImage },
  { title: '标题', key: 'title', minWidth: 150, ellipsis: { tooltip: true } },
  { title: '跳转链接', key: 'linkUrl', minWidth: 150, ellipsis: { tooltip: true }, render: renderLink },
  { title: '有效期', key: 'timeRange', width: 200, ellipsis: { tooltip: true }, render: renderTimeRange },
  { title: '排序', key: 'sortOrder', width: 70, align: 'center' },
  { title: '点击量', key: 'clickCount', width: 80, align: 'center' },
  { title: '状态', key: 'isEnabled', width: 80, align: 'center', render: renderSwitch },
  { title: '创建时间', key: 'createTime', width: 160 },
  { title: '操作', key: 'actions', width: 140, fixed: 'right', align: 'center', render: renderActions }
];

async function fetchData() {
  startLoading();
  try {
    const params = { ...searchParams, pageNo: pagination.page, pageSize: pagination.pageSize };
    const { data, error } = await fetchGetCarouselPage(params);
    if (error) return;
    tableData.value = data?.list || [];
    pagination.total = data?.total || 0;
  } finally {
    endLoading();
  }
}

function handleSearch() {
  pagination.page = 1;
  fetchData();
}

function handleReset() {
  searchParams.keyword = '';
  searchParams.isEnabled = null;
  handleSearch();
}

function handlePageChange(page: number) {
  pagination.page = page;
  fetchData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  fetchData();
}

function handleAdd() {
  operateType.value = 'add';
  editingData.value = null;
  openDrawer();
}

function handleEdit(row: Api.Cms.Carousel) {
  operateType.value = 'edit';
  editingData.value = row;
  openDrawer();
}

async function handleDelete(id: CommonType.IdType) {
  const { error } = await fetchDeleteCarousel(id);
  if (error) return;
  window.$message?.success($t('common.deleteSuccess'));
  fetchData();
}

async function handleToggleEnabled(id: CommonType.IdType) {
  const { error } = await fetchToggleCarouselEnabled(id);
  if (error) return;
  window.$message?.success('切换成功');
  fetchData();
}

function handleSubmitted() {
  closeDrawer();
  fetchData();
}

fetchData();
</script>

<template>
  <div class="h-full flex-col-stretch gap-16px">
    <NCard :bordered="false" size="small" class="card-wrapper">
      <NForm inline label-placement="left" :show-feedback="false">
        <NGrid :cols="4" :x-gap="12" :collapsed="false">
          <NFormItem label="关键词" path="keyword">
            <NInput
              v-model:value="searchParams.keyword"
              placeholder="请输入标题搜索"
              clearable
              @keyup.enter="handleSearch"
            />
          </NFormItem>
          <NFormItem label="状态" path="isEnabled">
            <NSelect
              v-model:value="searchParams.isEnabled"
              :options="[
                { label: '全部', value: null },
                { label: '启用', value: '1' },
                { label: '禁用', value: '0' }
              ]"
              placeholder="请选择状态"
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
          <span>{{ $t('page.cms.carousel.title') || '轮播图列表' }}</span>
          <NTag type="info" size="small">{{ pagination.total }} 条</NTag>
        </NSpace>
      </template>
      <template #header-extra>
        <NButton v-if="hasAuth('cms:carousel:add')" type="primary" size="small" @click="handleAdd">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-material-symbols:add-rounded" /></NIcon>
          </template>
          {{ $t('common.add') }}
        </NButton>
      </template>

      <NDataTable
        v-model:checked-row-keys="selectedRowKeys"
        :loading="loading"
        :columns="columns"
        :data="tableData"
        :row-key="(row: Api.Cms.Carousel) => row.id"
        :scroll-x="1200"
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

    <CarouselOperateDrawer
      v-model:visible="drawerVisible"
      :operate-type="operateType"
      :row-data="editingData"
      :site-id="defaultSiteId"
      @submitted="handleSubmitted"
    />
  </div>
</template>

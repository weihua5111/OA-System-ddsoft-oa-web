<script setup lang="ts">
/**
 * 市场管理配置组件
 * 功能需求：
 * 1. 免登录开启
 * 2. 市场名称、Logo上传
 * 3. 系统栏目、市场菜单、市场轮播图配置
 * 4. 侧边自定义
 * 5. 应用设置、表单设置、业务设置
 * 6. 列表管理（新建、编辑、删除、查看、复制URL）
 */
import { computed, onMounted, reactive, ref, shallowReactive, shallowRef } from 'vue';
import { h } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NColorPicker,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NImage,
  NImageGroup,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NScrollbar,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NUpload,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, UploadCustomRequestOptions, UploadFileInfo } from 'naive-ui';
import { uploadToHref } from '@/service/api/unified-upload';
import { $t } from '@/locales';

// 定义接口
interface MarketItem {
  id?: string | number;
  name: string;
  freeLogin?: boolean;
  logoUrl?: string;
  systemColumn?: { id?: string | number; name?: string };
  marketMenu?: { id?: string | number; name?: string };
  marketCarousel1?: { id?: string | number; name?: string };
  marketCarousel2?: { id?: string | number; name?: string };
  rightCustoms: Array<{ icon?: string; name?: string; url?: string }>;
  appConfig: {
    type: string;
    categoryId?: string | number;
    categoryName?: string;
    appIds?: string[];
    carousel1?: { id?: string | number; name?: string };
    carousel2?: { id?: string | number; name?: string };
  };
  formConfig: {
    type: string;
    categoryId?: string | number;
    categoryName?: string;
    formIds?: string[];
    carousel?: { id?: string | number; name?: string };
  };
  businessConfig: {
    type: string;
    categoryId?: string | number;
    categoryName?: string;
    businessIds?: string[];
    carousel?: { id?: string | number; name?: string };
  };
  url?: string;
  sort?: number;
  enabled?: boolean;
  remark?: string;
  createTime?: string;
}

interface RightCustomItem {
  icon?: string;
  name?: string;
  url?: string;
}

defineOptions({
  name: 'MarketConfigSetting'
});

const message = useMessage();

// ========== 状态 ==========
const loading = ref(false);
const saving = ref(false);

// ========== 数据 ==========
const marketList = shallowRef<MarketItem[]>([]);

// ========== 模板框状态 ==========
const modalVisible = ref(false);
const editingItem = shallowReactive<MarketItem>(createEmptyItem());
const isEdit = computed(() => Boolean(editingItem.id));

// ========== 查看模板框 ==========
const viewModalVisible = ref(false);
const viewingItem = shallowReactive<MarketItem>(createEmptyItem());

// ========== 图片预览 ==========
const previewVisible = ref(false);
const previewUrl = ref('');

// ========== 创建空对象 ==========
function createEmptyItem(): MarketItem {
  return {
    id: undefined,
    name: '',
    freeLogin: false,
    logoUrl: '',
    systemColumn: undefined,
    marketMenu: undefined,
    marketCarousel1: undefined,
    marketCarousel2: undefined,
    rightCustoms: [],
    appConfig: {
      type: 'all',
      categoryId: undefined,
      categoryName: '',
      appIds: [],
      carousel1: undefined,
      carousel2: undefined
    },
    formConfig: {
      type: 'all',
      categoryId: undefined,
      categoryName: '',
      formIds: [],
      carousel: undefined
    },
    businessConfig: {
      type: 'all',
      categoryId: undefined,
      categoryName: '',
      businessIds: [],
      carousel: undefined
    },
    url: '',
    sort: 0,
    enabled: true,
    remark: ''
  };
}

// ========== 选项配置 ==========
const configTypeOptions = [
  { label: '全部', value: 'all' },
  { label: '指定分类', value: 'category' },
  { label: '指定应用', value: 'app' }
];

const formConfigTypeOptions = [
  { label: '全部', value: 'all' },
  { label: '指定分类', value: 'category' },
  { label: '指定表单', value: 'form' }
];

const businessConfigTypeOptions = [
  { label: '全部', value: 'all' },
  { label: '指定分类', value: 'category' },
  { label: '指定业务', value: 'business' }
];

// ========== 表格列定义 ==========
const columns: DataTableColumns<MarketItem> = [
  { title: '序号', key: 'index', width: 60, render: (_, index) => index + 1 },
  { title: '名称', key: 'name', width: 150, ellipsis: { tooltip: true } },
  {
    title: '免登录',
    key: 'freeLogin',
    width: 80,
    render: row => (row.freeLogin ? '是' : '否')
  },
  {
    title: 'Logo',
    key: 'logoUrl',
    width: 80,
    render: row => (row.logoUrl ? h(NImage, { src: row.logoUrl, width: 40, height: 40, previewDisabled: true }) : '-')
  },
  { title: '排序', key: 'sort', width: 60 },
  {
    title: '状态',
    key: 'enabled',
    width: 60,
    render: row => (row.enabled ? '启用' : '禁用')
  },
  { title: '创建时间', key: 'createTime', width: 160 },
  {
    title: '操作',
    key: 'actions',
    width: 220,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(NButton, { size: 'small', type: 'primary', onClick: () => handleEdit(row) }, { default: () => '编辑' }),
        h(NButton, { size: 'small', type: 'info', onClick: () => handleView(row) }, { default: () => '查看' }),
        h(NButton, { size: 'small', type: 'warning', onClick: () => handleCopyUrl(row) }, { default: () => '复制URL' }),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => '删除' }),
            positiveText: '确认',
            negativeText: '取消'
          }
        )
      ])
  }
];

// ========== 分页配置 ==========
const pagination = reactive({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 50],
  total: 0,
  showSizePicker: true,
  showQuickJumper: true
});

// ========== 加载数据 ==========
async function loadData() {
  loading.value = true;
  try {
    // TODO: 替换为实际API
    // const res = await fetchMarketConfigList({ pageNo: pagination.page, pageSize: pagination.pageSize });
    // if (res.data) {
    //   marketList.value = res.data.list || [];
    //   pagination.total = res.data.total || 0;
    // }

    // 模拟数据
    marketList.value = [
      {
        id: 1,
        name: '市场1',
        freeLogin: false,
        logoUrl: '',
        systemColumn: { id: 1, name: '系统栏目1' },
        marketMenu: { id: 1, name: '市场菜单1' },
        marketCarousel1: { id: 1, name: '轮播1' },
        marketCarousel2: { id: 2, name: '轮播2' },
        rightCustoms: [{ icon: '', name: '自定义', url: '' }],
        appConfig: { type: 'all', appIds: [], carousel1: undefined, carousel2: undefined },
        formConfig: { type: 'all', formIds: [], carousel: undefined },
        businessConfig: { type: 'all', businessIds: [], carousel: undefined },
        sort: 1,
        enabled: true,
        createTime: '2026-01-01 10:00:00'
      }
    ];
    pagination.total = marketList.value.length;
  } finally {
    loading.value = false;
  }
}

// ========== 操作方法 ==========
function handleAdd() {
  Object.assign(editingItem, createEmptyItem());
  modalVisible.value = true;
}

async function handleEdit(row: MarketItem) {
  loading.value = true;
  try {
    // TODO: 替换为实际API
    // const res = await fetchMarketConfigDetail(row.id!);
    // if (res.data) {
    //   Object.assign(editingItem, res.data);
    // }
    Object.assign(editingItem, createEmptyItem());
    Object.assign(editingItem, { ...row });
    editingItem.id = row.id;
    modalVisible.value = true;
  } finally {
    loading.value = false;
  }
}

async function handleView(row: MarketItem) {
  Object.assign(viewingItem, { ...row });
  viewModalVisible.value = true;
}

async function handleSave() {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const api = editingItem.id ? fetchUpdateMarketConfig : fetchAddMarketConfig;
    // const { error } = await api(editingItem);

    message.success($t('common.saveSuccess'));
    modalVisible.value = false;
    loadData();
  } finally {
    saving.value = false;
  }
}

async function handleDelete(row: MarketItem) {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const { error } = await fetchDeleteMarketConfig(row.id!);
    message.success($t('common.deleteSuccess'));
    loadData();
  } finally {
    saving.value = false;
  }
}

function handleCopyUrl(row: MarketItem) {
  const url = `${window.location.origin}/project/MarketConfig?id=${row.id}`;
  navigator.clipboard
    .writeText(url)
    .then(() => {
      message.success('URL已复制到剪贴板');
    })
    .catch(() => {
      message.error('复制失败，请手动复制');
    });
}

// ========== 侧边自定义操作 ==========
function handleAddRightCustom() {
  editingItem.rightCustoms.push({
    icon: '',
    name: '',
    url: ''
  });
}

function handleDeleteRightCustom(index: number) {
  editingItem.rightCustoms.splice(index, 1);
}

// ========== 图片上传 ==========
async function handleLogoUploadFinish(options: UploadCustomRequestOptions) {
  const raw = (options.file as any)?.file as File | undefined;
  if (!raw) {
    options.onError();
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'home');
    editingItem.logoUrl = uploaded.fileHref;
    message.success($t('common.uploadSuccess'));
    options.onFinish();
  } catch (e) {
    console.error('[market-config-setting.vue] handleLogoUploadFinish 上传失败', e);
    message.error($t('common.uploadFail'));
    options.onError();
  }
}

function handlePreviewImage(url: string) {
  previewUrl.value = url;
  previewVisible.value = true;
}

// ========== 组件挂载 ==========
onMounted(() => {
  loadData();
});

// ========== v-model getter/setter（避免可选链赋值） ==========
function getSystemColumnName() {
  return editingItem.systemColumn?.name ?? '';
}
function setSystemColumnName(v: string) {
  if (editingItem.systemColumn) editingItem.systemColumn.name = v;
}

function getMarketMenuName() {
  return editingItem.marketMenu?.name ?? '';
}
function setMarketMenuName(v: string) {
  if (editingItem.marketMenu) editingItem.marketMenu.name = v;
}

function getMarketCarousel1Name() {
  return editingItem.marketCarousel1?.name ?? '';
}
function setMarketCarousel1Name(v: string) {
  if (editingItem.marketCarousel1) editingItem.marketCarousel1.name = v;
}

function getMarketCarousel2Name() {
  return editingItem.marketCarousel2?.name ?? '';
}
function setMarketCarousel2Name(v: string) {
  if (editingItem.marketCarousel2) editingItem.marketCarousel2.name = v;
}

function getAppCarousel1Name() {
  return editingItem.appConfig.carousel1?.name ?? '';
}
function setAppCarousel1Name(v: string) {
  if (editingItem.appConfig.carousel1) editingItem.appConfig.carousel1.name = v;
}

function getAppCarousel2Name() {
  return editingItem.appConfig.carousel2?.name ?? '';
}
function setAppCarousel2Name(v: string) {
  if (editingItem.appConfig.carousel2) editingItem.appConfig.carousel2.name = v;
}

function getFormCarouselName() {
  return editingItem.formConfig.carousel?.name ?? '';
}
function setFormCarouselName(v: string) {
  if (editingItem.formConfig.carousel) editingItem.formConfig.carousel.name = v;
}

function getBusinessCarouselName() {
  return editingItem.businessConfig.carousel?.name ?? '';
}
function setBusinessCarouselName(v: string) {
  if (editingItem.businessConfig.carousel) editingItem.businessConfig.carousel.name = v;
}
</script>

<template>
  <NSpin :show="loading">
    <NCard :bordered="false" size="small">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-16px font-500">{{ $t('page.personalSetting.marketConfig.title') }}</span>
          <NButton type="primary" @click="handleAdd">
            <template #icon><span class="i-ant-design-plus-outlined" /></template>
            {{ $t('common.add') }}
          </NButton>
        </div>
      </template>

      <NDataTable
        :columns="columns"
        :data="marketList"
        :bordered="true"
        :loading="loading"
        :pagination="pagination"
        :scroll-x="1000"
        size="small"
      />

      <NEmpty v-if="marketList.length === 0" :description="$t('common.noData')" class="mt-16px" />
    </NCard>

    <!-- 编辑/新增模板框 -->
    <NModal
      v-model:show="modalVisible"
      preset="card"
      :title="isEdit ? $t('common.edit') : $t('common.add')"
      :style="{ width: '1000px', maxHeight: '85vh' }"
      :mask-closable="false"
    >
      <NScrollbar style="max-height: 70vh">
        <NForm :model="editingItem" label-placement="top">
          <!-- 基础信息 -->
          <NCard :bordered="false" size="small" class="mb-16px">
            <template #header>
              <span class="text-14px font-500">{{ $t('page.personalSetting.marketConfig.basicInfo') }}</span>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.name')" required>
                  <NInput
                    v-model:value="editingItem.name"
                    :placeholder="$t('page.personalSetting.marketConfig.namePlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.freeLogin')">
                  <NSwitch v-model:value="editingItem.freeLogin" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.logo')">
                  <NInput v-model:value="editingItem.logoUrl" placeholder="Logo URL" readonly />
                  <div class="mt-8px">
                    <NUpload :custom-request="handleLogoUploadFinish" :show-file-list="false" accept="image/*">
                      <NButton size="small" type="primary">{{ $t('common.upload') }}</NButton>
                    </NUpload>
                    <NButton
                      v-if="editingItem.logoUrl"
                      size="small"
                      type="info"
                      class="ml-8px"
                      @click="handlePreviewImage(editingItem.logoUrl)"
                    >
                      预览
                    </NButton>
                  </div>
                  <NImageGroup v-if="editingItem.logoUrl" class="mt-8px">
                    <NImage :src="editingItem.logoUrl" width="80" height="80" object-fit="contain" />
                  </NImageGroup>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.sort')">
                  <NInputNumber v-model:value="editingItem.sort" :min="0" />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>

          <!-- 系统配置 -->
          <NCard :bordered="false" size="small" class="mb-16px">
            <template #header>
              <span class="text-14px font-500">{{ $t('page.personalSetting.marketConfig.systemConfig') }}</span>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.systemColumn')">
                  <NInput
                    :value="getSystemColumnName()"
                    :placeholder="$t('page.personalSetting.marketConfig.selectColumn')"
                    readonly
                    @update:value="setSystemColumnName"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.marketMenu')">
                  <NInput
                    :value="getMarketMenuName()"
                    :placeholder="$t('page.personalSetting.marketConfig.selectMenu')"
                    readonly
                    @update:value="setMarketMenuName"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.marketCarousel1')">
                  <NInput
                    :value="getMarketCarousel1Name()"
                    :placeholder="$t('page.personalSetting.marketConfig.selectCarousel')"
                    readonly
                    @update:value="setMarketCarousel1Name"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.marketCarousel2')">
                  <NInput
                    :value="getMarketCarousel2Name()"
                    :placeholder="$t('page.personalSetting.marketConfig.selectCarousel')"
                    readonly
                    @update:value="setMarketCarousel2Name"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>

          <!-- 侧边自定义 -->
          <NCard :bordered="false" size="small" class="mb-16px">
            <template #header>
              <div class="flex items-center justify-between">
                <span class="text-14px font-500">{{ $t('page.personalSetting.marketConfig.rightCustom') }}</span>
                <NButton size="small" type="primary" @click="handleAddRightCustom">
                  <template #icon><span class="i-ant-design-plus-outlined" /></template>
                  {{ $t('common.add') }}
                </NButton>
              </div>
            </template>
            <div
              v-for="(item, index) in editingItem.rightCustoms"
              :key="index"
              class="border-radius-8px mb-12px flex items-center gap-16px border p-12px"
            >
              <NInput v-model:value="item.icon" placeholder="图标" style="width: 100px" />
              <NInput v-model:value="item.name" placeholder="名称" style="flex: 1" />
              <NInput v-model:value="item.url" placeholder="URL" style="flex: 2" />
              <NButton size="small" type="error" @click="handleDeleteRightCustom(index)">
                {{ $t('common.delete') }}
              </NButton>
            </div>
            <NEmpty v-if="editingItem.rightCustoms.length === 0" :description="$t('common.noData')" />
          </NCard>

          <!-- 应用设置 -->
          <NCard :bordered="false" size="small" class="mb-16px">
            <template #header>
              <span class="text-14px font-500">{{ $t('page.personalSetting.marketConfig.appConfig') }}</span>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.configType')">
                  <NSelect v-model:value="editingItem.appConfig.type" :options="configTypeOptions" />
                </NFormItem>
              </NGi>
              <NGi v-if="editingItem.appConfig.type === 'category'">
                <NFormItem :label="$t('page.personalSetting.marketConfig.category')">
                  <NInput
                    v-model:value="editingItem.appConfig.categoryName"
                    :placeholder="$t('page.personalSetting.marketConfig.selectCategory')"
                    readonly
                  />
                </NFormItem>
              </NGi>
              <NGi v-if="editingItem.appConfig.type === 'app'">
                <NFormItem :label="$t('page.personalSetting.marketConfig.selectApps')">
                  <NSelect
                    v-model:value="editingItem.appConfig.appIds"
                    multiple
                    :placeholder="$t('page.personalSetting.marketConfig.selectAppsPlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.appCarousel1')">
                  <NInput
                    :value="getAppCarousel1Name()"
                    :placeholder="$t('page.personalSetting.marketConfig.selectCarousel')"
                    readonly
                    @update:value="setAppCarousel1Name"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.appCarousel2')">
                  <NInput
                    :value="getAppCarousel2Name()"
                    :placeholder="$t('page.personalSetting.marketConfig.selectCarousel')"
                    readonly
                    @update:value="setAppCarousel2Name"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>

          <!-- 表单设置 -->
          <NCard :bordered="false" size="small" class="mb-16px">
            <template #header>
              <span class="text-14px font-500">{{ $t('page.personalSetting.marketConfig.formConfig') }}</span>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.configType')">
                  <NSelect v-model:value="editingItem.formConfig.type" :options="formConfigTypeOptions" />
                </NFormItem>
              </NGi>
              <NGi v-if="editingItem.formConfig.type === 'category'">
                <NFormItem :label="$t('page.personalSetting.marketConfig.category')">
                  <NInput
                    v-model:value="editingItem.formConfig.categoryName"
                    :placeholder="$t('page.personalSetting.marketConfig.selectCategory')"
                    readonly
                  />
                </NFormItem>
              </NGi>
              <NGi v-if="editingItem.formConfig.type === 'form'">
                <NFormItem :label="$t('page.personalSetting.marketConfig.selectForms')">
                  <NSelect
                    v-model:value="editingItem.formConfig.formIds"
                    multiple
                    :placeholder="$t('page.personalSetting.marketConfig.selectFormsPlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.formCarousel')">
                  <NInput
                    :value="getFormCarouselName()"
                    :placeholder="$t('page.personalSetting.marketConfig.selectCarousel')"
                    readonly
                    @update:value="setFormCarouselName"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>

          <!-- 业务设置 -->
          <NCard :bordered="false" size="small" class="mb-16px">
            <template #header>
              <span class="text-14px font-500">{{ $t('page.personalSetting.marketConfig.businessConfig') }}</span>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.configType')">
                  <NSelect v-model:value="editingItem.businessConfig.type" :options="businessConfigTypeOptions" />
                </NFormItem>
              </NGi>
              <NGi v-if="editingItem.businessConfig.type === 'category'">
                <NFormItem :label="$t('page.personalSetting.marketConfig.category')">
                  <NInput
                    v-model:value="editingItem.businessConfig.categoryName"
                    :placeholder="$t('page.personalSetting.marketConfig.selectCategory')"
                    readonly
                  />
                </NFormItem>
              </NGi>
              <NGi v-if="editingItem.businessConfig.type === 'business'">
                <NFormItem :label="$t('page.personalSetting.marketConfig.selectBusinesses')">
                  <NSelect
                    v-model:value="editingItem.businessConfig.businessIds"
                    multiple
                    :placeholder="$t('page.personalSetting.marketConfig.selectBusinessesPlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.marketConfig.businessCarousel')">
                  <NInput
                    :value="getBusinessCarouselName()"
                    :placeholder="$t('page.personalSetting.marketConfig.selectCarousel')"
                    readonly
                    @update:value="setBusinessCarouselName"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>

          <!-- 备注 -->
          <NCard :bordered="false" size="small">
            <template #header>
              <span class="text-14px font-500">{{ $t('page.personalSetting.marketConfig.remark') }}</span>
            </template>
            <NFormItem :label="$t('page.personalSetting.marketConfig.remark')">
              <NInput v-model:value="editingItem.remark" type="textarea" :rows="2" />
            </NFormItem>
          </NCard>
        </NForm>
      </NScrollbar>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" :loading="saving" @click="handleSave">{{ $t('common.save') }}</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 查看模板框 -->
    <NModal v-model:show="viewModalVisible" preset="card" :title="$t('common.view')" :style="{ width: '800px' }">
      <NDescriptions :column="2" bordered label-placement="left">
        <NDescriptionsItem :label="$t('page.personalSetting.marketConfig.name')">
          {{ viewingItem.name }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.personalSetting.marketConfig.freeLogin')">
          {{ viewingItem.freeLogin ? '是' : '否' }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.personalSetting.marketConfig.sort')">
          {{ viewingItem.sort }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.personalSetting.marketConfig.enabled')">
          {{ viewingItem.enabled ? '启用' : '禁用' }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.personalSetting.marketConfig.systemColumn')">
          {{ viewingItem.systemColumn?.name || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.personalSetting.marketConfig.marketMenu')">
          {{ viewingItem.marketMenu?.name || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.personalSetting.marketConfig.marketCarousel1')">
          {{ viewingItem.marketCarousel1?.name || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.personalSetting.marketConfig.marketCarousel2')">
          {{ viewingItem.marketCarousel2?.name || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.personalSetting.marketConfig.remark')" :span="2">
          {{ viewingItem.remark || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.personalSetting.marketConfig.createTime')" :span="2">
          {{ viewingItem.createTime || '-' }}
        </NDescriptionsItem>
      </NDescriptions>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="viewModalVisible = false">{{ $t('common.close') }}</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 图片预览 -->
    <NModal
      v-model:show="previewVisible"
      preset="card"
      :title="$t('page.personalSetting.marketConfig.imagePreview')"
      :style="{ width: '800px' }"
    >
      <div class="flex justify-center">
        <NImage :src="previewUrl" object-fit="contain" style="max-width: 100%" />
      </div>
    </NModal>
  </NSpin>
</template>

<style scoped>
.border {
  border-color: var(--border-color);
}
</style>

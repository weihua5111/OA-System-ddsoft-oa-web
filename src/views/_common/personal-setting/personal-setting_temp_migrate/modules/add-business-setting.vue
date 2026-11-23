<script setup lang="ts">
/**
 * 业务入口配置组件
 * 功能需求：
 * 1. 业务入口列表管理
 * 2. 业务入口编辑（标题、颜色、字重、简介、业务选择、菜单配置、样式、图片等）
 */
import { computed, onMounted, ref, shallowReactive, shallowRef } from 'vue';
import { h } from 'vue';
import {
  NButton,
  NCard,
  NColorPicker,
  NDataTable,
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
  NTreeSelect,
  NUpload,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeSelectOption, UploadCustomRequestOptions, UploadFileInfo } from 'naive-ui';
import { uploadToHref } from '@/service/api/unified-upload';
import { $t } from '@/locales';

// 定义选项接口
interface AddBusinessItem {
  id?: string | number;
  name: string;
  title?: string;
  titleColor?: string;
  titleFontSize?: number;
  briefIntroduction?: string;
  briefIntroductionColor?: string;
  businessId?: string | number;
  businessName?: string;
  carouselCategory?: { id?: string | number; name?: string };
  informationCategories: Array<{ id?: string | number; name?: string }>;
  appCategory?: { id?: string | number; name?: string };
  styleType: string;
  imageUrl?: string;
  url?: string;
  sort?: number;
  enabled?: boolean;
  remark?: string;
  createTime?: string;
}

defineOptions({
  name: 'AddBusinessSetting'
});

const message = useMessage();

// ========== 状态 ==========
const loading = ref(false);
const saving = ref(false);

// ========== 数据 ==========
const addBusinessList = shallowRef<AddBusinessItem[]>([]);
const categoryTree = shallowRef<TreeSelectOption[]>([]);
const appCategoryTree = shallowRef<TreeSelectOption[]>([]);

// ========== 模态框状态 ==========
const modalVisible = ref(false);
const editingItem = shallowReactive<AddBusinessItem>(createEmptyItem());
const isEdit = computed(() => Boolean(editingItem.id));

// ========== 图片预览 ==========
const previewVisible = ref(false);
const previewUrl = ref('');

// ========== 创建空对象 ==========
function createEmptyItem(): AddBusinessItem {
  return {
    id: undefined,
    name: '',
    title: '',
    titleColor: '#000000',
    titleFontSize: 16,
    briefIntroduction: '',
    briefIntroductionColor: '#666666',
    businessId: undefined,
    businessName: '',
    carouselCategory: undefined,
    informationCategories: [],
    appCategory: undefined,
    styleType: 'style1',
    imageUrl: '',
    url: '',
    sort: 0,
    enabled: true,
    remark: ''
  };
}

// ========== 选项配置 ==========
const styleOptions = [
  { label: '样式1', value: 'style1' },
  { label: '样式2', value: 'style2' }
];

// ========== 表格列定义 ==========
const columns: DataTableColumns<AddBusinessItem> = [
  { title: '序号', key: 'index', width: 60, render: (_, index) => index + 1 },
  { title: '名称', key: 'name', width: 150, ellipsis: { tooltip: true } },
  { title: '标题', key: 'title', width: 120, ellipsis: { tooltip: true } },
  {
    title: '标题颜色',
    key: 'titleColor',
    width: 100,
    render: row =>
      row.titleColor
        ? h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
            h('div', {
              style: {
                width: '20px',
                height: '20px',
                backgroundColor: row.titleColor,
                borderRadius: '4px',
                border: '1px solid #ddd'
              }
            }),
            h('span', {}, row.titleColor)
          ])
        : '-'
  },
  {
    title: '图片',
    key: 'imageUrl',
    width: 80,
    render: row => (row.imageUrl ? h(NImage, { src: row.imageUrl, width: 40, height: 40, previewDisabled: true }) : '-')
  },
  {
    title: '样式',
    key: 'styleType',
    width: 80,
    render: row => styleOptions.find(o => o.value === row.styleType)?.label || '-'
  },
  { title: '排序', key: 'sort', width: 60 },
  { title: '创建时间', key: 'createTime', width: 160 },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(NButton, { size: 'small', type: 'primary', onClick: () => handleEdit(row) }, { default: () => '编辑' }),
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
    // const res = await fetchAddBusinessList({ pageNo: pagination.page, pageSize: pagination.pageSize });
    // if (res.data) {
    //   addBusinessList.value = res.data.list || [];
    //   pagination.total = res.data.total || 0;
    // }

    // 模拟数据
    addBusinessList.value = [
      {
        id: 1,
        name: '业务入口1',
        title: '业务标题1',
        titleColor: '#1890ff',
        titleFontSize: 18,
        briefIntroduction: '这是业务入口的简介',
        briefIntroductionColor: '#666666',
        businessId: 1,
        businessName: '流程1',
        carouselCategory: { id: 1, name: '轮播栏目1' },
        informationCategories: [{ id: 1, name: '信息栏目1' }],
        appCategory: { id: 1, name: '应用分类1' },
        styleType: 'style1',
        imageUrl: '',
        sort: 1,
        enabled: true,
        createTime: '2026-01-01 10:00:00'
      }
    ];
    pagination.total = addBusinessList.value.length;

    // 加载栏目树
    // TODO: 替换为实际API
    categoryTree.value = [
      { label: '栏目1', key: 1, children: [{ label: '子栏目1-1', key: 11 }] },
      { label: '栏目2', key: 2, children: [{ label: '子栏目2-1', key: 21 }] }
    ];

    appCategoryTree.value = [
      { label: '应用分类1', key: 1, children: [{ label: '子分类1-1', key: 11 }] },
      { label: '应用分类2', key: 2, children: [{ label: '子分类2-1', key: 21 }] }
    ];
  } finally {
    loading.value = false;
  }
}

// ========== 操作方法 ==========
function handleAdd() {
  Object.assign(editingItem, createEmptyItem());
  modalVisible.value = true;
}

async function handleEdit(row: AddBusinessItem) {
  loading.value = true;
  try {
    // TODO: 替换为实际API
    // const res = await fetchAddBusinessDetail(row.id!);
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

async function handleSave() {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const api = editingItem.id ? fetchUpdateAddBusiness : fetchAddAddBusiness;
    // const { error } = await api(editingItem);

    message.success($t('common.saveSuccess'));
    modalVisible.value = false;
    loadData();
  } finally {
    saving.value = false;
  }
}

async function handleDelete(row: AddBusinessItem) {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const { error } = await fetchDeleteAddBusiness(row.id!);
    message.success($t('common.deleteSuccess'));
    loadData();
  } finally {
    saving.value = false;
  }
}

function handleCopyUrl(row: AddBusinessItem) {
  const url = `${window.location.origin}/project/AddBusiness?id=${row.id}`;
  navigator.clipboard
    .writeText(url)
    .then(() => {
      message.success('URL已复制到剪贴板');
    })
    .catch(() => {
      message.error('复制失败，请手动复制');
    });
}

// ========== 图片上传 ==========
async function handleImageUploadFinish(options: UploadCustomRequestOptions) {
  const raw = (options.file as any)?.file as File | undefined;
  if (!raw) {
    options.onError();
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'home');
    editingItem.imageUrl = uploaded.fileHref;
    message.success($t('common.uploadSuccess'));
    options.onFinish();
  } catch (e) {
    console.error('[add-business-setting.vue] handleImageUploadFinish 上传失败', e);
    message.error($t('common.uploadFail'));
    options.onError();
  }
}

function handlePreviewImage(url: string) {
  previewUrl.value = url;
  previewVisible.value = true;
}

// ========== 栏目选择 ==========
function handleCarouselCategoryChange(value: number | null, option: TreeSelectOption | null) {
  editingItem.carouselCategory = value != null ? { id: value, name: (option?.label as string) || '' } : undefined;
}

function handleAppCategoryChange(value: number | null, option: TreeSelectOption | null) {
  editingItem.appCategory = value != null ? { id: value, name: (option?.label as string) || '' } : undefined;
}

// ========== 信息栏目多选 ==========
const informationCategoryValue = computed({
  get: () => editingItem.informationCategories.map(c => c.id),
  set: val => {
    editingItem.informationCategories = (val as number[]).map(id => ({
      id,
      name: (categoryTree.value.find(n => n.key === id)?.label as string) || ''
    }));
  }
});

// ========== 组件挂载 ==========
onMounted(() => {
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <NCard :bordered="false" size="small">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-16px font-500">{{ $t('page.personalSetting.addBusiness.title') }}</span>
          <NButton type="primary" @click="handleAdd">
            <template #icon><span class="i-ant-design-plus-outlined" /></template>
            {{ $t('common.add') }}
          </NButton>
        </div>
      </template>

      <NDataTable
        :columns="columns"
        :data="addBusinessList"
        :bordered="true"
        :loading="loading"
        :pagination="pagination"
        :scroll-x="1000"
        size="small"
      />

      <NEmpty v-if="addBusinessList.length === 0" :description="$t('common.noData')" class="mt-16px" />
    </NCard>

    <!-- 编辑/新增模态框 -->
    <NModal
      v-model:show="modalVisible"
      preset="card"
      :title="isEdit ? $t('common.edit') : $t('common.add')"
      :style="{ width: '900px', maxHeight: '85vh' }"
      :mask-closable="false"
    >
      <NScrollbar style="max-height: 70vh">
        <NForm :model="editingItem" label-placement="top">
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <!-- 基础信息 -->
            <NGi :span="2">
              <NDivider>{{ $t('page.personalSetting.addBusiness.basicInfo') }}</NDivider>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.addBusiness.name')" required>
                <NInput
                  v-model:value="editingItem.name"
                  :placeholder="$t('page.personalSetting.addBusiness.namePlaceholder')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.addBusiness.title')">
                <NInput
                  v-model:value="editingItem.title"
                  :placeholder="$t('page.personalSetting.addBusiness.titlePlaceholder')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.addBusiness.titleColor')">
                <NColorPicker v-model:value="editingItem.titleColor" :show-alpha="false" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.addBusiness.titleFontSize')">
                <NInputNumber v-model:value="editingItem.titleFontSize" :min="12" :max="72" />
              </NFormItem>
            </NGi>
            <NGi :span="2">
              <NFormItem :label="$t('page.personalSetting.addBusiness.briefIntroduction')">
                <NInput
                  v-model:value="editingItem.briefIntroduction"
                  type="textarea"
                  :rows="2"
                  :placeholder="$t('page.personalSetting.addBusiness.briefIntroductionPlaceholder')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.addBusiness.briefIntroductionColor')">
                <NColorPicker v-model:value="editingItem.briefIntroductionColor" :show-alpha="false" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.addBusiness.sort')">
                <NInputNumber v-model:value="editingItem.sort" :min="0" />
              </NFormItem>
            </NGi>

            <!-- 业务选择 -->
            <NGi :span="2">
              <NDivider>{{ $t('page.personalSetting.addBusiness.businessSelection') }}</NDivider>
            </NGi>
            <NGi :span="2">
              <NFormItem :label="$t('page.personalSetting.addBusiness.selectBusiness')">
                <NInput
                  v-model:value="editingItem.businessName"
                  :placeholder="$t('page.personalSetting.addBusiness.selectBusinessPlaceholder')"
                  readonly
                />
              </NFormItem>
            </NGi>

            <!-- 栏目配置 -->
            <NGi :span="2">
              <NDivider>{{ $t('page.personalSetting.addBusiness.categoryConfig') }}</NDivider>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.addBusiness.carouselCategory')">
                <NTreeSelect
                  :value="editingItem.carouselCategory?.id"
                  :options="categoryTree"
                  :default-expand-all="true"
                  :placeholder="$t('page.personalSetting.addBusiness.selectCarouselCategory')"
                  @update:value="handleCarouselCategoryChange"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.addBusiness.informationCategories')">
                <NSelect
                  v-model:value="informationCategoryValue"
                  multiple
                  :options="categoryTree.map(c => ({ label: c.label as string, key: c.key as number }))"
                  :placeholder="$t('page.personalSetting.addBusiness.selectInformationCategories')"
                />
              </NFormItem>
            </NGi>
            <NGi :span="2">
              <NFormItem :label="$t('page.personalSetting.addBusiness.appCategory')">
                <NTreeSelect
                  :value="editingItem.appCategory?.id"
                  :options="appCategoryTree"
                  :default-expand-all="true"
                  :placeholder="$t('page.personalSetting.addBusiness.selectAppCategory')"
                  @update:value="handleAppCategoryChange"
                />
              </NFormItem>
            </NGi>

            <!-- 样式配置 -->
            <NGi :span="2">
              <NDivider>{{ $t('page.personalSetting.addBusiness.styleConfig') }}</NDivider>
            </NGi>
            <NGi :span="2">
              <NFormItem :label="$t('page.personalSetting.addBusiness.styleType')">
                <NSelect v-model:value="editingItem.styleType" :options="styleOptions" />
              </NFormItem>
            </NGi>

            <!-- 图片上传 -->
            <NGi :span="2">
              <NDivider>{{ $t('page.personalSetting.addBusiness.image') }}</NDivider>
            </NGi>
            <NGi :span="2">
              <NFormItem :label="$t('page.personalSetting.addBusiness.imageUrl')">
                <NInput v-model:value="editingItem.imageUrl" placeholder="图片 URL" readonly />
                <div class="mt-8px">
                  <NUpload :custom-request="handleImageUploadFinish" :show-file-list="false" accept="image/*">
                    <NButton size="small" type="primary">{{ $t('common.upload') }}</NButton>
                  </NUpload>
                  <NButton
                    v-if="editingItem.imageUrl"
                    size="small"
                    type="info"
                    class="ml-8px"
                    @click="handlePreviewImage(editingItem.imageUrl)"
                  >
                    预览
                  </NButton>
                </div>
                <NImageGroup v-if="editingItem.imageUrl" class="mt-8px">
                  <NImage :src="editingItem.imageUrl" width="120" height="80" object-fit="cover" />
                </NImageGroup>
              </NFormItem>
            </NGi>

            <!-- 备注 -->
            <NGi :span="2">
              <NFormItem :label="$t('page.personalSetting.addBusiness.remark')">
                <NInput v-model:value="editingItem.remark" type="textarea" :rows="2" />
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>
      </NScrollbar>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" :loading="saving" @click="handleSave">{{ $t('common.save') }}</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 图片预览 -->
    <NModal
      v-model:show="previewVisible"
      preset="card"
      :title="$t('page.personalSetting.addBusiness.imagePreview')"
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

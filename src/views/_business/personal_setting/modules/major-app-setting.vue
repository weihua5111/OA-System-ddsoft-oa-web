<script setup lang="ts">
/**
 * 专业应用管理组件
 * 功能需求：
 * 1. 专业应用列表管理
 * 2. 专业应用编辑（标题、颜色、字重、简介、应用分类、选择应用、样式、图片等）
 */
import { computed, onMounted, reactive, ref, shallowReactive, shallowRef } from 'vue';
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
  NTabPane,
  NTabs,
  NTreeSelect,
  NUpload,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeSelectOption, UploadCustomRequestOptions } from 'naive-ui';
import { uploadToHref } from '@/service/api/unified-upload';
import { $t } from '@/locales';

// 定义选项接口
interface MajorAppItem {
  id?: string | number;
  name: string;
  title?: string;
  titleColor?: string;
  titleFontSize?: number;
  briefIntroduction?: string;
  briefIntroductionColor?: string;
  categoryId?: string | number;
  categoryName?: string;
  selectedApps: Array<{ id?: string | number; name?: string }>;
  styleType: string;
  images: Array<{ name: string; url: string; sort?: number }>;
  url?: string;
  sort?: number;
  enabled?: boolean;
  remark?: string;
  createTime?: string;
}

defineOptions({
  name: 'MajorAppSetting'
});

const message = useMessage();

// ========== 状态 ==========
const loading = ref(false);
const saving = ref(false);

// ========== 数据 ==========
const majorAppList = shallowRef<MajorAppItem[]>([]);
const appClassifyTree = shallowRef<TreeSelectOption[]>([]);

// ========== 模态框状态 ==========
const modalVisible = ref(false);
const editingItem = shallowReactive<MajorAppItem>(createEmptyItem());
const isEdit = computed(() => Boolean(editingItem.id));

// ========== 图片预览 ==========
const previewVisible = ref(false);
const previewUrl = ref('');

// ========== 创建空对象 ==========
function createEmptyItem(): MajorAppItem {
  return {
    id: undefined,
    name: '',
    title: '',
    titleColor: '#000000',
    titleFontSize: 16,
    briefIntroduction: '',
    briefIntroductionColor: '#666666',
    categoryId: undefined,
    categoryName: '',
    selectedApps: [],
    styleType: 'style1',
    images: [],
    url: '',
    sort: 0,
    enabled: true,
    remark: ''
  };
}

// ========== 样式选项 ==========
const styleOptions = [
  { label: '样式1', value: 'style1' },
  { label: '样式2', value: 'style2' },
  { label: '样式3', value: 'style3' }
];

// ========== 表格列定义 ==========
const columns: DataTableColumns<MajorAppItem> = [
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
    key: 'images',
    width: 100,
    render: row =>
      row.images?.length
        ? h(
            NImageGroup,
            {},
            {
              default: () => h(NImage, { src: row.images[0].url, width: 40, height: 40, previewDisabled: true })
            }
          )
        : '-'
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
    // const res = await fetchMajorAppList({ pageNo: pagination.page, pageSize: pagination.pageSize });
    // if (res.data) {
    //   majorAppList.value = res.data.list || [];
    //   pagination.total = res.data.total || 0;
    // }

    // 模拟数据
    majorAppList.value = [
      {
        id: 1,
        name: '专业应用1',
        title: '应用标题1',
        titleColor: '#1890ff',
        titleFontSize: 18,
        briefIntroduction: '这是专业应用的简介',
        briefIntroductionColor: '#666666',
        categoryId: 1,
        categoryName: '分类1',
        selectedApps: [{ id: 1, name: '应用1' }],
        styleType: 'style1',
        images: [],
        sort: 1,
        enabled: true,
        createTime: '2026-01-01 10:00:00'
      }
    ];
    pagination.total = majorAppList.value.length;

    // 加载应用分类树
    // TODO: 替换为实际API
    appClassifyTree.value = [
      { label: '分类1', key: 1, children: [{ label: '子分类1-1', key: 11 }] },
      { label: '分类2', key: 2, children: [{ label: '子分类2-1', key: 21 }] }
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

async function handleEdit(row: MajorAppItem) {
  loading.value = true;
  try {
    // TODO: 替换为实际API
    // const res = await fetchMajorAppDetail(row.id!);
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
    // const api = editingItem.id ? fetchUpdateMajorApp : fetchAddMajorApp;
    // const { error } = await api(editingItem);

    message.success($t('common.saveSuccess'));
    modalVisible.value = false;
    loadData();
  } finally {
    saving.value = false;
  }
}

async function handleDelete(row: MajorAppItem) {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const { error } = await fetchDeleteMajorApp(row.id!);
    message.success($t('common.deleteSuccess'));
    loadData();
  } finally {
    saving.value = false;
  }
}

function handleCopyUrl(row: MajorAppItem) {
  const url = `${window.location.origin}/project/MajorApp?id=${row.id}`;
  navigator.clipboard
    .writeText(url)
    .then(() => {
      message.success('URL已复制到剪贴板');
    })
    .catch(() => {
      message.error('复制失败，请手动复制');
    });
}

// ========== 图片操作 ==========
function handleAddImage() {
  editingItem.images.push({
    name: '',
    url: '',
    sort: editingItem.images.length + 1
  });
}

function handleDeleteImage(index: number) {
  editingItem.images.splice(index, 1);
}

function handlePreviewImage(url: string) {
  previewUrl.value = url;
  previewVisible.value = true;
}

// ========== 图片上传 ==========
// 20261123-chenweihua：上传统一走 /admin/file_upload/direct（custom-request），
// 旧 action /api/file/upload 后端不存在；这里只回填 fileHref。
async function handleUploadFinish(options: UploadCustomRequestOptions, index: number) {
  const raw = (options.file as any)?.file as File | undefined;
  if (!raw) {
    options.onError();
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'home');
    editingItem.images[index].url = uploaded.fileHref;
    message.success($t('common.uploadSuccess'));
    options.onFinish();
  } catch (e) {
    console.error('[major-app-setting] 图片上传失败', e);
    message.error($t('common.uploadFail'));
    options.onError();
  }
}

// ========== 应用分类选择 ==========
function handleCategoryChange(value: number | null, option: TreeSelectOption | null) {
  editingItem.categoryId = value ?? undefined;
  editingItem.categoryName = (option?.label as string) || '';
}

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
          <span class="text-16px font-500">{{ $t('page.personalSetting.majorApp.title') }}</span>
          <NButton type="primary" @click="handleAdd">
            <template #icon><span class="i-ant-design-plus-outlined" /></template>
            {{ $t('common.add') }}
          </NButton>
        </div>
      </template>

      <NDataTable
        :columns="columns"
        :data="majorAppList"
        :bordered="true"
        :loading="loading"
        :pagination="pagination"
        :scroll-x="1000"
        size="small"
      />

      <NEmpty v-if="majorAppList.length === 0" :description="$t('common.noData')" class="mt-16px" />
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
              <NDivider>{{ $t('page.personalSetting.majorApp.basicInfo') }}</NDivider>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.majorApp.name')" required>
                <NInput
                  v-model:value="editingItem.name"
                  :placeholder="$t('page.personalSetting.majorApp.namePlaceholder')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.majorApp.title')">
                <NInput
                  v-model:value="editingItem.title"
                  :placeholder="$t('page.personalSetting.majorApp.titlePlaceholder')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.majorApp.titleColor')">
                <NColorPicker v-model:value="editingItem.titleColor" :show-alpha="false" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.majorApp.titleFontSize')">
                <NInputNumber v-model:value="editingItem.titleFontSize" :min="12" :max="72" />
              </NFormItem>
            </NGi>
            <NGi :span="2">
              <NFormItem :label="$t('page.personalSetting.majorApp.briefIntroduction')">
                <NInput
                  v-model:value="editingItem.briefIntroduction"
                  type="textarea"
                  :rows="2"
                  :placeholder="$t('page.personalSetting.majorApp.briefIntroductionPlaceholder')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.majorApp.briefIntroductionColor')">
                <NColorPicker v-model:value="editingItem.briefIntroductionColor" :show-alpha="false" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.majorApp.sort')">
                <NInputNumber v-model:value="editingItem.sort" :min="0" />
              </NFormItem>
            </NGi>

            <!-- 应用分类 -->
            <NGi :span="2">
              <NDivider>{{ $t('page.personalSetting.majorApp.categoryConfig') }}</NDivider>
            </NGi>
            <NGi :span="2">
              <NFormItem :label="$t('page.personalSetting.majorApp.category')">
                <NTreeSelect
                  v-model:value="editingItem.categoryId"
                  :options="appClassifyTree"
                  :default-expand-all="true"
                  :placeholder="$t('page.personalSetting.majorApp.selectCategory')"
                  @update:value="handleCategoryChange"
                />
              </NFormItem>
            </NGi>

            <!-- 选择应用 -->
            <NGi :span="2">
              <NDivider>{{ $t('page.personalSetting.majorApp.appSelection') }}</NDivider>
            </NGi>
            <NGi :span="2">
              <NFormItem :label="$t('page.personalSetting.majorApp.selectApps')">
                <NInput
                  :value="editingItem.selectedApps.map(a => a.name).join(', ')"
                  :placeholder="$t('page.personalSetting.majorApp.selectAppsPlaceholder')"
                  readonly
                />
              </NFormItem>
            </NGi>

            <!-- 样式配置 -->
            <NGi :span="2">
              <NDivider>{{ $t('page.personalSetting.majorApp.styleConfig') }}</NDivider>
            </NGi>
            <NGi :span="2">
              <NFormItem :label="$t('page.personalSetting.majorApp.styleType')">
                <NSelect v-model:value="editingItem.styleType" :options="styleOptions" />
              </NFormItem>
            </NGi>

            <!-- 图片上传 -->
            <NGi :span="2">
              <NDivider>{{ $t('page.personalSetting.majorApp.images') }}</NDivider>
            </NGi>
            <NGi :span="2">
              <div class="mb-16px">
                <NButton size="small" type="primary" class="mb-8px" @click="handleAddImage">
                  <template #icon><span class="i-ant-design-plus-outlined" /></template>
                  {{ $t('common.add') }}
                </NButton>
              </div>
              <div
                v-for="(img, index) in editingItem.images"
                :key="index"
                class="border-radius-8px mb-12px flex items-center gap-16px border p-12px"
              >
                <NInput v-model:value="img.name" placeholder="图片名称" style="width: 150px" />
                <NInput v-model:value="img.url" placeholder="图片URL" style="flex: 1" readonly />
                <NUpload
                  :custom-request="options => handleUploadFinish(options, index)"
                  :show-file-list="false"
                  accept="image/*"
                >
                  <NButton size="small">上传</NButton>
                </NUpload>
                <NInputNumber v-model:value="img.sort" :min="1" placeholder="排序" style="width: 80px" />
                <NSpace>
                  <NButton v-if="img.url" size="small" type="info" @click="handlePreviewImage(img.url)">预览</NButton>
                  <NButton size="small" type="error" @click="handleDeleteImage(index)">删除</NButton>
                </NSpace>
              </div>
              <NEmpty v-if="editingItem.images.length === 0" :description="$t('common.noData')" />
            </NGi>

            <!-- 备注 -->
            <NGi :span="2">
              <NFormItem :label="$t('page.personalSetting.majorApp.remark')">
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
      :title="$t('page.personalSetting.majorApp.imagePreview')"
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

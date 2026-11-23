<script setup lang="ts">
/**
 * 选项卡菜单配置组件
 * 功能需求：
 * 1. 选项卡菜单列表管理
 * 2. 选项卡菜单编辑（菜单类型、标题、颜色、布局、样式、菜单选择、Logo/背景图片等）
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
interface MenuTabItem {
  id?: string | number;
  name: string;
  menuType?: string;
  menuTypeName?: string;
  title?: string;
  titleColor?: string;
  titleFontSize?: number;
  briefIntroduction?: string;
  briefIntroductionColor?: string;
  layoutType: string;
  styleType: string;
  selectedMenus: Array<{ id?: string | number; name?: string }>;
  logoUrl?: string;
  backgroundUrl?: string;
  url?: string;
  sort?: number;
  enabled?: boolean;
  remark?: string;
  createTime?: string;
}

defineOptions({
  name: 'MenuTabSetting'
});

const message = useMessage();

// ========== 状态 ==========
const loading = ref(false);
const saving = ref(false);

// ========== 数据 ==========
const menuTabList = shallowRef<MenuTabItem[]>([]);
const menuTree = shallowRef<TreeSelectOption[]>([]);

// ========== 模态框状态 ==========
const modalVisible = ref(false);
const editingItem = shallowReactive<MenuTabItem>(createEmptyItem());
const isEdit = computed(() => Boolean(editingItem.id));

// ========== 图片预览 ==========
const previewVisible = ref(false);
const previewUrl = ref('');

// ========== 创建空对象 ==========
function createEmptyItem(): MenuTabItem {
  return {
    id: undefined,
    name: '',
    menuType: undefined,
    menuTypeName: '',
    title: '',
    titleColor: '#000000',
    titleFontSize: 16,
    briefIntroduction: '',
    briefIntroductionColor: '#666666',
    layoutType: 'top',
    styleType: 'style1',
    selectedMenus: [],
    logoUrl: '',
    backgroundUrl: '',
    url: '',
    sort: 0,
    enabled: true,
    remark: ''
  };
}

// ========== 选项配置 ==========
const layoutOptions = [
  { label: '上', value: 'top' },
  { label: '左', value: 'left' },
  { label: '右', value: 'right' }
];

const styleOptions = [
  { label: '样式1', value: 'style1' },
  { label: '样式2', value: 'style2' }
];

const menuTypeOptions = [
  { label: '栏目选择', value: 'column' },
  { label: '应用选择', value: 'app' },
  { label: '自定义', value: 'custom' }
];

// ========== 表格列定义 ==========
const columns: DataTableColumns<MenuTabItem> = [
  { title: '序号', key: 'index', width: 60, render: (_, index) => index + 1 },
  { title: '名称', key: 'name', width: 150, ellipsis: { tooltip: true } },
  { title: '菜单类型', key: 'menuTypeName', width: 100 },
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
    title: '布局',
    key: 'layoutType',
    width: 80,
    render: row => layoutOptions.find(o => o.value === row.layoutType)?.label || '-'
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
    // const res = await fetchMenuTabList({ pageNo: pagination.page, pageSize: pagination.pageSize });
    // if (res.data) {
    //   menuTabList.value = res.data.list || [];
    //   pagination.total = res.data.total || 0;
    // }

    // 模拟数据
    menuTabList.value = [
      {
        id: 1,
        name: '选项卡菜单',
        menuType: 'column',
        menuTypeName: '栏目选择',
        title: '菜单标题1',
        titleColor: '#1890ff',
        titleFontSize: 18,
        briefIntroduction: '这是选项卡菜单的简介',
        briefIntroductionColor: '#666666',
        layoutType: 'top',
        styleType: 'style1',
        selectedMenus: [{ id: 1, name: '菜单1' }],
        logoUrl: '',
        backgroundUrl: '',
        sort: 1,
        enabled: true,
        createTime: '2026-01-01 10:00:00'
      }
    ];
    pagination.total = menuTabList.value.length;

    // 加载菜单树
    // TODO: 替换为实际API
    menuTree.value = [
      { label: '菜单1', key: 1, children: [{ label: '子菜单1-1', key: 11 }] },
      { label: '菜单2', key: 2, children: [{ label: '子菜单2-1', key: 21 }] },
      { label: '菜单3', key: 3 }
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

async function handleEdit(row: MenuTabItem) {
  loading.value = true;
  try {
    // TODO: 替换为实际API
    // const res = await fetchMenuTabDetail(row.id!);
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
    // const api = editingItem.id ? fetchUpdateMenuTab : fetchAddMenuTab;
    // const { error } = await api(editingItem);

    message.success($t('common.saveSuccess'));
    modalVisible.value = false;
    loadData();
  } finally {
    saving.value = false;
  }
}

async function handleDelete(row: MenuTabItem) {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const { error } = await fetchDeleteMenuTab(row.id!);
    message.success($t('common.deleteSuccess'));
    loadData();
  } finally {
    saving.value = false;
  }
}

function handleCopyUrl(row: MenuTabItem) {
  const url = `${window.location.origin}/project/MenuTab?id=${row.id}`;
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
// 20261123-chenweihua：上传统一走 /admin/file_upload/direct（custom-request），
// 旧 action /api/file/upload 后端不存在；这里只回填 fileHref。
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
    console.error('[menu-tab-setting] Logo 上传失败', e);
    message.error($t('common.uploadFail'));
    options.onError();
  }
}

// 20261123-chenweihua：同上，统一上传入口 + 回填 fileHref
async function handleBackgroundUploadFinish(options: UploadCustomRequestOptions) {
  const raw = (options.file as any)?.file as File | undefined;
  if (!raw) {
    options.onError();
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'home');
    editingItem.backgroundUrl = uploaded.fileHref;
    message.success($t('common.uploadSuccess'));
    options.onFinish();
  } catch (e) {
    console.error('[menu-tab-setting] 背景图上传失败', e);
    message.error($t('common.uploadFail'));
    options.onError();
  }
}

function handlePreviewImage(url: string) {
  previewUrl.value = url;
  previewVisible.value = true;
}

// ========== 菜单类型选择 ==========
function handleMenuTypeChange(value: string | null, option: { label: string } | null) {
  editingItem.menuType = value ?? undefined;
  editingItem.menuTypeName = option?.label || '';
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
          <span class="text-16px font-500">{{ $t('page.personalSetting.menuTab.title') }}</span>
          <NButton type="primary" @click="handleAdd">
            <template #icon><span class="i-ant-design-plus-outlined" /></template>
            {{ $t('common.add') }}
          </NButton>
        </div>
      </template>

      <NDataTable
        :columns="columns"
        :data="menuTabList"
        :bordered="true"
        :loading="loading"
        :pagination="pagination"
        :scroll-x="1000"
        size="small"
      />

      <NEmpty v-if="menuTabList.length === 0" :description="$t('common.noData')" class="mt-16px" />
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
              <NDivider>{{ $t('page.personalSetting.menuTab.basicInfo') }}</NDivider>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.menuTab.name')" required>
                <NInput
                  v-model:value="editingItem.name"
                  :placeholder="$t('page.personalSetting.menuTab.namePlaceholder')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.menuTab.menuType')">
                <NSelect
                  v-model:value="editingItem.menuType"
                  :options="menuTypeOptions"
                  :placeholder="$t('page.personalSetting.menuTab.selectMenuType')"
                  @update:value="handleMenuTypeChange"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.menuTab.title')">
                <NInput
                  v-model:value="editingItem.title"
                  :placeholder="$t('page.personalSetting.menuTab.titlePlaceholder')"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.menuTab.titleColor')">
                <NColorPicker v-model:value="editingItem.titleColor" :show-alpha="false" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.menuTab.titleFontSize')">
                <NInputNumber v-model:value="editingItem.titleFontSize" :min="12" :max="72" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.menuTab.briefIntroductionColor')">
                <NColorPicker v-model:value="editingItem.briefIntroductionColor" :show-alpha="false" />
              </NFormItem>
            </NGi>
            <NGi :span="2">
              <NFormItem :label="$t('page.personalSetting.menuTab.briefIntroduction')">
                <NInput
                  v-model:value="editingItem.briefIntroduction"
                  type="textarea"
                  :rows="2"
                  :placeholder="$t('page.personalSetting.menuTab.briefIntroductionPlaceholder')"
                />
              </NFormItem>
            </NGi>

            <!-- 布局与样式 -->
            <NGi :span="2">
              <NDivider>{{ $t('page.personalSetting.menuTab.layoutStyle') }}</NDivider>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.menuTab.layoutType')">
                <NSelect v-model:value="editingItem.layoutType" :options="layoutOptions" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.menuTab.styleType')">
                <NSelect v-model:value="editingItem.styleType" :options="styleOptions" />
              </NFormItem>
            </NGi>

            <!-- 菜单选择 -->
            <NGi :span="2">
              <NDivider>{{ $t('page.personalSetting.menuTab.menuSelection') }}</NDivider>
            </NGi>
            <NGi :span="2">
              <NFormItem :label="$t('page.personalSetting.menuTab.selectMenus')">
                <NInput
                  :value="editingItem.selectedMenus.map(m => m.name).join(', ')"
                  :placeholder="$t('page.personalSetting.menuTab.selectMenusPlaceholder')"
                  readonly
                />
              </NFormItem>
            </NGi>

            <!-- 图片上传 -->
            <NGi :span="2">
              <NDivider>{{ $t('page.personalSetting.menuTab.images') }}</NDivider>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.menuTab.logo')">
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
              <NFormItem :label="$t('page.personalSetting.menuTab.background')">
                <NInput v-model:value="editingItem.backgroundUrl" placeholder="背景图片URL" readonly />
                <div class="mt-8px">
                  <NUpload :custom-request="handleBackgroundUploadFinish" :show-file-list="false" accept="image/*">
                    <NButton size="small" type="primary">{{ $t('common.upload') }}</NButton>
                  </NUpload>
                  <NButton
                    v-if="editingItem.backgroundUrl"
                    size="small"
                    type="info"
                    class="ml-8px"
                    @click="handlePreviewImage(editingItem.backgroundUrl)"
                  >
                    预览
                  </NButton>
                </div>
                <NImageGroup v-if="editingItem.backgroundUrl" class="mt-8px">
                  <NImage :src="editingItem.backgroundUrl" width="120" height="60" object-fit="cover" />
                </NImageGroup>
              </NFormItem>
            </NGi>

            <!-- 排序与备注 -->
            <NGi>
              <NFormItem :label="$t('page.personalSetting.menuTab.sort')">
                <NInputNumber v-model:value="editingItem.sort" :min="0" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.menuTab.enabled')">
                <NSwitch v-model:value="editingItem.enabled" />
              </NFormItem>
            </NGi>
            <NGi :span="2">
              <NFormItem :label="$t('page.personalSetting.menuTab.remark')">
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
      :title="$t('page.personalSetting.menuTab.imagePreview')"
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

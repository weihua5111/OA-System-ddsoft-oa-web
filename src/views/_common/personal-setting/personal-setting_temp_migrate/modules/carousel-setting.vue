<script setup lang="ts">
import { computed, h, onMounted, ref, shallowReactive, shallowRef } from 'vue';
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
  NTag,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormItemRule, UploadFileInfo } from 'naive-ui';
import {
  fetchAddCarousel,
  fetchDeleteCarousel,
  fetchGetApplicationList,
  fetchGetCarouselDetail,
  fetchGetCarouselList,
  fetchUpdateCarousel,
  fetchUploadCarouselImage
} from '@/service/api/system/personal-setting';
import { $t } from '@/locales';

defineOptions({
  name: 'CarouselSetting'
});

// 轮播图明细（后端动态 JSON，按本页消费字段声明，额外字段保留索引签名）
interface CarouselImageItem {
  id?: string | number;
  name?: string;
  imgUrl?: string;
  title?: string;
  titleFontSize?: number;
  titleColor?: string;
  titlePosition?: string;
  subtitle?: string;
  sortOrder?: number;
  [key: string]: any;
}

interface CarouselItem {
  id?: string | number;
  name: string;
  carouselStyle: number;
  carouselWidth: string;
  broadcastColumnId: string;
  informationColumnId: string;
  selectedMenuOne: string;
  selectedMenuTwo: string;
  menuLayout: string;
  selectedApp: string;
  squareStyle: number;
  imgList: CarouselImageItem[];
  [key: string]: any;
}

const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const saving = ref(false);
const carouselList = shallowRef<CarouselItem[]>([]);
const applicationList = shallowRef<defs.flowengine.Application[]>([]);

// 模板框状态
const modalVisible = ref(false);
const modalTitle = computed(() => (editingCarousel.id ? $t('common.edit') : $t('common.add')));
const isEdit = computed(() => Boolean(editingCarousel.id));

// 编辑中的轮播图数据
const editingCarousel = shallowReactive<CarouselItem>({
  id: undefined,
  name: '',
  carouselStyle: 0,
  carouselWidth: '100%',
  broadcastColumnId: '',
  informationColumnId: '',
  selectedMenuOne: '',
  selectedMenuTwo: '',
  menuLayout: 'top',
  selectedApp: '',
  squareStyle: 0,
  imgList: []
});

// 图片预览
const previewVisible = ref(false);
const previewUrl = ref('');

// 轮播图样式选项
const carouselStyleOptions = [
  { label: '左右展开', value: 0 },
  { label: '合并轮播', value: 1 },
  { label: '宫格', value: 2 }
];

// 菜单布局选项
const menuLayoutOptions = [
  { label: '顶部', value: 'top' },
  { label: '左侧', value: 'left' }
];

// 应用样式选项
const squareStyleOptions = [
  { label: '方形', value: 0 },
  { label: '正方形', value: 1 }
];

// 轮播图表格列
const columns: DataTableColumns<CarouselItem> = [
  { title: $t('page.personalSetting.carousel.carouselName'), key: 'name', width: 150 },
  {
    title: $t('page.personalSetting.carousel.carouselStyle'),
    key: 'carouselStyle',
    width: 120,
    render: row => {
      const styleMap: Record<number, string> = { 0: '左右展开', 1: '合并轮播', 2: '宫格' };
      return styleMap[Number(row.carouselStyle ?? 0)] || '-';
    }
  },
  { title: $t('page.personalSetting.carousel.carouselWidth'), key: 'carouselWidth', width: 100 },
  {
    title: $t('page.personalSetting.carousel.application'),
    key: 'selectedApp',
    width: 80,
    render: row => (row.selectedApp ? $t('common.yesOrNo.yes') : '-')
  },
  {
    title: $t('page.personalSetting.carousel.imageCount'),
    key: 'imgList',
    width: 100,
    render: row => (row.imgList?.length || 0) + $t('page.personalSetting.carousel.images')
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            onClick: () => handleEdit(row)
          },
          { default: () => $t('common.edit') }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'warning',
            onClick: () => handleCopyUrl(row)
          },
          { default: () => $t('page.personalSetting.carousel.copyUrl') }
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            positiveText: $t('common.confirm'),
            negativeText: $t('common.cancel')
          }
        )
      ])
  }
];

// 图片表格列定义
const imageColumns: DataTableColumns<any> = [
  { title: $t('page.personalSetting.carousel.imageName'), key: 'name', width: 120 },
  {
    title: $t('page.personalSetting.carousel.imagePreview'),
    key: 'imgUrl',
    width: 120,
    render: row =>
      row.imgUrl
        ? h(NImage, {
            src: row.imgUrl,
            width: 80,
            height: 50,
            objectFit: 'cover'
          })
        : '-'
  },
  { title: $t('page.personalSetting.carousel.imageTitle'), key: 'title', width: 120 },
  {
    title: $t('page.personalSetting.carousel.titleFontSize'),
    key: 'titleFontSize',
    width: 100,
    render: row => (row.titleFontSize ? `${row.titleFontSize}px` : '-')
  },
  { title: $t('page.personalSetting.carousel.titleColor'), key: 'titleColor', width: 100 },
  { title: $t('page.personalSetting.carousel.titlePosition'), key: 'titlePosition', width: 100 },
  { title: $t('page.personalSetting.carousel.subtitle'), key: 'subtitle', width: 120 },
  { title: $t('page.personalSetting.carousel.sortOrder'), key: 'sortOrder', width: 80 },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 150,
    render: (row, index) =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            type: 'info',
            onClick: () => handlePreviewImage(row)
          },
          { default: () => $t('common.check') }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            onClick: () => handleEditImage(row)
          },
          { default: () => $t('common.edit') }
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDeleteImage(index)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            positiveText: $t('common.confirm'),
            negativeText: $t('common.cancel')
          }
        )
      ])
  }
];

// 图片编辑状态
const imageModalVisible = ref(false);
const editingImage = shallowReactive<any>({
  name: '',
  imgUrl: '',
  title: '',
  titleFontSize: 14,
  titleColor: '#ffffff',
  titlePosition: 'left',
  subtitle: '',
  sortOrder: 1
});
const editingImageIndex = ref(-1);

const titlePositionOptions = [
  { label: '左对齐', value: 'left' },
  { label: '居中', value: 'center' },
  { label: '右对齐', value: 'right' }
];

// 表单验证
const rules: Record<string, FormItemRule[]> = {
  name: [{ required: true, message: '请输入轮播图名称', trigger: 'blur' }]
};

// 数据加载
async function loadData() {
  loading.value = true;
  try {
    const [carouselRes, appRes] = await Promise.allSettled([
      fetchGetCarouselList({ pageNo: 1, pageSize: 99 }),
      fetchGetApplicationList()
    ]);

    if (carouselRes.status === 'fulfilled' && carouselRes.value.data) {
      carouselList.value = carouselRes.value.data as CarouselItem[];
    }

    if (appRes.status === 'fulfilled' && appRes.value.data) {
      applicationList.value = appRes.value.data;
    }
  } finally {
    loading.value = false;
  }
}

// 轮播图操作
function handleAdd() {
  Object.assign(editingCarousel, {
    id: undefined,
    name: '',
    carouselStyle: 0,
    carouselWidth: '100%',
    broadcastColumnId: '',
    informationColumnId: '',
    selectedMenuOne: '',
    selectedMenuTwo: '',
    menuLayout: 'top',
    selectedApp: '',
    squareStyle: 0,
    imgList: []
  });
  modalVisible.value = true;
}

async function handleEdit(row: CarouselItem) {
  loading.value = true;
  try {
    const res = await fetchGetCarouselDetail(row.id as number);
    if (res.data) {
      Object.assign(editingCarousel, {
        ...(res.data as CarouselItem),
        selectedApp: (res.data.selectedApp as string) || '',
        imgList: (res.data.imgList as CarouselImageItem[]) || []
      });
      modalVisible.value = true;
    }
  } finally {
    loading.value = false;
  }
}

async function handleSave() {
  if (!editingCarousel.name?.trim()) {
    message.warning('请输入轮播图名称');
    return;
  }

  saving.value = true;
  try {
    const submitData = {
      ...editingCarousel,
      selectedApp: editingCarousel.selectedApp || undefined
    };
    // 本地 CarouselItem.id 为 string|number（雪花 ID 字符串化），服务 defs.flowengine.Carousel 声明为 number，边界断言，运行时对象不变
    const payload = submitData as unknown as Parameters<typeof fetchAddCarousel>[0];

    let error;
    if (editingCarousel.id) {
      const res = await fetchUpdateCarousel(payload);
      error = res.error;
    } else {
      const res = await fetchAddCarousel(payload);
      error = res.error;
    }

    if (!error) {
      message.success($t('common.saveSuccess'));
      modalVisible.value = false;
      loadData();
    }
  } finally {
    saving.value = false;
  }
}

async function handleDelete(row: CarouselItem) {
  if (!row.id) return;

  saving.value = true;
  try {
    const { error } = await fetchDeleteCarousel(row.id as number);
    if (!error) {
      message.success($t('common.deleteSuccess'));
      loadData();
    }
  } finally {
    saving.value = false;
  }
}

function handleCopyUrl(row: CarouselItem) {
  const url = `${window.location.origin}/project/Carousel?id=${row.id}`;
  navigator.clipboard
    .writeText(url)
    .then(() => {
      message.success($t('common.saveSuccess'));
    })
    .catch(() => {
      message.error('复制失败，请手动复制');
    });
}

// 应用选择
const selectedAppList = computed({
  get: () => {
    if (!editingCarousel.selectedApp) return [];
    try {
      return JSON.parse(editingCarousel.selectedApp);
    } catch {
      return [];
    }
  },
  set: val => {
    editingCarousel.selectedApp = JSON.stringify(val);
  }
});

const appOptions = computed(() =>
  applicationList.value.map(app => ({
    label: app.appName || String(app.id),
    value: String(app.id)
  }))
);

// 图片操作
function handleAddImage() {
  editingImageIndex.value = -1;
  Object.assign(editingImage, {
    name: '',
    imgUrl: '',
    title: '',
    titleFontSize: 14,
    titleColor: '#ffffff',
    titlePosition: 'left',
    subtitle: '',
    sortOrder: (editingCarousel.imgList?.length || 0) + 1
  });
  imageModalVisible.value = true;
}

function handleEditImage(row: any) {
  const index = editingCarousel.imgList?.findIndex((img: any) => img === row) ?? -1;
  editingImageIndex.value = index;
  Object.assign(editingImage, { ...row });
  imageModalVisible.value = true;
}

function handleSaveImage() {
  if (!editingImage.name?.trim()) {
    message.warning('请输入图片名称');
    return;
  }

  if (editingImageIndex.value >= 0) {
    editingCarousel.imgList![editingImageIndex.value] = { ...editingImage };
  } else {
    if (!editingCarousel.imgList) {
      editingCarousel.imgList = [];
    }
    editingCarousel.imgList.push({ ...editingImage });
  }
  imageModalVisible.value = false;
  message.success($t('common.saveSuccess'));
}

function handleDeleteImage(index: number) {
  editingCarousel.imgList?.splice(index, 1);
}

function handlePreviewImage(row: any) {
  if (row.imgUrl) {
    previewUrl.value = row.imgUrl;
    previewVisible.value = true;
  }
}

// 图片上传
const uploadRef = ref();
const uploading = ref(false);

/**
 * 20261123-chenweihua：改为 custom-request。
 * 原来用 action + FormData 直传，上传入口收敛到 /admin/file_upload/direct 后，
 * 这里先上传拿到 fileHref，再调业务登记接口。
 */
async function customCarouselUpload({ file }: { file: { file?: File | null } }) {
  uploading.value = true;
  try {
    const raw = file.file as File;
    const data = await fetchUploadCarouselImage(editingCarousel.id || 0, raw);
    if (data) {
      if (imageModalVisible.value) {
        editingImage.imgUrl = data;
      }
      message.success($t('common.uploadSuccess'));
    } else {
      message.error($t('common.uploadFail'));
    }
  } catch {
    message.error($t('common.uploadFail'));
  } finally {
    uploading.value = false;
  }
}

function handleUploadFinish(options: { file: UploadFileInfo; event?: Event }) {
  const response = (options.event as any)?.target?.response;
  if (response) {
    try {
      const res = JSON.parse(response);
      if (res.data) {
        if (imageModalVisible.value) {
          editingImage.imgUrl = res.data;
        }
        message.success($t('common.uploadSuccess'));
      }
    } catch {
      message.error($t('common.uploadFail'));
    }
  }
  uploading.value = false;
}

function handleUploadError(options: { file: UploadFileInfo }) {
  message.error($t('common.uploadFail'));
  uploading.value = false;
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <NCard :bordered="false" size="small">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-16px font-500">{{ $t('page.personalSetting.carousel.carouselManagement') }}</span>
          <NButton type="primary" @click="handleAdd">
            <template #icon><span class="i-ant-design-plus-outlined" /></template>
            {{ $t('common.add') }}
          </NButton>
        </div>
      </template>

      <NDataTable
        :columns="columns"
        :data="carouselList"
        :bordered="true"
        :pagination="false"
        size="small"
        :scroll-x="800"
      />

      <NEmpty v-if="carouselList.length === 0" :description="$t('common.noData')" class="mt-16px" />
    </NCard>

    <!-- 编辑/新增轮播图模板框 -->
    <NModal
      v-model:show="modalVisible"
      :title="modalTitle"
      preset="card"
      :style="{ width: '900px', maxHeight: '85vh' }"
      :mask-closable="false"
    >
      <NScrollbar style="max-height: 70vh">
        <NForm :model="editingCarousel" :rules="rules" label-placement="top">
          <NCard :bordered="false" size="small" class="mb-16px">
            <template #header>
              <span class="text-14px font-500">{{ $t('page.personalSetting.carousel.basicConfig') }}</span>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.carousel.carouselName')" path="name">
                  <NInput
                    v-model:value="editingCarousel.name"
                    :placeholder="$t('page.personalSetting.carousel.carouselNamePlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.carousel.carouselStyle')">
                  <NSelect v-model:value="editingCarousel.carouselStyle" :options="carouselStyleOptions" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.carousel.carouselWidth')">
                  <NInput
                    v-model:value="editingCarousel.carouselWidth"
                    :placeholder="$t('page.personalSetting.carousel.carouselWidthPlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.carousel.broadcastColumn')">
                  <NInput
                    v-model:value="editingCarousel.broadcastColumnId"
                    :placeholder="$t('page.personalSetting.carousel.columnPlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.carousel.informationColumn')">
                  <NInput
                    v-model:value="editingCarousel.informationColumnId"
                    :placeholder="$t('page.personalSetting.carousel.columnPlaceholder')"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>

          <NCard :bordered="false" size="small" class="mb-16px">
            <template #header>
              <span class="text-14px font-500">{{ $t('page.personalSetting.carousel.menuConfig') }}</span>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.carousel.firstMenu')">
                  <NInput
                    v-model:value="editingCarousel.selectedMenuOne"
                    :placeholder="$t('page.personalSetting.carousel.menuPlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.carousel.secondMenu')">
                  <NInput
                    v-model:value="editingCarousel.selectedMenuTwo"
                    :placeholder="$t('page.personalSetting.carousel.menuPlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.carousel.menuLayout')">
                  <NSelect v-model:value="editingCarousel.menuLayout" :options="menuLayoutOptions" />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>

          <NCard :bordered="false" size="small" class="mb-16px">
            <template #header>
              <span class="text-14px font-500">{{ $t('page.personalSetting.carousel.appConfig') }}</span>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.carousel.selectApplication')">
                  <NSelect
                    v-model:value="selectedAppList"
                    multiple
                    :options="appOptions"
                    :placeholder="$t('page.personalSetting.carousel.selectApplicationPlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.carousel.appStyle')">
                  <NSelect v-model:value="editingCarousel.squareStyle" :options="squareStyleOptions" />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>

          <NCard :bordered="false" size="small">
            <template #header>
              <div class="flex items-center justify-between">
                <span class="text-14px font-500">{{ $t('page.personalSetting.carousel.imageList') }}</span>
                <NButton size="small" type="primary" @click="handleAddImage">
                  <template #icon><span class="i-ant-design-plus-outlined" /></template>
                  {{ $t('common.add') }}
                </NButton>
              </div>
            </template>

            <NDataTable
              :columns="imageColumns"
              :data="editingCarousel.imgList || []"
              :bordered="true"
              :pagination="false"
              size="small"
              :scroll-x="1000"
            />

            <NEmpty v-if="!editingCarousel.imgList?.length" :description="$t('common.noData')" class="mt-16px" />
          </NCard>
        </NForm>
      </NScrollbar>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" :loading="saving" @click="handleSave">
            {{ $t('common.save') }}
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 编辑图片模板框 -->
    <NModal
      v-model:show="imageModalVisible"
      :title="editingImageIndex >= 0 ? $t('common.edit') : $t('common.add')"
      preset="card"
      :style="{ width: '600px' }"
      :mask-closable="false"
    >
      <NForm :model="editingImage" label-placement="top">
        <NGrid :cols="2" :x-gap="24" :y-gap="16">
          <NGi>
            <NFormItem :label="$t('page.personalSetting.carousel.imageName')" required>
              <NInput
                v-model:value="editingImage.name"
                :placeholder="$t('page.personalSetting.carousel.imageNamePlaceholder')"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.carousel.sortOrder')">
              <NInputNumber v-model:value="editingImage.sortOrder" :min="1" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.carousel.imageTitle')">
              <NInput
                v-model:value="editingImage.title"
                :placeholder="$t('page.personalSetting.carousel.imageTitlePlaceholder')"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.carousel.titlePosition')">
              <NSelect v-model:value="editingImage.titlePosition" :options="titlePositionOptions" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.carousel.titleFontSize')">
              <NInputNumber v-model:value="editingImage.titleFontSize" :min="10" :max="72" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.carousel.titleColor')">
              <NColorPicker v-model:value="editingImage.titleColor" :show-alpha="true" />
            </NFormItem>
          </NGi>
          <NGi :span="2">
            <NFormItem :label="$t('page.personalSetting.carousel.subtitle')">
              <NInput
                v-model:value="editingImage.subtitle"
                :placeholder="$t('page.personalSetting.carousel.subtitlePlaceholder')"
              />
            </NFormItem>
          </NGi>
          <NGi :span="2">
            <NFormItem :label="$t('page.personalSetting.carousel.imageUrl')">
              <NInput
                v-model:value="editingImage.imgUrl"
                :placeholder="$t('page.personalSetting.carousel.imageUrlPlaceholder')"
                :disabled="true"
              />
              <div class="mt-8px">
                <NUpload
                  ref="uploadRef"
                  :custom-request="customCarouselUpload"
                  :show-file-list="false"
                  accept="image/*"
                >
                  <NButton size="small" type="primary" :loading="uploading">
                    {{ $t('common.upload') }}
                  </NButton>
                </NUpload>
              </div>
              <NImageGroup v-if="editingImage.imgUrl">
                <NImage :src="editingImage.imgUrl" width="120" height="80" object-fit="cover" class="mt-8px" />
              </NImageGroup>
            </NFormItem>
          </NGi>
        </NGrid>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="imageModalVisible = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" @click="handleSaveImage">
            {{ $t('common.save') }}
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 图片预览 -->
    <NModal
      v-model:show="previewVisible"
      preset="card"
      :title="$t('page.personalSetting.carousel.imagePreview')"
      :style="{ width: '800px' }"
    >
      <div class="flex justify-center">
        <NImage :src="previewUrl" object-fit="contain" style="max-width: 100%" />
      </div>
    </NModal>
  </NSpin>
</template>

<style scoped>
.flex {
  display: flex;
}
.items-center {
  align-items: center;
}
.justify-between {
  justify-content: space-between;
}
.justify-end {
  justify-content: flex-end;
}
.text-16px {
  font-size: 16px;
}
.text-14px {
  font-size: 14px;
}
.font-500 {
  font-weight: 500;
}
.mb-16px {
  margin-bottom: 16px;
}
.mt-8px {
  margin-top: 8px;
}
.mt-16px {
  margin-top: 16px;
}
</style>

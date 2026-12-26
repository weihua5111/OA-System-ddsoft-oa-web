<script setup lang="ts">
/**
 * IconSelector - 图标选择器组件
 * 功能:
 * 1. 左侧Tab: 系统图标/我的图标/收藏图标
 * 2. 图标分类Tab（工作流/业务/系统）
 * 3. 搜索功能
 * 4. 右侧图标预览区（支持颜色、大小调整）
 * 5. 收藏功能
 * 6. 本地上传功能
 * 7. 单选模式
 */
import { computed, h, onMounted, reactive, ref, shallowRef, watch } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import {
  NButton,
  NCard,
  NColorPicker,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NImage,
  NImagePreview,
  NInput,
  NInputNumber,
  NModal,
  NRadio,
  NRadioGroup,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTooltip,
  NUpload,
  NUploadDragger,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';

interface RawIconTypeItem {
  name?: string;
  value?: string;
}

interface RawIconItem {
  image?: string | null;
  [key: string]: unknown;
}

interface IconQueryParams {
  delFlag: string;
  type: string;
  createBy?: string;
  keyword?: string;
}

/**
 * 旧版全局 ajax 客户端（由运行时外部脚本注入 window.$httpajax），
 * 全仓无类型声明且仅此组件使用，按实际调用面补最小本地类型。
 */
interface HttpAjaxResponse<T = unknown> {
  code: number;
  data: T;
  [key: string]: unknown;
}

interface HttpAjax {
  get<T = unknown>(url: string, config?: unknown): Promise<HttpAjaxResponse<T>>;
  post<T = unknown>(url: string, data?: unknown, config?: unknown): Promise<HttpAjaxResponse<T>>;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  limit: 1,
  zIndex: 1200
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', value: IconItem): void;
  (e: 'cancel'): void;
}>();

function getHttpAjax(): HttpAjax {
  return (window as unknown as { $httpajax: HttpAjax }).$httpajax;
}

/** 上传成功后 naive UploadFileInfo 上挂载的服务端响应（运行时存在，类型未声明） */
type UploadedFileWithResponse = UploadFileInfo & {
  response?: { data?: { relativeUrl?: string; name?: string } };
};

interface Props {
  visible: boolean;
  limit?: number;
  zIndex?: number;
}

/**
 * 历史代码向 h 传了第 4 个参数（Vue h 仅接收 1-3 参，第 4 参运行时被忽略）。
 * 仅放宽静态签名以保留原调用结构与运行时事实，不重构调用；用 rest 元组避免 max-params。
 */
const hWithLegacyFourthArg = h as unknown as (
  ...args: [type: Parameters<typeof h>[0], props?: Parameters<typeof h>[1], children?: unknown, legacyChild?: unknown]
) => ReturnType<typeof h>;

const message = useMessage();

// 主Tab
const activeMainTab = ref('system');
const activeIconType = ref('7');
const searchKeyword = ref('');
const currentIcon = ref<IconItem | null>(null);
const iconTypes = ref<IconType[]>([]);
const loading = ref(false);
const uploadLoading = ref(false);

const iconForm = reactive({
  id: '',
  name: '',
  image: '',
  type: '7',
  color: '#000000',
  length: 50,
  width: 50,
  operation: 0,
  collection: false
});

const systemIcons = shallowRef<IconItem[]>([]);
const myIcons = shallowRef<IconItem[]>([]);
const favoriteIcons = shallowRef<IconItem[]>([]);

const uploadModalVisible = ref(false);
const fileList = ref<UploadFileInfo[]>([]);
const previewImage = ref('');
const previewVisible = ref(false);

const acceptedFileTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/gif', 'image/svg'];
const iconApi = '/api';

const debouncedSearch = useDebounceFn(() => {
  loadIcons();
}, 300);

function handleSearchInput() {
  debouncedSearch();
}

async function loadIconTypes() {
  try {
    const res = await getHttpAjax().get('/api/admin/api/dict/getSubclassListValue?value=icon_selector');
    if (res.code === 0 && res.data) {
      iconTypes.value = (res.data as RawIconTypeItem[]).map((item: RawIconTypeItem) => ({
        label: item.name || '',
        value: item.value || ''
      }));
    } else {
      iconTypes.value = [
        { label: '工作流', value: '7' },
        { label: '业务', value: '8' },
        { label: '系统', value: '9' }
      ];
    }
  } catch (err) {
    console.error('加载图标分类失败', err);
    iconTypes.value = [
      { label: '工作流', value: '7' },
      { label: '业务', value: '8' },
      { label: '系统', value: '9' }
    ];
  }
}

async function loadIcons() {
  loading.value = true;
  try {
    const category = activeMainTab.value === 'system' ? '' : activeMainTab.value === 'my' ? 'my' : 'favorite';

    let url = '/api/admin/icon/findIconBy';
    let params: IconQueryParams = {
      delFlag: '0',
      type: activeIconType.value
    };

    if (category === 'my') {
      const userId = await getUserId();
      params.createBy = String(userId);
    } else if (category === 'favorite') {
      url = '/api/admin/icon/findMyConllection';
      params = { delFlag: '0', type: activeIconType.value };
    }

    if (searchKeyword.value) {
      params.keyword = searchKeyword.value;
    }

    const res = await getHttpAjax().post(url, params);

    if (res.code === 0 && res.data) {
      const icons = (res.data as RawIconItem[])
        .filter((item: RawIconItem) => item.image != null && item.image !== '')
        .map((item: RawIconItem & { id?: string | number; name?: string; type?: string }) => ({
          ...item,
          selected: false
        })) as IconItem[];

      if (category === 'my') {
        myIcons.value = icons;
      } else if (category === 'favorite') {
        favoriteIcons.value = icons;
      } else {
        systemIcons.value = icons;
      }
    }
  } catch (err) {
    console.error('加载图标列表失败', err);
    const mockIcons = generateMockIcons();
    if (activeMainTab.value === 'my') {
      myIcons.value = mockIcons;
    } else if (activeMainTab.value === 'favorite') {
      favoriteIcons.value = mockIcons;
    } else {
      systemIcons.value = mockIcons;
    }
  } finally {
    loading.value = false;
  }
}

function generateMockIcons(): IconItem[] {
  const icons: IconItem[] = [];
  for (let i = 1; i <= 20; i++) {
    icons.push({
      id: `mock-${i}`,
      name: `图标${i}`,
      image: `/api/icon/${activeIconType.value}/icon-${i}.png`,
      type: activeIconType.value,
      color: '#000000',
      length: 50,
      width: 50,
      selected: false
    });
  }
  return icons;
}

async function getUserId(): Promise<string> {
  try {
    const userInfo = await getHttpAjax().get('/api/admin/user/getInfo');
    return (userInfo?.data as { userId?: string } | undefined)?.userId || '';
  } catch {
    return '';
  }
}

function selectIcon(icon: IconItem) {
  [...systemIcons.value, ...myIcons.value, ...favoriteIcons.value].forEach(i => {
    i.selected = false;
  });

  icon.selected = true;
  currentIcon.value = icon;

  Object.assign(iconForm, {
    id: icon.id,
    name: icon.name,
    image: icon.image,
    type: icon.type,
    color: icon.color || '#000000',
    length: icon.length || 50,
    width: icon.width || 50,
    operation: icon.operation || 0,
    collection: icon.collection || false
  });
}

function handleMainTabChange(tab: string) {
  activeMainTab.value = tab;
  loadIcons();
}

function handleIconTypeChange(type: string) {
  activeIconType.value = type;
  iconForm.type = type;
  loadIcons();
}

async function toggleFavorite() {
  if (!currentIcon.value) {
    message.warning('请先选择图标');
    return;
  }

  iconForm.collection = !iconForm.collection;
  currentIcon.value.collection = iconForm.collection;

  try {
    if (iconForm.collection) {
      await getHttpAjax().post('/api/admin/icon/addColletion', {
        iconId: currentIcon.value.id
      });
      message.success('添加收藏成功');
    } else {
      await getHttpAjax().post('/api/admin/icon/delColletion', {
        iconId: currentIcon.value.id
      });
      message.success('取消收藏成功');
    }
  } catch (err) {
    console.error('收藏操作失败', err);
    iconForm.collection = !iconForm.collection;
    currentIcon.value.collection = !currentIcon.value.collection;
  }
}

function openUploadModal() {
  uploadModalVisible.value = true;
  fileList.value = [];
}

function closeUploadModal() {
  uploadModalVisible.value = false;
  fileList.value = [];
}

function beforeUpload(file: File) {
  const isPicture = acceptedFileTypes.includes(file.type);
  if (!isPicture) {
    message.error('只能上传 JPG、JPEG、GIF、PNG、SVG 格式的图片！');
    return false;
  }
  const isLt5M = file.size / 1024 / 1024 < 5;
  if (!isLt5M) {
    message.error('图片大小不能超过 5MB');
    return false;
  }
  return true;
}

function handleFileChange({ fileList: fl }: { fileList: UploadFileInfo[] }) {
  fileList.value = fl;
}

function handlePreview(file: UploadFileInfo) {
  if (file.url) {
    previewImage.value = file.url;
    previewVisible.value = true;
  }
}

async function saveUploadedIcons() {
  if (fileList.value.length === 0) {
    message.warning('请先选择要上传的图片');
    return;
  }

  uploadLoading.value = true;
  try {
    const urls: string[] = [];
    const names: string[] = [];

    fileList.value.forEach(file => {
      const response = (file as UploadedFileWithResponse).response;
      if (response?.data?.relativeUrl) {
        urls.push(response.data.relativeUrl);
        names.push(response.data.name!.split('.')[0]);
      }
    });

    if (urls.length === 0) {
      message.error('上传失败，请重试');
      return;
    }

    await getHttpAjax().post('/api/admin/icon/save', {
      type: iconForm.type,
      color: iconForm.color,
      length: iconForm.length,
      width: iconForm.width,
      imageList: urls,
      operation: iconForm.operation,
      name: names
    });

    message.success('保存成功');
    closeUploadModal();
    loadIcons();
  } catch (err) {
    console.error('保存图标失败', err);
    message.error('保存失败，请重试');
  } finally {
    uploadLoading.value = false;
  }
}

function handleConfirm() {
  if (!currentIcon.value) {
    message.warning('请选择图标');
    return;
  }
  emit('confirm', currentIcon.value);
  handleClose();
}

function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

function getFullImageUrl(image: string): string {
  if (!image) return '';
  if (image.startsWith('/api') || image.startsWith('http')) {
    return image;
  }
  return `${iconApi}${image}`;
}

watch(
  () => props.visible,
  newVal => {
    if (newVal) {
      searchKeyword.value = '';
      currentIcon.value = null;
      loadIconTypes();
      loadIcons();
    }
  }
);

const currentIcons = computed(() => {
  switch (activeMainTab.value) {
    case 'my':
      return myIcons.value;
    case 'favorite':
      return favoriteIcons.value;
    default:
      return systemIcons.value;
  }
});

const showSizeAdjust = computed(() => iconForm.operation === 1);

const colorPickerDisabled = computed(() => {
  if (!currentIcon.value?.image) return true;
  return !currentIcon.value.image.endsWith('.svg');
});

const uploadAction = `${iconApi}/admin/FileUploadServer/uploadFile`;

function renderIconGrid() {
  if (currentIcons.value.length === 0) {
    return h(NEmpty, { description: '暂无图标', size: 'small' });
  }

  return h(
    'div',
    { class: 'icon-grid-container' },
    currentIcons.value.map(icon => {
      const children: ReturnType<typeof h>[] = [
        h(NImage, {
          src: getFullImageUrl(icon.image),
          width: 50,
          height: 50,
          objectFit: 'contain',
          previewDisabled: true
        })
      ];
      if (icon.selected) {
        children.push(
          h(NIcon, { class: 'check-overlay' }, () =>
            h(Icon, { icon: 'ph:check-circle-fill', style: { color: '#18a058' } })
          )
        );
      }
      return h(
        'div',
        {
          key: icon.id,
          class: `icon-grid-item ${icon.selected ? 'selected' : ''}`,
          onClick: () => selectIcon(icon)
        },
        children
      );
    })
  );
}

function renderPreviewPanel() {
  const children: ReturnType<typeof h>[] = [
    h('div', { class: 'preview-header' }, [h('span', { class: 'preview-title' }, '预览')])
  ];
  if (currentIcon.value) {
    children.push(
      hWithLegacyFourthArg(
        NTooltip,
        null,
        {
          default: () => (iconForm.collection ? '取消收藏' : '添加收藏')
        },
        h(
          NIcon,
          {
            class: `favorite-btn ${iconForm.collection ? 'active' : ''}`,
            onClick: toggleFavorite
          },
          () =>
            h(Icon, {
              icon: iconForm.collection ? 'ph:heart-fill' : 'ph:heart',
              style: { color: iconForm.collection ? '#ff6b6b' : '#999' }
            })
        )
      )
    );
  }
  const imageWrapperChildren: ReturnType<typeof h>[] = currentIcon.value
    ? [
        h(NImage, {
          src: getFullImageUrl(iconForm.image),
          width: iconForm.width,
          height: iconForm.length,
          style: { color: iconForm.color },
          previewDisabled: true
        })
      ]
    : [h('span', { class: 'no-icon-text' }, '选择图标以预览')];
  children.push(
    h('div', { class: 'preview-image-wrapper' }, imageWrapperChildren),
    h(NForm, { labelPlacement: 'left', labelWidth: 50, size: 'small' }, () => {
      const formChildren: ReturnType<typeof h>[] = [
        h(NFormItem, { label: '模式' }, () =>
          h(
            NRadioGroup,
            {
              value: iconForm.operation,
              'onUpdate:value': (val: number) => {
                iconForm.operation = val;
              }
            },
            () => [h(NRadio, { value: 0 }, () => '默认'), h(NRadio, { value: 1 }, () => '自定义')]
          )
        )
      ];
      if (iconForm.operation === 1) {
        formChildren.push(
          h(NFormItem, { label: '颜色' }, () =>
            h(NColorPicker, {
              value: iconForm.color,
              'onUpdate:value': (val: string) => {
                iconForm.color = val;
              },
              showAlpha: true,
              modes: ['rgb', 'hex']
            })
          )
        );
      }
      formChildren.push(
        h(NFormItem, { label: '尺寸' }, () =>
          h(NSpace, { align: 'center', size: 8 }, () => [
            h(NInputNumber, {
              value: iconForm.width,
              'onUpdate:value': (val: number | null) => {
                if (val) iconForm.width = val;
              },
              min: 1,
              max: 87,
              size: 'small',
              style: { width: '60px' }
            }),
            h('span', {}, 'x'),
            h(NInputNumber, {
              value: iconForm.length,
              'onUpdate:value': (val: number | null) => {
                if (val) iconForm.length = val;
              },
              min: 1,
              max: 87,
              size: 'small',
              style: { width: '60px' }
            })
          ])
        )
      );
      return formChildren;
    })
  );
  return h('div', { class: 'preview-panel' }, children);
}
</script>

<script lang="ts">
/**
 * 图标条目与图标分类。
 * 放在独立的 <script> 块里导出：<script setup> 内不允许 export，
 * 而 components/selector/index.ts 要从这里转出给调用方，
 * 不导出的话调用方的 IconItem/IconType 会塌成 any，回调参数随之被判隐式 any。
 */
export interface IconItem {
  id: string | number;
  name: string;
  image: string;
  type: string;
  color?: string;
  length?: number;
  width?: number;
  selected?: boolean;
  createDate?: string;
  operation?: number;
  collection?: boolean;
}

export interface IconType {
  label: string;
  value: string;
}
</script>

<template>
  <div class="icon-selector">
    <!-- 弹窗内容由外部控制 -->
    <slot></slot>
  </div>
</template>

<style scoped>
.icon-selector {
  user-select: none;
}

.icon-selector-modal {
  user-select: none;
}

.modal-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-tip {
  font-size: 12px;
  color: var(--text-3);
  font-weight: normal;
}

.icon-selector-content {
  min-height: 450px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.main-content {
  display: flex;
  gap: 16px;
}

.icon-list-section {
  flex: 1;
  min-width: 0;
}

.icon-grid-container {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 12px;
  max-height: 380px;
  overflow-y: auto;
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.icon-grid-item {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 76px;
  height: 76px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.icon-grid-item:hover {
  background: rgb(var(--primary-color) / 0.06);
  transform: scale(1.05);
}

.icon-grid-item.selected {
  background: rgb(var(--primary-color) / 0.06);
  border: 2px solid #18a058;
}

.check-overlay {
  position: absolute;
  right: 2px;
  bottom: 2px;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 50%;
}

.preview-panel {
  width: 200px;
  background: var(--hover-bg-color);
  padding: 16px;
  border-radius: 8px;
  flex-shrink: 0;
}

.preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.preview-title {
  font-size: 16px;
  font-weight: 500;
}

.favorite-btn {
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  padding: 4px;
  border-radius: 4px;
}

.favorite-btn:hover {
  background: rgba(0, 0, 0, 0.05);
}

.favorite-btn.active {
  color: #ff6b6b;
}

.preview-image-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 90px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 16px;
}

.no-icon-text {
  color: var(--text-3);
  font-size: 14px;
}

.upload-tip {
  font-size: 14px;
  margin-top: 8px;
}

.upload-hint {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
}

.icon-grid-container::-webkit-scrollbar {
  width: 6px;
}

.icon-grid-container::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 3px;
}

.icon-grid-container::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.icon-grid-container::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}
</style>

<script setup lang="ts">
/**
 * 图标选择器组件
 * @description 从j前端旧tr完整迁移100%功能
 * @author 2026-06-08
 */
import { onMounted, reactive, ref, watch } from 'vue';
import {
  NButton,
  NColorPicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NImage,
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
  useDialog,
  useMessage
} from 'naive-ui';
import type { UploadCustomRequestOptions, UploadFileInfo } from 'naive-ui';
import { CheckmarkCircle } from '@vicons/ionicons5';
import {
  addIconCollection,
  fetchIconCategories,
  fetchIconList,
  fetchMyCollection,
  removeIconCollection,
  saveIcon,
  uploadIconFile
} from '@/service/api/system/icon';
import { $t } from '@/locales';
// 2026-06-08 从j前端旧tr迁移：引入真实API（之前是mock数据）

interface IconItem {
  id: string;
  name: string;
  image: string;
  type?: string;
  color?: string;
  length?: number;
  width?: number;
  selected?: boolean;
  url?: string;
}

interface IconType {
  label: string;
  value: string;
}

const props = withDefaults(
  defineProps<{
    visible?: boolean;
    limit?: number;
    zIndex?: number;
  }>(),
  {
    visible: false,
    limit: 0,
    zIndex: 1200
  }
);

const emit = defineEmits<{
  'update:visible': [val: boolean];
  confirm: [item: IconItem];
  cancel: [];
}>();

defineOptions({ name: 'IconSelector' });

const message = useMessage();
const dialog = useDialog();

const activeTab = ref('icons');
const searchKeyword = ref('');
const currentIcon = ref<IconItem | null>(null);
const currentType = ref('7');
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

const systemIcons = ref<IconItem[]>([]);
const myIcons = ref<IconItem[]>([]);
const favoriteIcons = ref<IconItem[]>([]);
const fileList = ref<UploadFileInfo[]>([]);

// 2026-06-08 从j前端旧tr迁移：获取图标类型列表（之前是mock数据）
// 注意：fetchIconCategories 已统一返回 { label, value }[] 数组，无需再取 res.data
async function fetchIconTypes() {
  try {
    const res = await fetchIconCategories();
    if (Array.isArray(res) && res.length > 0) {
      iconTypes.value = res.map((item: any) => ({
        label: item.label || item.name,
        value: String(item.value || item.id || item.type)
      }));
    } else {
      // 兜底默认值
      iconTypes.value = [
        { label: '工作流', value: '7' },
        { label: '业务', value: '8' },
        { label: '系统', value: '9' }
      ];
    }
  } catch (error) {
    console.error('获取图标类型失败:', error);
    // 兜底默认值
    iconTypes.value = [
      { label: '工作流', value: '7' },
      { label: '业务', value: '8' },
      { label: '系统', value: '9' }
    ];
  }
}

// 2026-06-08 从j前端旧tr迁移：获取系统图标列表（之前是mock数据）
async function fetchSystemIcons(type: string) {
  loading.value = true;
  try {
    // fetchIconList 已统一返回 SysIcon[] 数组，无需再取 res.data
    const res = await fetchIconList({ type });
    if (Array.isArray(res) && res.length > 0) {
      systemIcons.value = res.map((item: any) => ({
        id: String(item.id || item.iconId),
        name: item.name || item.iconName,
        image: item.image || item.url || item.svgContent,
        type: String(item.type || type),
        color: item.color || '#000000',
        length: item.size || item.iconLength || item.length || 50,
        width: item.size || item.iconWidth || item.width || 50,
        selected: false
      }));
    } else {
      systemIcons.value = [];
    }
  } catch (error) {
    console.error('获取系统图标失败:', error);
    systemIcons.value = [];
  } finally {
    loading.value = false;
  }
}

// 2026-06-08 从j前端旧tr迁移：获取我的图标列表（之前是mock数据）
async function fetchMyIcons(type: string) {
  loading.value = true;
  try {
    // 获取我的图标列表，传递type参数
    const res = await fetchIconList({ type, keyword: 'my' });
    if (Array.isArray(res) && res.length > 0) {
      myIcons.value = res.map((item: any) => ({
        id: String(item.id || item.iconId),
        name: item.name || item.iconName,
        image: item.image || item.url || item.svgContent,
        type: String(item.type || type),
        color: item.color || '#000000',
        length: item.size || item.iconLength || item.length || 50,
        width: item.size || item.iconWidth || item.width || 50,
        selected: false
      }));
    } else {
      myIcons.value = [];
    }
  } catch (error) {
    console.error('获取我的图标失败:', error);
    myIcons.value = [];
  } finally {
    loading.value = false;
  }
}

// 2026-06-08 从j前端旧tr迁移：获取收藏图标列表（之前是mock数据）
async function fetchFavoriteIcons() {
  loading.value = true;
  try {
    // fetchMyCollection 已统一返回 SysIcon[] 数组，无需再取 res.data
    const res = await fetchMyCollection();
    if (Array.isArray(res) && res.length > 0) {
      favoriteIcons.value = res.map((item: any) => ({
        id: String(item.id || item.iconId),
        name: item.name || item.iconName,
        image: item.image || item.url || item.svgContent,
        type: String(item.type || currentType.value),
        color: item.color || '#000000',
        length: item.size || item.iconLength || item.length || 50,
        width: item.size || item.iconWidth || item.width || 50,
        selected: false
      }));
    } else {
      favoriteIcons.value = [];
    }
  } catch (error) {
    console.error('获取收藏图标失败:', error);
    favoriteIcons.value = [];
  } finally {
    loading.value = false;
  }
}

// 2026-06-08 从j前端旧tr迁移：获取图标列表（根据tab和type）
async function fetchIcons(type: string, category: 'system' | 'my' | 'favorite') {
  if (category === 'system') {
    await fetchSystemIcons(type);
  } else if (category === 'my') {
    await fetchMyIcons(type);
  } else {
    await fetchFavoriteIcons();
  }
}

function selectIcon(icon: IconItem) {
  // 清除所有选中状态
  [...systemIcons.value, ...myIcons.value, ...favoriteIcons.value].forEach(i => (i.selected = false));
  // 设置当前选中
  icon.selected = true;
  currentIcon.value = icon;
  // 更新表单
  Object.assign(iconForm, {
    id: icon.id,
    name: icon.name,
    image: icon.image,
    type: icon.type || currentType.value,
    color: icon.color || '#000000',
    length: icon.length || 50,
    width: icon.width || 50
  });
}

function handleConfirm() {
  if (!currentIcon.value) {
    message.warning($t('workflow.iconSelector.selectWarning') || '请选择一个图标');
    return;
  }
  emit('confirm', currentIcon.value);
  emit('update:visible', false);
}

function handleCancel() {
  emit('cancel');
  emit('update:visible', false);
}

function handleTabChange(tab: string) {
  activeTab.value = tab;
  if (tab === 'icons') {
    fetchIcons(currentType.value, 'system');
  } else if (tab === 'my') {
    fetchIcons(currentType.value, 'my');
  } else {
    fetchFavoriteIcons();
  }
}

function handleTypeChange(type: string) {
  currentType.value = type;
  iconForm.type = type;
  if (activeTab.value === 'icons') {
    fetchIcons(type, 'system');
  } else if (activeTab.value === 'my') {
    fetchIcons(type, 'my');
  }
}

// 2026-06-08 从j前端旧tr迁移：切换收藏状态
async function toggleFavorite() {
  if (!currentIcon.value || !currentIcon.value.id) {
    message.warning('请先选择一个图标');
    return;
  }

  const iconId = Number(currentIcon.value.id);
  iconForm.collection = !iconForm.collection;

  try {
    if (iconForm.collection) {
      // 添加收藏
      await addIconCollection(iconId);
      message.success('已添加收藏');
    } else {
      // 取消收藏
      await removeIconCollection(iconId);
      message.success('已取消收藏');
    }
    // 刷新收藏列表
    if (activeTab.value === 'favorite') {
      fetchFavoriteIcons();
    }
  } catch (error) {
    console.error('收藏操作失败:', error);
    iconForm.collection = !iconForm.collection; // 还原状态
    message.error('操作失败');
  }
}

// 2026-06-08 从j前端旧tr迁移：上传图标
async function handleUpload(options: UploadCustomRequestOptions) {
  // naive-ui 自定义上传回调的 file 是 UploadFileInfo，原生 File 在其 .file 上
  const rawFile = options.file.file;
  if (!rawFile) return;
  uploadLoading.value = true;
  try {
    // 20261123-chenweihua：上传统一走 file_upload/direct + 业务登记，不再走 multipart 直传
    const res = await uploadIconFile(rawFile, iconForm.type);
    // uploadIconFile 返回 { data, error, response }，data 即后端返回的图标ID
    const iconId = res?.data;
    if (iconId != null) {
      // 保存到我的图标
      await saveIcon({
        id: Number(iconId),
        type: iconForm.type,
        color: iconForm.color,
        url: rawFile.name
      });
      message.success('上传成功');
      // 刷新我的图标列表
      if (activeTab.value === 'my') {
        fetchMyIcons(currentType.value);
      }
    }
  } catch (error) {
    console.error('上传失败:', error);
    message.error('上传失败');
  } finally {
    uploadLoading.value = false;
  }
}

// 2026-06-08 从j前端旧tr迁移：保存到我的图标
async function saveToMyIcons() {
  if (!currentIcon.value) {
    message.warning('请先选择一个图标');
    return;
  }

  try {
    await saveIcon({
      id: currentIcon.value.id ? Number(currentIcon.value.id) : undefined,
      name: currentIcon.value.name,
      type: currentIcon.value.type || currentType.value,
      color: iconForm.color,
      size: iconForm.length,
      url: currentIcon.value.image
    });
    message.success('已保存到我的图标');
    // 刷新我的图标列表
    if (activeTab.value === 'my') {
      fetchMyIcons(currentType.value);
    }
  } catch (error) {
    console.error('保存失败:', error);
    message.error('保存失败');
  }
}

function getCurrentIcons() {
  if (activeTab.value === 'icons') return systemIcons.value;
  if (activeTab.value === 'my') return myIcons.value;
  return favoriteIcons.value;
}

function handleClose() {
  emit('update:visible', false);
}

onMounted(() => {
  fetchIconTypes();
  fetchIcons(currentType.value, 'system');
});

watch(
  () => props.visible,
  v => {
    if (v) {
      // 重置状态
      currentIcon.value = null;
      activeTab.value = 'icons';
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    class="icon-selector-modal"
    style="width: 850px; max-height: 600px"
    :title="$t('workflow.iconSelector.title')"
    @update:show="handleClose"
  >
    <div class="icon-selector-content">
      <div class="toolbar">
        <NTabs :value="activeTab" @update:value="handleTabChange">
          <NTabPane name="icons" :tab="$t('workflow.iconSelector.systemIcons')" />
          <NTabPane name="my" :tab="$t('workflow.iconSelector.myIcons')" />
          <NTabPane name="favorite" :tab="$t('workflow.iconSelector.favoriteIcons')" />
        </NTabs>
        <NSpace>
          <NInput v-model:value="searchKeyword" placeholder="搜索" style="width: 180px" clearable />
          <!-- 2026-06-08 从j前端旧tr迁移：上传图标按钮 -->
          <NUpload :show-file-list="false" :custom-request="handleUpload" accept="image/*" :disabled="uploadLoading">
            <NButton size="small" :loading="uploadLoading">本地上传</NButton>
          </NUpload>
        </NSpace>
      </div>
      <div class="main-content" style="display: flex; gap: 16px">
        <div class="icon-list" style="flex: 1">
          <!-- 2026-06-08 从j前端旧tr迁移：类型切换标签 -->
          <NTabs type="line" :value="currentType" @update:value="handleTypeChange">
            <NTabPane v-for="type in iconTypes" :key="type.value" :name="type.value" :tab="type.label" />
          </NTabs>
          <!-- 2026-06-08 从j前端旧tr迁移：图标网格列表 -->
          <div class="icon-grid" style="height: 300px; overflow-y: auto">
            <NSpin :show="loading">
              <NGrid :cols="6" :x-gap="12" :y-gap="12" item-responsive>
                <NGi v-for="icon in getCurrentIcons()" :key="icon.id">
                  <div
                    class="icon-item"
                    :class="[{ selected: icon.selected }]"
                    role="button"
                    tabindex="0"
                    @click="selectIcon(icon)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <NImage :src="icon.image" :width="50" :height="50" object-fit="contain" />
                    <NIcon v-if="icon.selected" class="check-icon" :component="CheckmarkCircle" aria-hidden="true" />
                  </div>
                </NGi>
              </NGrid>
              <!-- 2026-06-08 从j前端旧tr迁移：空状态 -->
              <div
                v-if="getCurrentIcons().length === 0 && !loading"
                style="text-align: center; padding: 40px; color: #999"
              >
                暂无图标
              </div>
            </NSpin>
          </div>
        </div>
        <!-- 2026-06-08 从j前端旧tr迁移：预览面板 -->
        <div
          class="preview-panel"
          style="width: 180px; background: var(--hover-bg-color); padding: 16px; border-radius: 8px"
        >
          <h4 style="text-align: center; margin-bottom: 12px">{{ $t('workflow.iconSelector.preview') }}</h4>
          <div style="text-align: center; min-height: 80px">
            <NImage v-if="currentIcon" :src="currentIcon.image" :width="iconForm.length" :height="iconForm.width" />
          </div>
          <!-- 2026-06-08 从j前端旧tr迁移：收藏按钮 -->
          <NTooltip trigger="hover">
            <template #trigger>
              <NIcon
                class="favorite-icon"
                :class="[{ active: iconForm.collection }]"
                aria-hidden="true"
                @click="toggleFavorite"
              />
            </template>
            {{ iconForm.collection ? '取消收藏' : '添加收藏' }}
          </NTooltip>
          <!-- 2026-06-08 从j前端旧tr迁移：保存到我的图标 -->
          <NButton size="tiny" style="margin-top: 8px; width: 100%" @click="saveToMyIcons">存到我的</NButton>
        </div>
      </div>
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确认</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.icon-selector-content {
  padding: 8px 0;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.icon-item {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 76px;
  height: 76px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  position: relative;
  background: var(--hover-bg-color);
}

.icon-item:hover {
  background: rgb(var(--primary-color) / 0.06);
}

.icon-item.selected {
  background: rgb(var(--primary-color) / 0.06);
  border: 2px solid rgb(var(--primary-color));
}

.icon-item .check-icon {
  position: absolute;
  right: 4px;
  bottom: 4px;
  color: rgb(var(--primary-color));
  font-size: 18px;
}

.preview-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.favorite-icon {
  width: 24px;
  height: 24px;
  margin: 12px auto 0;
  cursor: pointer;
  color: var(--text-3);
  transition: color 0.3s;
}

.favorite-icon.active {
  color: #ff8f1e;
}
</style>

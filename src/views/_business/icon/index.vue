<script setup lang="ts">
/**
 * 图标管理页面 - Icon Management Page
 *
 * 功能：
 * 1. 图标列表展示（网格/列表视图）
 * 2. 图标分类筛选
 * 3. 图标搜索
 * 4. 图标收藏功能
 * 5. 图标上传
 * 6. 图标预览和复制
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions } from 'vue';
import { ref, reactive, computed, onMounted } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NInput,
  NSelect,
  NSpace,
  NButton,
  NIcon,
  NSpin,
  NEmpty,
  NTabs,
  NTabPane,
  NTag,
  NTooltip,
  NModal,
  NImage,
  useMessage,
  useDialog
} from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import {
  CopyOutline,
  TrashOutline,
  SearchOutline,
  CloudUploadOutline
} from '@vicons/ionicons5';;;
import {
  fetchIconList,
  fetchSystemIconList,
  fetchMyCollection,
  fetchIconDetail,
  saveIcon,
  deleteIcon,
  addIconCollection,
  removeIconCollection,
  uploadIconFile,
  type SysIcon,
  type IconQuery
} from '@/service/api/system/icon';
import { useAuthStore } from '@/store/modules/auth';

defineOptions({ name: 'IconManagement' });

const message = useMessage();
const dialog = useDialog();
const authStore = useAuthStore();

// ==================== 状态 ====================
const loading = ref(false);
const iconList = ref<SysIcon[]>([]);
const systemIconList = ref<SysIcon[]>([]);
const myCollection = ref<SysIcon[]>([]);
const currentTab = ref('system');

// 筛选状态
const searchKeyword = ref('');
const selectedType = ref<string | null>(null);
const selectedCategory = ref<string | null>(null);

// 分类选项
const typeOptions: SelectOption[] = [
  { label: '全部类型', value: null },
  { label: '系统图标', value: 'system' },
  { label: '用户图标', value: 'user' }
];

const categoryOptions: SelectOption[] = [
  { label: '全部分类', value: null },
  { label: '基础图标', value: 'basic' },
  { label: '业务图标', value: 'business' },
  { label: '文件图标', value: 'file' },
  { label: '操作图标', value: 'action' }
];

// 预览弹窗
const previewVisible = ref(false);
const previewIcon = ref<SysIcon | null>(null);

// 上传弹窗
const uploadVisible = ref(false);
const uploadLoading = ref(false);

// ==================== 计算属性 ====================
const filteredSystemIcons = computed(() => {
  let list = systemIconList.value;
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    list = list.filter(
      icon =>
        icon.name?.toLowerCase().includes(keyword) ||
        icon.code?.toLowerCase().includes(keyword)
    );
  }
  if (selectedType.value) {
    list = list.filter(icon => icon.type === selectedType.value);
  }
  if (selectedCategory.value) {
    list = list.filter(icon => icon.category === selectedCategory.value);
  }
  return list;
});

const filteredUserIcons = computed(() => {
  let list = iconList.value.filter(icon => icon.type === 'user');
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    list = list.filter(
      icon =>
        icon.name?.toLowerCase().includes(keyword) ||
        icon.code?.toLowerCase().includes(keyword)
    );
  }
  return list;
});

const filteredCollection = computed(() => {
  let list = myCollection.value;
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    list = list.filter(
      icon =>
        icon.name?.toLowerCase().includes(keyword) ||
        icon.code?.toLowerCase().includes(keyword)
    );
  }
  return list;
});

// ==================== 方法 ====================

/**
 * 加载系统图标
 */
async function loadSystemIcons() {
  loading.value = true;
  try {
    const res = await fetchSystemIconList();
    if (res) {
      systemIconList.value = res;
    }
  } catch (error) {
    console.error('加载系统图标失败:', error);
    message.error('加载系统图标失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 加载用户图标
 */
async function loadUserIcons() {
  loading.value = true;
  try {
    const res = await fetchIconList({ type: 'user' });
    if (res) {
      iconList.value = res;
    }
  } catch (error) {
    console.error('加载用户图标失败:', error);
    message.error('加载用户图标失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 加载我的收藏
 */
async function loadMyCollection() {
  loading.value = true;
  try {
    const res = await fetchMyCollection();
    if (res) {
      myCollection.value = res;
    }
  } catch (error) {
    console.error('加载收藏失败:', error);
    message.error('加载收藏失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 切换标签页
 */
function handleTabChange(tab: string) {
  currentTab.value = tab;
}

/**
 * 预览图标
 */
function handlePreview(icon: SysIcon) {
  previewIcon.value = icon;
  previewVisible.value = true;
}

/**
 * 复制图标代码
 */
async function handleCopy(icon: SysIcon) {
  const code = icon.code || icon.svgContent || '';
  try {
    await navigator.clipboard.writeText(code);
    message.success('图标代码已复制');
  } catch (error) {
    message.error('复制失败');
  }
}

/**
 * 收藏/取消收藏图标
 */
async function handleToggleCollection(icon: SysIcon) {
  try {
    const isCollected = myCollection.value.some(c => c.id === icon.id);
    if (isCollected) {
      await removeIconCollection(icon.id!);
      myCollection.value = myCollection.value.filter(c => c.id !== icon.id);
      message.success('已取消收藏');
    } else {
      await addIconCollection(icon.id!);
      myCollection.value.push(icon);
      message.success('已添加收藏');
    }
  } catch (error) {
    message.error('操作失败');
  }
}

/**
 * 检查图标是否已收藏
 */
function isCollected(icon: SysIcon): boolean {
  return myCollection.value.some(c => c.id === icon.id);
}

/**
 * 删除图标
 */
function handleDelete(icon: SysIcon) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除图标"${icon.name}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteIcon(icon.id!);
        iconList.value = iconList.value.filter(i => i.id !== icon.id);
        message.success('删除成功');
      } catch (error) {
        message.error('删除失败');
      }
    }
  });
}

/**
 * 获取图标渲染内容
 */
function getIconRender(icon: SysIcon) {
  if (icon.svgContent) {
    return h('div', {
      innerHTML: icon.svgContent,
      class: 'icon-svg-container'
    });
  }
  if (icon.url) {
    return h('img', {
      src: icon.url,
      alt: icon.name,
      class: 'icon-image'
    });
  }
  return h('span', {}, icon.code || icon.name || '?');
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadSystemIcons();
  loadUserIcons();
  loadMyCollection();
});
</script>

<template>
  <div class="icon-management">
    <!-- 页面标题 -->
    <NCard>
      <div class="page-header">
        <h2>图标管理</h2>
        <NSpace>
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索图标..."
            clearable
            style="width: 200px"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><SearchOutline /></NIcon>
            </template>
          </NInput>
          <NSelect
            v-model:value="selectedType"
            :options="typeOptions"
            placeholder="选择类型"
            clearable
            style="width: 120px"
          />
          <NSelect
            v-model:value="selectedCategory"
            :options="categoryOptions"
            placeholder="选择分类"
            clearable
            style="width: 120px"
          />
        </NSpace>
      </div>
    </NCard>

    <!-- 图标列表 -->
    <NCard class="mt-4">
      <NTabs v-model:value="currentTab" type="line" @update:value="handleTabChange">
        <!-- 系统图标 -->
        <NTabPane name="system" tab="系统图标">
          <NSpin :show="loading">
            <NGrid :cols="8" :x-gap="16" :y-gap="16">
              <NGi v-for="icon in filteredSystemIcons" :key="icon.id">
                <NCard
                  class="icon-card"
                  hoverable
                  @click="handlePreview(icon)"
                >
                  <div class="icon-content">
                    <div class="icon-preview" v-html="icon.svgContent || (icon.url ? `<img src='${icon.url}' alt='${icon.name}' />` : icon.code)"></div>
                    <div class="icon-name">{{ icon.name }}</div>
                  </div>
                  <div class="icon-actions">
                    <NTooltip>
                      <template #trigger>
                        <NButton size="tiny" quaternary @click.stop="handleCopy(icon)">
                          <template #icon>
                            <NIcon aria-hidden="true"><CopyOutline /></NIcon>
                          </template>
                        </NButton>
                      </template>
                      复制代码
                    </NTooltip>
                    <NTooltip>
                      <template #trigger>
                        <NButton
                          size="tiny"
                          quaternary
                          @click.stop="handleToggleCollection(icon)"
                        >
                          <template #icon>
                            <NIcon aria-hidden="true">
                              <Heart v-if="isCollected(icon)" />
                              <HeartOutline v-else />
                            </NIcon>
                          </template>
                        </NButton>
                      </template>
                      {{ isCollected(icon) ? '取消收藏' : '添加收藏' }}
                    </NTooltip>
                  </div>
                </NCard>
              </NGi>
            </NGrid>
            <NEmpty v-if="filteredSystemIcons.length === 0" description="暂无图标" />
          </NSpin>
        </NTabPane>

        <!-- 我的图标 -->
        <NTabPane name="user" tab="我的图标">
          <template #tab>
            我的图标
            <NTag v-if="filteredUserIcons.length > 0" size="small" round>
              {{ filteredUserIcons.length }}
            </NTag>
          </template>
          <NSpace class="mb-4">
            <NButton type="primary" @click="uploadVisible = true">
              <template #icon>
                <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
              </template>
              上传图标
            </NButton>
          </NSpace>
          <NSpin :show="loading">
            <NGrid :cols="8" :x-gap="16" :y-gap="16">
              <NGi v-for="icon in filteredUserIcons" :key="icon.id">
                <NCard class="icon-card" hoverable @click="handlePreview(icon)">
                  <div class="icon-content">
                    <div class="icon-preview" v-html="icon.svgContent || (icon.url ? `<img src='${icon.url}' alt='${icon.name}' />` : icon.code)"></div>
                    <div class="icon-name">{{ icon.name }}</div>
                  </div>
                  <div class="icon-actions">
                    <NTooltip>
                      <template #trigger>
                        <NButton size="tiny" quaternary @click.stop="handleCopy(icon)">
                          <template #icon>
                            <NIcon aria-hidden="true"><CopyOutline /></NIcon>
                          </template>
                        </NButton>
                      </template>
                      复制代码
                    </NTooltip>
                    <NTooltip>
                      <template #trigger>
                        <NButton
                          size="tiny"
                          quaternary
                          @click.stop="handleToggleCollection(icon)"
                        >
                          <template #icon>
                            <NIcon aria-hidden="true">
                              <Heart v-if="isCollected(icon)" />
                              <HeartOutline v-else />
                            </NIcon>
                          </template>
                        </NButton>
                      </template>
                      {{ isCollected(icon) ? '取消收藏' : '添加收藏' }}
                    </NTooltip>
                    <NTooltip>
                      <template #trigger>
                        <NButton size="tiny" quaternary @click.stop="handleDelete(icon)">
                          <template #icon>
                            <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                          </template>
                        </NButton>
                      </template>
                      删除
                    </NTooltip>
                  </div>
                </NCard>
              </NGi>
            </NGrid>
            <NEmpty v-if="filteredUserIcons.length === 0" description="暂无图标，点击上传按钮添加" />
          </NSpin>
        </NTabPane>

        <!-- 我的收藏 -->
        <NTabPane name="collection" tab="我的收藏">
          <template #tab>
            我的收藏
            <NTag v-if="filteredCollection.length > 0" size="small" round type="warning">
              {{ filteredCollection.length }}
            </NTag>
          </template>
          <NSpin :show="loading">
            <NGrid :cols="8" :x-gap="16" :y-gap="16">
              <NGi v-for="icon in filteredCollection" :key="icon.id">
                <NCard class="icon-card" hoverable @click="handlePreview(icon)">
                  <div class="icon-content">
                    <div class="icon-preview" v-html="icon.svgContent || (icon.url ? `<img src='${icon.url}' alt='${icon.name}' />` : icon.code)"></div>
                    <div class="icon-name">{{ icon.name }}</div>
                  </div>
                  <div class="icon-actions">
                    <NTooltip>
                      <template #trigger>
                        <NButton size="tiny" quaternary @click.stop="handleCopy(icon)">
                          <template #icon>
                            <NIcon aria-hidden="true"><CopyOutline /></NIcon>
                          </template>
                        </NButton>
                      </template>
                      复制代码
                    </NTooltip>
                    <NTooltip>
                      <template #trigger>
                        <NButton
                          size="tiny"
                          quaternary
                          @click.stop="handleToggleCollection(icon)"
                          type="warning"
                        >
                          <template #icon>
                            <Icon icon="ion:-heart" aria-hidden="true" />
                          </template>
                        </NButton>
                      </template>
                      取消收藏
                    </NTooltip>
                  </div>
                </NCard>
              </NGi>
            </NGrid>
            <NEmpty v-if="filteredCollection.length === 0" description="暂无收藏，点击心形图标添加收藏" />
          </NSpin>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- 预览弹窗 -->
    <NModal v-model:show="previewVisible" preset="card" title="图标预览" style="width: 500px">
      <NSpace vertical>
        <div class="preview-icon" v-if="previewIcon">
          <div
            class="icon-large"
            v-html="previewIcon.svgContent || (previewIcon.url ? `<img src='${previewIcon.url}' alt='${previewIcon.name}' />` : previewIcon.code)"
          ></div>
        </div>
        <NDescriptions v-if="previewIcon" :column="1" label-placement="left">
          <NDescriptionsItem label="名称">{{ previewIcon.name }}</NDescriptionsItem>
          <NDescriptionsItem label="代码">{{ previewIcon.code }}</NDescriptionsItem>
          <NDescriptionsItem label="类型">{{ previewIcon.type === 'system' ? '系统图标' : '用户图标' }}</NDescriptionsItem>
          <NDescriptionsItem label="分类">{{ previewIcon.category }}</NDescriptionsItem>
        </NDescriptions>
        <NSpace>
          <NButton type="primary" @click="handleCopy(previewIcon!)">
            <template #icon>
              <NIcon aria-hidden="true"><CopyOutline /></NIcon>
            </template>
            复制代码
          </NButton>
          <NButton @click="handleToggleCollection(previewIcon!)">
            <template #icon>
              <NIcon aria-hidden="true">
                <Heart v-if="isCollected(previewIcon!)" />
                <HeartOutline v-else />
              </NIcon>
            </template>
            {{ isCollected(previewIcon!) ? '取消收藏' : '添加收藏' }}
          </NButton>
        </NSpace>
      </NSpace>
    </NModal>
  </div>
</template>

<style scoped>
.icon-management {
  padding: 16px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.page-header h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.mt-4 {
  margin-top: 16px;
}

.mb-4 {
  margin-bottom: 16px;
}

.icon-card {
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.icon-card:hover {
  transform: translateY(-2px);
}

.icon-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px;
}

.icon-preview {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32px;
  color: var(--n-text-color);
}

.icon-preview :deep(img) {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.icon-preview :deep(.icon-svg-container) {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-preview :deep(.icon-svg-container svg) {
  width: 100%;
  height: 100%;
}

.icon-name {
  margin-top: 8px;
  font-size: 12px;
  color: var(--n-text-color-3);
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  width: 100%;
}

.icon-actions {
  display: flex;
  justify-content: center;
  gap: 4px;
  margin-top: 8px;
  opacity: 0;
  transition: opacity 0.3s;
}

.icon-card:hover .icon-actions {
  opacity: 1;
}

.preview-icon {
  display: flex;
  justify-content: center;
  padding: 32px;
  background: var(--n-color);
  border-radius: 8px;
}

.icon-large {
  width: 120px;
  height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-large :deep(img) {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>

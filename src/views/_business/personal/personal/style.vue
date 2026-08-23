<script setup lang="ts">
import { ref, onMounted } from 'vue';
import {
  NCard,
  NForm,
  NFormItem,
  NButton,
  NSpace,
  NGrid,
  NGi,
  NInput,
  NInputNumber,
  NSelect,
  NSwitch,
  NCollapse,
  NCollapseItem,
  NAlert,
  NImage,
  NImageGroup,
  NModal,
  NTag,
  NAvatar
} from 'naive-ui';
import {
  fetchGetStyleConfig,
  fetchSaveStyleConfig
} from '@/service/api/system/personal-setting';
import type { StyleConfig, CssSettingItem } from '@/types/api/personal-setting';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { useThemeStore } from '@/store/modules/theme';
import { useAppStore } from '@/store/modules/app';

defineOptions({ name: 'StyleSettings' });

const loading = ref(false);
const saving = ref(false);

const data = ref<StyleConfig>({
  id: '',
  flowCss: '',
  workCss: '',
  menuCss: '',
  menuWidth: 0,
  collapseIcon: '',
  menuAddress: '',
  menuAddressMargin: '',
  menuAddressValue: 0,
  menuAddressSuffix: '',
  cssSettinList: [{ name: '', useMemberList: [], departmentList: [] }]
});

const userSelectorRef = ref<InstanceType<typeof UserSelector>>();
const userSelectorIndex = ref(0);
const currentUserNames = ref<string[]>([]);

// 主题配置
const themeStore = useThemeStore();
const appStore = useAppStore();

const currentThemeScheme = ref<string>(
  themeStore.themeScheme || 'auto'
);

const currentThemeColor = ref<string>(
  themeStore.themeColor || '#0E42D2'
);

const currentLayoutMode = ref<string>(
  themeStore.layout.mode || 'vertical'
);

const currentThemeRadius = ref<number>(
  themeStore.themeRadius || 6
);

const currentSiderInverted = ref<boolean>(
  themeStore.sider.inverted || false
);

const currentPageAnimate = ref<boolean>(
  themeStore.page.animate || true
);

const currentGrayscale = ref<boolean>(
  themeStore.grayscale || false
);

const currentColourWeakness = ref<boolean>(
  themeStore.colourWeakness || false
);

// 预设主题颜色
const presetColors = [
  '#0E42D2', // 原蓝色
  '#1890ff', // 科技蓝
  '#722ed1', // 紫色
  '#eb2f96', // 粉红
  '#fa541c', // 橙红
  '#faad14', // 橙黄
  '#52c41a', // 绿色
  '#13c2c2', // 青色
  '#2f54eb', // 钴蓝
  '#a0d911', // 酸橙
];

// 布局模式选项
const layoutModeOptions = [
  { label: '左侧菜单模式', value: 'vertical' },
  { label: '顶部菜单模式', value: 'horizontal' },
  { label: '左侧混合菜单', value: 'vertical-mix' },
  { label: '顶部混合菜单', value: 'horizontal-mix' }
];

// 主题方案选项
const themeSchemeOptions = [
  { label: '浅色', value: 'light' },
  { label: '深色', value: 'dark' },
  { label: '跟随系统', value: 'auto' }
];

// 页面动画模式选项
const pageAnimateModeOptions = [
  { label: '渐变滑动', value: 'fade-slide' },
  { label: '淡入', value: 'fade' },
  { label: '缩放', value: 'zoom-fade' },
  { label: '下滑', value: 'slide-down' },
  { label: '从左滑入', value: 'slide-left' },
  { label: '无动画', value: '' }
];

async function onSaveTheme() {
  saving.value = true;
  try {
    // 1. 持久化到后端
    await fetchSaveStyleConfig({
      id: data.value.id || '1',
      themeScheme: currentThemeScheme.value,
      themeColor: currentThemeColor.value,
      themeRadius: currentThemeRadius.value,
      layoutMode: currentLayoutMode.value,
      isGrayscale: currentGrayscale.value,
      isColourWeakness: currentColourWeakness.value,
      siderInverted: currentSiderInverted.value,
      pageAnimate: currentPageAnimate.value,
      pageAnimateMode: themeStore.page.animateMode
    } as StyleConfig);

    // 2. 实时应用前端主题
    if (currentThemeScheme.value !== 'auto') {
      themeStore.setThemeScheme(currentThemeScheme.value as UnionKey.ThemeScheme);
    } else {
      themeStore.setThemeScheme('auto');
    }

    if (currentThemeColor.value !== themeStore.themeColor) {
      themeStore.updateThemeColors('primary', currentThemeColor.value);
    }

    if (currentLayoutMode.value !== themeStore.layout.mode) {
      themeStore.setThemeLayout(currentLayoutMode.value as UnionKey.ThemeLayoutMode);
    }

    if (currentSiderInverted.value !== themeStore.sider.inverted) {
      themeStore.sider.inverted = currentSiderInverted.value;
    }

    if (currentGrayscale.value !== themeStore.grayscale) {
      themeStore.setGrayscale(currentGrayscale.value);
    }

    if (currentColourWeakness.value !== themeStore.colourWeakness) {
      themeStore.setColourWeakness(currentColourWeakness.value);
    }

    window.$message?.success('主题设置保存成功');
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

function handleThemeColorChange(color: string) {
  currentThemeColor.value = color;
}

const flowCssOptions = [
  { label: '列表模式', value: '1' },
  { label: '图标应用', value: '2' },
  { label: '方块应用', value: '3' }
];

const workCssOptions = [
  { label: '列表应用', value: '1' },
  { label: '长方形应用', value: '2' },
  { label: '方块应用', value: '3' }
];

const menuCssOptions = [
  { label: '自然下拉', value: '1' },
  { label: '列表模式', value: '2' },
  { label: '图标应用', value: '3' },
  { label: '方块应用', value: '4' }
];

const menuAddressOptions = [
  { label: '居左', value: '1' },
  { label: '居右', value: '2' }
];

const menuAddressMarginOptions = [
  { label: '左边距', value: '1' },
  { label: '右边距', value: '2' }
];

const menuAddressSuffixOptions = [
  { label: 'px', value: '1' },
  { label: 'rem', value: '2' },
  { label: 'vw', value: '3' }
];

const previewVisible = ref(false);

function openUserSelector(index: number) {
  userSelectorIndex.value = index;
  const users = (data.value.cssSettinList || [])[index]?.useMemberList?.map((u: { name?: string; id?: string | number }) => ({
    id: String(u.id || ''),
    name: u.name || ''
  })) || [];
  userSelectorRef.value?.show(users);
}

function handleUserSelectorConfirm(users: { id: string; name: string }[]) {
  if (!data.value.cssSettinList) return;
  data.value.cssSettinList[userSelectorIndex.value] = {
    ...data.value.cssSettinList[userSelectorIndex.value],
    useMemberList: users.map(u => ({ id: u.id, name: u.name }))
  };
}

function addSkinList() {
  if (!data.value.cssSettinList) data.value.cssSettinList = [];
  data.value.cssSettinList.push({ name: '', useMemberList: [], departmentList: [] });
}

function removeSkinList(index: number) {
  data.value.cssSettinList?.splice(index, 1);
}

function openImagePreview() {
  if (data.value.collapseIcon) {
    previewVisible.value = true;
  }
}

function deleteIcon() {
  data.value.collapseIcon = '';
}

async function loadData() {
  loading.value = true;
  try {
    const res = await fetchGetStyleConfig();
    if (res.data) {
      data.value = res.data;
      if (!data.value.cssSettinList || data.value.cssSettinList.length === 0) {
        data.value.cssSettinList = [{ name: '', useMemberList: [], departmentList: [] }];
      }
      // 恢复主题设置
      if (res.data.themeScheme) currentThemeScheme.value = res.data.themeScheme;
      if (res.data.themeColor) currentThemeColor.value = res.data.themeColor;
      if (res.data.themeRadius !== undefined) currentThemeRadius.value = res.data.themeRadius;
      if (res.data.layoutMode) currentLayoutMode.value = res.data.layoutMode;
      if (res.data.isGrayscale !== undefined) currentGrayscale.value = res.data.isGrayscale;
      if (res.data.isColourWeakness !== undefined) currentColourWeakness.value = res.data.isColourWeakness;
      if (res.data.siderInverted !== undefined) currentSiderInverted.value = res.data.siderInverted;
      if (res.data.pageAnimate !== undefined) currentPageAnimate.value = res.data.pageAnimate;
    }
  } finally {
    loading.value = false;
  }
}

async function onSaveSkinList(item: CssSettingItem, index: number) {
  saving.value = true;
  try {
    await fetchSaveStyleConfig({
      ...data.value,
      cssSettinList: data.value.cssSettinList
    } as StyleConfig);
    window.$message?.success('保存成功');
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSaveCssStyle() {
  saving.value = true;
  try {
    await fetchSaveStyleConfig({
      id: data.value.id || '1',
      flowCss: data.value.flowCss,
      workCss: data.value.workCss
    } as StyleConfig);
    window.$message?.success('保存成功');
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSaveMenu() {
  saving.value = true;
  try {
    await fetchSaveStyleConfig({
      id: data.value.id || '1',
      menuCss: data.value.menuCss,
      menuWidth: data.value.menuWidth,
      collapseIcon: data.value.collapseIcon,
      menuAddress: data.value.menuAddress,
      menuAddressMargin: data.value.menuAddressMargin,
      menuAddressValue: data.value.menuAddressValue,
      menuAddressSuffix: data.value.menuAddressSuffix
    } as StyleConfig);
    window.$message?.success('保存成功');
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <NCard title="样式相关设置" :bordered="false" class="style-card">
    <NCollapse default-expanded-names="['skin', 'theme', 'flow', 'menu']" accordion>
      <!-- 用户统一皮肤设置 -->
      <NCollapseItem title="用户统一皮肤设置" name="skin">
        <NAlert type="info" :show-icon="true" class="mb-16px">
          为指定用户或部门设置统一的主题皮肤
        </NAlert>
        <div v-for="(item, index) in (data.cssSettinList || [])" :key="index" class="skin-item">
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="皮肤名称">
                <NInput v-model:value="item.name" placeholder="请填写皮肤名称" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="生效用户">
                <NSpace align="center">
                  <NInput
                    :value="(item.useMemberList || []).map((u: { name?: string }) => u.name).join('、')"
                    placeholder="请选择生效用户"
                    readonly
                    style="width: 200px; cursor: pointer"
                    @click="openUserSelector(index)"
                  />
                  <NButton size="small" type="primary" @click="openUserSelector(index)">选择</NButton>
                </NSpace>
              </NFormItem>
            </NGi>
          </NGrid>
          <NSpace>
            <NButton size="small" type="primary" ghost @click="addSkinList">新增皮肤</NButton>
            <NButton
              v-if="(data.cssSettinList || []).length > 1"
              size="small"
              type="error"
              ghost
              @click="removeSkinList(index)"
            >
              删除
            </NButton>
            <NButton size="small" type="primary" :loading="saving" @click="onSaveSkinList(item, index)">
              保存
            </NButton>
          </NSpace>
        </div>
      </NCollapseItem>

      <!-- 主题设置 -->
      <NCollapseItem title="主题设置" name="theme">
        <NAlert type="info" :show-icon="true" class="mb-16px">
          自定义界面主题风格，包括主题颜色、布局模式和动画效果
        </NAlert>
        <NGrid :cols="2" :x-gap="16" class="theme-grid">
          <!-- 主题方案 -->
          <NGi>
            <NFormItem label="主题方案">
              <NSelect
                v-model:value="currentThemeScheme"
                :options="themeSchemeOptions"
                style="width: 200px"
              />
            </NFormItem>
          </NGi>
          <!-- 主题颜色 -->
          <NGi>
            <NFormItem label="主题颜色">
              <div class="color-picker-row">
                <NColorPicker
                  :value="currentThemeColor"
                  :swatches="presetColors"
                  :show-alpha="false"
                  :modes="['hex']"
                  @update:value="handleThemeColorChange"
                />
                <span class="color-label">{{ currentThemeColor }}</span>
              </div>
            </NFormItem>
          </NGi>
          <!-- 布局模式 -->
          <NGi>
            <NFormItem label="布局模式">
              <NSelect
                v-model:value="currentLayoutMode"
                :options="layoutModeOptions"
                style="width: 200px"
              />
            </NFormItem>
          </NGi>
          <!-- 圆角 -->
          <NGi>
            <NFormItem label="圆角">
              <NSpace align="center">
                <NInputNumber
                  v-model:value="currentThemeRadius"
                  :min="0"
                  :max="20"
                  :precision="0"
                  style="width: 100px"
                />
                <span>px</span>
              </NSpace>
            </NFormItem>
          </NGi>
          <!-- 侧边栏风格 -->
          <NGi>
            <NFormItem label="侧边栏深色">
              <NSwitch v-model:value="currentSiderInverted" />
            </NFormItem>
          </NGi>
          <!-- 页面动画 -->
          <NGi>
            <NFormItem label="页面动画">
              <NSwitch v-model:value="currentPageAnimate" />
            </NFormItem>
          </NGi>
          <!-- 灰度模式 -->
          <NGi>
            <NFormItem label="灰度模式">
              <NSwitch v-model:value="currentGrayscale" />
            </NFormItem>
          </NGi>
          <!-- 色弱模式 -->
          <NGi>
            <NFormItem label="色弱模式">
              <NSwitch v-model:value="currentColourWeakness" />
            </NFormItem>
          </NGi>
        </NGrid>
        <NSpace class="mt-16px">
          <NButton type="primary" :loading="saving" @click="onSaveTheme">保存主题设置</NButton>
          <NButton
            @click="() => {
              currentThemeScheme = 'auto';
              currentThemeColor = '#0E42D2';
              currentLayoutMode = 'vertical';
              currentThemeRadius = 6;
              currentSiderInverted = false;
              currentPageAnimate = true;
              currentGrayscale = false;
              currentColourWeakness = false;
            }"
          >
            恢复默认
          </NButton>
        </NSpace>
      </NCollapseItem>

      <!-- 样式选择 -->
      <NCollapseItem title="样式选择" name="flow">
        <NForm :label-placement="'left'" label-width="140">
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="新建流程样式">
                <NSelect
                  v-model:value="data.flowCss"
                  :options="flowCssOptions"
                  style="width: 200px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="工作应用样式">
                <NSelect
                  v-model:value="data.workCss"
                  :options="workCssOptions"
                  style="width: 200px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label=" ">
                <NButton type="primary" :loading="saving" @click="onSaveCssStyle">保存样式</NButton>
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>
      </NCollapseItem>

      <!-- 菜单样式 -->
      <NCollapseItem title="菜单折叠样式" name="menu">
        <NForm :label-placement="'left'" label-width="140">
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="菜单折叠样式">
                <NSelect
                  v-model:value="data.menuCss"
                  :options="menuCssOptions"
                  style="width: 200px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="菜单宽度">
                <NSpace align="center">
                  <NInputNumber
                    v-model:value="data.menuWidth"
                    :min="0"
                    :precision="0"
                    style="width: 120px"
                  />
                  <span>px</span>
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="折叠图标">
                <NSpace align="center">
                  <NImage
                    v-if="data.collapseIcon"
                    :src="data.collapseIcon"
                    width="40"
                    height="40"
                    style="border: 1px solid var(--n-border-color); border-radius: 4px"
                  />
                  <NButton size="small" type="error" ghost @click="deleteIcon" v-if="data.collapseIcon">
                    删除
                  </NButton>
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="菜单位置">
                <NSpace align="center">
                  <NSelect
                    v-model:value="data.menuAddress"
                    :options="menuAddressOptions"
                    placeholder="位置"
                    style="width: 100px"
                  />
                  <NSelect
                    v-model:value="data.menuAddressMargin"
                    :options="menuAddressMarginOptions"
                    placeholder="边距"
                    style="width: 100px"
                  />
                  <NInputNumber
                    v-model:value="data.menuAddressValue"
                    :min="0"
                    placeholder="边距值"
                    style="width: 80px"
                  />
                  <NSelect
                    v-model:value="data.menuAddressSuffix"
                    :options="menuAddressSuffixOptions"
                    placeholder="单位"
                    style="width: 80px"
                  />
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label=" ">
                <NButton type="primary" :loading="saving" @click="onSaveMenu">保存菜单样式</NButton>
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>
      </NCollapseItem>
    </NCollapse>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" @confirm="handleUserSelectorConfirm" />

    <!-- 图片预览 -->
    <NModal v-model:show="previewVisible" preset="card" title="图标预览" style="max-width: 400px">
      <NImageGroup>
        <NImage :src="data.collapseIcon" width="100%" />
      </NImageGroup>
    </NModal>
  </NCard>
</template>

<style scoped>
.style-card {
  max-width: 1000px;
}

.skin-item {
  padding: 16px;
  margin-bottom: 16px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  background: var(--n-color);
}

.mb-16px {
  margin-bottom: 16px;
}

.theme-grid {
  align-items: start;
}

.color-picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.color-label {
  font-size: 12px;
  color: var(--n-text-color-3);
  font-family: monospace;
}

.mt-16px {
  margin-top: 16px;
}
</style>

<script setup lang="ts">
/**
 * 主题配置页面 - Theme Configuration Page
 *
 * 功能：
 * 1. 主题列表展示
 * 2. 主题预览
 * 3. 主题编辑/创建
 * 4. 默认主题设置
 * 5. 颜色配置
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import { NButton, NCard, NColorPicker, NDataTable, NEmpty, NForm, NFormItem, NGi, NGrid, NIcon, NInput, NModal, NSelect, NSpace, NSpin, NTabPane, NTabs, NTag, NTooltip, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns, DataTableRowKey } from 'naive-ui';
import {
  AddOutline,
  CreateOutline,
  EyeOutline,
  StarOutline,
  TrashOutline
} from '@vicons/ionicons5';
import {
  type SysThemeOption,
  type ThemeColors,
  deleteTheme,
  fetchCurrentTheme,
  fetchPresetThemes,
  fetchThemeDetail,
  fetchThemeList,
  saveTheme,
  setDefaultTheme
} from '@/service/api/system/theme';
import { useAuthStore } from '@/store/modules/auth';


;;;;;

defineOptions({ name: 'ThemeConfiguration' });

const message = useMessage();
const dialog = useDialog();
const authStore = useAuthStore();

// 状态
const loading = ref(false);
const themeList = ref<SysThemeOption[]>([]);
const currentTheme = ref<SysThemeOption | null>(null);
const currentTab = ref('list');

// 编辑弹窗状态
const editVisible = ref(false);
const editLoading = ref(false);
const isEdit = ref(false);
const editForm = ref<SysThemeOption>({});

// 预设主题列表
const presetThemes = ref<SysThemeOption[]>([]);

// 表格列定义
// naive-ui NDataTable 不支持 #columns-* 具名插槽（仅 empty/default/loading），
// 原模板插槽不会渲染，统一改为 columns.render 输出。
function renderIconAction(options: {
  icon: unknown;
  tooltip: string;
  onClick: () => void;
  type?: 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error';
}) {
  const { icon, tooltip, onClick, type = 'primary' } = options;
  return h(
    NTooltip,
    null,
    {
      trigger: () =>
        h(
          NButton,
          { size: 'small', quaternary: true, type, onClick },
          { icon: () => h(NIcon, null, { default: () => h(icon as never) }) }
        ),
      default: () => tooltip
    }
  );
}

const columns: DataTableColumns<SysThemeOption> = [
  { title: '主题名称', key: 'name', width: 150, render: row => h('span', null, row.name) },
  { title: '主题标识', key: 'code', width: 120, render: row => h('span', null, row.code) },
  { title: '类型', key: 'themeType', width: 100, render: (row) => {
    const typeMap: Record<string, string> = {
      light: '浅色',
      dark: '深色',
      custom: '自定义'
    };
    return typeMap[row.themeType || ''] || row.themeType || '';
  } },
  {
    title: '默认',
    key: 'isDefault',
    width: 80,
    render: (row) => (row.isDefault === 1 ? '是' : '否')
  },
  {
    title: '颜色预览',
    key: 'colors',
    width: 120,
    render: row => {
      const colors = parseColors(row.colors);
      return h('div', { class: 'color-preview-row' }, [
        h('span', { class: 'color-dot', style: getColorDotStyle(colors.primaryColor) }),
        h('span', { class: 'color-dot', style: getColorDotStyle(colors.successColor) }),
        h('span', { class: 'color-dot', style: getColorDotStyle(colors.warningColor) }),
        h('span', { class: 'color-dot', style: getColorDotStyle(colors.errorColor) })
      ]);
    }
  },
  { title: '创建时间', key: 'createTime', width: 180, render: row => h('span', null, row.createTime) },
  {
    title: '操作',
    key: 'actions',
    width: 280,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 4 }, {
        default: () => [
          renderIconAction({ icon: EyeOutline, tooltip: '预览', onClick: () => handlePreview(row) }),
          row.isDefault !== 1
            ? renderIconAction({ icon: StarOutline, tooltip: '设为默认', onClick: () => handleSetDefault(row) })
            : null,
          renderIconAction({ icon: CreateOutline, tooltip: '编辑', onClick: () => handleEdit(row) }),
          row.isDefault !== 1
            ? renderIconAction({
                icon: TrashOutline,
                tooltip: '删除',
                type: 'error',
                onClick: () => handleDelete(row)
              })
            : null
        ]
      })
  }
];

function getRowKey(row: SysThemeOption): DataTableRowKey {
  return row.id ?? '';
}

function getColorDotStyle(color?: string) {
  return color ? { background: color } : {};
}

// 颜色编辑状态
const colorForm = reactive<ThemeColors>({
  primaryColor: '#18a058',
  successColor: '#18a058',
  warningColor: '#f0a020',
  errorColor: '#d03050',
  infoColor: '#2080f0',
  backgroundColor: '#ffffff',
  textColor: '#333333',
  borderColor: '#e0e0e0',
  hoverColor: '#f5f5f5',
  activeColor: '#e8f8f0'
});

// 计算属性
const presetColorPresets = computed(() => [
  '#18a058',
  '#2080f0',
  '#f0a020',
  '#d03050',
  '#722ed1',
  '#eb2f96'
]);

// 方法

/**
 * 加载主题列表
 */
async function loadThemeList() {
  loading.value = true;
  try {
    const res = await fetchThemeList();
    if (!res.error && res.data) {
      themeList.value = res.data;
    }
  } catch (error) {
    console.error('加载主题列表失败:', error);
    message.error('加载主题列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 加载当前主题
 */
async function loadCurrentTheme() {
  try {
    const userId = authStore.userInfo.user?.userId;
    const res = await fetchCurrentTheme(userId);
    if (!res.error && res.data) {
      currentTheme.value = res.data;
      // 更新颜色表单
      const colors = parseColors(res.data.colors);
      Object.assign(colorForm, colors);
    }
  } catch (error) {
    console.error('加载当前主题失败:', error);
  }
}

/**
 * 加载预设主题
 */
async function loadPresetThemes() {
  try {
    const res = await fetchPresetThemes();
    if (!res.error && res.data) {
      presetThemes.value = res.data;
    }
  } catch (error) {
    console.error('加载预设主题失败:', error);
  }
}

/**
 * 解析颜色配置JSON
 */
function parseColors(colorsJson?: string): ThemeColors {
  if (!colorsJson) return {};
  try {
    return JSON.parse(colorsJson);
  } catch {
    return {};
  }
}

/**
 * 预览主题
 */
function handlePreview(theme: SysThemeOption) {
  const colors = parseColors(theme.colors);
  Object.assign(colorForm, colors);
  currentTab.value = 'customize';
  message.info(`已预览主题: ${theme.name}`);
}

/**
 * 编辑主题
 */
function handleEdit(theme: SysThemeOption) {
  isEdit.value = true;
  editForm.value = { ...theme };
  const colors = parseColors(theme.colors);
  Object.assign(colorForm, colors);
  editVisible.value = true;
}

/**
 * 新建主题
 */
function handleCreate() {
  isEdit.value = false;
  editForm.value = {
    themeType: 'custom',
    isDefault: 0
  };
  // 重置颜色
  Object.assign(colorForm, {
    primaryColor: '#18a058',
    successColor: '#18a058',
    warningColor: '#f0a020',
    errorColor: '#d03050',
    infoColor: '#2080f0'
  });
  editVisible.value = true;
}

/**
 * 保存主题
 */
async function handleSave() {
  if (!editForm.value.name) {
    message.warning('请输入主题名称');
    return;
  }
  if (!editForm.value.code) {
    message.warning('请输入主题标识');
    return;
  }

  editLoading.value = true;
  try {
    // 序列化颜色配置
    editForm.value.colors = JSON.stringify(colorForm);
    await saveTheme(editForm.value);
    message.success('保存成功');
    editVisible.value = false;
    loadThemeList();
  } catch (error) {
    message.error('保存失败');
  } finally {
    editLoading.value = false;
  }
}

/**
 * 删除主题
 */
function handleDelete(theme: SysThemeOption) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除主题"${theme.name}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteTheme(theme.id!);
        message.success('删除成功');
        loadThemeList();
      } catch (error) {
        message.error('删除失败');
      }
    }
  });
}

/**
 * 设为默认主题
 */
async function handleSetDefault(theme: SysThemeOption) {
  try {
    await setDefaultTheme(theme.id!);
    message.success('已设为默认主题');
    loadThemeList();
  } catch (error) {
    message.error('设置失败');
  }
}

/**
 * 应用预设主题
 */
function handleApplyPreset(theme: SysThemeOption) {
  const colors = parseColors(theme.colors);
  Object.assign(colorForm, colors);
  message.success(`已应用预设主题: ${theme.name}`);
}

/**
 * 保存当前颜色配置
 */
async function handleSaveCurrentColors() {
  try {
    const userId = authStore.userInfo.user?.userId;
    if (currentTheme.value?.id) {
      // 更新现有主题
      editForm.value = {
        ...currentTheme.value,
        colors: JSON.stringify(colorForm)
      };
      await saveTheme(editForm.value);
    } else {
      // 创建新主题
      editForm.value = {
        name: '我的主题',
        code: `custom_${Date.now()}`,
        themeType: 'custom',
        isDefault: 0,
        colors: JSON.stringify(colorForm)
      };
      await saveTheme(editForm.value);
    }
    message.success('保存成功');
    loadCurrentTheme();
  } catch (error) {
    message.error('保存失败');
  }
}

/**
 * 重置颜色配置
 */
function handleResetColors() {
  Object.assign(colorForm, {
    primaryColor: '#18a058',
    successColor: '#18a058',
    warningColor: '#f0a020',
    errorColor: '#d03050',
    infoColor: '#2080f0',
    backgroundColor: '#ffffff',
    textColor: '#333333',
    borderColor: '#e0e0e0',
    hoverColor: '#f5f5f5',
    activeColor: '#e8f8f0'
  });
  message.info('已重置颜色');
}

// 生命周期
onMounted(() => {
  loadThemeList();
  loadCurrentTheme();
  loadPresetThemes();
});
</script>

<template>
  <div class="theme-configuration">
    <!-- 页面标题 -->
    <NCard>
      <div class="page-header">
        <h2>主题配置</h2>
        <NSpace>
          <NButton type="primary" @click="handleCreate">
            <template #icon>
              <NIcon aria-hidden="true"><AddOutline /></NIcon>
            </template>
            新建主题
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <!-- 主题管理 -->
    <NCard class="mt-4">
      <NTabs v-model:value="currentTab" type="line">
        <!-- 主题列表 -->
        <NTabPane name="list" tab="主题列表">
          <NSpin :show="loading">
            <NDataTable
              :columns="columns"
              :data="themeList"
              :pagination="{ pageSize: 10 }"
              :row-key="getRowKey"
              striped
            >
              <template #empty>
                <NEmpty description="暂无主题，点击新建按钮添加" />
              </template>
            </NDataTable>
          </NSpin>
        </NTabPane>

        <!-- 预设主题 -->
        <NTabPane name="presets" tab="预设主题">
          <NGrid :cols="4" :x-gap="16" :y-gap="16">
            <NGi v-for="theme in presetThemes" :key="theme.id">
              <NCard class="preset-card" hoverable @click="handleApplyPreset(theme)">
                <div class="preset-preview">
                  <div
                    class="preset-colors"
                    :style="{
                      background: `linear-gradient(135deg, ${parseColors(theme.colors).primaryColor || '#18a058'}, ${parseColors(theme.colors).infoColor || '#2080f0'})`
                    }"
                  ></div>
                </div>
                <div class="preset-info">
                  <div class="preset-name">{{ theme.name }}</div>
                  <div class="preset-type">
                    {{ theme.themeType === 'light' ? '浅色' : theme.themeType === 'dark' ? '深色' : '自定义' }}
                  </div>
                </div>
                <div class="preset-actions">
                  <NButton size="small" type="primary" block @click.stop="handleApplyPreset(theme)">
                    应用
                  </NButton>
                </div>
              </NCard>
            </NGi>
          </NGrid>
          <NEmpty v-if="presetThemes.length === 0" description="暂无预设主题" />
        </NTabPane>

        <!-- 自定义颜色 -->
        <NTabPane name="customize" tab="自定义颜色">
          <NGrid :cols="2" :x-gap="24">
            <!-- 左侧：颜色配置 -->
            <NGi>
              <NCard title="颜色配置" size="small">
                <NForm label-placement="left" label-width="100">
                  <NFormItem label="主色调">
                    <NColorPicker
                      v-model:value="colorForm.primaryColor"
                      :swatches="presetColorPresets"
                      :show-alpha="false"
                    />
                  </NFormItem>
                  <NFormItem label="成功色">
                    <NColorPicker
                      v-model:value="colorForm.successColor"
                      :swatches="presetColorPresets"
                      :show-alpha="false"
                    />
                  </NFormItem>
                  <NFormItem label="警告色">
                    <NColorPicker
                      v-model:value="colorForm.warningColor"
                      :swatches="presetColorPresets"
                      :show-alpha="false"
                    />
                  </NFormItem>
                  <NFormItem label="错误色">
                    <NColorPicker
                      v-model:value="colorForm.errorColor"
                      :swatches="presetColorPresets"
                      :show-alpha="false"
                    />
                  </NFormItem>
                  <NFormItem label="信息色">
                    <NColorPicker
                      v-model:value="colorForm.infoColor"
                      :swatches="presetColorPresets"
                      :show-alpha="false"
                    />
                  </NFormItem>
                  <NFormItem label="背景色">
                    <NColorPicker
                      v-model:value="colorForm.backgroundColor"
                      :swatches="['#ffffff', '#f5f5f5', '#1a1a1a', '#000000']"
                      :show-alpha="false"
                    />
                  </NFormItem>
                  <NFormItem label="文字色">
                    <NColorPicker
                      v-model:value="colorForm.textColor"
                      :swatches="['#333333', '#666666', '#999999', '#ffffff']"
                      :show-alpha="false"
                    />
                  </NFormItem>
                </NForm>
                <NSpace class="mt-4">
                  <NButton type="primary" @click="handleSaveCurrentColors">
                    保存配置
                  </NButton>
                  <NButton @click="handleResetColors">
                    重置
                  </NButton>
                </NSpace>
              </NCard>
            </NGi>

            <!-- 右侧：预览 -->
            <NGi>
              <NCard title="效果预览" size="small">
                <div class="preview-section">
                  <div class="preview-header" :style="{ background: colorForm.primaryColor }">
                    标题栏
                  </div>
                  <div class="preview-body" :style="{ background: colorForm.backgroundColor }">
                    <NButton type="primary" class="preview-btn">
                      主按钮
                    </NButton>
                    <NButton type="success" class="preview-btn">
                      成功
                    </NButton>
                    <NButton type="warning" class="preview-btn">
                      警告
                    </NButton>
                    <NButton type="error" class="preview-btn">
                      错误
                    </NButton>
                    <NButton type="info" class="preview-btn">
                      信息
                    </NButton>
                  </div>
                  <div class="preview-message">
                    <NTag :color="{ color: colorForm.infoColor, textColor: '#fff' }">
                      信息提示
                    </NTag>
                    <NTag :color="{ color: colorForm.successColor, textColor: '#fff' }">
                      成功提示
                    </NTag>
                    <NTag :color="{ color: colorForm.warningColor, textColor: '#fff' }">
                      警告提示
                    </NTag>
                    <NTag :color="{ color: colorForm.errorColor, textColor: '#fff' }">
                      错误提示
                    </NTag>
                  </div>
                </div>
              </NCard>
            </NGi>
          </NGrid>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- 编辑弹窗 -->
    <NModal
      v-model:show="editVisible"
      preset="card"
      :title="isEdit ? '编辑主题' : '新建主题'"
      style="width: 600px"
    >
      <NForm label-placement="left" label-width="100">
        <NFormItem label="主题名称" required>
          <NInput v-model:value="editForm.name" placeholder="请输入主题名称" />
        </NFormItem>
        <NFormItem label="主题标识" required>
          <NInput v-model:value="editForm.code" placeholder="请输入主题标识（英文）" />
        </NFormItem>
        <NFormItem label="主题类型">
          <NSelect
            v-model:value="editForm.themeType"
            :options="[
              { label: '浅色', value: 'light' },
              { label: '深色', value: 'dark' },
              { label: '自定义', value: 'custom' }
            ]"
            placeholder="选择主题类型"
          />
        </NFormItem>
        <NFormItem label="备注">
          <NInput
            v-model:value="editForm.remark"
            type="textarea"
            placeholder="请输入备注"
            :rows="3"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="editVisible = false">取消</NButton>
          <NButton type="primary" :loading="editLoading" @click="handleSave">
            保存
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.theme-configuration {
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

.color-preview-row {
  display: flex;
  gap: 4px;
}

.color-dot {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1px solid var(--n-border-color);
}

.preset-card {
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.preset-preview {
  margin-bottom: 12px;
}

.preset-colors {
  height: 80px;
  border-radius: 8px;
}

.preset-info {
  margin-bottom: 12px;
}

.preset-name {
  font-weight: 600;
  margin-bottom: 4px;
}

.preset-type {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.preview-section {
  border-radius: 8px;
  overflow: hidden;
}

.preview-header {
  padding: 16px;
  color: white;
  font-weight: 600;
}

.preview-body {
  padding: 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.preview-btn {
  margin: 4px;
}

.preview-message {
  padding: 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>

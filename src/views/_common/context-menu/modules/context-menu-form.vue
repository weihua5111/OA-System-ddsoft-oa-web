<script setup lang="ts">
/**
 * 右键菜单配置 - 新建/编辑表单（弹窗）
 *
 * 说明：由悬浮组件(float-widget-form)复制而来，作为独立模块开发，
 *       后续在此基础上做右键菜单的个性化功能，不影响原悬浮组件。
 *
 * 字段：
 *  - 启动右键菜单（NSwitch）
 *  - 可移动（NSwitch）
 *  - 可隐藏（NSwitch）
 *  - 位置（NRadioGroup：左中/右中/下中）
 *  - 生效页面（NSelect：全部页面/指定页面）
 *      指定页面：可多行 URL 输入（+），或选择菜单套 + 多选节点
 *  - 右键内容来源（NSelect：来自菜单/自定义）
 *      自定义：多行（图标上传 + 文案 + 访问 URL），可 +
 *      来自菜单：选择菜单套 + MenuSelectorModal 选多个节点
 */
import { computed, ref, watch } from 'vue';
import { NButton, NIcon, NInput, NModal, NSelect, NSwitch, NUpload, NUploadDragger, useMessage } from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import MenuSelectorModal from '@/components/MenuSelectorModal.vue';
import {
  type ContextMenuConfig,
  type ContextMenuCustomSource,
  type ContextMenuDataSource,
  type ContextMenuDataSourceType,
  type ContextMenuItem,
  type ContextMenuMenuSource,
  type ContextMenuMenuTier,
  type ContextMenuScopeMode,
  DATA_SOURCE_TYPE_OPTIONS,
  DEFAULT_MENU_ICONS,
  type DefaultMenuItem,
  SCOPE_MODE_OPTIONS,
  cloneConfig,
  createDefaultMenuItems,
  createEmptyContextMenuConfig,
  ensureDefaultMenu
} from './context-menu-types';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
interface Props {
  visible: boolean;
  /** 传入 null 表示"新建"，否则为编辑 */
  config: ContextMenuConfig | null;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void;
  (e: 'submit', config: ContextMenuConfig): void;
}>();

const message = useMessage();

/** 表单数据 - 始终维护一份本地草稿 */
const formData = ref<ContextMenuConfig>(createEmptyContextMenuConfig());

/** 默认菜单套（保存数据时同步到 pageScope.menuTier，与 /menu-admin/home 一致） */
const selectedMenuTier = ref<ContextMenuMenuTier>('admin');

/** 控制菜单节点选择弹窗 */
const menuSelectorVisible = ref(false);
/** 控制生效页面节点选择弹窗 */
const pageMenuSelectorVisible = ref(false);

/** 指定页面的输入方式：URL 或 菜单（UI 切换，数据互不覆盖） */
const pageInputMode = ref<'url' | 'menu'>('url');
/** 指定页面输入方式下拉选项 */
const pageInputModeOptions: SelectOption[] = [
  { label: 'URL', value: 'url' },
  { label: '菜单', value: 'menu' }
];

/** 已选的菜单节点（用于"生效页面 - 来自菜单"模式） */
const selectedPageMenuNodes = ref<any[]>([]);
/** 已选的内容菜单节点（用于"右键内容 - 来自菜单"模式） */
const selectedContentMenuNodes = ref<any[]>([]);

/** 名称占位（取自内容项首项 text 或 URL） */
watch(
  () => formData.value,
  newVal => {
    if (!newVal.name) {
      if (newVal.dataSource.type === 'custom' && newVal.dataSource.items.length > 0) {
        const first = newVal.dataSource.items[0];
        newVal.name = first.text || first.url || '未命名';
      } else if (newVal.dataSource.type === 'menu') {
        newVal.name = '菜单右键组';
      }
    }
  },
  { deep: true }
);

/** 同步外部数据 → 表单草稿 */
watch(
  () => props.visible,
  newVal => {
    if (newVal) {
      if (props.config) {
        formData.value = ensureDefaultMenu(cloneConfig(props.config));
      } else {
        formData.value = createEmptyContextMenuConfig();
      }
      // 默认给指定页面预留一行（仅当 mode 为 specified 时显示）
      if (formData.value.pageScope.mode === 'specified' && formData.value.pageScope.urls.length === 0) {
        formData.value.pageScope.urls.push('');
      }
      selectedMenuTier.value = formData.value.pageScope.menuTier || 'admin';
      selectedPageMenuNodes.value = [];
      selectedContentMenuNodes.value = [];
      // 根据已有数据判断默认输入方式：有菜单节点则用 menu，否则用 url
      pageInputMode.value = formData.value.pageScope.menuNodeIds.length > 0 ? 'menu' : 'url';
    }
  }
);

/* ========================================================================
 * 默认菜单项图标上传
 * ====================================================================== */
/** 上传默认菜单项图标 */
function handleDefaultIconUpload(item: DefaultMenuItem, options: UploadCustomRequestOptions) {
  const { file, onFinish, onError } = options;
  const raw = file.file ?? null;
  if (!raw) {
    onError();
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    item.icon = reader.result as string;
    onFinish();
    message.success('图标上传成功');
  };
  reader.onerror = () => {
    onError();
    message.error('图标上传失败');
  };
  reader.readAsDataURL(raw);
}

/** 移除默认菜单项的自定义图标（恢复默认） */
function removeDefaultIcon(item: DefaultMenuItem) {
  item.icon = '';
}

/** 重置默认菜单项为初始值 */
function resetDefaultMenuItems() {
  formData.value.defaultMenu.items = createDefaultMenuItems();
  message.success('已重置为默认值');
}

/* ========================================================================
 * 生效页面相关
 * ====================================================================== */
const scopeModeOptions = SCOPE_MODE_OPTIONS;

/** 添加一条 URL */
function addPageUrl() {
  formData.value.pageScope.urls.push('');
}
/** 删除一条 URL */
function removePageUrl(idx: number) {
  formData.value.pageScope.urls.splice(idx, 1);
}

/** 打开生效页面菜单选择器 */
function openPageMenuSelector() {
  pageMenuSelectorVisible.value = true;
}

/** 菜单选择确认 */
function onPageMenuConfirm(menus: any[]) {
  selectedPageMenuNodes.value = menus;
  formData.value.pageScope.menuNodeIds = menus.map((m: any) => m.id);
  pageMenuSelectorVisible.value = false;
}

/** 移除已选的菜单节点 */
function removePageMenuNode(id: string | number) {
  selectedPageMenuNodes.value = selectedPageMenuNodes.value.filter(n => n.id !== id);
  formData.value.pageScope.menuNodeIds = formData.value.pageScope.menuNodeIds.filter((n: any) => n !== id);
}

/* ========================================================================
 * 右键内容来源相关
 * ====================================================================== */
const dataSourceTypeOptions = DATA_SOURCE_TYPE_OPTIONS;

/** 切换来源类型 */
function onDataSourceTypeChange(val: ContextMenuDataSourceType) {
  if (val === 'menu') {
    const src: ContextMenuMenuSource = {
      type: 'menu',
      menuTier: selectedMenuTier.value,
      menuNodeIds: []
    };
    formData.value.dataSource = src;
  } else {
    const src: ContextMenuCustomSource = {
      type: 'custom',
      items: []
    };
    formData.value.dataSource = src;
  }
}

/** 切换生效页面模式 */
function onScopeModeChange(mode: ContextMenuScopeMode) {
  formData.value.pageScope.mode = mode;
  if (mode === 'specified' && formData.value.pageScope.urls.length === 0) {
    formData.value.pageScope.urls.push('');
  }
}

/** 添加一条自定义项 */
function addCustomItem() {
  if (formData.value.dataSource.type !== 'custom') return;
  const newItem: ContextMenuItem = {
    id: `item_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
    icon: '',
    text: '',
    url: '',
    sourceType: 'custom'
  };
  formData.value.dataSource.items.push(newItem);
}

/** 删除一条自定义项 */
function removeCustomItem(idx: number) {
  if (formData.value.dataSource.type !== 'custom') return;
  formData.value.dataSource.items.splice(idx, 1);
}

/** 上传图标（自定义项） */
function handleIconUpload(item: ContextMenuItem, options: UploadCustomRequestOptions) {
  const { file, onFinish, onError } = options;
  const raw = file.file ?? null;
  if (!raw) {
    onError();
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = reader.result as string;
    item.icon = dataUrl;
    onFinish();
    message.success('图标上传成功');
  };
  reader.onerror = () => {
    onError();
    message.error('图标上传失败');
  };
  reader.readAsDataURL(raw);
}

/** 移除已传图标 */
function removeIcon(item: ContextMenuItem) {
  item.icon = '';
}

/** 打开菜单选择器（右键内容-来自菜单） */
function openContentMenuSelector() {
  menuSelectorVisible.value = true;
}

/** 菜单选择确认（来自菜单） */
function onContentMenuConfirm(menus: any[]) {
  selectedContentMenuNodes.value = menus;
  if (formData.value.dataSource.type === 'menu') {
    formData.value.dataSource.menuNodeIds = menus.map((m: any) => m.id);
  }
  menuSelectorVisible.value = false;
}

/** 移除已选菜单节点 */
function removeContentMenuNode(id: string | number) {
  selectedContentMenuNodes.value = selectedContentMenuNodes.value.filter(n => n.id !== id);
  if (formData.value.dataSource.type === 'menu') {
    formData.value.dataSource.menuNodeIds = formData.value.dataSource.menuNodeIds.filter((n: any) => n !== id);
  }
}

/* ========================================================================
 * 校验与提交
 * ====================================================================== */
/** 校验表单 */
function validate(): string | null {
  if (!formData.value.name || formData.value.name.trim() === '') {
    return '请填写名称（或先填写任一项）';
  }
  if (formData.value.pageScope.mode === 'specified') {
    const hasUrl = formData.value.pageScope.urls.some(u => u && u.trim());
    const hasMenu = formData.value.pageScope.menuNodeIds.length > 0;
    if (!hasUrl && !hasMenu) {
      return '指定页面模式下，请至少输入一个生效页面或选择一个菜单节点';
    }
  }
  const ds = formData.value.dataSource;
  if (ds.type === 'custom') {
    if (ds.items.length === 0) {
      return '自定义模式下，请至少添加一项右键内容';
    }
    for (let i = 0; i < ds.items.length; i++) {
      const it = ds.items[i];
      if (!it.text || !it.text.trim()) {
        return `第 ${i + 1} 个自定义项请填写文案`;
      }
      if (!it.url || !it.url.trim()) {
        return `第 ${i + 1} 个自定义项请填写访问 URL`;
      }
    }
  } else if (ds.type === 'menu') {
    if (!ds.menuTier || !ds.menuTier.trim()) {
      return '来自菜单模式下，请选择菜单套';
    }
    if (ds.menuNodeIds.length === 0) {
      return '来自菜单模式下，请至少选择一个菜单节点';
    }
  }
  return null;
}

/** 取消 */
function handleCancel() {
  emit('update:visible', false);
}

/** 关闭弹窗 */
function handleShowChange(val: boolean) {
  emit('update:visible', val);
}

/** 切换生效页面 - 菜单选择弹窗显隐 */
function onPageSelectorShowChange(val: boolean) {
  pageMenuSelectorVisible.value = val;
}

/** 切换内容 - 菜单选择弹窗显隐 */
function onContentSelectorShowChange(val: boolean) {
  menuSelectorVisible.value = val;
}

/** 提交 */
function handleSubmit() {
  const err = validate();
  if (err) {
    message.warning(err);
    return;
  }
  // 同步 pageScope 的 menuTier
  formData.value.pageScope.menuTier = selectedMenuTier.value;
  const cfg = cloneConfig(formData.value);
  emit('submit', cfg);
  emit('update:visible', false);
  message.success(formData.value.id ? '已保存修改' : '已新建配置');
}

/** modal 标题 */
const modalTitle = computed(() => {
  return props.config ? '编辑右键菜单' : '新建右键菜单';
});

// 判断数据源类型，供模板使用
const isCustomSource = computed(() => formData.value.dataSource.type === 'custom');
const isMenuSource = computed(() => formData.value.dataSource.type === 'menu');
const isScopeAll = computed(() => formData.value.pageScope.mode === 'all');
const isScopeSpecified = computed(() => formData.value.pageScope.mode === 'specified');
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="modalTitle"
    :style="{ width: '1080px' }"
    :bordered="false"
    :segmented="{ content: 'soft', footer: 'soft' }"
    @update:show="handleShowChange"
  >
    <div class="form-body">
      <!-- 1. 基础配置：启动默认菜单 + 可移动 -->
      <section class="form-block">
        <h4 class="block-title">基础配置</h4>
        <div class="row basic-config-row">
          <div class="field">
            <label class="lbl">启动默认菜单</label>
            <NSwitch v-model:value="formData.enabled" />
            <FormTip content="开启后在生效页面右键时显示配置的菜单" />
          </div>
          <div class="field">
            <label class="lbl">开启默认功能项</label>
            <NSwitch v-model:value="formData.movable" />
            <FormTip content="开启后下方显示默认功能项列表，可逐项启用/编辑" />
          </div>
        </div>

        <!-- 开启默认功能项时：展示默认功能项列表（一行三个，紧凑布局） -->
        <div v-if="formData.movable" class="default-menu-list">
          <div class="default-menu-header">
            <span class="default-menu-title">默认功能项</span>
            <NButton text type="primary" size="small" @click="resetDefaultMenuItems">重置默认</NButton>
          </div>
          <div class="default-menu-grid">
            <div v-for="item in formData.defaultMenu.items" :key="item.key" class="default-menu-cell">
              <!-- 启用开关 -->
              <NSwitch v-model:value="item.enabled" size="small" />
              <!-- 上传图标 -->
              <div class="default-icon-uploader">
                <div v-if="item.icon" class="default-icon-preview">
                  <img :src="item.icon" alt="icon" />
                  <span
                    class="remove-icon"
                    role="button"
                    tabindex="0"
                    @click="removeDefaultIcon(item)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    ×
                  </span>
                </div>
                <NUpload
                  v-else
                  :show-file-list="false"
                  :custom-request="options => handleDefaultIconUpload(item, options)"
                  accept="image/*"
                >
                  <NUploadDragger class="upload-trigger default-upload-trigger">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      class="default-svg-icon"
                      v-html="sanitizeRichTextHtml(DEFAULT_MENU_ICONS[item.key])"
                    ></svg>
                  </NUploadDragger>
                </NUpload>
              </div>
              <!-- 菜单名称（可修改） -->
              <NInput v-model:value="item.label" size="small" placeholder="名称" style="width: 100%" />
            </div>
          </div>
        </div>
      </section>

      <!-- 2. 生效页面 -->
      <section class="form-block">
        <h4 class="block-title">生效页面</h4>
        <div class="row align-start">
          <label class="lbl valign">生效页面</label>
          <NSelect
            :value="formData.pageScope.mode"
            :options="scopeModeOptions"
            style="width: 220px"
            @update:value="onScopeModeChange"
          />
        </div>
        <div v-if="isScopeSpecified" class="sub-block">
          <div class="sub-block-content">
            <!-- 输入方式切换：URL / 菜单 -->
            <div class="page-url-row">
              <NSelect v-model:value="pageInputMode" :options="pageInputModeOptions" style="width: 180px" />
            </div>

            <!-- URL 模式：多行 URL 输入 -->
            <template v-if="pageInputMode === 'url'">
              <div class="page-url-row" style="margin-top: 8px">
                <NInput
                  v-model:value="formData.pageScope.urls[0]"
                  placeholder="请输入生效页面（URL）"
                  style="width: 460px"
                />
                <NButton text type="primary" @click="addPageUrl">+</NButton>
              </div>
              <div
                v-for="(u, idx) in formData.pageScope.urls.slice(1)"
                :key="`url_${idx}`"
                class="page-url-row"
                style="margin-top: 8px"
              >
                <NInput
                  v-model:value="formData.pageScope.urls[idx + 1]"
                  placeholder="请输入生效页面（URL）"
                  style="width: 460px"
                />
                <NButton text type="error" @click="removePageUrl(idx + 1)">-</NButton>
              </div>
            </template>

            <!-- 菜单模式：直接选择节点菜单项（弹框内按菜单套分组展示全部菜单） -->
            <template v-else>
              <div class="page-url-row" style="margin-top: 8px">
                <NButton type="primary" ghost @click="openPageMenuSelector">选择节点菜单项</NButton>
              </div>
              <div v-if="selectedPageMenuNodes.length > 0" class="selected-tags">
                <span
                  v-for="m in selectedPageMenuNodes"
                  :key="m.id"
                  class="sel-tag"
                  role="button"
                  tabindex="0"
                  @click="removePageMenuNode(m.id)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  >
                  {{ m.name }}
                  <span class="close-icon">×</span>
                </span>
              </div>
            </template>
          </div>
        </div>
      </section>

      <!-- 3. 右键内容来源（h4 + 来源类型 select + 添加按钮同一行） -->
      <section class="form-block">
        <h4 class="block-title">右键内容来源</h4>
        <NSelect
          :value="formData.dataSource.type"
          :options="dataSourceTypeOptions"
          style="width: 160px"
          @update:value="onDataSourceTypeChange"
        />
        <NButton v-if="isCustomSource" type="primary" ghost @click="addCustomItem">+ 添加一项</NButton>

        <!-- 来自菜单 -->
        <div v-if="isMenuSource" class="sub-block" style="margin-top: 12px">
          <div class="sub-block-content">
            <div class="page-url-row">
              <NButton type="primary" ghost @click="openContentMenuSelector">选择节点菜单项</NButton>
            </div>
            <div v-if="selectedContentMenuNodes.length > 0" class="selected-tags" style="margin-top: 8px">
              <span
                v-for="m in selectedContentMenuNodes"
                :key="m.id"
                class="sel-tag"
                role="button"
                tabindex="0"
                @click="removeContentMenuNode(m.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                >
                {{ m.name }}
                <span class="close-icon">×</span>
              </span>
            </div>
          </div>
        </div>

        <!-- 自定义 -->
        <div v-if="isCustomSource" class="sub-block" style="margin-top: 12px">
          <div
            v-for="(item, idx) in (formData.dataSource as ContextMenuCustomSource).items"
            :key="item.id"
            class="custom-row"
          >
            <div class="icon-uploader">
              <div v-if="item.icon" class="icon-preview">
                <img :src="item.icon" alt="icon" />
                <span
                  class="remove-icon"
                  role="button"
                  tabindex="0"
                  @click="removeIcon(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  ×
                </span>
              </div>
              <NUpload
                v-else
                :show-file-list="false"
                :custom-request="options => handleIconUpload(item, options)"
                accept="image/*"
              >
                <NUploadDragger class="upload-trigger">
                  <NIcon size="20" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="currentColor">
                      <path
                        d="M12 2a1 1 0 0 1 .7.29l4 4a1 1 0 1 1-1.4 1.42L13 5.4V14a1 1 0 1 1-2 0V5.4L8.7 7.71A1 1 0 0 1 7.3 6.29l4-4A1 1 0 0 1 12 2z"
                      />
                      <path
                        d="M4 14a1 1 0 0 1 1 1v5h14v-5a1 1 0 1 1 2 0v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z"
                      />
                    </svg>
                  </NIcon>
                  <span class="upload-label">上传图标</span>
                </NUploadDragger>
              </NUpload>
            </div>
            <NInput v-model:value="item.text" placeholder="文案" style="width: 220px" />
            <NInput v-model:value="item.url" placeholder="访问 URL" style="width: 240px" />
            <NButton text type="error" @click="removeCustomItem(idx)">×</NButton>
          </div>
          <div v-if="(formData.dataSource as ContextMenuCustomSource).items.length === 0" class="empty-tip">
            暂无自定义项，点击上方 + 添加一项
          </div>
        </div>
      </section>
    </div>

    <template #footer>
      <div class="modal-footer">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleSubmit">保存</NButton>
      </div>
    </template>

    <!-- 菜单选择器-生效页面（z-index 3050 确保浮于当前弹框之上） -->
    <MenuSelectorModal
      v-if="pageMenuSelectorVisible"
      :visible="pageMenuSelectorVisible"
      :model-value="selectedPageMenuNodes"
      :z-index="3050"
      @update:visible="onPageSelectorShowChange"
      @confirm="onPageMenuConfirm"
    />
    <!-- 菜单选择器-右键内容来源（z-index 3050 确保浮于当前弹框之上） -->
    <MenuSelectorModal
      v-if="menuSelectorVisible"
      :visible="menuSelectorVisible"
      :model-value="selectedContentMenuNodes"
      :z-index="3050"
      @update:visible="onContentSelectorShowChange"
      @confirm="onContentMenuConfirm"
    />
  </NModal>
</template>

<style scoped>
.form-body {
  display: flex;
  flex-direction: column;
  gap: 18px;
  max-height: 70vh;
  overflow-y: auto;
  padding: 4px 8px;
}
.form-block {
  border: 1px solid #eef0f3;
  border-radius: 8px;
  padding: 14px 16px;
  background: #fafbfc;
  /* flex 布局：h4 标题与内容行同一行，sub-block 占满下一行 */
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 12px;
}
.block-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  flex-shrink: 0;
}
.row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  flex-wrap: wrap;
  /* 在 form-block flex 容器中，row 不再独占一行 */
  flex-shrink: 1;
}
.row:last-child {
  margin-bottom: 0;
}
.row.align-start {
  align-items: flex-start;
}
.lbl {
  font-size: 13px;
  color: var(--text-1);
  width: 84px;
  flex-shrink: 0;
}
.lbl.valign {
  padding-top: 6px;
}
.field {
  display: flex;
  align-items: center;
  gap: 8px;
}
/* 基础配置：单行展示，不换行 */
.basic-config-row {
  flex-wrap: nowrap;
}
.basic-config-row .field {
  flex-shrink: 0;
}
/* 基础配置：label 宽度自适应，贴近 switch */
.basic-config-row .lbl {
  width: auto;
}

/* ── 默认功能项列表（一行三个，紧凑布局） ── */
.default-menu-list {
  flex-basis: 100%;
  margin-top: 10px;
  padding: 8px 10px;
  background: rgb(var(--container-bg-color));
  border: 1px dashed #e5e5ea;
  border-radius: 6px;
}
.default-menu-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.default-menu-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
/* 一行三个网格 */
.default-menu-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px 8px;
}
/* 单个功能项：开关 + 图标 + 名称 紧凑排列 */
.default-menu-cell {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 4px;
  background: var(--fill-2);
  border-radius: 4px;
  min-width: 0;
}
.default-icon-uploader {
  position: relative;
  flex-shrink: 0;
}
.default-icon-preview {
  position: relative;
  width: 20px;
  height: 20px;
  border: 1px solid #e5e5ea;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: rgb(var(--container-bg-color));
}
.default-icon-preview img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.default-upload-trigger {
  width: 14px;
  height: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  color: #86868b;
  padding: 0;
  overflow: visible;
}
.default-svg-icon {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}
.sub-block {
  background: rgb(var(--container-bg-color));
  border: 1px dashed #e5e5ea;
  border-radius: 6px;
  padding: 10px 12px;
  margin-top: 10px;
  /* sub-block 占满整行，换行显示 */
  flex-basis: 100%;
}
.sub-block-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.page-url-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.custom-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  background: rgb(var(--container-bg-color));
  padding: 6px 8px;
  border-radius: 6px;
}
.empty-tip {
  color: #86868b;
  font-size: 12px;
  text-align: center;
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border: 1px dashed #e5e5ea;
  border-radius: 6px;
}
.icon-uploader {
  position: relative;
  width: 90px;
}
.icon-preview {
  position: relative;
  width: 56px;
  height: 56px;
  border: 1px solid #e5e5ea;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: rgb(var(--container-bg-color));
}
.icon-preview img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.remove-icon {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ff4d4f;
  color: #fff;
  font-size: 12px;
  line-height: 18px;
  text-align: center;
  cursor: pointer;
  box-shadow: 0 0 0 2px #fff;
}
.upload-trigger {
  width: 90px;
  height: 56px;
  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border-radius: 8px;
  color: #86868b;
}
.upload-label {
  font-size: 12px;
  white-space: nowrap;
}
.selected-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.sel-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgb(var(--primary-color) / 0.06);
  color: #0066ff;
  font-size: 12px;
  cursor: pointer;
}
.sel-tag:hover .close-icon {
  opacity: 1;
}
.close-icon {
  font-size: 14px;
  opacity: 0.6;
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

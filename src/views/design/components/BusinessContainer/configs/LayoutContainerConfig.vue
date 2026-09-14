<script lang="ts" setup>
/**
 * 20260914-chenweihua-布局容器设置
 * 菜单套件列表与 /menu-admin/home 同源（fetchGetMenuTypeList + idStr）
 */
import { onMounted, reactive, ref, watch } from 'vue';
import { fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import {
  type LayoutContainerConfig,
  defaultLayoutContainerConfig,
  defaultLayoutNavMenuConfig
} from '@/views/design/types/businessContainer';
import LayoutRegionBgConfig from './LayoutRegionBgConfig.vue';

const props = defineProps<{
  modelValue: LayoutContainerConfig;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: LayoutContainerConfig): void;
}>();

/** 20260914-chenweihua-深合并布局配置（含区域背景），兼容旧数据缺字段 */
function mergeLocal(val?: Partial<LayoutContainerConfig> | null): LayoutContainerConfig {
  const src = val || {};
  const d = defaultLayoutContainerConfig;
  return {
    ...d,
    ...src,
    navMenu: { ...d.navMenu, ...(src.navMenu || {}) },
    headerBackground: { ...d.headerBackground, ...(src.headerBackground || {}) },
    asideBackground: { ...d.asideBackground, ...(src.asideBackground || {}) },
    mainBackground: { ...d.mainBackground, ...(src.mainBackground || {}) },
    footerBackground: { ...d.footerBackground, ...(src.footerBackground || {}) }
  };
}

const local = reactive<LayoutContainerConfig>(mergeLocal(props.modelValue));

const menuTypeList = ref<{ id: string; name: string }[]>([]);
const menuLoading = ref(false);
const navDialogVisible = ref(false);

const emitUpdate = () => {
  emit('update:modelValue', mergeLocal(local));
};

const onMenuChange = (id: string) => {
  const hit = menuTypeList.value.find(m => m.id === id);
  local.menuName = hit?.name || '';
  emitUpdate();
};

/** 切换顶/侧时同步 NavMenu mode，并保证对应槽位可见 */
const onMenuLayoutChange = () => {
  if (local.menuLayout === 'top') {
    local.navMenu.mode = 'horizontal';
    local.showHeader = true;
    local.navMenu.collapse = false;
  } else {
    local.navMenu.mode = 'vertical';
    local.showAside = true;
  }
  emitUpdate();
};

const resetNavMenu = () => {
  Object.assign(local.navMenu, {
    ...defaultLayoutNavMenuConfig,
    mode: local.menuLayout === 'left' ? 'vertical' : 'horizontal'
  });
  emitUpdate();
};

const loadMenuTypeList = async () => {
  menuLoading.value = true;
  try {
    // 与 menu-admin/home 同一接口；优先 idStr 避免大数精度丢失
    const res: any = await fetchGetMenuTypeList();
    const list = res?.data || [];
    menuTypeList.value = (Array.isArray(list) ? list : [])
      .map((item: any) => ({
        id: String(item.idStr || item.id || ''),
        name: item.name || ''
      }))
      .filter((m: { id: string }) => m.id);
  } catch (err) {
    console.error('布局容器加载菜单列表失败', err);
  } finally {
    menuLoading.value = false;
  }
};

watch(
  () => props.modelValue,
  val => {
    if (!val) return;
    Object.assign(local, mergeLocal(val));
  },
  { deep: true }
);

onMounted(() => {
  loadMenuTypeList();
});
</script>

<template>
  <div class="layout-container-config">
    <div class="config-section">
      <div class="section-title">菜单来源</div>
      <div class="config-row">
        <span class="label">绑定菜单</span>
        <ElSelect
          v-model="local.menuId"
          filterable
          clearable
          placeholder="选择菜单（同菜单管理）"
          :loading="menuLoading"
          class="flex-1"
          @change="onMenuChange"
        >
          <ElOption v-for="m in menuTypeList" :key="m.id" :label="m.name" :value="m.id" />
        </ElSelect>
      </div>
      <div class="config-row">
        <span class="label">菜单位置</span>
        <ElRadioGroup v-model="local.menuLayout" @change="onMenuLayoutChange">
          <ElRadio value="top">顶部（header）</ElRadio>
          <ElRadio value="left">侧边（aside）</ElRadio>
        </ElRadioGroup>
      </div>
      <div class="config-row">
        <span class="label">NavMenu</span>
        <ElButton type="primary" size="small" @click="navDialogVisible = true">菜单设置</ElButton>
        <span class="hint">按 Element 导航菜单属性配置顶栏/侧栏</span>
      </div>
    </div>

    <div class="config-section">
      <div class="section-title">主区打开方式</div>
      <div class="config-row">
        <ElRadioGroup v-model="local.mainOpenMode" @change="emitUpdate">
          <ElRadio value="auto">自动（外链 iframe / 否则设计页）</ElRadio>
          <ElRadio value="iframe">一律 iframe</ElRadio>
          <ElRadio value="designPage">一律设计页预览</ElRadio>
        </ElRadioGroup>
      </div>
      <p class="help-tip">绑定菜单后，main 默认打开第一项；点击菜单可切换。</p>
    </div>

    <div class="config-section">
      <div class="section-title">区域背景设置</div>
      <p class="help-tip">对齐主题配置「通用背景设置」：无背景 / 纯色 / 渐变 / 背景图，可分别配置各区域。</p>
      <div class="bg-block">
        <div class="bg-block-title">Header（顶栏）</div>
        <LayoutRegionBgConfig
          :model-value="local.headerBackground"
          @update:model-value="
            v => {
              local.headerBackground = v;
              emitUpdate();
            }
          "
        />
      </div>
      <div class="bg-block">
        <div class="bg-block-title">Aside（侧栏）</div>
        <LayoutRegionBgConfig
          :model-value="local.asideBackground"
          @update:model-value="
            v => {
              local.asideBackground = v;
              emitUpdate();
            }
          "
        />
      </div>
      <div class="bg-block">
        <div class="bg-block-title">Main（主区）</div>
        <LayoutRegionBgConfig
          :model-value="local.mainBackground"
          @update:model-value="
            v => {
              local.mainBackground = v;
              emitUpdate();
            }
          "
        />
      </div>
      <div class="bg-block">
        <div class="bg-block-title">Footer（底栏）</div>
        <LayoutRegionBgConfig
          :model-value="local.footerBackground"
          @update:model-value="
            v => {
              local.footerBackground = v;
              emitUpdate();
            }
          "
        />
      </div>
    </div>

    <div class="config-section">
      <div class="section-title">底栏（footer）</div>
      <div class="config-row">
        <span class="label">显示底栏</span>
        <ElSwitch v-model="local.showFooter" @change="emitUpdate" />
      </div>
      <div v-if="local.showFooter" class="config-row">
        <span class="label">版本文字</span>
        <ElInput v-model="local.footerText" placeholder="版权 / 版本说明" @change="emitUpdate" />
      </div>
      <div v-if="local.showFooter" class="config-row">
        <span class="label">链接 URL</span>
        <ElInput v-model="local.footerUrl" placeholder="点击新窗口打开" @change="emitUpdate" />
      </div>
    </div>

    <div class="config-section">
      <div class="section-title">其他属性（Container）</div>
      <div class="config-row">
        <span class="label">direction</span>
        <ElRadioGroup v-model="local.direction" @change="emitUpdate">
          <ElRadio value="vertical">vertical</ElRadio>
          <ElRadio value="horizontal">horizontal</ElRadio>
        </ElRadioGroup>
      </div>
      <div class="config-row">
        <span class="label">显示 header</span>
        <ElSwitch v-model="local.showHeader" @change="emitUpdate" />
      </div>
      <div class="config-row">
        <span class="label">header height</span>
        <ElInput v-model="local.headerHeight" placeholder="60px" @change="emitUpdate" />
      </div>
      <div class="config-row">
        <span class="label">显示 aside</span>
        <ElSwitch v-model="local.showAside" @change="emitUpdate" />
      </div>
      <div class="config-row">
        <span class="label">aside width</span>
        <ElInput v-model="local.asideWidth" placeholder="200px" @change="emitUpdate" />
      </div>
      <div class="config-row">
        <span class="label">footer height</span>
        <ElInput v-model="local.footerHeight" placeholder="60px" @change="emitUpdate" />
      </div>
    </div>

    <!-- 20260914-chenweihua-NavMenu 菜单设置弹窗（对齐 Element Menu Attributes） -->
    <ElDialog v-model="navDialogVisible" title="菜单设置（NavMenu）" width="560px" append-to-body destroy-on-close>
      <p class="dialog-tip">
        官方说明：
        <a href="https://element.eleme.cn/#/zh-CN/component/menu" target="_blank" rel="noopener noreferrer">
          Element NavMenu 导航菜单
        </a>
      </p>
      <div class="config-row">
        <span class="label">mode</span>
        <ElRadioGroup v-model="local.navMenu.mode" @change="emitUpdate">
          <ElRadio value="horizontal">horizontal</ElRadio>
          <ElRadio value="vertical">vertical</ElRadio>
        </ElRadioGroup>
      </div>
      <div class="config-row">
        <span class="label">collapse</span>
        <ElSwitch v-model="local.navMenu.collapse" :disabled="local.navMenu.mode !== 'vertical'" @change="emitUpdate" />
        <span class="hint">仅 vertical 有效</span>
      </div>
      <div class="config-row">
        <span class="label">background-color</span>
        <ElColorPicker v-model="local.navMenu.backgroundColor" @change="emitUpdate" />
        <ElInput v-model="local.navMenu.backgroundColor" class="color-text" @change="emitUpdate" />
      </div>
      <div class="config-row">
        <span class="label">text-color</span>
        <ElColorPicker v-model="local.navMenu.textColor" @change="emitUpdate" />
        <ElInput v-model="local.navMenu.textColor" class="color-text" @change="emitUpdate" />
      </div>
      <div class="config-row">
        <span class="label">active-text-color</span>
        <ElColorPicker v-model="local.navMenu.activeTextColor" @change="emitUpdate" />
        <ElInput v-model="local.navMenu.activeTextColor" class="color-text" @change="emitUpdate" />
      </div>
      <div class="config-row">
        <span class="label">unique-opened</span>
        <ElSwitch v-model="local.navMenu.uniqueOpened" @change="emitUpdate" />
      </div>
      <div class="config-row">
        <span class="label">menu-trigger</span>
        <ElRadioGroup v-model="local.navMenu.menuTrigger" @change="emitUpdate">
          <ElRadio value="hover">hover</ElRadio>
          <ElRadio value="click">click</ElRadio>
        </ElRadioGroup>
      </div>
      <div class="config-row">
        <span class="label">collapse-transition</span>
        <ElSwitch v-model="local.navMenu.collapseTransition" @change="emitUpdate" />
      </div>
      <div class="config-row">
        <span class="label">router</span>
        <ElSwitch v-model="local.navMenu.router" @change="emitUpdate" />
        <span class="hint">布局容器默认关闭，由 main 区承接</span>
      </div>
      <div class="config-row">
        <span class="label">default-active</span>
        <ElInput
          v-model="local.navMenu.defaultActive"
          placeholder="菜单项 index，空则自动第一项"
          @change="emitUpdate"
        />
      </div>
      <template #footer>
        <ElButton @click="resetNavMenu">恢复默认</ElButton>
        <ElButton type="primary" @click="navDialogVisible = false">完成</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<style scoped lang="scss">
.layout-container-config {
  padding: 4px 0;
}

.config-section {
  margin-bottom: 16px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 10px;
}

.config-row {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 10px;

  .label {
    flex: 0 0 120px;
    font-size: 13px;
    color: #606266;
    line-height: 32px;
  }

  .flex-1 {
    flex: 1;
    min-width: 160px;
  }

  .hint {
    font-size: 12px;
    color: #909399;
    line-height: 32px;
  }

  .color-text {
    width: 120px;
  }

  .el-radio-group {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
}

.help-tip,
.dialog-tip {
  margin: 0 0 12px;
  font-size: 12px;
  color: #909399;
  line-height: 1.5;

  a {
    color: #409eff;
  }
}

.bg-block {
  margin-bottom: 14px;
  padding: 10px 12px;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  background: #fafafa;
}

.bg-block-title {
  font-size: 12px;
  font-weight: 600;
  color: #606266;
  margin-bottom: 8px;
}
</style>

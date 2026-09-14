<script lang="ts" setup>
/**
 * 20260914-chenweihua-布局容器设置（一行两列；改完立刻刷画布，点保存才落库）
 */
import { onMounted, reactive, ref, watch } from 'vue';
import { fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import {
  type LayoutContainerConfig,
  defaultLayoutContainerConfig,
  defaultLayoutNavMenuConfig
} from '@/views/design/types/businessContainer';
import { mergeLayoutRegionBackground } from '@/views/design/utils/layoutBackground';
import LayoutRegionBgConfig from './LayoutRegionBgConfig.vue';

const props = defineProps<{
  modelValue: LayoutContainerConfig;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: LayoutContainerConfig): void;
}>();

function mergeLocal(val?: Partial<LayoutContainerConfig> | null): LayoutContainerConfig {
  const src = val || {};
  const d = defaultLayoutContainerConfig;
  return {
    ...d,
    ...src,
    navMenu: { ...d.navMenu, ...(src.navMenu || {}) },
    headerBackground: mergeLayoutRegionBackground(d.headerBackground, src.headerBackground),
    asideBackground: mergeLayoutRegionBackground(d.asideBackground, src.asideBackground),
    mainBackground: mergeLayoutRegionBackground(d.mainBackground, src.mainBackground),
    footerBackground: mergeLayoutRegionBackground(d.footerBackground, src.footerBackground)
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

const onMenuLayoutChange = () => {
  if (local.menuLayout === 'top') {
    local.navMenu.mode = 'horizontal';
    local.showHeader = true;
    local.navMenu.collapse = false;
    local.direction = 'vertical';
  } else {
    local.navMenu.mode = 'vertical';
    local.showAside = true;
    local.direction = 'horizontal';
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
    <div class="section-title">菜单与主区</div>
    <div class="form-grid">
      <div class="field">
        <span class="label">绑定菜单</span>
        <ElSelect
          v-model="local.menuId"
          filterable
          clearable
          placeholder="同菜单管理"
          :loading="menuLoading"
          class="ctrl"
          @change="onMenuChange"
        >
          <ElOption v-for="m in menuTypeList" :key="m.id" :label="m.name" :value="m.id" />
        </ElSelect>
      </div>
      <div class="field">
        <span class="label">菜单位置</span>
        <div class="ctrl-inline">
          <ElRadioGroup v-model="local.menuLayout" @change="onMenuLayoutChange">
            <ElRadio value="top">顶部</ElRadio>
            <ElRadio value="left">侧边</ElRadio>
          </ElRadioGroup>
          <ElButton type="primary" size="small" @click="navDialogVisible = true">菜单设置</ElButton>
        </div>
      </div>
      <div class="field span-2">
        <span class="label">打开方式</span>
        <ElRadioGroup v-model="local.mainOpenMode" class="radio-h" @change="emitUpdate">
          <ElRadio value="auto">自动</ElRadio>
          <ElRadio value="iframe">一律内嵌页</ElRadio>
          <ElRadio value="designPage">一律设计页</ElRadio>
        </ElRadioGroup>
      </div>
    </div>

    <div class="section-title">区域背景</div>
    <div class="bg-pair">
      <div v-if="local.menuLayout === 'top'" class="bg-block">
        <div class="bg-block-title">顶栏</div>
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
      <div v-if="local.menuLayout === 'left'" class="bg-block">
        <div class="bg-block-title">侧栏</div>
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
        <div class="bg-block-title">主区</div>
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
      <div v-if="local.showFooter" class="bg-block">
        <div class="bg-block-title">底栏</div>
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

    <div class="section-title">底栏与尺寸</div>
    <div class="form-grid">
      <div class="field">
        <span class="label">显示底栏</span>
        <ElSwitch v-model="local.showFooter" @change="emitUpdate" />
      </div>
      <div class="field">
        <span class="label">底栏高度</span>
        <ElInput v-model="local.footerHeight" placeholder="60px" class="ctrl" @input="emitUpdate" />
      </div>
      <div v-if="local.showFooter" class="field">
        <span class="label">版本文字</span>
        <ElInput v-model="local.footerText" placeholder="版权 / 版本" class="ctrl" @input="emitUpdate" />
      </div>
      <div v-if="local.showFooter" class="field">
        <span class="label">链接地址</span>
        <ElInput v-model="local.footerUrl" placeholder="点击新窗口打开" class="ctrl" @input="emitUpdate" />
      </div>
      <template v-if="local.menuLayout === 'top'">
        <div class="field">
          <span class="label">显示顶栏</span>
          <ElSwitch v-model="local.showHeader" @change="emitUpdate" />
        </div>
        <div class="field">
          <span class="label">顶栏高度</span>
          <ElInput v-model="local.headerHeight" placeholder="60px" class="ctrl" @input="emitUpdate" />
        </div>
        <div class="field span-2">
          <span class="label">排列方向</span>
          <ElRadioGroup v-model="local.direction" class="radio-h" @change="emitUpdate">
            <ElRadio value="vertical">垂直</ElRadio>
            <ElRadio value="horizontal">水平</ElRadio>
          </ElRadioGroup>
        </div>
      </template>
      <template v-else>
        <div class="field">
          <span class="label">显示侧栏</span>
          <ElSwitch v-model="local.showAside" @change="emitUpdate" />
        </div>
        <div class="field">
          <span class="label">侧栏宽度</span>
          <ElInput v-model="local.asideWidth" placeholder="200px" class="ctrl" @input="emitUpdate" />
        </div>
        <p class="help-tip span-2">侧栏模式下外层固定为水平排列，保证侧栏在左侧。</p>
      </template>
    </div>

    <ElDialog v-model="navDialogVisible" title="菜单设置" width="760px" append-to-body destroy-on-close>
      <p class="dialog-tip">
        官方说明：
        <a href="https://element.eleme.cn/#/zh-CN/component/menu" target="_blank" rel="noopener noreferrer">
          Element 导航菜单
        </a>
      </p>
      <div class="form-grid">
        <div class="field">
          <span class="label">菜单模式</span>
          <ElRadioGroup v-model="local.navMenu.mode" class="radio-h" @change="emitUpdate">
            <ElRadio value="horizontal">水平</ElRadio>
            <ElRadio value="vertical">垂直</ElRadio>
          </ElRadioGroup>
        </div>
        <div class="field">
          <span class="label">折叠收起</span>
          <ElSwitch
            v-model="local.navMenu.collapse"
            :disabled="local.navMenu.mode !== 'vertical'"
            @change="emitUpdate"
          />
        </div>
        <div class="field">
          <span class="label">菜单背景</span>
          <div class="ctrl-inline">
            <ElColorPicker v-model="local.navMenu.backgroundColor" @change="emitUpdate" />
            <ElInput v-model="local.navMenu.backgroundColor" class="color-text" @input="emitUpdate" />
          </div>
        </div>
        <div class="field">
          <span class="label">弹出层背景</span>
          <div class="ctrl-inline">
            <ElColorPicker v-model="local.navMenu.popupBackgroundColor" @change="emitUpdate" />
            <ElInput v-model="local.navMenu.popupBackgroundColor" class="color-text" @input="emitUpdate" />
          </div>
        </div>
        <div class="field">
          <span class="label">默认文字颜色</span>
          <div class="ctrl-inline">
            <ElColorPicker v-model="local.navMenu.textColor" @change="emitUpdate" />
            <ElInput v-model="local.navMenu.textColor" class="color-text" @input="emitUpdate" />
          </div>
        </div>
        <div class="field">
          <span class="label">选中文字颜色</span>
          <div class="ctrl-inline">
            <ElColorPicker v-model="local.navMenu.activeTextColor" @change="emitUpdate" />
            <ElInput v-model="local.navMenu.activeTextColor" class="color-text" @input="emitUpdate" />
          </div>
        </div>
        <div class="field">
          <span class="label">选中项背景</span>
          <div class="ctrl-inline">
            <ElColorPicker v-model="local.navMenu.activeBackgroundColor" @change="emitUpdate" />
            <ElInput v-model="local.navMenu.activeBackgroundColor" class="color-text" @input="emitUpdate" />
          </div>
        </div>
        <div class="field">
          <span class="label">悬停文字颜色</span>
          <div class="ctrl-inline">
            <ElColorPicker v-model="local.navMenu.hoverTextColor" @change="emitUpdate" />
            <ElInput v-model="local.navMenu.hoverTextColor" class="color-text" @input="emitUpdate" />
          </div>
        </div>
        <div class="field">
          <span class="label">悬停背景</span>
          <div class="ctrl-inline">
            <ElColorPicker v-model="local.navMenu.hoverBackgroundColor" @change="emitUpdate" />
            <ElInput v-model="local.navMenu.hoverBackgroundColor" class="color-text" @input="emitUpdate" />
          </div>
        </div>
        <div class="field">
          <span class="label">字号</span>
          <ElInputNumber
            v-model="local.navMenu.fontSize"
            :min="12"
            :max="24"
            :step="1"
            controls-position="right"
            class="ctrl"
            @change="emitUpdate"
          />
        </div>
        <div class="field">
          <span class="label">字重</span>
          <ElSelect v-model="local.navMenu.fontWeight" class="ctrl" @change="emitUpdate">
            <ElOption label="常规(400)" :value="400" />
            <ElOption label="中等(500)" :value="500" />
            <ElOption label="半粗(600)" :value="600" />
            <ElOption label="加粗(700)" :value="700" />
          </ElSelect>
        </div>
        <div class="field">
          <span class="label">图标大小</span>
          <ElInputNumber
            v-model="local.navMenu.iconSize"
            :min="12"
            :max="32"
            :step="1"
            controls-position="right"
            class="ctrl"
            @change="emitUpdate"
          />
        </div>
        <div class="field">
          <span class="label">圆角</span>
          <ElInputNumber
            v-model="local.navMenu.borderRadius"
            :min="0"
            :max="24"
            :step="1"
            controls-position="right"
            class="ctrl"
            @change="emitUpdate"
          />
        </div>
        <div class="field">
          <span class="label">指示条样式</span>
          <ElSelect v-model="local.navMenu.indicatorStyle" class="ctrl" @change="emitUpdate">
            <ElOption label="无" value="none" />
            <ElOption label="粗条" value="bar" />
            <ElOption label="细线" value="line" />
            <ElOption label="圆点" value="dot" />
            <ElOption label="圆角条" value="pill" />
            <ElOption label="底边线" value="underline" />
          </ElSelect>
        </div>
        <div class="field">
          <span class="label">指示条颜色</span>
          <div class="ctrl-inline">
            <ElColorPicker
              v-model="local.navMenu.indicatorColor"
              :disabled="local.navMenu.indicatorStyle === 'none'"
              @change="emitUpdate"
            />
            <ElInput
              v-model="local.navMenu.indicatorColor"
              class="color-text"
              :disabled="local.navMenu.indicatorStyle === 'none'"
              @input="emitUpdate"
            />
          </div>
        </div>
        <div class="field">
          <span class="label">菜单项高度</span>
          <ElInputNumber
            v-model="local.navMenu.itemHeight"
            :min="28"
            :max="80"
            :step="2"
            controls-position="right"
            class="ctrl"
            @change="emitUpdate"
          />
        </div>
        <div class="field">
          <span class="label">项间距</span>
          <ElInputNumber
            v-model="local.navMenu.itemGap"
            :min="0"
            :max="24"
            :step="1"
            controls-position="right"
            class="ctrl"
            @change="emitUpdate"
          />
        </div>
        <div class="field">
          <span class="label">只展开一项</span>
          <ElSwitch v-model="local.navMenu.uniqueOpened" @change="emitUpdate" />
        </div>
        <div class="field">
          <span class="label">子菜单触发</span>
          <ElRadioGroup v-model="local.navMenu.menuTrigger" class="radio-h" @change="emitUpdate">
            <ElRadio value="hover">悬停</ElRadio>
            <ElRadio value="click">点击</ElRadio>
          </ElRadioGroup>
        </div>
        <div class="field">
          <span class="label">折叠动画</span>
          <ElSwitch v-model="local.navMenu.collapseTransition" @change="emitUpdate" />
        </div>
        <div class="field">
          <span class="label">路由模式</span>
          <ElSwitch v-model="local.navMenu.router" @change="emitUpdate" />
        </div>
        <div class="field span-2">
          <span class="label">默认选中</span>
          <ElInput
            v-model="local.navMenu.defaultActive"
            placeholder="菜单项编号，空则自动选中第一项"
            class="ctrl"
            @input="emitUpdate"
          />
        </div>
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
  padding: 2px 0 8px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: #303133;
  margin: 12px 0 8px;
}

.form-grid,
.bg-pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 16px;
}

.field {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.span-2 {
  grid-column: 1 / -1;
}

.label {
  flex: 0 0 96px;
  font-size: 12px;
  color: #606266;
  line-height: 28px;
}

.ctrl {
  flex: 1;
  min-width: 0;
}

.ctrl-inline {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  flex-wrap: wrap;
}

.color-text {
  flex: 1;
  min-width: 72px;
}

.radio-h {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 4px 8px;
}

.help-tip,
.dialog-tip {
  margin: 0;
  font-size: 12px;
  color: #909399;
  line-height: 1.5;

  a {
    color: #409eff;
  }
}

.bg-block {
  padding: 8px 10px;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  background: #fafafa;
  min-width: 0;
}

.bg-block-title {
  font-size: 12px;
  font-weight: 600;
  color: #606266;
  margin-bottom: 6px;
}
</style>

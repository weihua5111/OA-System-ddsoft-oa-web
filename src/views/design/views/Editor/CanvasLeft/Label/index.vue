<script lang="ts" setup>
import { markRaw, ref } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useMainStore } from '@/views/design/store';
import type { PoolType } from '@/views/design/types/common';
import SvgIcon from '@/views/design/components/SvgIcon/index.vue';
import { IconHome } from '@/views/design/plugins/icon';
import HotkeyDrawer from './components/HotkeyDrawer.vue';
import HelpPopover from './components/HelpPopover.vue';

const router = useRouter();
const mainStore = useMainStore();
const { poolType, poolShow } = storeToRefs(mainStore);

const helpRef = ref();
const helpPopoverRef = ref();
const hasHotkey = ref(false);

interface TabItem {
  key: PoolType;
  label: string;
  iconClass: string;
}

const topTabs: TabItem[] = [
  { key: 'page', label: 'message.page', iconClass: 'icon-page' },
  { key: 'editor', label: 'message.edit', iconClass: 'icon-common' },
  { key: 'template', label: 'message.template', iconClass: 'icon-template' },
  { key: 'material', label: 'message.material', iconClass: 'icon-material' },
  { key: 'text', label: 'message.text', iconClass: 'icon-text' },
  { key: 'toolkit', label: 'message.tool', iconClass: 'icon-toolkit' }
];

const setPoolType = (tab: PoolType) => {
  if (poolShow.value && tab === poolType.value) {
    poolShow.value = false;
  } else {
    poolShow.value = tab !== 'help';
  }
  mainStore.setPoolType(tab);
};

const goHome = () => {
  window.open(router.resolve({ path: `/design/home` }).href, '_blank');
};
</script>

<template>
  <div>
    <div id="left-top-tabs" class="left-top-tabs">
      <div class="top-tab">
        <ElTooltip placement="top" :hide-after="0" content="首页">
          <IconHome class="handler-item" @click="goHome" />
        </ElTooltip>
      </div>
    </div>
    <div class="left-bottom-tabs">
      <div class="center-tabs">
        <div
          v-for="tab in topTabs"
          :key="tab.key"
          class="center-tab"
          :class="{ 'left-active': tab.key === poolType }"
          role="button"
          tabindex="0"
          @click="setPoolType(tab.key)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <div :id="`left-tabs-${tab.key}`" class="tab-item">
            <SvgIcon :icon-class="tab.iconClass" class="tab-icon" />
            <div class="left-name">{{ $t(tab.label) }}</div>
          </div>
        </div>
      </div>
      <div class="bottom-tabs">
        <div
          ref="helpRef"
          class="bottom-tab"
          :class="{ 'left-active': 'help' === poolType }"
          role="button"
          tabindex="0"
          @click="setPoolType('help')"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <div id="left-tabs-help" class="tab-item">
            <SvgIcon icon-class="icon-help" class="tab-icon" />
            <div class="left-name">{{ $t('message.help') }}</div>
          </div>
        </div>
        <HelpPopover :help-ref="helpRef" :help-popover-ref="helpPopoverRef" />
        <HotkeyDrawer :has-hotkey="hasHotkey" />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.top-tab {
  width: 100%;
  height: $headerHeight;
  text-align: center;
  font-size: 20px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  /* 20260914-chenweihua-Figma 风格：首页图标与下方素材 Tab 用细分隔线分组 */
  border-bottom: 1px solid var(--apple-hairline);
}
.center-tabs {
  display: flex;
  flex-direction: column;
}
.center-tab {
  cursor: pointer;
  border-radius: 8px;
  transition: background 0.2s;
}
.center-tab:hover {
  /* 20260914-chenweihua-Apple 扁平化：hover 统一浅灰填充 */
  background: var(--apple-fill-hover);
}
.left-active {
  /* 20260914-chenweihua-Figma 风格：激活态用 10% 主题蓝底 + 蓝图标/文字，替换 EP 大面积浅蓝，更精致 */
  background: rgba(13, 153, 255, 0.1);
  /* 20260914-chenweihua-Apple 扁平化：激活 tab 圆角 10px + 1px 细蓝内描边，玻璃胶囊选中感 */
  border-radius: 10px;
  box-shadow: inset 0 0 0 1px rgba(13, 153, 255, 0.12);
}
.left-active .tab-icon {
  color: var(--el-color-primary);
}
.left-active .left-name {
  color: var(--el-color-primary);
}
.bottom-tabs {
  display: flex;
  flex-direction: column;
  margin-top: 10px;
  /* 20260914-chenweihua-Figma 风格：底部 Tab 与上方素材 Tab 用细分隔线分组 */
  border-top: 1px solid var(--apple-hairline);
  padding-top: 10px;
}
.bottom-tab {
  cursor: pointer;
  border-radius: 8px;
  transition: background 0.2s;
}
.bottom-tab:hover {
  /* 20260914-chenweihua-Apple 扁平化：hover 统一浅灰填充 */
  background: var(--apple-fill-hover);
}
.tab-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 16px 6px;
  gap: 3px;
}
.tab-icon {
  width: 16px;
  height: 16px;
}
.handler-item {
  font-size: 20px;
  cursor: pointer;
}
.left-name {
  font-size: 13px;
  line-height: 1;
  white-space: nowrap;
}
</style>

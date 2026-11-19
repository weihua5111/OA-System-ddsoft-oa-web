<script setup lang="ts">
import { computed } from 'vue';
import type { VNode } from 'vue';
import { useTabStore } from '@/store/modules/tab';
import { useSvgIcon } from '@/hooks/common/icon';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  excludeKeys: () => [],
  disabledKeys: () => []
});

defineOptions({
  name: 'ContextMenu'
});

interface Props {
  /** ClientX */
  x: number;
  /** ClientY */
  y: number;
  tabId: string;
  excludeKeys?: App.Global.DropdownKey[];
  disabledKeys?: App.Global.DropdownKey[];
}

const visible = defineModel<boolean>('visible');

const tabStore = useTabStore();
// 20261120-chenweihua：只解构方法，不解构 tabs。
// store 暴露的 tabs 是 computed(allTabs)，每次重算都返回**新数组**，
// 解构等于把组件初始化那一刻的数组拍成快照：之后新开的标签不在快照里，
// 「新窗口打开」就会因为找不到 tab 而静默失败（表现为老标签能开、新标签点了没反应）。
const { removeTab, clearTabs, clearLeftTabs, clearRightTabs, fixTab, unfixTab, isTabRetain, homeTab } = tabStore;
const { SvgIconVNode } = useSvgIcon();

type DropdownOption = {
  key: App.Global.DropdownKey;
  label: string;
  icon?: () => VNode;
  disabled?: boolean;
};

const options = computed(() => {
  const opts: DropdownOption[] = [
    {
      key: 'openInNewWindow',
      label: $t('dropdown.openInNewWindow'),
      icon: SvgIconVNode({ icon: 'ant-design:export-outlined', fontSize: 18 })
    },
    {
      key: 'closeCurrent',
      label: $t('dropdown.closeCurrent'),
      icon: SvgIconVNode({ icon: 'ant-design:close-outlined', fontSize: 18 })
    },
    {
      key: 'closeOther',
      label: $t('dropdown.closeOther'),
      icon: SvgIconVNode({ icon: 'ant-design:column-width-outlined', fontSize: 18 })
    },
    {
      key: 'closeLeft',
      label: $t('dropdown.closeLeft'),
      icon: SvgIconVNode({ icon: 'mdi:format-horizontal-align-left', fontSize: 18 })
    },
    {
      key: 'closeRight',
      label: $t('dropdown.closeRight'),
      icon: SvgIconVNode({ icon: 'mdi:format-horizontal-align-right', fontSize: 18 })
    },
    {
      key: 'closeAll',
      label: $t('dropdown.closeAll'),
      icon: SvgIconVNode({ icon: 'ant-design:line-outlined', fontSize: 18 })
    }
  ];

  if (props.tabId !== homeTab?.id) {
    if (isTabRetain(props.tabId)) {
      opts.push({
        key: 'unpin',
        label: $t('dropdown.unpin'),
        icon: SvgIconVNode({ icon: 'mdi:pin-off-outline', fontSize: 18 })
      });
    } else {
      opts.push({
        key: 'pin',
        label: $t('dropdown.pin'),
        icon: SvgIconVNode({ icon: 'mdi:pin-outline', fontSize: 18 })
      });
    }
  }

  const { excludeKeys, disabledKeys } = props;

  const result = opts.filter(opt => !excludeKeys.includes(opt.key));

  disabledKeys.forEach(key => {
    const opt = result.find(item => item.key === key);

    if (opt) {
      opt.disabled = true;
    }
  });

  return result;
});

function hideDropdown() {
  visible.value = false;
}

/**
 * 20261109-chenweihua：新窗口打开当前 tab。
 * URL 追加 `_full=1`，base-layout/index.vue 的 isFullscreenContent 已有对应判断，
 * 会直接进入全屏无导航模式（菜单"新浏览器窗口"打开走的也是这套参数）。
 * 用临时 a[target=_blank] 触发，浏览器会开在自带的新页签里；
 * 不用 window.open(url, '_blank', 'noopener,noreferrer')，带 features 参数时
 * Chrome/Firefox 会当成弹出窗口（独立小窗口）而不是页签。
 */
function openTabInNewWindow() {
  // 20261120-chenweihua：实时从 store 取标签（含首页标签），不能用初始化时的数组快照
  const tab = tabStore.tabs.find(item => item.id === props.tabId);
  if (!tab) return;

  const url = new URL(tab.fullPath, window.location.origin);
  url.searchParams.set('_full', '1');
  // 20261109-chenweihua：把标签名带给新窗口作为标签标题，新窗口首帧就是页面名，不会跳变
  if (tab.label) url.searchParams.set('_title', tab.label);

  const link = document.createElement('a');
  link.href = url.toString();
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

const dropdownAction: Record<App.Global.DropdownKey, () => void> = {
  openInNewWindow() {
    openTabInNewWindow();
  },
  closeCurrent() {
    removeTab(props.tabId);
  },
  closeOther() {
    clearTabs([props.tabId]);
  },
  closeLeft() {
    clearLeftTabs(props.tabId);
  },
  closeRight() {
    clearRightTabs(props.tabId);
  },
  closeAll() {
    clearTabs();
  },
  pin() {
    fixTab(props.tabId);
  },
  unpin() {
    unfixTab(props.tabId);
  }
};

function handleDropdown(optionKey: App.Global.DropdownKey) {
  dropdownAction[optionKey]?.();
  hideDropdown();
}
</script>

<template>
  <NDropdown
    :show="visible"
    placement="bottom-start"
    trigger="manual"
    :x="x"
    :y="y"
    :options="options"
    @clickoutside="hideDropdown"
    @select="handleDropdown"
  />
</template>

<style scoped></style>

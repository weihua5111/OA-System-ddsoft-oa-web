<script lang="ts" setup>
import { computed } from 'vue';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  arrowIcon: false,
  zIndex: 98
});

defineOptions({ name: 'MenuToggler' });

interface Props {
  /** Show collapsed icon */
  collapsed?: boolean;
  /** Arrow style icon */
  arrowIcon?: boolean;
  zIndex?: number;
}

type NumberBool = 0 | 1;

const icon = computed(() => {
  // 20261117-chenweihua：箭头样式原来写的是不带集合前缀的 ph-caret-double-*，
  // SvgIcon 归一化后找不到对应图标，会落到本地占位图（心形 no-icon）。
  // 改为离线包中已存在的 mdi 双箭头「<>」，形状更直观，且不依赖 Iconify 远程请求。
  const icons: Record<NumberBool, Record<NumberBool, string>> = {
    0: {
      0: 'line-md:menu-fold-left',
      1: 'line-md:menu-fold-right'
    },
    1: {
      0: 'mdi:chevron-double-left',
      1: 'mdi:chevron-double-right'
    }
  };

  const arrowIcon = Number(props.arrowIcon || false) as NumberBool;

  const collapsed = Number(props.collapsed || false) as NumberBool;

  return icons[arrowIcon][collapsed];
});
</script>

<template>
  <ButtonIcon
    :key="String(collapsed)"
    :tooltip-content="collapsed ? $t('icon.expand') : $t('icon.collapse')"
    tooltip-placement="bottom-start"
    :z-index="zIndex"
  >
    <SvgIcon :icon="icon" />
  </ButtonIcon>
</template>

<style scoped></style>

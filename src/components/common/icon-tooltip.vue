<script lang="ts" setup>
import type { PopoverPlacement } from 'naive-ui';


defineOptions({ name: 'IconTooltip' });

interface Props {
  icon?: string;
  localIcon?: string;
  desc?: string;
  placement?: PopoverPlacement;
}

withDefaults(defineProps<Props>(), {
  icon: 'mdi-help-circle',
  localIcon: '',
  desc: '',
  placement: 'top'
});
</script>

<template>
  <NTooltip :placement="placement">
    <template #trigger>
      <span class="icon-tooltip-trigger">
        <SvgIcon :icon="icon" :local-icon="localIcon" />
      </span>
    </template>
    <slot>
      <span>{{ desc }}</span>
    </slot>
  </NTooltip>
</template>

<style scoped>
.icon-tooltip-trigger {
  display: inline-flex;
  cursor: help;
}
</style>

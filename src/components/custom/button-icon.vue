<script setup lang="ts">
import { type VNode, computed, useAttrs } from 'vue';
import type { ButtonProps, PopoverPlacement } from 'naive-ui';

import { twMerge } from 'tailwind-merge';

defineOptions({
  name: 'ButtonIcon',
  inheritAttrs: false
});

interface Props {
  class?: string;
  showPopconfirmIcon?: boolean;
  icon?: string;
  localIcon?: string;
  tooltipContent?: string;
  tooltipPlacement?: PopoverPlacement;
  popconfirmContent?: string | VNode;
  zIndex?: number;
  quaternary?: boolean;
  [key: string]: any;
}

const props = withDefaults(defineProps<Props>(), {
  class: '',
  showPopconfirmIcon: true,
  icon: '',
  localIcon: '',
  tooltipContent: '',
  tooltipPlacement: 'bottom',
  popconfirmContent: '',
  zIndex: 98,
  quaternary: true
});

interface Emits {
  (e: 'positiveClick'): void;
}

const emit = defineEmits<Emits>();

const DEFAULT_CLASS = 'h-[36px] text-icon';

const attrs: ButtonProps = useAttrs();

const quaternary = computed(() => {
  return !(attrs.text || attrs.dashed || attrs.ghost) && props.quaternary;
});

const handlePositiveClick = () => {
  emit('positiveClick');
};

const hasTooltip = computed(() => Boolean(props.tooltipContent));
const hasPopconfirm = computed(() => Boolean(props.popconfirmContent));
</script>

<template>
  <!-- 按钮 + Tooltip（无 Popconfirm） -->
  <NTooltip v-if="hasTooltip && !hasPopconfirm" :placement="tooltipPlacement" :z-index="zIndex">
    <template #trigger>
      <NButton
        :quaternary="quaternary"
        :class="twMerge(DEFAULT_CLASS, props.class)"
        :focusable="false"
        v-bind="attrs"
      >
        <div class="flex-center gap-8px">
          <slot>
            <SvgIcon v-if="icon" :icon="icon" />
            <SvgIcon v-else :local-icon="localIcon" />
          </slot>
        </div>
      </NButton>
    </template>
    {{ tooltipContent }}
  </NTooltip>

  <!-- 按钮 + Popconfirm（无 Tooltip） -->
  <NPopconfirm
    v-else-if="hasPopconfirm && !hasTooltip"
    :show-icon="showPopconfirmIcon"
    @positive-click="handlePositiveClick"
  >
    <template #trigger>
      <NButton
        :quaternary="quaternary"
        :class="twMerge(DEFAULT_CLASS, props.class)"
        :focusable="false"
        v-bind="attrs"
      >
        <div class="flex-center gap-8px">
          <slot>
            <SvgIcon v-if="icon" :icon="icon" />
            <SvgIcon v-else :local-icon="localIcon" />
          </slot>
        </div>
      </NButton>
    </template>
    <component :is="popconfirmContent" v-if="typeof popconfirmContent !== 'string'" />
    <span v-else>{{ popconfirmContent }}</span>
  </NPopconfirm>

  <!-- 按钮 + Popconfirm（同时有 Tooltip - Popconfirm 作为 tooltip 显示文字） -->
  <NPopconfirm
    v-else-if="hasTooltip && hasPopconfirm"
    :show-icon="showPopconfirmIcon"
    @positive-click="handlePositiveClick"
  >
    <template #trigger>
      <NButton
        :quaternary="quaternary"
        :class="twMerge(DEFAULT_CLASS, props.class)"
        :focusable="false"
        v-bind="attrs"
      >
        <div class="flex-center gap-8px">
          <slot>
            <SvgIcon v-if="icon" :icon="icon" />
            <SvgIcon v-else :local-icon="localIcon" />
          </slot>
        </div>
      </NButton>
    </template>
    <component :is="popconfirmContent" v-if="typeof popconfirmContent !== 'string'" />
    <span v-else>{{ popconfirmContent }}</span>
  </NPopconfirm>

  <!-- 按钮（无 Tooltip 也无 Popconfirm） -->
  <NButton
    v-else
    :quaternary="quaternary"
    :class="twMerge(DEFAULT_CLASS, props.class)"
    :focusable="false"
    v-bind="attrs"
  >
    <div class="flex-center gap-8px">
      <slot>
        <SvgIcon v-if="icon" :icon="icon" />
        <SvgIcon v-else :local-icon="localIcon" />
      </slot>
    </div>
  </NButton>
</template>

<style scoped></style>

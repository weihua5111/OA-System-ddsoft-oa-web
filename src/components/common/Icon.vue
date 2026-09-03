<script setup lang="ts">
/**
 * 图标组件 - 使用 iconify 图标
 * 提供统一的图标渲染方式
 *
 * 【关键】import 别名：不能直接 import { Icon }，因为本组件自身也叫 Icon，
 * 模板里的 <Icon aria-hidden="true"> 会被解析成自身（resolveComponent 在自身内总返回自身），
 * 导致 v-if="icon" 满足时无限递归渲染自身，最终 Vue 抛
 * "Invalid vnode type when creating vnode: undefined"。
 * 用 as 别名 + 局部变量解决。
 */
import { Icon as IconifyIcon } from '@iconify/vue';

defineOptions({ name: 'Icon' });

interface Props {
  /** 图标名称 (iconify格式: collection:name) */
  icon?: string;
}

const props = withDefaults(defineProps<Props>(), {
  icon: ''
});
</script>

<template>
  <IconifyIcon v-if="icon" :icon="icon" />
</template>

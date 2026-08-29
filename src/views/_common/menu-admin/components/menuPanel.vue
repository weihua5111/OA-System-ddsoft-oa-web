/**
 * 菜单面板组件
 * 用于结合展示菜单样式预览
 * 参考前端 /menuAdmin/components/menuPanel.vue 实现
 */
<script setup lang="ts">
import { ref, computed } from 'vue';
import MenuStyle from './menuStyle.vue';

defineOptions({
  name: 'MenuPanel'
});

const props = defineProps<{
  /** 菜单数据 */
  menuData?: any[];
  /** 更多设置样式 */
  moreCss?: string | number;
  /** 菜单配置信息 */
  menuConfig?: any;
}>();

const emit = defineEmits<{
  (e: 'checkMenuClick', data: any): void;
}>();

// 处理菜单点击
function handleMenuClick(data: any) {
  emit('checkMenuClick', data);
}
</script>

<template>
  <div class="menu-panel">
    <MenuStyle
      :menu-data="menuData"
      :more-css="moreCss"
      :menu-config="menuConfig"
      @check-menu-click="handleMenuClick"
    />
  </div>
</template>

<style scoped>
.menu-panel {
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}
</style>

<script setup lang="tsx">
/**
 * 文件夹导航组件
 * 显示文件夹路径面包屑
 */
import { ref, computed, onMounted } from 'vue';
import { NBreadcrumb, NBreadcrumbItem, NIcon, useMessage } from 'naive-ui';

import { Icon } from '@iconify/vue';;
import { useRouter } from 'vue-router';
import type { PathCrumbItem } from '@/types/api/file';

defineOptions({
  name: 'BreadcrumbNav'
});

interface Props {
  /** 路径列表 */
  pathList: PathCrumbItem[];
  /** 是否显示图标 */
  showIcon?: boolean;
  /** 是否可点击跳转 */
  clickable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showIcon: true,
  clickable: true
});

const emit = defineEmits<{
  (e: 'navigate', item: PathCrumbItem): void;
}>();

const router = useRouter();
const message = useMessage();

// 导航到指定路径
function handleNavigate(item: PathCrumbItem) {
  if (!props.clickable) return;
  emit('navigate', item);
}
</script>

<template>
  <div class="breadcrumb-nav">
    <n-breadcrumb separator="<">
      <!-- 首页 -->
      <n-breadcrumb-item>
        <div class="nav-item" @click="handleNavigate({ id: '', name: 'root' })" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <n-icon v-if="props.showIcon" aria-hidden="true"><Icon icon="ion:-home" aria-hidden="true" /></n-icon>
          <span>全部文件</span>
        </div>
      </n-breadcrumb-item>
      
      <!-- 路径列表 -->
      <n-breadcrumb-item v-for="item in pathList" :key="item.id">
        <div class="nav-item" @click="handleNavigate(item)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <span>{{ item.name }}</span>
        </div>
      </n-breadcrumb-item>
    </n-breadcrumb>
  </div>
</template>

<style scoped lang="scss">
.breadcrumb-nav {
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;

  .nav-item {
    display: flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    transition: color 0.2s;

    &:hover {
      color: #18a058;
    }
  }
}
</style>

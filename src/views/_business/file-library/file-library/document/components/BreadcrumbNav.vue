<script setup lang="tsx">
/**
 * 文件夹导航组件
 * 显示文件夹路径面包屑
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NBreadcrumb, NBreadcrumbItem, NIcon, useMessage } from 'naive-ui';
import { Icon } from '@iconify/vue';
import type { PathCrumbItem } from '@/types/api/file';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  showIcon: true,
  clickable: true
});

const emit = defineEmits<{
  (e: 'navigate', item: PathCrumbItem): void;
}>();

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
    <NBreadcrumb separator="<">
      <!-- 首页 -->
      <NBreadcrumbItem>
        <div
          class="nav-item"
          role="button"
          tabindex="0"
          @click="handleNavigate({ id: '', name: 'root' })"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <NIcon v-if="props.showIcon" aria-hidden="true"><Icon icon="ion:-home" aria-hidden="true" /></NIcon>
          <span>{{ $t('fileLibrary.nav.allFiles') }}</span>
        </div>
      </NBreadcrumbItem>

      <!-- 路径列表 -->
      <NBreadcrumbItem v-for="item in pathList" :key="item.id">
        <div
          class="nav-item"
          role="button"
          tabindex="0"
          @click="handleNavigate(item)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span>{{ item.name }}</span>
        </div>
      </NBreadcrumbItem>
    </NBreadcrumb>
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

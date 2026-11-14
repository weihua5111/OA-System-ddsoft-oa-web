<script setup lang="ts">
/**
 * 状态栏：底部单行，承载统计、密度切换与分页。
 *
 * 把原 index.vue 里「分页行 + 已全部加载行」两段合并为一条，
 * 并把密度切换（紧凑 / 标准 / 宽松）从 P2 提前到此处——密度直接决定列表行高，
 * 是网盘「专属个人工作区」体感的关键开关，放在最顺手的位置（状态栏右侧）。
 */
import { computed } from 'vue';
import { NButton, NButtonGroup, NIcon, NPagination } from 'naive-ui';
import { ContractOutline, ExpandOutline, RemoveOutline } from '@vicons/ionicons5';
import { $t } from '@/locales';

type Density = 'compact' | 'standard' | 'spacious';

interface Props {
  total: number;
  pageSize: number;
  currentPage: number;
  itemCount: number;
  selectedCount: number;
  density: Density;
}

const props = withDefaults(defineProps<Props>(), {
  total: 0,
  pageSize: 20,
  currentPage: 1,
  itemCount: 0,
  selectedCount: 0,
  density: 'standard'
});

const emit = defineEmits<{
  (e: 'update:page', page: number): void;
  (e: 'update:page-size', size: number): void;
  (e: 'update:density', density: Density): void;
}>();

defineOptions({
  name: 'FileStatusBar'
});

// 密度三档对应行高，与全局 8px 栅格对齐
const densityOptions = computed<{ key: Density; label: string; icon: unknown }[]>(() => [
  { key: 'compact', label: $t('filemanager.density.compact'), icon: RemoveOutline },
  { key: 'standard', label: $t('filemanager.density.standard'), icon: ContractOutline },
  { key: 'spacious', label: $t('filemanager.density.spacious'), icon: ExpandOutline }
]);

// 20261114-chenweihua：每页条数由主页按可视区自动推算（可能是 84 这类非整数档），
// 必须把当前值并入候选项，否则 NSelect 找不到匹配项会显示空白。
const pageSizes = computed(() => Array.from(new Set([20, 50, 100, props.pageSize])).sort((a, b) => a - b));
</script>

<template>
  <div class="file-statusbar">
    <div class="statusbar-left">
      <span v-if="itemCount > 0">{{ $t('filemanager.statusBar.totalItems', { n: itemCount }) }}</span>
      <span v-else class="statusbar-empty">{{ $t('filemanager.statusBar.noFiles') }}</span>
      <span v-if="selectedCount > 0" class="statusbar-selected">
        {{ $t('filemanager.statusBar.selectedItems', { n: selectedCount }) }}
      </span>
    </div>

    <div class="statusbar-right">
      <!-- 密度切换：三档图标按钮，激活态用 primary -->
      <NButtonGroup size="tiny" class="statusbar-density">
        <NButton
          v-for="opt in densityOptions"
          :key="opt.key"
          :type="density === opt.key ? 'primary' : 'default'"
          :title="opt.label"
          @click="emit('update:density', opt.key)"
        >
          <template #icon>
            <NIcon>
              <component :is="opt.icon" />
            </NIcon>
          </template>
        </NButton>
      </NButtonGroup>

      <NPagination
        v-if="total > pageSize"
        :page="currentPage"
        :page-size="pageSize"
        :page-count="Math.ceil(total / pageSize)"
        :page-sizes="pageSizes"
        show-size-picker
        size="small"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:page-size', $event)"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.file-statusbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 36px;
  padding: 4px 16px;
  font-size: 12px;
  color: var(--fm-text-inherit-muted);
  border-top: 1px solid var(--fm-line-1);
  flex-shrink: 0;
}

.statusbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.statusbar-selected {
  color: var(--fm-primary-inherit);
}

.statusbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.statusbar-density {
  flex-shrink: 0;
}
</style>

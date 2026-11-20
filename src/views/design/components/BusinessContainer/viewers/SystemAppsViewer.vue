<script setup lang="ts">
import { computed, ref } from 'vue';
import { ElSegmented } from 'element-plus';
import WecomIcon from '@/views/wecom/components/WecomIcon.vue';
// 20261106-chenweihua（T6）：编辑器预览静态目录，见 ../workbenchDemoData
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer';
import { workbenchCategories } from '../workbenchDemoData';

// 纯展示组件：分类与应用静态渲染，仅按配置过滤分类
const props = defineProps<{ config?: WorkbenchComponentConfig }>();

const configuredIds = (props.config?.appCategoryIds || []).map(Number);
const displayCategories = computed(() =>
  configuredIds.length ? workbenchCategories.filter(c => configuredIds.includes(c.id)) : workbenchCategories
);

// el-segmented 选项：value=分类 id，slot 渲染图标/徽标
const catSegOptions = computed(() =>
  displayCategories.value.map(c => ({ value: c.id, label: c.name, icon: c.iconName, badge: c.badge }))
);

const activeCategoryId = ref(displayCategories.value[0]?.id ?? null);
const activeCategory = computed(
  () => displayCategories.value.find(c => c.id === activeCategoryId.value) || displayCategories.value[0]
);
</script>

<template>
  <!-- 系统应用：复现 /wecom/workbench 系统应用区外观（纯展示） -->
  <div class="system-apps-viewer">
    <div class="app-section">
      <!-- 分类 tabs：Element Plus el-segmented，按配置选定的分类渲染，缺省展示全部分类 -->
      <ElSegmented v-model="activeCategoryId" :options="catSegOptions">
        <template #default="{ item }">
          <WecomIcon :name="item.icon" :size="14" :color="activeCategoryId === item.value ? '#fff' : '#888'" />
          <span>{{ item.label }}</span>
          <span v-if="item.badge != null" class="cat-seg-badge">{{ item.badge }}</span>
        </template>
      </ElSegmented>
      <div v-if="activeCategory" class="app-grid">
        <div v-for="app in activeCategory.apps" :key="app.id" class="app-tile">
          <div class="app-tile-icon" :style="{ backgroundColor: app.color }">
            <WecomIcon :name="app.iconName || 'grid'" :size="22" color="#fff" />
            <span v-if="app.isNew" class="app-tile-new">NEW</span>
            <span v-if="app.badge" class="app-tile-badge">{{ app.badge }}</span>
          </div>
          <div class="app-tile-info">
            <span class="app-tile-name">{{ app.name }}</span>
            <span v-if="app.desc" class="app-tile-desc">{{ app.desc }}</span>
          </div>
          <div class="app-tile-arrow">
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </div>
        </div>
      </div>
      <div v-else class="app-empty">暂无可展示的应用分类</div>
    </div>
  </div>
</template>

<style scoped>
.system-apps-viewer {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  overflow: hidden;
}
.app-section {
  padding: 8px 0 0;
  width: 100%;
  height: 100%; /* 高度随容器自适应，不写死 */
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
/* el-segmented 选中段内徽标 */
:deep(.el-segmented__item) {
  position: relative;
}
.cat-seg-badge {
  position: absolute;
  top: -4px;
  right: -8px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  border-radius: 9px;
  background: #ef4444;
  color: #fff;
}
.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 10px;
  align-content: start;
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.app-tile {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  padding: 14px 16px 14px 14px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid #e8eaef;
  border-radius: 16px;
  overflow: hidden;
}
.app-tile-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  flex-shrink: 0;
}
.app-tile-new {
  position: absolute;
  top: -4px;
  right: -6px;
  font-size: 9px;
  font-weight: 700;
  color: #ff4d4f;
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 1px 4px;
  border-radius: 4px;
  border: 1px solid #ff4d4f;
  line-height: 1.3;
}
.app-tile-badge {
  position: absolute;
  top: -4px;
  right: -6px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ff4d4f;
  color: #fff;
  font-size: 9px;
  font-weight: 700;
  border-radius: 9px;
  line-height: 1;
}
.app-tile-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
  justify-content: center;
}
.app-tile-name {
  font-size: 14px;
  font-weight: 600;
  color: #1a1a1a;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.3;
}
.app-tile-desc {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.3;
}
.app-tile-arrow {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.04);
  display: flex;
  align-items: center;
  justify-content: center;
}
.app-empty {
  padding: 30px 0;
  text-align: center;
  color: #bbb;
  font-size: 13px;
}
</style>

<script setup lang="ts">
/**
 * 面板选择器组件
 * 用于在编辑模式下选择要添加的面板
 */
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NEmpty, NGi, NGrid, NIcon, NModal, NTag, NTooltip } from 'naive-ui';
import { CheckmarkOutline } from '@vicons/ionicons5';
import type { PortalPanel } from '@/types/api/portal-panel';

interface Props {
  visible: boolean;
  selectedPanels?: string[];
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  selectedPanels: () => []
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', panels: PortalPanel[]): void;
}>();

/**
 * 旧版启用面板列表接口在下线提交中移除，当前视图仍保留调用位；
 * 仅做类型桥（无运行时代码），调用时按原逻辑进入 catch 并置空列表，待主控确认是否补 service。
 */
declare const fetchEnabledPanels: () => Promise<PortalPanel[] | null>;

const loading = ref(false);
const panels = ref<PortalPanel[]>([]);
const localSelected = ref<string[]>([]);

const categoryOptions = [
  { label: '全部', value: '' },
  { label: '系统', value: 'system' },
  { label: '业务', value: 'business' },
  { label: '工具', value: 'tool' },
  { label: '信息', value: 'info' }
];

const categoryFilter = ref('');

const filteredPanels = computed(() => {
  if (!categoryFilter.value) return panels.value;
  return panels.value.filter(p => p.category === categoryFilter.value);
});

const groupedPanels = computed(() => {
  const groups: Record<string, PortalPanel[]> = {};
  for (const panel of filteredPanels.value) {
    if (!groups[panel.category]) {
      groups[panel.category] = [];
    }
    groups[panel.category].push(panel);
  }
  return groups;
});

watch(
  () => props.visible,
  async val => {
    if (val) {
      localSelected.value = [...props.selectedPanels];
      await loadPanels();
    }
  }
);

watch(
  () => props.selectedPanels,
  val => {
    localSelected.value = [...val];
  },
  { deep: true }
);

async function loadPanels() {
  loading.value = true;
  try {
    const res = await fetchEnabledPanels();
    panels.value = res || [];
  } catch (error) {
    console.error('Failed to load panels:', error);
    panels.value = [];
  } finally {
    loading.value = false;
  }
}

function togglePanel(panelCode: string) {
  const index = localSelected.value.indexOf(panelCode);
  if (index === -1) {
    localSelected.value.push(panelCode);
  } else {
    localSelected.value.splice(index, 1);
  }
}

function isSelected(panelCode: string) {
  return localSelected.value.includes(panelCode);
}

function handleConfirm() {
  const selected = panels.value.filter(p => localSelected.value.includes(p.panelCode));
  emit('confirm', selected);
  emit('update:visible', false);
}

function handleCancel() {
  emit('update:visible', false);
}

function getCategoryLabel(category: string) {
  const option = categoryOptions.find(o => o.value === category);
  return option?.label || category;
}

function getCategoryColor(category: string) {
  const colors: Record<string, string> = {
    system: '#18a058',
    business: '#2080f0',
    tool: '#f0a020',
    info: '#909399'
  };
  return colors[category] || '#909399';
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="选择面板"
    style="width: 800px; max-height: 80vh"
    :mask-closable="false"
    @update:show="emit('update:visible', $event)"
  >
    <div class="panel-selector">
      <div class="filter-bar">
        <NTag
          v-for="option in categoryOptions"
          :key="option.value"
          :type="categoryFilter === option.value ? 'primary' : 'default'"
          checkable
          :checked="categoryFilter === option.value"
          style="margin-right: 8px"
          @update:checked="categoryFilter = option.value"
        >
          {{ option.label }}
        </NTag>
      </div>

      <div v-if="loading" class="loading-placeholder">加载中...</div>

      <NEmpty v-else-if="filteredPanels.length === 0" description="暂无面板" />

      <div v-else class="panel-grid">
        <NCard
          v-for="panel in filteredPanels"
          :key="panel.panelCode"
          class="panel-item"
          :class="{ 'panel-item-selected': isSelected(panel.panelCode) }"
          hoverable
          @click="togglePanel(panel.panelCode)"
        >
          <div class="panel-item-content">
            <div class="panel-item-header">
              <NIcon :size="24" :depth="2" aria-hidden="true">
                <span :class="panel.icon || 'i-carbon-dashboard'" />
              </NIcon>
              <div v-if="isSelected(panel.panelCode)" class="selected-badge">
                <NIcon :component="CheckmarkOutline" :size="16" color="#fff" aria-hidden="true" />
              </div>
            </div>
            <div class="panel-item-info">
              <div class="panel-item-name">{{ panel.panelName }}</div>
              <NTag
                size="small"
                :color="{ color: getCategoryColor(panel.category) + '20', textColor: getCategoryColor(panel.category) }"
              >
                {{ getCategoryLabel(panel.category) }}
              </NTag>
            </div>
            <div class="panel-item-desc">{{ panel.description }}</div>
          </div>
        </NCard>
      </div>
    </div>

    <template #footer>
      <div class="footer-actions">
        <span class="selected-count">已选择 {{ localSelected.length }} 个面板</span>
        <NSpace>
          <NButton @click="handleCancel">取消</NButton>
          <NButton type="primary" @click="handleConfirm">确定</NButton>
        </NSpace>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.panel-selector {
  max-height: 60vh;
  overflow-y: auto;
}

.filter-bar {
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
}

.loading-placeholder {
  text-align: center;
  padding: 40px;
  color: var(--text-3);
}

.panel-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 12px;
}

.panel-item {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  position: relative;
}

.panel-item:hover {
  transform: translateY(-2px);
}

.panel-item-selected {
  border-color: var(--primary-color, #18a058);
  background: linear-gradient(135deg, rgba(24, 160, 88, 0.05) 0%, rgba(24, 160, 88, 0.1) 100%);
}

.panel-item-header {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
  position: relative;
}

.selected-badge {
  position: absolute;
  top: -8px;
  right: -8px;
  width: 20px;
  height: 20px;
  background: var(--primary-color, #18a058);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.panel-item-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.panel-item-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  text-align: center;
}

.panel-item-desc {
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.footer-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.selected-count {
  color: var(--text-2);
  font-size: 13px;
}
</style>

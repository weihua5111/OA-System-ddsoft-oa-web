<script setup lang="ts">
/**
 * 数据选择器面板组件
 *
 * 功能说明：
 * 1. 单选/多选模式切换
 * 2. 树形结构数据选择
 * 3. 搜索过滤功能
 * 4. 已选标签展示与管理
 * 5. 全选/清空功能
 * 6. 分类分组展示
 */
import { computed, h, ref, watch } from 'vue';
import {
  NBadge,
  NButton,
  NCard,
  NCheckbox,
  NDivider,
  NEmpty,
  NIcon,
  NInput,
  NScrollbar,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import {
  ArrowDownOutline,
  ArrowUpOutline,
  CheckmarkOutline,
  ChevronDownOutline,
  ChevronForwardOutline,
  SearchOutline,
  TrashOutline
} from '@vicons/ionicons5';

interface Props {
  /** 面板标题 */
  title?: string;
  /** 选择模式: single - 单选, multiple - 多选 */
  mode?: 'single' | 'multiple';
  /** 是否显示模式切换 */
  showModeToggle?: boolean;
  /** 是否显示搜索框 */
  showSearch?: boolean;
  /** 是否显示全选按钮 */
  showSelectAll?: boolean;
  /** 是否显示已选标签 */
  showSelectedTags?: boolean;
  /** 最大选择数量（多选模式） */
  max?: number;
  /** 占位符文本 */
  placeholder?: string;
  /** 是否禁用 */
  disabled?: boolean;
  /** 数据选项 */
  options?: DataOption[];
  /** 默认选中的值 */
  defaultValue?: string | string[];
}

interface DataOption {
  id: string;
  label: string;
  value: string;
  disabled?: boolean;
  children?: DataOption[];
  [key: string]: any;
}

const props = withDefaults(defineProps<Props>(), {
  title: '数据选择器',
  mode: 'multiple',
  showModeToggle: true,
  showSearch: true,
  showSelectAll: true,
  showSelectedTags: true,
  max: 10,
  placeholder: '请选择...',
  disabled: false
});

const emit = defineEmits<{
  (e: 'update:value', value: string | string[]): void;
  (e: 'change', value: string | string[]): void;
  (e: 'clear'): void;
}>();

const message = useMessage();

// 搜索关键词
const searchKeyword = ref('');

// 展开的分类ID列表
const expandedKeys = ref<string[]>([]);

// 当前选中的值
const selectedValues = ref<string | string[]>(props.mode === 'single' ? '' : []);

// 展开/收起状态
const collapsed = ref(false);

function isGroupExpanded(groupId: string) {
  return expandedKeys.value.includes(groupId);
}

// 计算当前选中值
const currentValue = computed(() => {
  if (props.mode === 'single') {
    return selectedValues.value;
  }
  return selectedValues.value as string[];
});

// 计算选中数量
const selectedCount = computed(() => {
  if (props.mode === 'single') {
    return selectedValues.value ? 1 : 0;
  }
  return (selectedValues.value as string[]).length;
});

// 计算是否达到最大选择数
const isMaxSelected = computed(() => {
  if (props.mode === 'single') return false;
  return selectedCount.value >= props.max;
});

// Mock数据选项
const mockOptions: DataOption[] = [
  {
    id: 'group1',
    label: '流程审批',
    value: 'workflow',
    children: [
      { id: 'wf1', label: '请假申请', value: 'leave_apply', icon: 'document-text' },
      { id: 'wf2', label: '报销申请', value: 'expense_apply', icon: 'cash-outline' },
      { id: 'wf3', label: '采购申请', value: 'purchase_apply', icon: 'cart-outline' },
      { id: 'wf4', label: '用车申请', value: 'vehicle_apply', icon: 'car-outline' },
      { id: 'wf5', label: '出差申请', value: 'travel_apply', icon: 'airplane-outline' }
    ]
  },
  {
    id: 'group2',
    label: '项目管理',
    value: 'project',
    children: [
      { id: 'prj1', label: '项目列表', value: 'project_list', icon: 'folder-outline' },
      { id: 'prj2', label: '任务管理', value: 'task_manage', icon: 'checkbox-outline' },
      { id: 'prj3', label: '里程碑', value: 'milestone', icon: 'flag-outline' },
      { id: 'prj4', label: '项目统计', value: 'project_stat', icon: 'bar-chart-outline' }
    ]
  },
  {
    id: 'group3',
    label: '人力资源',
    value: 'hr',
    children: [
      { id: 'hr1', label: '员工管理', value: 'employee_manage', icon: 'people-outline' },
      { id: 'hr2', label: '考勤管理', value: 'attendance_manage', icon: 'time-outline' },
      { id: 'hr3', label: '薪资管理', value: 'salary_manage', icon: 'wallet-outline' },
      { id: 'hr4', label: '绩效考核', value: 'performance', icon: 'trending-up-outline' }
    ]
  },
  {
    id: 'group4',
    label: '系统管理',
    value: 'system',
    disabled: true,
    children: [
      { id: 'sys1', label: '用户管理', value: 'user_manage', icon: 'person-outline' },
      { id: 'sys2', label: '角色管理', value: 'role_manage', icon: 'shield-outline' },
      { id: 'sys3', label: '菜单管理', value: 'menu_manage', icon: 'menu-outline' },
      { id: 'sys4', label: '日志管理', value: 'log_manage', icon: 'document-text-outline' }
    ]
  }
];

// 实际使用的选项
const options = computed(() => props.options || mockOptions);

// 扁平化的所有选项（用于搜索）
const flatOptions = computed(() => {
  const result: DataOption[] = [];

  function flatten(opts: DataOption[]) {
    opts.forEach(opt => {
      if (opt.children && opt.children.length > 0) {
        opt.children.forEach(child => {
          if (!child.disabled) {
            result.push(child);
          }
        });
      } else if (!opt.disabled) {
        result.push(opt);
      }
    });
  }

  flatten(options.value);
  return result;
});

// 过滤后的选项
const filteredOptions = computed(() => {
  if (!searchKeyword.value) {
    return options.value;
  }

  const keyword = searchKeyword.value.toLowerCase();

  function filterGroup(group: DataOption): DataOption | null {
    const filteredChildren = group.children?.filter(child => {
      return child.label.toLowerCase().includes(keyword) || child.value.toLowerCase().includes(keyword);
    });

    if (filteredChildren && filteredChildren.length > 0) {
      return { ...group, children: filteredChildren };
    }

    // 检查分组名称是否匹配
    if (group.label.toLowerCase().includes(keyword)) {
      return group;
    }

    return null;
  }

  return options.value.map(filterGroup).filter(Boolean) as DataOption[];
});

// 已选中的选项详情
const selectedOptions = computed(() => {
  const selected: DataOption[] = [];

  if (props.mode === 'single') {
    if (selectedValues.value) {
      const opt = flatOptions.value.find(o => o.value === selectedValues.value);
      if (opt) selected.push(opt);
    }
  } else {
    const values = selectedValues.value as string[];
    values.forEach(val => {
      const opt = flatOptions.value.find(o => o.value === val);
      if (opt) selected.push(opt);
    });
  }

  return selected;
});

// 获取已选标签颜色
function getTagType(index: number): 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error' {
  const types: ('default' | 'primary' | 'info' | 'success' | 'warning' | 'error')[] = [
    'primary',
    'info',
    'success',
    'warning',
    'error'
  ];
  return types[index % types.length];
}

/**
 * 切换展开状态
 */
function toggleExpand(key: string) {
  const index = expandedKeys.value.indexOf(key);
  if (index > -1) {
    expandedKeys.value.splice(index, 1);
  } else {
    expandedKeys.value.push(key);
  }
}

/**
 * 展开全部
 */
function expandAll() {
  expandedKeys.value = options.value.map(opt => opt.id);
}

/**
 * 收起全部
 */
function collapseAll() {
  expandedKeys.value = [];
}

/**
 * 切换模式
 */
function toggleMode() {
  if (props.mode === 'single') {
    // 多选转单选，保留第一个
    if ((selectedValues.value as string[]).length > 0) {
      selectedValues.value = (selectedValues.value as string[])[0];
    } else {
      selectedValues.value = '';
    }
  } else {
    // 单选转多选
    if (selectedValues.value) {
      selectedValues.value = [selectedValues.value as string];
    } else {
      selectedValues.value = [];
    }
  }
}

/**
 * 处理选项点击
 */
function handleOptionClick(option: DataOption) {
  if (option.disabled || props.disabled) return;

  if (props.mode === 'single') {
    // 单选模式
    selectedValues.value = option.value;
    emit('update:value', option.value);
    emit('change', option.value);
  } else {
    // 多选模式
    const values = selectedValues.value as string[];
    const index = values.indexOf(option.value);

    if (index > -1) {
      // 取消选中
      values.splice(index, 1);
    } else {
      // 选中（检查是否达到最大数量）
      if (isMaxSelected.value) {
        message.warning(`最多只能选择 ${props.max} 项`);
        return;
      }
      values.push(option.value);
    }

    selectedValues.value = [...values];
    emit('update:value', selectedValues.value);
    emit('change', selectedValues.value);
  }
}

/**
 * 检查选项是否被选中
 */
function isSelected(value: string): boolean {
  if (props.mode === 'single') {
    return selectedValues.value === value;
  }
  return (selectedValues.value as string[]).includes(value);
}

/**
 * 全选
 */
function selectAll() {
  const allValues = flatOptions.value.filter(opt => !opt.disabled).map(opt => opt.value);

  // 只选择前max个
  const valuesToSelect = allValues.slice(0, props.max);
  selectedValues.value = valuesToSelect;

  emit('update:value', selectedValues.value);
  emit('change', selectedValues.value);
  message.success(`已选择 ${valuesToSelect.length} 项`);
}

/**
 * 清空选择
 */
function clearSelection() {
  selectedValues.value = props.mode === 'single' ? '' : [];
  emit('update:value', selectedValues.value);
  emit('change', selectedValues.value);
  emit('clear');
  message.success('已清空选择');
}

/**
 * 移除单个选中项
 */
function removeSelected(value: string) {
  if (props.mode === 'single') {
    selectedValues.value = '';
  } else {
    const values = selectedValues.value as string[];
    const index = values.indexOf(value);
    if (index > -1) {
      values.splice(index, 1);
      selectedValues.value = [...values];
    }
  }

  emit('update:value', selectedValues.value);
  emit('change', selectedValues.value);
}

// 监听props变化
watch(
  () => props.defaultValue,
  newVal => {
    if (newVal !== undefined) {
      selectedValues.value = newVal as any;
    }
  },
  { immediate: true }
);

// 监听模式变化
watch(
  () => props.mode,
  () => {
    if (props.mode === 'single' && Array.isArray(selectedValues.value)) {
      if (selectedValues.value.length > 0) {
        selectedValues.value = selectedValues.value[0];
      } else {
        selectedValues.value = '';
      }
    } else if (props.mode === 'multiple' && !Array.isArray(selectedValues.value)) {
      if (selectedValues.value) {
        selectedValues.value = [selectedValues.value as string];
      } else {
        selectedValues.value = [];
      }
    }
  }
);
</script>

<template>
  <div class="data-selector-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 12px">
      <template #header>
        <div class="panel-header">
          <div class="header-left">
            <span class="panel-title">{{ title }}</span>
            <NBadge :value="selectedCount" :max="99" :show="selectedCount > 0" type="primary" />
          </div>

          <div class="header-actions">
            <!-- 模式切换 -->
            <NButton v-if="showModeToggle" text size="small" @click="toggleMode">
              {{ mode === 'single' ? '单选' : '多选' }}
              <template #icon>
                <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
              </template>
            </NButton>

            <!-- 展开/收起 -->
            <NButton text size="small" @click="collapsed = !collapsed">
              <template #icon>
                <NIcon :component="collapsed ? ArrowDownOutline : ArrowUpOutline" aria-hidden="true" />
              </template>
              {{ collapsed ? '展开' : '收起' }}
            </NButton>
          </div>
        </div>
      </template>

      <!-- 搜索框 -->
      <div v-if="showSearch" class="search-wrapper">
        <NInput v-model:value="searchKeyword" placeholder="搜索选项..." clearable size="small">
          <template #prefix>
            <NIcon :component="SearchOutline" :size="14" aria-hidden="true" />
          </template>
        </NInput>
      </div>

      <!-- 已选标签 -->
      <div v-if="showSelectedTags && selectedOptions.length > 0 && !collapsed" class="selected-tags-wrapper">
        <div class="selected-tags">
          <NTag
            v-for="(opt, index) in selectedOptions"
            :key="opt.value"
            :type="getTagType(index)"
            closable
            size="small"
            round
            @close="removeSelected(opt.value)"
          >
            {{ opt.label }}
          </NTag>
        </div>
        <NButton text size="tiny" type="error" @click="clearSelection">
          <template #icon>
            <NIcon :component="TrashOutline" :size="12" aria-hidden="true" />
          </template>
          清空
        </NButton>
      </div>

      <!-- 选项列表 -->
      <NScrollbar v-if="!collapsed" style="max-height: 300px">
        <div class="options-container">
          <NEmpty v-if="filteredOptions.length === 0" description="暂无选项" />

          <div v-for="group in filteredOptions" :key="group.id" class="option-group">
            <!-- 分组标题 -->
            <div
              class="group-header"
              :class="[{ disabled: group.disabled }]"
              role="button"
              tabindex="0"
              @click="!group.disabled && toggleExpand(group.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="group-info">
                <NIcon
                  :component="expandedKeys.includes(group.id) ? ChevronDownOutline : ChevronForwardOutline"
                  :size="14"
                  aria-hidden="true"
                />
                <span class="group-label">{{ group.label }}</span>
                <NTag v-if="group.disabled" size="tiny" type="default">禁用</NTag>
              </div>

              <!-- 多选模式下显示分组选择状态 -->
              <div v-if="mode === 'multiple' && group.children && !group.disabled" class="group-actions">
                <NButton text size="tiny" type="info" @click.stop="expandAll">展开</NButton>
                <NButton text size="tiny" type="warning" @click.stop="collapseAll">收起</NButton>
              </div>
            </div>

            <!-- 分组选项 -->
            <div v-if="isGroupExpanded(group.id) && group.children" class="group-options">
              <div
                v-for="option in group.children"
                :key="option.id"
                class="option-item"
                :class="[
                  {
                    selected: isSelected(option.value),
                    disabled: option.disabled
                  }
                ]"
                role="button"
                tabindex="0"
                @click="handleOptionClick(option)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <!-- 多选复选框 -->
                <div v-if="mode === 'multiple'" class="option-checkbox">
                  <NCheckbox
                    :checked="isSelected(option.value)"
                    :disabled="option.disabled || (isMaxSelected && !isSelected(option.value))"
                    size="small"
                  />
                </div>

                <!-- 单选圆点 -->
                <div v-else class="option-radio">
                  <div class="radio-dot" :class="[{ active: isSelected(option.value) }]" />
                </div>

                <!-- 选项标签 -->
                <span class="option-label">{{ option.label }}</span>

                <!-- 选中图标 -->
                <NIcon
                  v-if="isSelected(option.value)"
                  :component="CheckmarkOutline"
                  :size="16"
                  class="check-icon"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
        </div>
      </NScrollbar>

      <!-- 底部操作栏 -->
      <div class="panel-footer">
        <div class="footer-left">
          <NButton
            v-if="showSelectAll && mode === 'multiple'"
            text
            size="small"
            type="primary"
            :disabled="flatOptions.filter(o => !o.disabled).length === 0"
            @click="selectAll"
          >
            全选
          </NButton>
          <NButton text size="small" type="error" :disabled="selectedCount === 0" @click="clearSelection">清空</NButton>
        </div>

        <div class="footer-right">
          <span class="selected-info">已选 {{ selectedCount }}/{{ max }}</span>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.data-selector-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-wrapper {
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
}

.selected-tags-wrapper {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-bottom: 1px solid var(--line-color);
}

.selected-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  flex: 1;
  margin-right: 12px;
}

.options-container {
  padding: 12px 16px;
}

.option-group {
  margin-bottom: 12px;
}

.option-group:last-child {
  margin-bottom: 0;
}

.group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.group-header:hover {
  background: var(--hover-bg-color);
}

.group-header.disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.group-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.group-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.group-actions {
  display: flex;
  gap: 4px;
}

.group-options {
  padding: 8px 0 8px 24px;
}

.option-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  margin-bottom: 4px;
}

.option-item:hover:not(.disabled) {
  background: rgb(var(--primary-color) / 0.06);
}

.option-item.selected {
  background: rgb(var(--primary-color) / 0.06);
}

.option-item.disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.option-checkbox {
  flex-shrink: 0;
}

.option-radio {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.radio-dot {
  width: 12px;
  height: 12px;
  border: 2px solid var(--line-color);
  border-radius: 50%;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.radio-dot.active {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color));
  box-shadow: 0 0 0 2px rgba(0, 136, 254, 0.2);
}

.option-label {
  flex: 1;
  font-size: 13px;
  color: var(--text-1);
}

.check-icon {
  color: rgb(var(--primary-color));
  flex-shrink: 0;
}

.panel-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-top: 1px solid var(--line-color);
  background: var(--hover-bg-color);
  border-radius: 0 0 12px 12px;
}

.footer-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.footer-right {
  display: flex;
  align-items: center;
}

.selected-info {
  font-size: 12px;
  color: var(--text-3);
}

:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-input) {
  border-radius: 6px;
}

/* 滚动条样式 */
:deep(.n-scrollbar-container) {
  border-radius: 0 0 12px 12px;
}

:deep(.n-scrollbar-rail) {
  right: 8px;
}

/* 响应式布局 */
@media (max-width: 768px) {
  .panel-header {
    flex-wrap: wrap;
    gap: 8px;
  }

  .selected-tags-wrapper {
    flex-direction: column;
    align-items: flex-start;
  }

  .selected-tags {
    margin-right: 0;
    margin-bottom: 8px;
  }

  .group-actions {
    display: none;
  }
}
</style>

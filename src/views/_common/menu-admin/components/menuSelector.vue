/** * 菜单选择器组件 * 用于在其他页面中选择菜单 */
<script setup lang="ts">
import { computed, h, ref, watch } from 'vue';
import { NButton, NCard, NEmpty, NIcon, NInput, NModal, NSpace, NSpin, NTree, useMessage } from 'naive-ui';
import type { TreeSelectOption } from 'naive-ui';
import { type MenuItem, fetchGetMenuByMenuType, fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import { $t } from '@/locales';

const props = defineProps<{
  /** 选中数量限制，0表示不限制 */
  limit?: number;
  /** 是否可见 */
  visible?: boolean;
  /** 初始化时选中的菜单ID列表 */
  selectedIds?: (string | number)[];
}>();

const emit = defineEmits<{
  (e: 'ok', menus: MenuItem[]): void;
  (e: 'update:visible', visible: boolean): void;
  (e: 'cancel'): void;
}>();

defineOptions({
  name: 'MenuSelector'
});

const message = useMessage();

// 加载状态
const loading = ref(false);

// 搜索关键词
const searchKeyword = ref('');

// 菜单类型列表
const menuTypeList = ref<MenuItem[]>([]);

// 当前选中的菜单类型
const currentType = ref<string | number | null>(null);

// 菜单树数据
const menuTreeData = ref<TreeSelectOption[]>([]);

// 展开的键
const expandedKeys = ref<string[]>([]);

// 选中的菜单
const selectedMenus = ref<MenuItem[]>([]);
const selectedKeys = ref<(string | number)[]>([]);

// 加载菜单类型
async function loadMenuTypes() {
  try {
    const res = await fetchGetMenuTypeList();
    if (res.data && res.data.length > 0) {
      menuTypeList.value = res.data;
      currentType.value = menuTypeList.value[0].id ?? null;
      await loadMenuTree();
    }
  } catch (error) {
    console.error('加载菜单类型失败:', error);
  }
}

// 加载菜单树
async function loadMenuTree() {
  if (!currentType.value) return;

  loading.value = true;
  try {
    const res = await fetchGetMenuByMenuType(String(currentType.value));
    if (res.data) {
      menuTreeData.value = buildTree(res.data.menuList ?? []);
      // 默认展开第一层
      if (menuTreeData.value.length > 0) {
        expandedKeys.value = menuTreeData.value.map(item => item.key as string);
      }
    }
  } catch (error) {
    console.error('加载菜单树失败:', error);
  } finally {
    loading.value = false;
  }
}

// 构建树形结构
function buildTree(data: any[]): TreeSelectOption[] {
  return data.map(item => ({
    key: String(item.id),
    label: item.name,
    children: item.children && item.children.length > 0 ? buildTree(item.children) : undefined,
    isLeaf: !item.children || item.children.length === 0,
    data: item
  }));
}

// 切换菜单类型
async function handleTypeChange(typeId: string | number) {
  currentType.value = typeId;
  await loadMenuTree();
}

// 处理节点选择
function handleSelect(keys: Array<string | number>, option: Array<TreeSelectOption | null>) {
  const selected = option
    .filter((opt): opt is TreeSelectOption => Boolean(opt))
    .map(opt => opt.data as MenuItem)
    .filter(Boolean);
  selectedMenus.value = selected;
  selectedKeys.value = keys;
}

// 移除已选菜单
function handleRemove(id: string | number) {
  const index = selectedMenus.value.findIndex(m => m.id === id);
  if (index > -1) {
    selectedMenus.value.splice(index, 1);
  }
  selectedKeys.value = selectedKeys.value.filter(k => k !== id);
}

// 处理确定
function handleOk() {
  if (selectedMenus.value.length === 0) {
    message.warning('请先选择菜单');
    return;
  }
  if (props.limit && props.limit > 0 && selectedMenus.value.length > props.limit) {
    message.warning(`最多只能选择 ${props.limit} 个菜单`);
    return;
  }
  emit('ok', selectedMenus.value);
  emit('update:visible', false);
  // 重置状态
  selectedMenus.value = [];
  selectedKeys.value = [];
}

// 处理取消
function handleCancel() {
  emit('update:visible', false);
  emit('cancel');
  // 重置状态
  selectedMenus.value = [];
  selectedKeys.value = [];
}

// 过滤树节点
const filteredTreeData = computed(() => {
  if (!searchKeyword.value) return menuTreeData.value;

  const keyword = searchKeyword.value.toLowerCase();

  const filterNode = (nodes: TreeSelectOption[]): TreeSelectOption[] => {
    const result: TreeSelectOption[] = [];

    for (const node of nodes) {
      if ((node.label as string).toLowerCase().includes(keyword)) {
        result.push(node);
      } else if (node.children && node.children.length > 0) {
        const filteredChildren = filterNode(node.children);
        if (filteredChildren.length > 0) {
          result.push({
            ...node,
            children: filteredChildren
          });
        }
      }
    }
    return result;
  };

  return filterNode(menuTreeData.value);
});

// 监听visible变化
watch(
  () => props.visible,
  newVal => {
    if (newVal) {
      // 重置状态
      selectedMenus.value = [];
      selectedKeys.value = [];
      searchKeyword.value = '';
      // 加载数据
      if (menuTypeList.value.length === 0) {
        loadMenuTypes();
      } else if (menuTypeList.value.length > 0 && !currentType.value) {
        currentType.value = menuTypeList.value[0].id ?? null;
        loadMenuTree();
      }
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="选择菜单"
    :style="{ width: '900px', maxHeight: '80vh' }"
    :mask-closable="false"
    @update:show="val => emit('update:visible', val)"
  >
    <NSpin :loading="loading">
      <div class="menu-selector">
        <!-- 左侧：菜单类型 -->
        <div class="selector-left">
          <div class="type-list">
            <div
              v-for="item in menuTypeList"
              :key="item.id"
              class="type-item"
              :class="{ active: currentType === item.id }"
              role="button"
              tabindex="0"
              @click="handleTypeChange(item.id ?? '')"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              {{ item.name }}
            </div>
          </div>
        </div>

        <!-- 中间：菜单树 -->
        <div class="selector-center">
          <NInput v-model:value="searchKeyword" placeholder="搜索菜单..." clearable style="margin-bottom: 12px" />
          <NEmpty v-if="filteredTreeData.length === 0" description="暂无菜单数据" />
          <NTree
            v-else
            v-model:expanded-keys="expandedKeys"
            v-model:selected-keys="selectedKeys"
            :data="filteredTreeData"
            block-line
            selectable
            expand-on-click
            virtual-scroll
            @update:selected-keys="handleSelect"
          />
        </div>

        <!-- 右侧：已选菜单 -->
        <div class="selector-right">
          <div class="selected-header">
            已选菜单
            <span v-if="selectedMenus.length > 0">({{ selectedMenus.length }})</span>
          </div>
          <div class="selected-list">
            <div v-for="menu in selectedMenus" :key="menu.id" class="selected-item">
              <span class="selected-name">{{ menu.name }}</span>
              <NButton
                size="tiny"
                quaternary
                type="error"
                :aria-label="$t('common.ariaLabel.close')"
                @click="handleRemove(menu.id ?? '')"
              >
                <template #icon>
                  <span class="i-ant-design-close-outlined" />
                </template>
              </NButton>
            </div>
            <NEmpty v-if="selectedMenus.length === 0" description="未选择任何菜单" />
          </div>
        </div>
      </div>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleOk">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.menu-selector {
  display: flex;
  gap: 16px;
  height: 400px;
}

.selector-left {
  width: 150px;
  flex-shrink: 0;
  border-right: 1px solid var(--line-color);
  padding-right: 16px;
}

.type-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.type-item {
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.type-item:hover {
  background: var(--hover-bg-color);
}

.type-item.active {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

.selector-center {
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.selector-right {
  width: 180px;
  flex-shrink: 0;
  border-left: 1px solid var(--line-color);
  padding-left: 16px;
}

.selected-header {
  font-weight: 500;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.selected-list {
  overflow-y: auto;
  max-height: 350px;
}

.selected-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  margin-bottom: 4px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  font-size: 13px;
}

.selected-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

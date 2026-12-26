<script setup lang="ts">
/**
 * 菜单选择器组件
 * - 左侧树形结构
 * - 搜索功能
 * - 单选/多选模式
 */
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import { NButton, NCard, NEmpty, NGrid, NGridItem, NInput, NModal, NSpin, NTag, NTree } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import {
  DEFAULT_MENU_CHANGED_EVENT,
  fetchGetMenuByMenuType,
  fetchGetMenuTypeList
} from '@/service/api/system/menu-admin';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  modelValue: () => [],
  single: false,
  limit: 0,
  zIndex: 1200
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'update:modelValue', value: MenuItem[]): void;
  (e: 'confirm', value: MenuItem[]): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'MenuSelectorModal' });

/**
 * 模块级菜单树缓存（Promise 单例）
 * - 首次调用 loadMenuTree 发起真实请求，后续复用同一个 Promise
 * - 菜单数据变更时（DEFAULT_MENU_CHANGED_EVENT）自动失效，保证数据实时性
 * - 请求失败时不缓存，下次调用自动重试
 */
let menuTreeCachePromise: Promise<TreeOption[]> | null = null;

function invalidateMenuTreeCache() {
  menuTreeCachePromise = null;
}

// 监听菜单数据变更事件，自动失效缓存
if (typeof window !== 'undefined') {
  window.addEventListener(DEFAULT_MENU_CHANGED_EVENT, invalidateMenuTreeCache);
}

interface Props {
  /** 弹窗是否可见 */
  visible: boolean;
  /** 绑定值 - 已选中的菜单列表 */
  modelValue?: MenuItem[];
  /** 是否单选 */
  single?: boolean;
  /** 最大选择数量，0表示不限制 */
  limit?: number;
  /** 弹窗层级 */
  zIndex?: number;
}

interface MenuItem {
  id: string | number;
  menuId?: string | number;
  name: string;
  title?: string;
  label?: string;
  parentId?: string | number;
  children?: MenuItem[];
  hasChildren?: boolean;
  isLeaf?: boolean;
}

const message =
  window.$message ||
  (console.warn('message not available'),
  {
    warning: (msg: string) => alert(msg),
    success: (msg: string) => {
      // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
    },
    error: (msg: string) => console.error(msg)
  });

/** 搜索关键字 */
const searchText = ref('');
/** 树形数据 */
const treeData = ref<TreeOption[]>([]);
/** 加载状态 */
const loading = ref(false);
/** 已选中的菜单列表（统一 {id, name} 格式，兼容调用方） */
const selectedMenus = ref<any[]>([]);

const treeRef = ref<any>(null);

/**
 * 将平铺菜单节点按 parentId 组装成嵌套树
 * 逻辑与 nodeTable.vue 的 buildTree 一致
 */
function buildMenuTree(data: any[]): TreeOption[] {
  const list = Array.isArray(data) ? data : [];
  const hasNestedChildren = list.some(item => Array.isArray(item?.children) && item.children.length > 0);

  if (!hasNestedChildren) {
    const normalized = list
      .map(item => {
        const idRaw = item?.id ?? item?.menuId ?? item?.idLong;
        const parentRaw = item?.parentId ?? item?.parentIdLong ?? item?.parent?.id ?? item?.parent?.menuId ?? null;
        const id = idRaw == null ? '' : String(idRaw);
        const parentId = parentRaw == null || parentRaw === '' ? '0' : String(parentRaw);
        const menuName = item?.name ?? item?.menuName ?? item?.menu_name ?? '';
        return { raw: item, id, parentId, label: menuName, sort: Number(item?.sort ?? item?.orderNum ?? 0) };
      })
      .filter(item => Boolean(item.id) && item.id !== 'undefined' && item.id !== 'null');

    const byId = new Map<string, (typeof normalized)[number]>();
    normalized.forEach(item => byId.set(item.id, item));

    const childrenMap = new Map<string, typeof normalized>();
    normalized.forEach(item => {
      const key = item.parentId || '0';
      const bucket = childrenMap.get(key) || [];
      bucket.push(item);
      childrenMap.set(key, bucket);
    });

    const rootIds = normalized
      .filter(item => {
        if (item.parentId === '0' || item.parentId === '1' || item.parentId === item.id) return true;
        return !byId.has(item.parentId);
      })
      .sort((a, b) => a.sort - b.sort)
      .map(item => item.id);

    const visited = new Set<string>();
    const buildByParent = (pid: string): TreeOption[] => {
      const bucket = (childrenMap.get(pid) || []).sort((a, b) => a.sort - b.sort);
      return bucket.map(item => {
        visited.add(item.id);
        const children = buildByParent(item.id);
        return {
          key: item.id,
          label: item.label,
          children: children.length > 0 ? children : undefined,
          isLeaf: children.length === 0,
          data: item.raw
        } as TreeOption;
      });
    };

    const roots: TreeOption[] = [];
    rootIds.forEach(rootId => {
      const rootItem = byId.get(rootId);
      if (!rootItem) return;
      visited.add(rootItem.id);
      const children = buildByParent(rootItem.id);
      roots.push({
        key: rootItem.id,
        label: rootItem.label,
        children: children.length > 0 ? children : undefined,
        isLeaf: children.length === 0,
        data: rootItem.raw
      } as TreeOption);
    });

    const orphans = normalized
      .filter(item => !visited.has(item.id))
      .sort((a, b) => a.sort - b.sort)
      .map(item => ({ key: item.id, label: item.label, isLeaf: true, data: item.raw }) as TreeOption);

    const unique = new Map<string, TreeOption>();
    [...roots, ...orphans].forEach(node => unique.set(String(node.key), node));
    return Array.from(unique.values());
  }

  return list.map(item => ({
    key: String(item.id ?? item.menuId),
    label: item.name ?? item.menuName,
    children: item.children && item.children.length > 0 ? buildMenuTree(item.children) : undefined,
    isLeaf: !item.children || item.children.length === 0,
    data: item
  }));
}

/**
 * 加载所有菜单套及菜单节点（带模块级 Promise 缓存）
 * 1. 有缓存直接复用，避免重复请求
 * 2. 无缓存时调用 fetchGetMenuTypeList 获取所有菜单类型（菜单套）
 * 3. 对每个菜单套并发调用 fetchGetMenuByMenuType 获取其菜单树
 * 4. 将每个菜单套作为顶级节点，其下挂该套的菜单节点树
 */
async function loadMenuTree() {
  // 有缓存直接复用
  if (menuTreeCachePromise) {
    loading.value = true;
    try {
      treeData.value = await menuTreeCachePromise;
    } finally {
      loading.value = false;
    }
    return;
  }

  loading.value = true;

  // 创建新缓存 Promise
  menuTreeCachePromise = (async () => {
    try {
      const typeList = await fetchGetMenuTypeList();
      const types = (typeList as any)?.data ?? typeList ?? [];
      if (!Array.isArray(types) || types.length === 0) {
        return [];
      }

      // 并发获取每个菜单套的菜单树
      const results = await Promise.all(
        types.map(async (type: any) => {
          const typeId = String(type.idStr ?? type.id ?? '');
          const typeName = type.name ?? '未命名菜单';
          if (!typeId) return null;
          try {
            const res = await fetchGetMenuByMenuType(typeId, { isShow: 1 });
            const raw = (res as any)?.data?.menuList ?? (res as any)?.menuList ?? [];
            const children = buildMenuTree(raw);
            return {
              key: `tier_${typeId}`,
              label: typeName,
              children: children.length > 0 ? children : undefined,
              isLeaf: children.length === 0,
              data: type
            } as TreeOption;
          } catch {
            return null;
          }
        })
      );

      return results.filter((r): r is TreeOption => r !== null);
    } catch (err) {
      // 失败不缓存，下次自动重试
      menuTreeCachePromise = null;
      throw err;
    }
  })();

  try {
    treeData.value = await menuTreeCachePromise;
  } catch (err) {
    console.error('加载菜单树失败', err);
    treeData.value = [];
  } finally {
    loading.value = false;
  }
}

/** 防抖搜索 */
const debouncedSearch = useDebounceFn(() => {
  if (treeRef.value) {
    treeRef.value.filter(searchText.value);
  }
}, 300);

function handleSearchInput() {
  debouncedSearch();
}

/** 树节点过滤（按 label 字段匹配） */
function filterTreeNode(query: string, node: TreeOption): boolean {
  if (!query) return true;
  const label = String(node.label ?? '');
  return label.toLowerCase().includes(query.toLowerCase());
}

/** 清空 */
function handleClearAll() {
  selectedMenus.value = [];
  if (treeRef.value) {
    treeRef.value.setCheckedKeys([]);
  }
}

/**
 * 将 TreeOption 转换为 {id, name} 格式
 * 过滤掉菜单套节点（key 以 tier_ 开头的是菜单套分组，不可选）
 */
function toMenuOption(node: TreeOption): any | null {
  const key = String(node.key ?? '');
  if (key.startsWith('tier_')) return null;
  return { id: key, name: node.label ?? '', data: node.data };
}

/** 节点选中变化 */
function handleCheck(keys: (string | number)[], options: Array<TreeOption | null>) {
  setTimeout(() => {
    // naive 回传选项类型含 null，实际勾选节点均为 TreeOption；边界收窄后保持原处理逻辑
    const treeOptions = options as TreeOption[];
    // 过滤掉菜单套节点，转换为 {id, name} 格式
    const menuOptions = treeOptions.map(toMenuOption).filter((o): o is any => o !== null);

    if (props.single) {
      if (menuOptions.length > 1) {
        const lastOption = menuOptions[menuOptions.length - 1];
        selectedMenus.value = [lastOption];
        if (treeRef.value) {
          treeRef.value.setCheckedKeys([lastOption.id]);
        }
      } else {
        selectedMenus.value = menuOptions;
      }
    } else if (props.limit > 0 && menuOptions.length > props.limit) {
      const limitedOptions = menuOptions.slice(0, props.limit);
      selectedMenus.value = limitedOptions;
      if (treeRef.value) {
        treeRef.value.setCheckedKeys(limitedOptions.map(o => o.id));
      }
    } else {
      selectedMenus.value = menuOptions;
    }
  }, 100);
}

/** 移除已选项 */
function handleRemoveMenu(menuId: string | number) {
  selectedMenus.value = selectedMenus.value.filter(m => m.id !== menuId);
  if (treeRef.value) {
    treeRef.value.setChecked(menuId, false);
  }
}

/** 确认选择 */
function handleConfirm() {
  emit('update:modelValue', [...selectedMenus.value]);
  emit('confirm', [...selectedMenus.value]);
  handleClose();
}

/** 关闭窗口 */
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

/** 取消 */
function handleCancel() {
  handleClose();
}

/** 初始化选中值 */
function initSelectedMenus() {
  if (props.modelValue && props.modelValue.length > 0) {
    selectedMenus.value = [...props.modelValue];
    nextTick(() => {
      if (treeRef.value) {
        treeRef.value.setCheckedKeys(props.modelValue!.map(m => m.id));
      }
    });
  } else {
    selectedMenus.value = [];
  }
}

/** 监听visible变化 - 每次打开重新加载菜单数据，确保最新 */
watch(
  () => props.visible,
  newVal => {
    if (newVal) {
      searchText.value = '';
      initSelectedMenus();
      loadMenuTree();
    }
  }
);

/** 监听外部modelValue变化 */
watch(
  () => props.modelValue,
  () => {
    if (props.visible) {
      initSelectedMenus();
    }
  },
  { deep: true }
);

onMounted(() => {
  loadMenuTree();
});
</script>

<template>
  <NModal
    :show="visible"
    :z-index="zIndex"
    preset="card"
    title="选择菜单"
    class="menu-selector-modal"
    :style="{ width: '800px' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <NGrid :cols="24" :x-gap="16" :y-gap="16">
      <!-- 左侧菜单树 -->
      <NGridItem :span="10">
        <NCard title="" :bordered="false" size="small" class="menu-tree-card">
          <template #header-extra>
            <div class="tree-header-actions">
              <NInput
                v-model:value="searchText"
                placeholder="搜索菜单名称"
                size="small"
                clearable
                @input="handleSearchInput"
              >
                <template #prefix>
                  <i class="i-tabler-search" />
                </template>
              </NInput>
              <NButton size="small" :disabled="single" @click="handleClearAll">清空</NButton>
            </div>
          </template>

          <div class="menu-tree-container">
            <NSpin :show="loading">
              <NTree
                ref="treeRef"
                :data="treeData"
                label-field="label"
                key-field="key"
                block-line
                checkable
                expand-on-click
                :filter="filterTreeNode"
                virtual-scroll
                @update:checked-keys="handleCheck"
              />
            </NSpin>
          </div>
        </NCard>
      </NGridItem>

      <!-- 右侧已选菜单 -->
      <NGridItem :span="14">
        <NCard title="已选菜单" :bordered="false" size="small" class="menu-selected-card">
          <template #header-extra>
            <NTag type="info" size="small">{{ selectedMenus.length }} 个</NTag>
          </template>

          <div class="menu-selected-container">
            <template v-if="selectedMenus.length > 0">
              <div v-for="menu in selectedMenus" :key="menu.id" class="menu-tag-item">
                <NTag type="primary" closable @close="handleRemoveMenu(menu.id)">
                  {{ menu.name }}
                </NTag>
              </div>
            </template>
            <NEmpty v-else description="尚未选择菜单" size="small" />
          </div>
        </NCard>
      </NGridItem>
    </NGrid>

    <template #footer>
      <div class="modal-footer">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确定</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.menu-selector-modal {
  user-select: none;
}

.tree-header-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.tree-header-actions :deep(.n-input) {
  width: 150px;
}

.menu-tree-card {
  height: 500px;
}

.menu-tree-container {
  height: 420px;
  overflow-y: auto;
}

.menu-selected-card {
  height: 500px;
}

.menu-selected-container {
  height: 420px;
  overflow-y: auto;
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 8px;
  padding: 8px;
}

.menu-tag-item {
  margin-bottom: 4px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

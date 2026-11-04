<script setup lang="ts">
/**
 * 节点树表格
 */
import { computed, h, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NSpin,
  NTree,
  useMessage
} from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import type { MenuItem } from '@/service/api/system/menu-admin';
import {
  fetchDeleteMenu,
  fetchGetMenu,
  fetchGetMenuByMenuType,
  fetchSaveMenuNode,
  fetchUpdateSort
} from '@/service/api/system/menu-admin';
// 20261028-陈伟华-复用侧栏的图标解析口径，让「编辑节点」树行首也显示菜单图标
import { resolveMenuIcon } from '../defaultMenu';

const props = defineProps<{
  /** 当前菜单类型ID */
  idMenu?: string | number;
  /** 外部刷新新节点标识 */
  refreshToken?: number | string;
  /** 20261104-chenweihua-节点名称搜索关键词，为空时展示完整节点树 */
  keyword?: string;
}>();

const emit = defineEmits<{
  (e: 'nodeTable', data: any): void;
  (e: 'append', parentId: string | number): void;
  (e: 'menuTree', treeData: TreeOption[]): void;
}>();

const message = useMessage();

function unwrapPayload(res: any) {
  if (res == null) return null;
  if (typeof res === 'object' && 'data' in res) {
    return (res as any).data;
  }
  return res;
}

function isApiSuccess(res: any) {
  // 20261028-陈伟华-"假成功"修复（与 addChild.vue 同一处缺陷的另两份副本）：
  // 菜单相关请求走 createFlatRequest（flat 模式），返回结构是 { data, error, response }，
  // 业务码在 res.data.code 而不是 res.code。原实现 `code == null` 兜底 → res.code 恒为
  // undefined → 条件恒真，于是 HTTP 层失败（重命名/删除/排序根本没落库）也提示"已更新"。
  // flat 模式下 error 就是唯一失败判据；只有非 flat 的裸响应才回退看 code，
  // 且 code 缺失一律按失败处理（宁可误报失败，绝不伪装成功）。
  if (res && typeof res === 'object' && 'error' in res) return !res.error;
  const code = res?.code ?? res?.data?.code;
  return code === '0' || code === 0 || code === 200 || code === '200' || code === '0000';
}

// 树形数据
const treeData = ref<TreeOption[]>([]);

// 展开的节点
const expandedKeys = ref<string[]>([]);

// ==================== 节点名称搜索 ====================
// 20261104-chenweihua-弹窗头部搜索框只过滤展示数据，不改动 treeData 原始数据，
// 清空关键词即可恢复完整树，避免搜索状态下误删/误改节点。

/** 规范化后的搜索词（小写、去首尾空格） */
const searchKeyword = computed(() =>
  String(props.keyword ?? '')
    .trim()
    .toLowerCase()
);

/**
 * 递归过滤树：自身命中则整枝保留（保留原有子节点作为上下文），
 * 仅子孙命中则保留当前节点并挂上过滤后的子节点，保证能顺着父级找到命中的深层节点。
 */
function filterTree(nodes: TreeOption[], kw: string): TreeOption[] {
  const result: TreeOption[] = [];
  nodes.forEach(node => {
    if (
      String(node.label ?? '')
        .toLowerCase()
        .includes(kw)
    ) {
      result.push({ ...node });
      return;
    }
    const children = Array.isArray(node.children) ? filterTree(node.children as TreeOption[], kw) : [];
    if (children.length > 0) result.push({ ...node, children });
  });
  return result;
}

/** 收集过滤结果里所有可展开节点的 key，搜索时全部展开，命中项无需再手动点开 */
function collectExpandableKeys(nodes: TreeOption[]): string[] {
  const keys: string[] = [];
  nodes.forEach(node => {
    if (Array.isArray(node.children) && node.children.length > 0) {
      keys.push(String(node.key));
      keys.push(...collectExpandableKeys(node.children as TreeOption[]));
    }
  });
  return keys;
}

/** 实际渲染的树数据（无关键词时直接用原始树） */
const displayTree = computed<TreeOption[]>(() =>
  searchKeyword.value ? filterTree(treeData.value, searchKeyword.value) : treeData.value
);

/** 关键词变化时同步展开状态：搜索态展开全部，退出搜索态恢复默认收起 */
watch(searchKeyword, () => {
  expandedKeys.value = searchKeyword.value ? collectExpandableKeys(displayTree.value) : [];
});

// 编辑状态
const editingNodes = ref<Map<string, { editingName?: boolean }>>(new Map());

// 编辑中的值
const editingName = ref('');

/** 加载数据 */
function loadData() {
  if (!props.idMenu) return;
  fetchGetMenuByMenuType(String(props.idMenu), { isShow: 1 })
    .then((res: any) => {
      const raw = (res as any)?.data?.menuList ?? (res as any)?.menuList ?? (Array.isArray(res) ? res : []);
      treeData.value = buildTree(raw);
      // 20261101-chenweihua-弹窗默认只展示一级菜单，子节点由用户点击展开
      // 20261104-chenweihua-搜索态下重新加载（如新增/改名后）继续保持展开命中链，否则恢复默认收起
      expandedKeys.value = searchKeyword.value ? collectExpandableKeys(displayTree.value) : [];
      emit('menuTree', treeData.value);
    })
    .catch(() => {
      treeData.value = [];
      expandedKeys.value = [];
    });
}

/** 根据返回数据构建树形结构，若已是嵌套则直接返回；若为平铺则按 parentId 组装成嵌套列表 */
function buildTree(data: any[]): TreeOption[] {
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
        return {
          raw: item,
          id,
          parentId,
          label: menuName,
          sort: Number(item?.sort ?? item?.orderNum ?? 0)
        };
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
          sort: item.sort,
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
        sort: rootItem.sort,
        children: children.length > 0 ? children : undefined,
        isLeaf: children.length === 0,
        data: rootItem.raw
      } as TreeOption);
    });

    const orphans = normalized
      .filter(item => !visited.has(item.id))
      .sort((a, b) => a.sort - b.sort)
      .map(
        item =>
          ({
            key: item.id,
            label: item.label,
            sort: item.sort,
            children: undefined,
            isLeaf: true,
            data: item.raw
          }) as TreeOption
      );

    const unique = new Map<string, TreeOption>();
    [...roots, ...orphans].forEach(node => unique.set(String(node.key), node));
    return Array.from(unique.values());
  }

  return list.map(item => ({
    key: String(item.id ?? item.menuId),
    label: item.name ?? item.menuName,
    sort: item.sort ?? item.orderNum ?? 0,
    children: item.children && item.children.length > 0 ? buildTree(item.children) : undefined,
    isLeaf: !item.children || item.children.length === 0,
    data: item
  }));
}

/** 监听idMenu变化 */
watch(
  () => props.idMenu,
  () => {
    loadData();
  },
  { immediate: true }
);

/** 监听外部刷新新节点标识 */
watch(
  () => props.refreshToken,
  () => {
    loadData();
  }
);

/** 开始编辑名称 */
function startEditName(node: TreeOption) {
  editingName.value = String(node.label || '');
  setEditing(node.key as string, 'editingName', true);
}

/** 开始编辑排序 */
function startEditSort(node: TreeOption) {
  editingSort.value = String(node.sort || 0);
  setEditing(node.key as string, 'editingSort', true);
}

/** 设置编辑状态 */
function setEditing(key: string, field: 'editingName', value: boolean) {
  const node = editingNodes.value.get(key) || {};
  (node as any)[field] = value;
  editingNodes.value.set(key, node);
  editingNodes.value = new Map(editingNodes.value);
}

/** 是否在编辑 */
function isEditing(key: string, field: 'editingName'): boolean {
  const node = editingNodes.value.get(key);
  return Boolean(node && (node as any)[field]);
}

/** 取消编辑 */
function cancelEdit(key: string) {
  editingNodes.value.delete(key);
  editingNodes.value = new Map(editingNodes.value);
}

/** 保存名称 */
function saveName(node: TreeOption) {
  if (!editingName.value.trim()) {
    message.warning('名称不能为空');
    return;
  }
  fetchGetMenu(node.key as string)
    .then((res: any) => {
      const data = res?.data || res;
      if (data) {
        data.menuName = editingName.value;
        fetchSaveMenuNode(data)
          .then((saveRes: any) => {
            if (isApiSuccess(saveRes)) {
              message.success('名称已更新');
              loadData();
            } else {
              message.error(saveRes?.msg || saveRes?.message || '保存失败');
            }
          })
          .catch(() => {
            message.error('保存失败');
          });
      }
    })
    .catch(() => {
      message.error('获取数据失败');
    });
  cancelEdit(node.key as string);
}

/** 新增子节点 */
function handleAppend(node: TreeOption) {
  emit('append', node.key as string);
}

/** 编辑节点 */
function handleEdit(node: TreeOption) {
  fetchGetMenu(node.key as string).then((res: any) => {
    const data = res?.data || res;
    if (data) {
      emit('nodeTable', data);
    } else {
      message.error((res as any)?.message || '获取数据失败');
    }
  });
}

/** 删除节点 */
function handleDelete(node: TreeOption) {
  if (!node.isLeaf) {
    message.warning('请先删除子节点');
    return;
  }
  fetchDeleteMenu(node.key as string).then((res: any) => {
    if (isApiSuccess(res)) {
      message.success('删除成功');
      loadData();
    } else {
      message.error((res as any)?.msg || (res as any)?.message || '删除失败');
    }
  });
}

// 排序相关
const editingSort = ref('');

function startEditSortFn(node: TreeOption) {
  editingSort.value = String(node.sort || 0);
  setEditing(node.key as string, 'editingSort', true);
}

function isEditingSort(key: string): boolean {
  const node = editingNodes.value.get(key);
  return Boolean(node && node.editingSort);
}

function saveSort(node: TreeOption) {
  const sortNum = Number(editingSort.value);
  if (isNaN(sortNum)) {
    message.warning('排序值必须是数字');
    return;
  }
  fetchUpdateSort(node.key as string, sortNum)
    .then((res: any) => {
      if (isApiSuccess(res)) {
        message.success('排序已更新');
        loadData();
      } else {
        message.error(res?.msg || res?.message || '更新排序失败');
      }
    })
    .catch(() => {
      message.error('更新排序失败');
    });
  cancelEdit(node.key as string);
}

// 预览相关
const previewVisible = ref(false);
const previewLoading = ref(false);
const previewData = ref<any>(null);

function handlePreview(node: TreeOption) {
  previewVisible.value = true;
  previewLoading.value = true;
  previewData.value = null;
  fetchGetMenu(node.key as string)
    .then((res: any) => {
      const data = res?.data || res;
      if (data) {
        // 兼容 orderNum 与 sort 字段名
        if (data.orderNum != null && data.sort == null) {
          data.sort = data.orderNum;
        }
      }
      previewData.value = data;
    })
    .catch(() => {
      message.error('获取数据失败');
    })
    .finally(() => {
      previewLoading.value = false;
    });
}

function closePreview() {
  previewVisible.value = false;
  previewData.value = null;
}

function handleOpenLink() {
  if (!previewData.value) return;
  const url = previewData.value.href || previewData.value.path || previewData.value.url || '';
  if (url) {
    if (url.startsWith('http')) {
      window.open(url, '_blank');
    } else {
      window.open(url, '_blank');
    }
  } else {
    message.warning('无效路径地址');
  }
}

/** 渲染标签 */
function renderLabel({ option }: { option: TreeOption }) {
  const key = String(option.key);
  const edName = isEditing(key, 'editingName');

  if (edName) {
    return h('div', { class: 'node-label-wrap' }, [
      h('span', { class: 'inline-edit' }, [
        h(NInput, {
          size: 'small',
          value: editingName.value,
          'onUpdate:value': (v: string) => {
            editingName.value = v;
          },
          style: { width: '180px', marginRight: '4px' },
          onKeyup: (e: KeyboardEvent) => {
            if (e.key === 'Enter') saveName(option);
            if (e.key === 'Escape') cancelEdit(key);
          }
        }),
        h(
          NButton,
          {
            size: 'tiny',
            type: 'primary',
            onClick: (e: MouseEvent) => {
              e.stopPropagation();
              saveName(option);
            }
          },
          { default: () => '确认' }
        )
      ])
    ]);
  }

  // 20261028-陈伟华-行首渲染菜单图标：直接复用侧栏的 resolveMenuIcon（defaultMenu.ts），
  // 口径与首页左侧菜单完全一致 —— structure=1/2 且 structureValue 非空时用图标/图片，
  // 否则回退 icon 字段，未配置则不渲染、不占位。
  // 此前这里只有纯文字：用户配好图标后必须回首页才能确认是否生效，在本页无从自查，
  // 也正是「配了图标看不见 → 以为没保存」被反复误判的原因之一。
  // 图标数据取自 node.data（buildTree 挂的原始行，含 structure/structureValue/icon），无需额外请求。
  const iconRenderer = resolveMenuIcon((option as any).data as MenuItem);

  return h('div', { class: 'node-label-wrap' }, [
    ...(iconRenderer ? [h('span', { class: 'node-icon' }, iconRenderer() as any)] : []),
    h(
      'span',
      {
        class: 'node-name',
        onClick: (e: MouseEvent) => {
          e.stopPropagation();
          startEditName(option);
        }
      },
      String(option.label || '')
    )
  ]);
}

/** 渲染操作按钮 */
function renderSuffix({ option }: { option: TreeOption }) {
  const rawData = (option as any).data;
  const hasLink = rawData?.path || rawData?.url;
  const children: ReturnType<typeof h>[] = [
    h(
      NButton,
      {
        size: 'tiny',
        quaternary: true,
        type: 'default',
        onClick: () => handleAppend(option)
      },
      { default: () => '新建子节点' }
    ),
    h(
      NButton,
      {
        size: 'tiny',
        quaternary: true,
        type: 'primary',
        onClick: () => handleEdit(option)
      },
      { default: () => '编辑' }
    ),
    h(
      NButton,
      {
        size: 'tiny',
        quaternary: true,
        type: 'info',
        onClick: () => handlePreview(option)
      },
      { default: () => '预览' }
    )
  ];

  if (hasLink) {
    children.push(
      h(
        NButton,
        {
          size: 'tiny',
          quaternary: true,
          type: 'success',
          onClick: () => openNodeLink(rawData)
        },
        { default: () => '跳转' }
      )
    );
  }

  if (option.isLeaf) {
    children.push(
      h(
        NPopconfirm,
        {
          onPositiveClick: () => handleDelete(option)
        },
        {
          trigger: () =>
            h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                type: 'error'
              },
              { default: () => '删除' }
            ),
          default: () => '确认删除了此节点吗'
        }
      )
    );
  }

  return h('div', { class: 'node-actions', onClick: (e: MouseEvent) => e.stopPropagation() }, children);
}

function openNodeLink(data: any) {
  const url = data?.href || data?.path || data?.url || '';
  if (url) {
    if (url.startsWith('http')) {
      window.open(url, '_blank');
    } else {
      window.open(url, '_blank');
    }
  } else {
    message.warning('无效路径地址');
  }
}

function getUrlTypeLabel(type: string | undefined) {
  const map: Record<string, string> = {
    '1': 'URL路径',
    '2': '页面',
    '3': '组件',
    '4': '弹窗',
    '5': '抽屉',
    '6': '应用',
    '7': '事件',
    '8': '流程',
    '9': '分组',
    '10': '系统',
    '11': '视频号'
  };
  return type ? map[type] || type : '-';
}

function getUrlOpenLabel(val: string | undefined) {
  const map: Record<string, string> = {
    '1': '当前页面',
    newPage: '新窗口页面',
    modalWindow: '弹窗',
    '4': '抽屉',
    '5': '新窗口',
    popupBox: '气泡通知'
  };
  return val ? map[val] || val : '-';
}

/**
 * 结构字段文案。
 * 20261028-陈伟华-与表单选项（addChild.vue 的 bageTextOptions）对齐为 文字/图片/图文：
 * 原写作 0:'无'、2:'图标'，与表单和消费端语义（0=文字、1=图片、2=图文，见 defaultMenu.ts）不一致，
 * 预览弹窗里看到的「图标」实际是「图文」，排查配置时会被误导。
 * 后端 ext_data 可能把 structure 序列化成字符串，对象键本就是字符串，索引取值无需转换。
 */
function getStructureLabel(val: number | undefined) {
  const map: Record<number, string> = {
    0: '文字',
    1: '图片',
    2: '图文'
  };
  return val !== undefined && val !== null ? map[val] || String(val) : '-';
}
</script>

<template>
  <div class="node-table">
    <NTree
      v-model:expanded-keys="expandedKeys"
      :data="displayTree"
      block-line
      :render-label="renderLabel"
      :render-suffix="renderSuffix"
      expand-on-click
    />
    <div v-if="displayTree.length === 0" class="empty-tip">
      {{ searchKeyword ? '未找到匹配的节点' : '暂无节点，可点击上方"新建节点"按钮新增' }}
    </div>

    <!-- 预览弹窗 -->
    <NModal
      v-model:show="previewVisible"
      preset="card"
      title="菜单预览"
      :style="{ width: '900px' }"
      :mask-closable="false"
    >
      <NSpin :show="previewLoading">
        <NDescriptions v-if="previewData" :column="2" bordered size="small">
          <NDescriptionsItem label="菜单名称">
            {{ previewData.name || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="排序">
            {{ previewData.sort ?? previewData.orderNum ?? 0 }}
          </NDescriptionsItem>
          <NDescriptionsItem label="是否显示">
            {{ previewData.isShow === 1 ? '是' : '否' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="请求类型">
            {{
              previewData.reqType === '0'
                ? 'GET'
                : previewData.reqType === '1'
                  ? 'POST'
                  : previewData.reqType === '2'
                    ? '文件认证'
                    : '-'
            }}
          </NDescriptionsItem>
          <NDescriptionsItem label="副名称1" :span="2">
            {{ previewData.subNameOne || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="副名称2" :span="2">
            {{ previewData.subNameTwo || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="副名称3" :span="2">
            {{ previewData.subNameThree || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="菜单类型">
            {{ getUrlTypeLabel(previewData.urlType) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="打开方式">
            {{ getUrlOpenLabel(previewData.urlOpen) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="链接地址" :span="2">
            {{ previewData.href || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="新窗口菜单类型">
            {{ getUrlTypeLabel(previewData.linkType) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="新窗口是否显示">
            {{ previewData.showLink === 1 ? '是' : '否' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="新窗口链接地址" :span="2">
            {{ previewData.linkHref || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="微应用">
            {{ previewData.microscale === '1' ? '显示' : '不显示' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="微应用链接">
            {{ previewData.microscaleUrl || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="更多">
            {{ previewData.more === '1' ? '是' : '否' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="推广">
            {{ previewData.showLighting === '1' ? '热' : previewData.showLighting === '2' ? 'NEW热' : '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="结构">
            {{ getStructureLabel(previewData.structure) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="结构参数" :span="2">
            {{ previewData.structureValue || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="路径地址" :span="2">
            <NInput v-if="previewData.href" readonly :value="previewData.href" />
            <span v-else>-</span>
          </NDescriptionsItem>
        </NDescriptions>
        <div v-else style="text-align: center; padding: 20px; color: #999">加载中...</div>
      </NSpin>
      <template #footer>
        <NSpace justify="end">
          <NButton v-if="previewData?.href" type="primary" @click="handleOpenLink">跳转</NButton>
          <NButton @click="closePreview">关闭</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.node-table {
  padding: 4px 0;
  max-height: calc(80vh - 170px);
  overflow: auto;
}

:deep(.n-tree-node-switcher) {
  color: var(--n-text-color-disabled);
  align-self: center;
  margin-top: 0;
}

:deep(.n-tree-node-content__text) {
  width: 100%;
}

:deep(.n-tree-node) {
  min-height: 22px;
}

:deep(.n-tree-node-content) {
  min-height: 22px;
  padding: 0;
  align-items: center;
}

:deep(.n-tree-node-wrapper) {
  width: 100%;
  position: relative;
}

:deep(.n-tree-node-indent) {
  min-width: 20px;
}

:deep(.n-tree-node-children) {
  margin-left: 6px;
  padding-left: 12px;
  border-left: 1px dashed var(--n-border-color);
}

:deep(.n-tree-node-children .n-tree-node-wrapper::before) {
  content: '';
  position: absolute;
  left: -12px;
  top: 14px;
  width: 8px;
  border-top: 1px dashed var(--n-border-color);
}

/* 20261104-chenweihua-以下三个类由 renderLabel 里的 h() 生成，创建时机在 NTree 的渲染作用域，
 * 拿不到本组件的 data-v 属性，写成普通类选择器会被 scoped 编译成 `.x[data-v-xxx]` 而永不命中
 * （实测 display 仍是 inline、margin-right 仍是 0，图标按 baseline 对齐整体偏上 2.8px）。
 * 必须走 :deep()，编译成 `[data-v-xxx] .x`，靠组件根节点 .node-table 的 scope 属性命中。 */
:deep(.node-label-wrap) {
  display: inline-flex;
  align-items: center;
  min-width: 220px;
  /* 统一行高，图标与节点名称共用同一条水平中线，避免图标偏上/偏下 */
  line-height: 20px;
}

/* 行首菜单图标：与文字同高对齐，尺寸由 resolveMenuIcon 按主题 menuIconSize 决定，此处只负责排布 */
:deep(.node-icon) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  height: 20px;
  /* 图标容器不参与基线对齐，SVG 才不会因 baseline 回退到盒底而整体上抬 */
  line-height: 0;
  margin-right: 6px;
}

:deep(.node-name) {
  cursor: pointer;
  color: var(--n-text-color);
  line-height: 20px;
  /* 文字按行高盒子垂直居中，与图标高度盒子对齐 */
  display: inline-flex;
  align-items: center;
}

.empty-tip {
  text-align: center;
  color: #999;
  padding: 24px;
  font-size: 13px;
}

.inline-edit {
  display: inline-flex;
  align-items: center;
}

.node-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  flex-wrap: nowrap;
  min-width: 260px;
  justify-content: flex-end;
}

:deep(.n-tree-node-content__suffix) {
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
  flex-wrap: nowrap;
}

:deep(.node-actions .n-button) {
  padding-left: 6px;
  padding-right: 6px;
  white-space: nowrap;
  flex: 0 0 auto;
}

:deep(.node-actions .n-button .n-button__content) {
  white-space: nowrap;
}
</style>

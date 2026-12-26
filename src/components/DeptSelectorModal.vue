<script setup lang="ts">
/**
 * 部门选择器组件（高性能版）
 * - 左侧树形结构：lazyTree 一次返回完整树，不做懒加载（20261103）
 * - 搜索功能：NTree 内置 pattern + filter 响应式派生（20261103 去掉手动防抖）
 * - 全选/清空功能
 * - 右侧已选部门显示
 * - 单选/多选模式
 * - 支持传入初始值
 * @performance 虚拟滚动、shallowRef、单次取数（全选复用内存中的整棵树，不再多打一次接口）
 */
import { onMounted, ref, shallowRef, watch } from 'vue';
import type { TreeOption } from 'naive-ui';
import { NButton, NCard, NEmpty, NGrid, NGridItem, NInput, NModal, NSpin, NTag, NTree, useMessage } from 'naive-ui';
import { fetchGetDeptTree } from '@/service/api/system/dept';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  modelValue: () => [],
  single: false,
  limit: 0,
  zIndex: 1200
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'update:modelValue', value: DeptItem[]): void;
  (e: 'confirm', value: DeptItem[]): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'DeptSelectorModal' });

interface Props {
  /** 弹窗是否可见 */
  visible: boolean;
  /** 绑定值 - 已选中的部门列表 */
  modelValue?: DeptItem[];
  /** 是否单选 */
  single?: boolean;
  /** 最大选择数量，0表示不限制 */
  limit?: number;
  /** 弹窗层级 */
  zIndex?: number;
}

/** API返回的部门数据格式 */
interface RawDeptItem {
  deptId?: DeptKey;
  id?: DeptKey;
  deptName?: string;
  name?: string;
  label?: string;
  parentId?: DeptKey;
  hasChildren?: boolean;
  isLeaf?: boolean;
  children?: RawDeptItem[];
}

const message = useMessage();

/** 搜索关键字 */
const searchText = ref('');
/** 树形数据 - 使用shallowRef优化大对象 */
const treeData = shallowRef<DeptItem[]>([]);
/**
 * 20261103：原 loadingKeys 只服务于「懒加载子节点」，而 /system/dept/lazyTree 一次就返回
 * 完整递归树、懒加载从未真正生效（详见 loadDeptTree 上方说明），故改为整棵树的加载态，
 * 继续驱动 NSpin，让首次打开弹窗时有正确的 loading。
 */
const treeLoading = ref(false);
/** 已选中的部门列表 */
const selectedDepts = ref<DeptItem[]>([]);
/**
 * 已勾选的部门主键（受控传给 NTree 的 :checked-keys）。
 * 20261103：原实现靠 treeRef.value.setCheckedKeys / setChecked 命令式改勾选态，
 * 而 naive-ui 的 NTree 实例只暴露 handleKeydown / scrollTo / getCheckedData
 * （见 node_modules/naive-ui/es/tree/src/Tree.mjs 的 exposedMethods），
 * 这两个方法根本不存在 —— 全选、清空、超限裁剪、打开回显、移除标签一旦执行就抛
 * TypeError，树上的勾也清不掉。改为受控后，勾选态、右侧已选列表、回显共用一份数据。
 */
const checkedKeys = ref<DeptKey[]>([]);

/**
 * 转换后端数据为树结构
 *
 * 20261103 修复「部门树打开后不显示任何数据」：
 * 1) 补出 key —— NTree 取节点主键只走 node[keyField]（默认 'key'），原数据只有 id，
 *    key 为 undefined 会让 default-expanded-keys 永不命中、勾选态也无从回写。
 *    key 与 id 同值，因此 handleCheck / handleRemoveDept / initSelectedDepts
 *    等按 DeptItem.id 读写的既有逻辑完全不受影响。
 * 2) 部门名继续放在 name，模板上用 label-field="name" 显式声明（NTree 默认读 label）。
 * 3) 移除 hasChildren：原取值逻辑是反的（有子级得 false、叶子得 true），而且它只喂给
 *    模板里两个分支都返回空串的 :render-suffix，是无效数据，一并清除。
 *    isLeaf 保留且逻辑正确 —— NTree 底层的 treemate 会优先读节点的 isLeaf 判定叶子，
 *    可避免叶子节点长出展开箭头并触发「unloaded node but props.onLoad is not specified」告警。
 */
function transformDeptTree(data: RawDeptItem[]): DeptItem[] {
  return data.map(item => {
    const deptKey = item.deptId ?? item.id ?? 0;
    const name = item.deptName || item.label || item.name || '';
    // 空数组归一化成 undefined：否则 NTree 会把叶子当成「已加载但无子级」的空父节点，
    // 长出一个点不动的展开箭头
    const children = item.children?.length ? transformDeptTree(item.children) : undefined;
    return {
      key: deptKey,
      id: deptKey,
      deptId: item.deptId ?? item.id,
      name,
      title: name,
      parentId: item.parentId,
      isLeaf: item.isLeaf ?? !children,
      children
    };
  });
}

/**
 * 加载部门树数据
 *
 * 20261103：接口 GET /system/dept/lazyTree 实测返回的是「已完整递归」的部门数组
 * （节点字段仅 id/parentId/label/weight/disabled/children，叶子不带 children 键），
 * 所以本组件不需要、也不应该再懒加载子级，一次渲染整棵树即可。
 */
async function loadDeptTree() {
  treeLoading.value = true;
  try {
    const { error, data } = await fetchGetDeptTree();
    if (error) return;
    if (data) {
      // 全局 Api.Common.CommonTreeRecord 的递归 children 类型声明有误（children 被写成数组的数组），
      // 与运行时 lazyTree 实际节点结构不一致；这里在边界按本组件 RawDeptItem 归一化，运行时不变。
      treeData.value = transformDeptTree(data as unknown as RawDeptItem[]);
    }
  } catch (err) {
    console.error('加载部门树失败', err);
  } finally {
    treeLoading.value = false;
  }
}

/**
 * 20261103 删除原 loadNode（懒加载子部门）。
 * 原因：1) 模板上挂的是 @load-data，而 naive-ui NTree 的懒加载事件名是 @load
 * （回调签名 (node) => Promise），@load-data 只是被当成无效属性透传，loadNode 从来没被调用过；
 * 2) lazyTree 已一次返回完整树，再按 parentId 过滤 optionselect 只会产出扁平无 children 的
 * 重复节点（还会丢掉 isLeaf 语义），属于有害逻辑。整棵树的渲染交由 default-expand-all 完成。
 */

/**
 * 树节点过滤（NTree 的 filter 回调）
 *
 * 20261103：改为纯响应式派生 —— 删掉 useDebounceFn + treeRef.value.filter()。
 * NTree 的实例只暴露 handleKeydown / scrollTo / getCheckedData，并没有 filter() 方法，
 * 原写法每次输入都会抛 TypeError。官方用法是把 :pattern 绑到关键字上，
 * 组件内部用 pattern + 本回调自动重算可见节点（Tree.mjs 的 filteredTreeInfoRef），
 * 搜索本身在毫秒级完成（部门量级为百），无需再手写防抖。
 * 模板上另配 :show-irrelevant-nodes="false"，否则默认只高亮、不过滤（Tree.mjs:252）。
 *
 * 形参用 TreeOption 而非 DeptItem：NTree 的 filter 类型签名是
 * (pattern: string, node: TreeOption) => boolean，用 DeptItem 会在严格函数逆变下报类型错。
 */
function filterTreeNode(query: string, node: TreeOption): boolean {
  if (!query) return true;
  return String(node.name ?? node.label ?? '')
    .toLowerCase()
    .includes(query.toLowerCase());
}

/**
 * 全选
 *
 * 20261103：不再重新请求 /system/dept/lazyTree —— treeData 本身就是完整递归树，
 * 递归它即可（省一次网络往返与一次全量转换），并同步改为写受控 checkedKeys，
 * 替代原先不存在的 treeRef.value.setCheckedKeys()。
 */
function handleSelectAll() {
  if (props.single) {
    message.warning('单选模式下不支持全选');
    return;
  }
  if (treeData.value.length === 0) {
    message.warning('部门数据尚未加载完成');
    return;
  }

  const allDepts: DeptItem[] = [];
  const collectNodes = (nodes: DeptItem[]) => {
    for (const node of nodes) {
      allDepts.push(node);
      if (node.children?.length) collectNodes(node.children);
    }
  };
  collectNodes(treeData.value);

  let finalDepts = allDepts;
  if (props.limit > 0 && allDepts.length > props.limit) {
    finalDepts = allDepts.slice(0, props.limit);
    message.warning(`最多选择${props.limit}个部门`);
  } else {
    message.success(`已选中 ${finalDepts.length} 个部门`);
  }

  selectedDepts.value = finalDepts;
  checkedKeys.value = finalDepts.map(d => d.id);
}

/** 清空 */
function handleClearAll() {
  selectedDepts.value = [];
  checkedKeys.value = [];
}

/**
 * 节点选中变化
 *
 * 第二个参数由 naive-ui 用勾选键映射回 rawNode 数组（Tree.mjs 的 getOptionsByKeys），
 * 因此可直接当已选部门列表用，无需再遍历树。
 * 20261103：去掉原来的 setTimeout(100)「防抖」—— 受控模式下勾选态完全由 checkedKeys
 * 决定，延迟赋值会让树上的勾与右侧列表错开 100ms，连点时多个定时器还会相互覆盖旧值。
 * 超限/单选裁剪时改为直接回写裁剪后的键，NTree 受控重渲染即可取消多余的勾。
 */
function handleCheck(keys: Array<string | number>, options: Array<TreeOption | null>) {
  // naive-ui 回传的 options 类型含 null，实际勾选节点均为 TreeOption；本组件节点为 DeptItem，边界收窄一次
  const deptOptions = options as DeptItem[];
  if (props.single && deptOptions.length > 1) {
    const lastOption = deptOptions[deptOptions.length - 1];
    selectedDepts.value = [lastOption];
    checkedKeys.value = [lastOption.id];
    message.warning('最多选择1个部门');
    return;
  }
  if (!props.single && props.limit > 0 && deptOptions.length > props.limit) {
    const limitedOptions = deptOptions.slice(0, props.limit);
    selectedDepts.value = limitedOptions;
    checkedKeys.value = limitedOptions.map(o => o.id);
    message.warning(`最多选择${props.limit}个部门`);
    return;
  }
  selectedDepts.value = deptOptions;
  checkedKeys.value = keys;
}

/** 移除已选项：同步摘掉树上的勾 */
function handleRemoveDept(deptId: DeptKey) {
  selectedDepts.value = selectedDepts.value.filter(d => d.id !== deptId);
  checkedKeys.value = checkedKeys.value.filter(k => k !== deptId);
}

/** 确认选择 */
function handleConfirm() {
  emit('update:modelValue', [...selectedDepts.value]);
  emit('confirm', [...selectedDepts.value]);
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

/**
 * 初始化选中值（打开弹窗 / 外部 modelValue 变化时回显）
 * 20261103：直接写受控 checkedKeys，替代不存在的 treeRef.value.setCheckedKeys()，
 * 也无需 nextTick —— 受控 props 随本轮渲染生效。
 */
function initSelectedDepts() {
  const initDepts = props.modelValue && props.modelValue.length > 0 ? [...props.modelValue] : [];
  selectedDepts.value = initDepts;
  checkedKeys.value = initDepts.map(d => d.id);
}

/** 监听visible变化 */
watch(
  () => props.visible,
  newVal => {
    if (newVal) {
      searchText.value = '';
      initSelectedDepts();
      if (treeData.value.length === 0) {
        loadDeptTree();
      }
    }
  }
);

/** 监听外部modelValue变化 */
watch(
  () => props.modelValue,
  () => {
    if (props.visible) {
      initSelectedDepts();
    }
  },
  { deep: true }
);

onMounted(() => {
  loadDeptTree();
});
</script>

<script lang="ts">
/**
 * 部门主键类型。
 * 20261103：后端 lazyTree 的 id 是「字符串」（含雪花 ID，如 2086281810862362626），
 * 声明成 number 会诱导调用方做数值转换从而丢精度，故如实写成 string | number，
 * 组件内部全程原样透传、不做任何转换。
 */
export type DeptKey = string | number;

/**
 * 部门节点。
 * 放在独立的 <script> 块里导出：<script setup> 内不允许 export，
 * 而 components/selector/index.ts 要从这里转出 DeptItem 给调用方，
 * 不导出的话调用方的 DeptItem 会塌成 any，回调参数随之被判隐式 any。
 */
export interface DeptItem {
  id: DeptKey;
  /**
   * NTree 节点主键，取值与 id 完全一致。
   * 20261103：naive-ui 的 NTree 只认 node[keyField]（keyField 默认 'key'），
   * 原数据没有 key，导致展开/勾选所引用的键全是 undefined。
   */
  key: DeptKey;
  deptId?: DeptKey;
  name: string;
  /**
   * 与 name 同值。兼容按 title 取名的调用方（如 UserConfigPanel 的
   * handleDeptSelected 用 depts.map(d => d.title) 拼展示名），
   * 缺这个字段时那边会显示成 "undefined、undefined"。
   */
  title: string;
  parentId?: DeptKey;
  children?: DeptItem[];
  isLeaf?: boolean;
  /** 兼容 naive-ui TreeOption 的 Record<string, unknown> 索引签名 */
  [key: string]: unknown;
}
</script>

<template>
  <NModal
    :show="visible"
    :z-index="zIndex"
    preset="card"
    title="选择部门"
    class="dept-selector-modal"
    :style="{ width: '800px' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <NGrid :cols="24" :x-gap="16" :y-gap="16">
      <!-- 左侧部门树 -->
      <NGridItem :span="10">
        <NCard title="" :bordered="false" size="small" class="dept-tree-card">
          <!--
            20261103 修复「搜索框 / 全选 / 清空 三个控件在页面上根本不存在」：
            原来它们放在 NCard 的 #header-extra 插槽里，而 naive-ui 的卡片头是整体条件渲染的
            （node_modules/naive-ui/es/card/src/Card.mjs:197-202）：
            mergedChildren = title ? ensureValidVNode([title]) : children(即 #header 插槽)，
            只有 mergedChildren 或 closable 为真才渲染表头 —— 本卡片写的是 title=""（空串 falsy）、
            又没提供 #header 插槽、closable 也未开，于是整个 header 连同 #header-extra 一起被丢弃，
            搜索框和两个按钮永远进不了 DOM（浏览器实测弹窗内 input 数量 = 0）。
            右侧「已选部门」卡片因为有真值 title，同一插槽才能正常渲染。
            修法：把工具条从 #header-extra 挪进卡片内容顶部，不依赖卡片内部条件，
            同时保留无标题的紧凑外观（比给左卡片补一个标题更少占位、也更适合窄列放搜索框+两个按钮）。
          -->
          <div class="tree-toolbar">
            <NInput v-model:value="searchText" placeholder="搜索部门名称" size="small" clearable>
              <template #prefix>
                <i class="i-tabler-search" />
              </template>
            </NInput>
            <NButton type="primary" size="small" :disabled="single" @click="handleSelectAll">全选</NButton>
            <NButton size="small" :disabled="single" @click="handleClearAll">清空</NButton>
          </div>

          <div class="dept-tree-container">
            <NSpin :show="treeLoading">
              <!--
                20261103 修复「部门树不显示数据」——NTree 的字段映射写法：
                1) 删掉 :props="treeProps"。那是 el-tree 的 API，naive-ui NTree 根本没有 props
                   这个 prop（见 node_modules/naive-ui/es/tree/src/Tree.mjs 的 treeSharedProps），
                   配置被静默忽略后，节点文本一律按默认 labelField='label' 去取，
                   而 transformDeptTree 不产出 label → 每行文本都是空，看起来就是「没数据」。
                2) 改用官方字段映射 key-field / label-field / children-field，
                   与本项目 UserSelector 里 NTree 的既有写法保持一致。
                3) default-expanded-keys="[0]" 换成 default-expand-all：
                   后端 id 是字符串（根节点 id="100"），写死的数字 0 永远匹配不上；
                   树已由 lazyTree 一次性返回，配合容器固定高度 420px 的虚拟滚动，
                   全展开只多算一份扁平列表，不影响性能。
                4) 同步移除 @load-data（无效事件名，对应逻辑已删）与 :render-suffix
                   （两个分支都返回空串的死代码，且依赖已删除的 hasChildren）。
                5) 勾选态与搜索均改为受控：:checked-keys 绑 checkedKeys（原实现调用 NTree
                   并不存在的 setCheckedKeys/setChecked，全选、清空、回显、删标签全部抛错），
                   :pattern 绑 searchText 配合 :filter 做实时过滤，
                   :show-irrelevant-nodes="false" 才会真正隐藏未命中节点（默认只高亮）。
                   过滤时 NTree 的勾选键索引仍建立在完整 props.data 上（Tree.mjs:254），
                   所以被隐藏的已选部门不会因搜索而丢勾。
              -->
              <NTree
                :data="treeData"
                key-field="key"
                label-field="name"
                children-field="children"
                block-line
                checkable
                expand-on-click
                default-expand-all
                :selected-keys="[]"
                :checked-keys="checkedKeys"
                :pattern="searchText"
                :show-irrelevant-nodes="false"
                :filter="filterTreeNode"
                virtual-scroll
                @update:checked-keys="handleCheck"
              />
            </NSpin>
          </div>
        </NCard>
      </NGridItem>

      <!-- 右侧已选部门 -->
      <NGridItem :span="14">
        <NCard title="已选部门" :bordered="false" size="small" class="dept-selected-card">
          <template #header-extra>
            <NTag type="info" size="small">{{ selectedDepts.length }} 个</NTag>
          </template>

          <div class="dept-selected-container">
            <template v-if="selectedDepts.length > 0">
              <div v-for="dept in selectedDepts" :key="dept.id" class="dept-tag-item">
                <NTag type="primary" closable @close="handleRemoveDept(dept.id)">
                  {{ dept.name }}
                </NTag>
              </div>
            </template>
            <NEmpty v-else description="尚未选择部门" size="small" />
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
.dept-selector-modal {
  user-select: none;
}

.tree-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}

/* 搜索框吃掉剩余宽度：左列只有 10/24 栅格，写死宽度在窄屏下会把按钮挤出卡片 */
.tree-toolbar :deep(.n-input) {
  flex: 1;
  min-width: 0;
}

.dept-tree-card {
  height: 500px;
}

.dept-tree-container {
  height: 420px;
  overflow-y: auto;
}

.dept-selected-card {
  height: 500px;
}

.dept-selected-container {
  height: 420px;
  overflow-y: auto;
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 8px;
  padding: 8px;
}

.dept-tag-item {
  margin-bottom: 4px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

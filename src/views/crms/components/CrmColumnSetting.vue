<script setup lang="ts">
/**
 * CRM 列表列设置面板（原型「设置列项」）
 *
 * 20261026-chenweihua：原型把列设置做成一个三列小表 —— 「显示 | 列名 | 拖动调整顺序」，
 * 一列是勾选框、一列是列名、一列是拖动手柄，全部列都在同一张表里，
 * 勾掉不显示的列不会从表里消失，只是勾选框被取消。
 * 早先的版本把「已显示的列」和「可选的列」分成两栏，两栏之间来回勾很费眼睛，
 * 与原型不一致，这里按原型改成一张表。
 *
 * 20261026-chenweihua：拖拽用 vuedraggable（项目已在依赖里），
 * 拖动的是**全部列的顺序**而不是「已显示的列」——
 * 用户取消勾选某列后再勾回来，位置还在原处。
 *
 * 20261026-chenweihua：v-model 同时接受两种形态 ——
 * 旧的 `string[]`（只有勾选集合）与新的 `CrmColumnState`（勾选集合 + 顺序）。
 * 列设置升级后还有一批列表页没迁移，强行只留一种会让那些页直接编译不过；
 * 这里做兼容，等所有页迁完再把旧形态删掉。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NCheckbox, NPopover, NSpace, NText } from 'naive-ui';
// 20261027-chenweihua：必须以 PascalCase 导入 —— eslint-plugin-vue 的
// script-setup-uses-vars 只在模板里按标签名匹配脚本变量，`<Draggable>` 匹配不到小写的
// `draggable`，会被 no-unused-vars 误判为未使用。
import Draggable from 'vuedraggable';
import { saveCrmColumnState } from '@/views/crms/utils/column';
import type { CrmColumnDef, CrmColumnState } from '@/views/crms/utils/column';

interface Props {
  /** 模块名（localStorage key 的一段） */
  module: string;
  /** 列表名（localStorage key 的一部分） */
  list: string;
  /** 全部可配置的列（含默认不显示的） */
  columns: CrmColumnDef[];
  /** 默认显示的列 key */
  defaultKeys: string[];
  /**
   * 面板标题。
   *
   * 20261029-chenweihua：原型里客户列表的这个面板叫「自定义显示列项」，
   * 其他列表页叫「列设置」—— 同一个面板两种叫法，按页面传进来。
   */
  title?: string;
  /**
   * 面板里的约束说明。
   *
   * 20261029-chenweihua：原型原文「列项显示不得少于5项，最多支持自定义10个列项，
   * 灰色选中列不支持隐藏和排序」—— 这句话本身就说明了面板能控制隐藏与排序，
   * 所以有 note 的页面要把排序按钮也开出来。
   */
  note?: string;
  /** 是否给每一行加「正序排序 / 倒序排序」 */
  sortable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  title: '列设置',
  note: '',
  sortable: false
});

const model = defineModel<string[] | CrmColumnState>({ required: true });

/** 拖拽用的列表项：列定义 + 是否显示 */
interface ColumnItem extends CrmColumnDef {
  checked: boolean;
}

const items = ref<ColumnItem[]>([]);

/** 是否旧形态（调用方只传勾选数组） */
const isLegacy = computed(() => Array.isArray(model.value));

/** 当前勾选的列 key */
const visibleKeys = computed(() => (Array.isArray(model.value) ? model.value : model.value.visible));

/** 把外部状态同步成拖拽列表；外部改了（比如恢复默认）要重新灌一次 */
function syncItems(): void {
  const defs = new Map(props.columns.map(column => [column.key, column]));
  const rawOrder = Array.isArray(model.value) ? props.columns.map(column => column.key) : model.value.order;
  const order = rawOrder.filter(key => defs.has(key));
  const rest = props.columns.filter(column => !order.includes(column.key));
  // 20261026-chenweihua：order 里存的是列 key，要先换回列定义再拼列表；
  // 直接把 key 数组和列定义数组混在一起 map，类型与数据都会错。
  const orderedColumns = [...order.map(key => defs.get(key) as CrmColumnDef), ...rest];
  items.value = orderedColumns.map(column => ({
    title: column.title,
    key: column.key,
    checked: visibleKeys.value.includes(column.key)
  }));
}

/** 拖拽结束 / 勾选变化后回写状态 */
function commit(): void {
  const nextVisible = items.value.filter(item => item.checked).map(item => item.key);
  const nextOrder = items.value.map(item => item.key);
  model.value = isLegacy.value ? nextVisible : { visible: nextVisible, order: nextOrder };
  if (!isLegacy.value) {
    const state = model.value as CrmColumnState;
    saveCrmColumnState(props.module, props.list, state);
  }
}

watch(model, syncItems, { immediate: true, deep: false });

/** 恢复默认：勾选回到默认列，顺序也回到默认顺序 */
function restoreDefault(): void {
  const order = props.columns.map(column => column.key);
  items.value = order.map(key => {
    const column = props.columns.find(item => item.key === key);
    return { title: column?.title ?? key, key, checked: props.defaultKeys.includes(key) };
  });
  commit();
}

/** 已显示列数：面板标题上要让人知道现在显示了几列 */
const visibleCount = computed(() => items.value.filter(item => item.checked).length);

/** 排序方向：哪一列按什么方向排（原型每行右侧有「正序排序 / 倒序排序」） */
const sortColumn = ref('');
const sortOrder = ref<'asc' | 'desc'>('asc');

/** 点某列的排序按钮 */
function setSort(key: string, order: 'asc' | 'desc'): void {
  // 20261029-chenweihua：再点一次同一个方向就取消排序，否则用户没法把列恢复成不排
  if (sortColumn.value === key && sortOrder.value === order) {
    sortColumn.value = '';
    return;
  }
  sortColumn.value = key;
  sortOrder.value = order;
}
</script>

<template>
  <NPopover trigger="click" placement="bottom-end" :width="props.sortable ? 520 : 320">
    <template #trigger>
      <slot name="trigger">
        <NButton size="small">列设置</NButton>
      </slot>
    </template>
    <div class="crm-column-setting">
      <div class="crm-column-setting__head">
        <span class="crm-column-setting__head-cell crm-column-setting__head-cell--check">显示</span>
        <span class="crm-column-setting__head-cell">列名</span>
        <span class="crm-column-setting__head-cell">拖动调整顺序</span>
      </div>
      <div class="crm-column-setting__panel-title">{{ props.title }}</div>
      <NText v-if="props.note" depth="3" class="crm-column-setting__note">{{ props.note }}</NText>
      <!-- 20261123-chenweihua：class 透传到 Draggable 根节点，让列表区在面板限高内内部滚动（见下方样式） -->
      <Draggable
        v-model="items"
        class="crm-column-setting__list"
        item-key="key"
        handle=".crm-column-setting__handle"
        animation="150"
        @end="commit"
      >
        <template #item="{ element }">
          <div class="crm-column-setting__row">
            <span class="crm-column-setting__cell crm-column-setting__cell--check">
              <NCheckbox
                :checked="element.checked"
                @update:checked="
                  (v: boolean) => {
                    element.checked = v;
                    commit();
                  }
                "
              />
            </span>
            <span class="crm-column-setting__cell">{{ element.title }}</span>
            <span class="crm-column-setting__cell crm-column-setting__cell--handle">
              <!--
 20261103-chenweihua：⠿ 这个 Unicode 拖拽符与相邻文字不对齐，
                   换成 lucide 的 grip-vertical（六个点的标准拖拽手柄）。 
-->
              <span class="crm-column-setting__handle" title="拖动调整顺序">
                <i class="i-lucide-grip-vertical" />
              </span>
            </span>
            <span v-if="props.sortable" class="crm-column-setting__cell crm-column-setting__cell--sort">
              <NButton
                size="tiny"
                text
                :type="sortColumn === element.key && sortOrder === 'asc' ? 'primary' : 'default'"
                @click="setSort(element.key, 'asc')"
              >
                正序排序
              </NButton>
              <NButton
                size="tiny"
                text
                :type="sortColumn === element.key && sortOrder === 'desc' ? 'primary' : 'default'"
                @click="setSort(element.key, 'desc')"
              >
                倒序排序
              </NButton>
            </span>
          </div>
        </template>
      </Draggable>
      <NSpace :size="8" class="crm-column-setting__footer" align="center">
        <NText depth="3">已显示 {{ visibleCount }} / {{ items.length }} 列</NText>
        <NButton size="tiny" text @click="restoreDefault">恢复默认</NButton>
      </NSpace>
    </div>
  </NPopover>
</template>

<style scoped>
.crm-column-setting {
  max-height: 380px;
  display: flex;
  flex-direction: column;
}

/**
 * 20261123-chenweihua：列表区内部滚动。
 * 之前面板只有 max-height:380px 但没有任何 overflow 处理，列一多行就直接溢出盒子、
 * 伸出视口底部被截断；这里让 Draggable 根节点作为 flex 子项吃掉剩余高度并内部滚动。
 * 注意 flex 子项默认 min-height:auto，不显式置 0 就压不到内容高度以下，
 * overflow-y:auto 永远不会生效。
 */
.crm-column-setting__list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

/* 20261123-chenweihua：表头/标题/说明/底部固定不参与压缩，限高时只有列表区滚动 */
.crm-column-setting__head,
.crm-column-setting__panel-title,
.crm-column-setting__note,
.crm-column-setting__footer {
  flex-shrink: 0;
}

.crm-column-setting__head,
.crm-column-setting__row {
  display: grid;
  grid-template-columns: 48px 1fr 76px;
  align-items: center;
  gap: 8px;
  padding: 4px 6px;
}

/**
 * 20261029-chenweihua：开了排序按钮的行要多一列，
 * 用 auto 布局让排序按钮自己撑开，不写死宽度 —— 按钮文案是中文，宽度写死会挤。
 */
.crm-column-setting__row:has(.crm-column-setting__cell--sort) {
  grid-template-columns: 48px 1fr 76px auto;
}

.crm-column-setting__panel-title {
  font-size: 13px;
  font-weight: 600;
  padding: 6px 6px 2px;
}

.crm-column-setting__note {
  display: block;
  font-size: 12px;
  padding: 0 6px 6px;
}

.crm-column-setting__cell--sort {
  display: inline-flex;
  gap: 2px;
}

.crm-column-setting__head {
  font-size: 12px;
  opacity: 0.6;
  border-bottom: 1px solid rgb(var(--n-border-color));
}

.crm-column-setting__row {
  font-size: 13px;
  border-radius: 4px;
}

.crm-column-setting__row:hover {
  background: rgb(var(--n-color-hover));
}

.crm-column-setting__cell--check {
  text-align: center;
}

.crm-column-setting__cell--handle {
  text-align: center;
  cursor: move;
}

.crm-column-setting__handle {
  display: inline-block;
  padding: 0 6px;
  opacity: 0.5;
  cursor: move;
  user-select: none;
}

.crm-column-setting__handle:hover {
  opacity: 1;
}

.crm-column-setting__footer {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgb(var(--n-border-color));
  justify-content: space-between;
}
</style>

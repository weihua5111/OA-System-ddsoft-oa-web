<script setup lang="ts">
/**
 * 客户高级筛选 · 快速搜索面板（原型《快速搜索列表》）
 *
 * 20261029-chenweihua：原型把快速搜索做成一个**常驻侧栏**而不是弹窗 ——
 * 页面上一直能看见已保存的方案，点名字就切，点「新建快速搜索」才叠一个小弹窗。
 * 做成侧栏是因为选方案是个高频动作，藏进弹窗等于每次都要开一次关一次。
 *
 * 20261029-chenweihua：后端没有个人筛选方案的存储接口，
 * 方案存在浏览器本地，页面上写明这一点 —— 用户以为方案跟到别的机器上会白找。
 */
import { computed, ref, watch } from 'vue';
import { NAlert, NButton, NInput, NModal, NSpace, NTag, NText } from 'naive-ui';
import { CRM_CUSTOMER_QUICK_SEARCH, loadCrmQuickSearch, saveCrmQuickSearch } from './customerQuickSearch';
import type { CrmCustomerQuickSearchItem } from './customerQuickSearch';

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 当前筛选条件（保存时快照一份） */
  filters: Record<string, unknown>;
  /** 当前生效的方案 id */
  activeId?: string;
}

const props = withDefaults(defineProps<Props>(), { activeId: '' });

const emit = defineEmits<{
  'update:show': [value: boolean];
  /** 点方案名：切换到该方案的筛选条件 */
  apply: [item: CrmCustomerQuickSearchItem];
}>();

/** 已保存的方案 */
const items = ref<CrmCustomerQuickSearchItem[]>([]);

/** 新建 / 编辑弹窗 */
const createShow = ref(false);
/** 正在编辑的方案（为空 = 新建） */
const editing = ref<CrmCustomerQuickSearchItem | null>(null);
/** 方案名称 */
const name = ref('');

/** 列表：置顶的排前面，其余按保存时间倒序 */
const sortedItems = computed(() =>
  [...items.value].sort((a, b) => {
    if (a.top !== b.top) return a.top ? -1 : 1;
    return b.createTime.localeCompare(a.createTime);
  })
);

/** 打开面板时读一次本地 */
watch(
  () => props.show,
  show => {
    if (!show) return;
    items.value = loadCrmQuickSearch();
  },
  { immediate: true }
);

/** 打开新建弹窗 */
function handleCreate(): void {
  editing.value = null;
  name.value = '';
  createShow.value = true;
}

/** 打开编辑弹窗 */
function handleEdit(item: CrmCustomerQuickSearchItem): void {
  editing.value = item;
  name.value = item.name;
  createShow.value = true;
}

/** 保存（新建或改名） */
function handleSave(): void {
  const title = name.value.trim();
  if (!title) return;
  if (editing.value) {
    items.value = items.value.map(item => (item.id === editing.value?.id ? { ...item, name: title } : item));
  } else {
    items.value = [
      ...items.value,
      {
        id: `qs-${Date.now()}`,
        name: title,
        filters: { ...props.filters },
        top: false,
        createTime: new Date().toISOString()
      }
    ];
  }
  saveCrmQuickSearch(items.value);
  createShow.value = false;
}

/** 删除 */
function handleDelete(item: CrmCustomerQuickSearchItem): void {
  items.value = items.value.filter(one => one.id !== item.id);
  saveCrmQuickSearch(items.value);
}

/** 置顶 / 取消置顶 */
function handleTop(item: CrmCustomerQuickSearchItem): void {
  items.value = items.value.map(one => (one.id === item.id ? { ...one, top: !one.top } : one));
  saveCrmQuickSearch(items.value);
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    style="width: 460px; max-height: 85vh"
    :title="CRM_CUSTOMER_QUICK_SEARCH.panelTitle"
    @update:show="v => emit('update:show', v)"
  >
    <div class="crm-quick-search">
      <div class="crm-quick-search__head">
        <span class="crm-quick-search__title">{{ CRM_CUSTOMER_QUICK_SEARCH.listTitle }}</span>
        <NButton size="small" type="primary" @click="handleCreate">
          {{ CRM_CUSTOMER_QUICK_SEARCH.createLabel }}
        </NButton>
      </div>

      <NText depth="3" class="crm-quick-search__hint">{{ CRM_CUSTOMER_QUICK_SEARCH.hint }}</NText>

      <NAlert type="info" :bordered="false" size="small" class="crm-quick-search__note">
        {{ CRM_CUSTOMER_QUICK_SEARCH.storageNote }}
      </NAlert>

      <ul v-if="sortedItems.length" class="crm-quick-search__list">
        <li
          v-for="item in sortedItems"
          :key="item.id"
          class="crm-quick-search__item"
          :class="{ 'crm-quick-search__item--active': item.id === props.activeId }"
        >
          <div class="crm-quick-search__item-main" @click="emit('apply', item)">
            <span class="crm-quick-search__name">
              <NTag v-if="item.top" size="small" type="warning">{{ CRM_CUSTOMER_QUICK_SEARCH.topLabel }}</NTag>
              {{ item.name }}
            </span>
            <span class="crm-quick-search__short">{{ CRM_CUSTOMER_QUICK_SEARCH.shortTitle }}</span>
          </div>
          <NSpace :size="2" align="center">
            <NButton size="tiny" text @click="handleEdit(item)">{{ CRM_CUSTOMER_QUICK_SEARCH.editLabel }}</NButton>
            <NButton size="tiny" text @click="handleTop(item)">{{ CRM_CUSTOMER_QUICK_SEARCH.topLabel }}</NButton>
            <NButton size="tiny" text @click="handleDelete(item)">{{ CRM_CUSTOMER_QUICK_SEARCH.deleteLabel }}</NButton>
          </NSpace>
        </li>
      </ul>
      <NText v-else depth="3" class="crm-quick-search__empty">还没有保存的快速搜索方案</NText>
    </div>

    <!-- 新建 / 编辑方案 -->
    <NModal
      :show="createShow"
      preset="card"
      style="width: 760px; max-height: 85vh"
      :title="CRM_CUSTOMER_QUICK_SEARCH.createTitle"
      @update:show="v => (createShow = v)"
    >
      <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
        <NFormItem :label="CRM_CUSTOMER_QUICK_SEARCH.nameLabel" required>
          <NInput
            :value="name"
            :placeholder="CRM_CUSTOMER_QUICK_SEARCH.nameLabel"
            @update:value="v => (name = v)"
            @keyup.enter="handleSave"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="createShow = false">{{ CRM_CUSTOMER_QUICK_SEARCH.cancelLabel }}</NButton>
          <NButton type="primary" @click="handleSave">{{ CRM_CUSTOMER_QUICK_SEARCH.confirmLabel }}</NButton>
        </NSpace>
      </template>
    </NModal>
  </NModal>
</template>

<style scoped>
.crm-quick-search {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.crm-quick-search__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.crm-quick-search__title {
  font-size: 14px;
  font-weight: 600;
}

.crm-quick-search__hint {
  font-size: 12px;
}

.crm-quick-search__list {
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 320px;
  overflow-y: auto;
}

.crm-quick-search__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 6px;
  border-bottom: 1px solid rgb(var(--n-border-color));
}

.crm-quick-search__item--active {
  background: rgb(var(--n-color-hover));
}

.crm-quick-search__item-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  cursor: pointer;
}

.crm-quick-search__name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.crm-quick-search__short {
  font-size: 12px;
  opacity: 0.6;
}

.crm-quick-search__empty {
  padding: 12px 0;
}
</style>

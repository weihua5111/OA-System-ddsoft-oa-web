<script setup lang="ts">
/**
 * 子分类列表组件
 * 功能：展示和管理当前分类下的子分类，支持增删改查和排序
 */
import { computed, h, ref } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import {
  NButton,
  NDataTable,
  NDivider,
  NEmpty,
  NInput,
  NPopconfirm,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useLoading } from '@sa/hooks';
import {
  fetchDeleteAppClassify,
  fetchUpdateAppClassifySort,
  fetchUpdateAppClassifyStatus
} from '@/service/api/app-classify';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import SvgIcon from '@/components/custom/svg-icon.vue';
import ButtonIcon from '@/components/custom/button-icon.vue';
import DictTag from '@/components/custom/dict-tag.vue';

const props = withDefaults(defineProps<Props>(), {
  classifyId: null,
  subClassifies: () => [],
  loading: false
});

const emit = defineEmits<Emits>();

defineOptions({
  name: 'SubMenuList'
});

interface Props {
  classifyId: number | null;
  subClassifies: Api.AppClassify[];
  loading?: boolean;
}

interface Emits {
  (e: 'edit', row: Api.AppClassify): void;
  (e: 'add'): void;
  (e: 'refresh'): void;
  (e: 'select', row: Api.AppClassify): void;
}

const message = useMessage();
const { hasAuth } = useAuth();
const appStore = useAppStore();

/** 翻译函数 */
function tr(zh: string, en: string) {
  return !appStore.locale || appStore.locale === 'zh-CN' ? zh : en;
}

/** 搜索关键词 */
const searchKeyword = ref('');

/** 防抖搜索 */
const debouncedSearch = useDebounceFn(() => {
  emit('refresh');
}, 300);

/** 过滤后的子分类列表 */
const filteredSubClassifies = computed(() => {
  if (!searchKeyword.value) {
    return props.subClassifies;
  }
  const keyword = searchKeyword.value.toLowerCase();
  return props.subClassifies.filter(
    item => item.name?.toLowerCase().includes(keyword) || item.code?.toLowerCase().includes(keyword)
  );
});

/** 切换状态 */
async function handleStatusChange(row: Api.AppClassify) {
  const newStatus = row.status === 0 ? 1 : 0;
  const { error } = await fetchUpdateAppClassifyStatus(row.id as number, newStatus);
  if (error) {
    message.error($t('common.updateError'));
    return;
  }
  message.success($t('common.updateSuccess'));
  emit('refresh');
}

/** 删除分类 */
async function handleDelete(id: number) {
  const { error } = await fetchDeleteAppClassify(id);
  if (error) {
    message.error($t('common.deleteError'));
    return;
  }
  message.success($t('common.deleteSuccess'));
  emit('refresh');
}

/** 上移 */
async function handleMoveUp(row: Api.AppClassify, index: number) {
  if (index === 0) return;
  const siblings = filteredSubClassifies.value;
  const prevItem = siblings[index - 1];
  const tempSort = row.sort;
  row.sort = prevItem.sort;
  prevItem.sort = tempSort;
  const { error } = await fetchUpdateAppClassifySort([
    { id: row.id as number, sort: row.sort },
    { id: prevItem.id as number, sort: prevItem.sort }
  ]);
  if (error) {
    message.error($t('common.updateError'));
    return;
  }
  message.success($t('common.updateSuccess'));
  emit('refresh');
}

/** 下移 */
async function handleMoveDown(row: Api.AppClassify, index: number) {
  const siblings = filteredSubClassifies.value;
  if (index === siblings.length - 1) return;
  const nextItem = siblings[index + 1];
  const tempSort = row.sort;
  row.sort = nextItem.sort;
  nextItem.sort = tempSort;
  const { error } = await fetchUpdateAppClassifySort([
    { id: row.id as number, sort: row.sort },
    { id: nextItem.id as number, sort: nextItem.sort }
  ]);
  if (error) {
    message.error($t('common.updateError'));
    return;
  }
  message.success($t('common.updateSuccess'));
  emit('refresh');
}

/** 渲染图标列 */
function renderIcon(row: Api.AppClassify) {
  if (!row.icon) return '-';
  return h(SvgIcon, { icon: row.icon, class: 'text-20px' });
}

/** 渲染名称列 */
function renderName(row: Api.AppClassify) {
  if (row.status === 1) {
    return h('div', { class: 'flex items-center gap-8px text-gray-400' }, [
      h('span', { class: 'line-through' }, row.name),
      h(SvgIcon, { icon: 'ri:prohibited-line', class: 'text-16px' })
    ]);
  }
  return row.name;
}

/** 渲染状态列 */
function renderStatus(row: Api.AppClassify) {
  if (!hasAuth('system:appClassify:edit')) {
    return h(DictTag, { size: 'small', value: row.status, dictCode: 'sys_normal_disable' });
  }
  return h(NSwitch, {
    value: row.status === 0,
    'onUpdate:value': () => handleStatusChange(row),
    size: 'small'
  });
}

/** 渲染操作列 */
function renderActions(row: Api.AppClassify) {
  const buttons: ReturnType<typeof h>[] = [];

  if (hasAuth('system:appClassify:edit')) {
    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'primary',
        icon: 'material-symbols:drive-file-rename-outline-outline',
        tooltipContent: $t('common.edit'),
        onClick: () => emit('edit', row)
      })
    );
  }

  if (hasAuth('system:appClassify:edit')) {
    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'info',
        icon: 'material-symbols:arrow-upward',
        tooltipContent: tr('上移', 'Move Up'),
        onClick: () => {
          const index = filteredSubClassifies.value.findIndex(item => item.id === row.id);
          handleMoveUp(row, index);
        }
      })
    );
  }

  if (hasAuth('system:appClassify:edit')) {
    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'info',
        icon: 'material-symbols:arrow-downward',
        tooltipContent: tr('下移', 'Move Down'),
        onClick: () => {
          const index = filteredSubClassifies.value.findIndex(item => item.id === row.id);
          handleMoveDown(row, index);
        }
      })
    );
  }

  if (hasAuth('system:appClassify:remove')) {
    if (buttons.length > 0) buttons.push(h(NDivider, { vertical }));
    buttons.push(
      h(
        NPopconfirm,
        { onPositiveClick: () => handleDelete(row.id as number) },
        {
          trigger: () =>
            h(ButtonIcon, {
              text: true,
              type: 'error',
              icon: 'material-symbols:delete-outline',
              tooltipContent: $t('common.delete')
            }),
          default: () => $t('common.confirmDelete')
        }
      )
    );
  }

  return h('div', { class: 'flex-center gap-8px' }, buttons);
}

/** 列配置 */
const columns: DataTableColumns<Api.AppClassify> = [
  {
    key: 'index',
    width: 64,
    align: 'center',
    title: () => $t('common.index'),
    render: (_, index) => index + 1
  },
  {
    title: () => tr('分类图标', 'Icon'),
    key: 'icon',
    width: 80,
    align: 'center',
    render: renderIcon
  },
  {
    title: () => tr('分类名称', 'Name'),
    key: 'name',
    minWidth: 120,
    ellipsis: { tooltip: true },
    render: renderName
  },
  {
    title: () => tr('分类编码', 'Code'),
    key: 'code',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: () => tr('排序', 'Sort'),
    key: 'sort',
    width: 80,
    align: 'center'
  },
  {
    title: () => tr('状态', 'Status'),
    key: 'status',
    width: 100,
    align: 'center',
    render: renderStatus
  },
  {
    title: () => $t('common.action'),
    key: 'actions',
    width: 200,
    align: 'center',
    fixed: 'right',
    render: renderActions
  }
];

/** 清空搜索 */
function handleClearSearch() {
  searchKeyword.value = '';
  debouncedSearch();
}
</script>

<template>
  <div class="sub-menu-list">
    <!-- 工具栏 -->
    <div class="toolbar">
      <NInput
        v-model:value="searchKeyword"
        size="small"
        :placeholder="tr('请输入分类名称', 'Please enter classify name')"
        clearable
        class="w-200px"
        @update:value="debouncedSearch"
      >
        <template #prefix>
          <SvgIcon icon="material-symbols:search" class="text-16px" />
        </template>
      </NInput>

      <NSpace :size="12">
        <NButton
          v-if="hasAuth('system:appClassify:add') && classifyId"
          size="small"
          type="primary"
          @click="emit('add')"
        >
          <template #icon>
            <SvgIcon icon="material-symbols:add-rounded" />
          </template>
          {{ tr('新增子分类', 'Add Sub Classify') }}
        </NButton>

        <NButton v-if="hasAuth('system:appClassify:list')" size="small" @click="emit('refresh')">
          <template #icon>
            <SvgIcon icon="material-symbols:refresh-rounded" />
          </template>
          {{ $t('common.refresh') }}
        </NButton>
      </NSpace>
    </div>

    <!-- 列表 -->
    <NSpin :show="loading" class="list-content">
      <NDataTable
        v-if="filteredSubClassifies.length > 0"
        :columns="columns"
        :data="filteredSubClassifies"
        :loading="loading"
        :flex-height="true"
        :pagination="false"
        size="small"
        :row-key="(row: Api.AppClassify) => row.id"
        @row-click="(row: Api.AppClassify) => emit('select', row)"
      />

      <NEmpty v-else :description="tr('暂无子分类', 'No sub classify')" class="h-200px flex-center">
        <template #extra>
          <NButton
            v-if="hasAuth('system:appClassify:add') && classifyId"
            size="small"
            type="primary"
            @click="emit('add')"
          >
            {{ tr('新增子分类', 'Add Sub Classify') }}
          </NButton>
        </template>
      </NEmpty>
    </NSpin>

    <!-- 统计信息 -->
    <div v-if="filteredSubClassifies.length > 0" class="statistics">
      <NTag size="small" type="info">
        {{ tr('子分类数量', 'Sub Classify Count') }}: {{ filteredSubClassifies.length }}
      </NTag>
    </div>
  </div>
</template>

<style scoped lang="scss">
.sub-menu-list {
  display: flex;
  flex-direction: column;
  height: 100%;
  gap: 12px;

  .toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .list-content {
    flex: 1;
    min-height: 0;
  }

  .statistics {
    display: flex;
    justify-content: flex-end;
    padding-top: 8px;
    border-top: 1px solid var(--n-border-color);
  }
}

:deep(.n-data-table) {
  .n-data-table-tr {
    cursor: pointer;

    &:hover {
      background-color: var(--n-color-hover);
    }
  }
}
</style>

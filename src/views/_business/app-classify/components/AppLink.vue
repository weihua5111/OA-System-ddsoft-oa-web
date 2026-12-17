<script setup lang="ts">
/**
 * 关联应用组件
 * 功能：管理分类与应用之间的关联关系，支持关联、取消关联、排序等操作
 */
import { computed, h, ref, watch } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useI18n } from 'vue-i18n';
import { useLoading } from '@sa/hooks';
import {
  type ClassifyAppLink,
  fetchBatchAddClassifyApps,
  fetchDeleteClassifyApp,
  fetchGetClassifyApps,
  fetchUpdateClassifyAppSort
} from '@/service/api/app-classify';
import { useDict } from '@/hooks/business/dict';
import { useAuth } from '@/hooks/business/auth';
import SvgIcon from '@/components/custom/svg-icon.vue';
import ButtonIcon from '@/components/custom/button-icon.vue';

const props = withDefaults(defineProps<Props>(), {
  classifyId: null,
  visible: false
});

const emit = defineEmits<Emits>();

useDict('sys_normal_disable');

defineOptions({
  name: 'AppLink'
});

interface Props {
  classifyId: number | string | null;
  visible: boolean;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'refresh'): void;
}

const { t } = useI18n();
const message = useMessage();
const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();

/** 已关联的应用列表 */
const linkedApps = ref<ClassifyAppLink[]>([]);

/** 可选应用列表（模拟数据，实际应从API获取） */
const availableApps = ref<{ id: number; name: string; icon: string }[]>([
  { id: 1, name: '审批流程', icon: 'material-symbols:approval' },
  { id: 2, name: '会议管理', icon: 'material-symbols:meeting-room' },
  { id: 3, name: '任务管理', icon: 'material-symbols:task-alt' },
  { id: 4, name: '日程安排', icon: 'material-symbols:calendar-month' },
  { id: 5, name: '文档中心', icon: 'material-symbols:folder' },
  { id: 6, name: '通讯录', icon: 'material-symbols:contacts' },
  { id: 7, name: '通知公告', icon: 'material-symbols:notifications' },
  { id: 8, name: '投票调查', icon: 'material-symbols:poll' }
]);

/** 搜索关键词 */
const searchKeyword = ref('');

/** 选中要关联的应用 */
const selectedAppIds = ref<number[]>([]);

function isAppSelected(appId: number) {
  return selectedAppIds.value.includes(appId);
}

/** 是否显示关联弹窗 */
const linkModalVisible = ref(false);

/** 加载状态 */
const linkLoading = ref(false);

/** 防抖搜索 */
const debouncedSearch = useDebounceFn(() => {
  // 搜索逻辑
}, 300);

/** 过滤后的可选应用 */
const filteredAvailableApps = computed(() => {
  if (!searchKeyword.value) return availableApps.value;
  const keyword = searchKeyword.value.toLowerCase();
  return availableApps.value.filter(
    app => app.name.toLowerCase().includes(keyword) || app.icon.toLowerCase().includes(keyword)
  );
});

/** 已关联的应用ID列表 */
const linkedAppIds = computed(() => linkedApps.value.map(app => app.appId));

/** 可选的未关联应用 */
const unlinkedApps = computed(() => filteredAvailableApps.value.filter(app => !linkedAppIds.value.includes(app.id)));

/** 获取关联的应用列表 */
async function fetchLinkedApps() {
  if (!props.classifyId) {
    linkedApps.value = [];
    return;
  }

  startLoading();
  try {
    const { data, error } = await fetchGetClassifyApps(props.classifyId);
    if (error) {
      message.error(t('common.loadingError'));
      return;
    }
    linkedApps.value = data || [];
  } catch {
    message.error(t('common.loadingError'));
  } finally {
    endLoading();
  }
}

/** 打开关联弹窗 */
function openLinkModal() {
  selectedAppIds.value = [];
  linkModalVisible.value = true;
}

/** 关联选中的应用 */
async function handleLinkApps() {
  if (selectedAppIds.value.length === 0) {
    message.warning(t('page.appClassify.selectApps'));
    return;
  }

  if (!props.classifyId) {
    message.error('请先选择一个分类');
    return;
  }

  linkLoading.value = true;
  try {
    const { error } = await fetchBatchAddClassifyApps(props.classifyId, selectedAppIds.value);
    if (error) {
      message.error(t('common.operateError'));
      return;
    }
    message.success(t('common.operateSuccess'));
    linkModalVisible.value = false;
    await fetchLinkedApps();
    emit('refresh');
  } catch {
    message.error(t('common.operateError'));
  } finally {
    linkLoading.value = false;
  }
}

/** 取消关联 */
async function handleUnlink(linkId: number) {
  const { error } = await fetchDeleteClassifyApp(linkId);
  if (error) {
    message.error(t('common.deleteError'));
    return;
  }
  message.success(t('common.deleteSuccess'));
  await fetchLinkedApps();
  emit('refresh');
}

/** 上移 */
async function handleMoveUp(index: number) {
  if (index === 0) return;
  const apps = [...linkedApps.value];
  const tempSort = apps[index].sort;
  apps[index].sort = apps[index - 1].sort;
  apps[index - 1].sort = tempSort;

  const { error } = await fetchUpdateClassifyAppSort([
    { id: apps[index].id!, sort: apps[index].sort },
    { id: apps[index - 1].id!, sort: apps[index - 1].sort }
  ]);

  if (error) {
    message.error(t('common.updateError'));
    return;
  }

  linkedApps.value = apps;
  emit('refresh');
}

/** 下移 */
async function handleMoveDown(index: number) {
  if (index === linkedApps.value.length - 1) return;
  const apps = [...linkedApps.value];
  const tempSort = apps[index].sort;
  apps[index].sort = apps[index + 1].sort;
  apps[index + 1].sort = tempSort;

  const { error } = await fetchUpdateClassifyAppSort([
    { id: apps[index].id!, sort: apps[index].sort },
    { id: apps[index + 1].id!, sort: apps[index + 1].sort }
  ]);

  if (error) {
    message.error(t('common.updateError'));
    return;
  }

  linkedApps.value = apps;
  emit('refresh');
}

/** 渲染图标列 */
function renderAppIcon(row: ClassifyAppLink) {
  if (!row.appIcon) {
    return h(SvgIcon, { icon: 'material-symbols:apps', class: 'text-20px' });
  }
  return h(SvgIcon, { icon: row.appIcon, class: 'text-20px' });
}

/** 渲染操作列 */
function renderActions(row: ClassifyAppLink, index: number) {
  const buttons: ReturnType<typeof h>[] = [];

  if (hasAuth('system:appClassify:edit')) {
    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'info',
        icon: 'material-symbols:arrow-upward',
        tooltipContent: t('page.appClassify.moveUp'),
        disabled: index === 0,
        onClick: () => handleMoveUp(index)
      })
    );

    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'info',
        icon: 'material-symbols:arrow-downward',
        tooltipContent: t('page.appClassify.moveDown'),
        disabled: index === linkedApps.value.length - 1,
        onClick: () => handleMoveDown(index)
      })
    );
  }

  if (hasAuth('system:appClassify:remove')) {
    buttons.push(
      h(
        NPopconfirm,
        { onPositiveClick: () => handleUnlink(row.id!) },
        {
          trigger: () =>
            h(ButtonIcon, {
              text: true,
              type: 'error',
              icon: 'material-symbols:delete-outline',
              tooltipContent: t('page.appClassify.unlinkApp')
            }),
          default: () => t('page.appClassify.unlinkConfirm')
        }
      )
    );
  }

  return h('div', { class: 'flex-center gap-8px' }, buttons);
}

/** 列配置 */
const columns: DataTableColumns<ClassifyAppLink> = [
  {
    key: 'index',
    width: 64,
    align: 'center',
    title: () => t('common.index'),
    render: (_, index) => index + 1
  },
  {
    title: () => t('page.appClassify.appIcon'),
    key: 'appIcon',
    width: 80,
    align: 'center',
    render: renderAppIcon
  },
  {
    title: () => t('page.appClassify.appName'),
    key: 'appName',
    minWidth: 120,
    ellipsis: { tooltip: true },
    render: row => row.appName || '-'
  },
  {
    title: () => t('page.appClassify.linkTime'),
    key: 'createTime',
    width: 170,
    align: 'center',
    render: row => row.createTime || '-'
  },
  {
    title: () => t('common.action'),
    key: 'actions',
    width: 150,
    align: 'center',
    fixed: 'right',
    render: renderActions
  }
];

/** 监听分类变化 */
watch(
  () => props.classifyId,
  () => {
    if (props.visible) {
      fetchLinkedApps();
    }
  },
  { immediate: true }
);

/** 监听显示状态变化 */
watch(
  () => props.visible,
  val => {
    if (val) {
      fetchLinkedApps();
    }
  }
);

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
}

/**
 * 行主键：关联记录 id 优先，缺失时退回应用 id。
 * 20261214-恢复：原写法直接返回 row.id（可选字段），可能给出 undefined，
 * naive-ui 的 CreateRowKey 只接受 string | number，会报 TS2322。
 */
const rowKey = (row: ClassifyAppLink) => row.id ?? row.appId ?? 0;
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    class="app-link-modal"
    :style="{ width: '800px' }"
    :title="t('page.appClassify.linkedApps')"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <div class="app-link-content">
      <!-- 工具栏 -->
      <div class="toolbar">
        <NSpace>
          <NButton
            v-if="hasAuth('system:appClassify:edit')"
            size="small"
            type="primary"
            :disabled="!classifyId"
            @click="openLinkModal"
          >
            <template #icon>
              <SvgIcon icon="material-symbols:add-link" />
            </template>
            {{ t('page.appClassify.linkApp') }}
          </NButton>

          <NButton
            v-if="hasAuth('system:appClassify:list')"
            size="small"
            :disabled="!classifyId"
            @click="fetchLinkedApps"
          >
            <template #icon>
              <SvgIcon icon="material-symbols:refresh-rounded" />
            </template>
            {{ t('common.refresh') }}
          </NButton>
        </NSpace>

        <NTag v-if="classifyId" size="small" type="info">
          {{ t('page.appClassify.linkedAppsTitle') }}: {{ linkedApps.length }}
        </NTag>
      </div>

      <!-- 应用列表 -->
      <NSpin :show="loading" class="app-list">
        <NDataTable
          v-if="linkedApps.length > 0"
          :columns="columns"
          :data="linkedApps"
          :loading="loading"
          :flex-height="true"
          :pagination="false"
          size="small"
          :row-key="rowKey"
        />

        <NEmpty v-else :description="t('page.appClassify.noLinkedApps')" class="h-200px flex-center">
          <template #extra>
            <NButton
              v-if="hasAuth('system:appClassify:edit')"
              size="small"
              type="primary"
              :disabled="!classifyId"
              @click="openLinkModal"
            >
              {{ t('page.appClassify.linkApp') }}
            </NButton>
          </template>
        </NEmpty>
      </NSpin>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">{{ t('common.close') }}</NButton>
      </NSpace>
    </template>
  </NModal>

  <!-- 关联应用弹窗 -->
  <NModal
    v-model:show="linkModalVisible"
    preset="card"
    class="link-app-modal"
    :style="{ width: '600px' }"
    :title="t('page.appClassify.batchLink')"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
  >
    <div class="link-app-content">
      <!-- 搜索 -->
      <div class="search-bar">
        <NInput
          v-model:value="searchKeyword"
          :placeholder="t('page.appClassify.searchPlaceholder')"
          clearable
          @update:value="debouncedSearch"
        >
          <template #prefix>
            <SvgIcon icon="material-symbols:search" class="text-16px" />
          </template>
        </NInput>
      </div>

      <!-- 可选应用列表 -->
      <div class="available-apps">
        <div
          v-for="app in unlinkedApps"
          :key="app.id"
          class="app-item"
          :class="[{ selected: isAppSelected(app.id) }]"
          @click="
            () => {
              const idx = selectedAppIds.indexOf(app.id);
              if (idx > -1) {
                selectedAppIds.splice(idx, 1);
              } else {
                selectedAppIds.push(app.id);
              }
            }
          "
        >
          <SvgIcon :icon="app.icon" class="text-24px" />
          <span class="app-name">{{ app.name }}</span>
          <div v-if="isAppSelected(app.id)" class="check-icon">
            <SvgIcon icon="material-symbols:check-circle" class="text-18px text-primary" />
          </div>
        </div>

        <NEmpty v-if="unlinkedApps.length === 0" :description="t('page.appClassify.noLinkedApps')" size="small" />
      </div>

      <!-- 已选数量提示 -->
      <div v-if="selectedAppIds.length > 0" class="selected-tip">
        <NTag type="primary" size="small">
          {{ t('page.appClassify.selectedCount', { count: selectedAppIds.length }) }}
        </NTag>
      </div>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="linkModalVisible = false">{{ t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="linkLoading" :disabled="selectedAppIds.length === 0" @click="handleLinkApps">
          {{ t('common.confirm') }} ({{ selectedAppIds.length }})
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.app-link-modal {
  user-select: none;
}

.app-link-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 300px;

  .toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .app-list {
    flex: 1;
    min-height: 0;
  }
}

.link-app-modal {
  user-select: none;
}

.link-app-content {
  display: flex;
  flex-direction: column;
  gap: 16px;

  .search-bar {
    margin-bottom: 8px;
  }

  .available-apps {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
    max-height: 400px;
    overflow-y: auto;
    padding: 8px;

    .app-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 16px;
      background: var(--n-color);
      border: 1px solid var(--n-border-color);
      border-radius: 8px;
      cursor: pointer;
      transition:
        transform 0.2s,
        opacity 0.2s,
        background-color 0.2s,
        border-color 0.2s,
        color 0.2s,
        box-shadow 0.2s;
      position: relative;

      &:hover {
        border-color: var(--n-primary-color);
        background: var(--n-primary-color-hover);
      }

      &.selected {
        border-color: var(--n-primary-color);
        background: var(--n-primary-color-suppl);
      }

      .app-name {
        font-size: 14px;
        color: var(--n-text-color);
        text-align: center;
      }

      .check-icon {
        position: absolute;
        top: 8px;
        right: 8px;
      }
    }
  }

  .selected-tip {
    display: flex;
    justify-content: center;
    padding-top: 8px;
    border-top: 1px solid var(--n-border-color);
  }
}
</style>

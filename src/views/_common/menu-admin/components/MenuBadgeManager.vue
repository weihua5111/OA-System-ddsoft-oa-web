<script setup lang="ts">
import { computed, h, onMounted, onUnmounted, ref, shallowRef } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NIcon,
  NSpace,
  NSplit,
  NSwitch,
  NTag,
  NTooltip
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  fetchBatchGetBadgeCount,
  fetchBatchRefreshBadge,
  fetchClearAllBadgeCache,
  fetchClearBadgeCache,
  fetchGetBadgeConfig,
  fetchUpdateBadgeConfig
} from '@/service/api/system/menu-badge';
import { fetchGetMenuList } from '@/service/api/system';
import type { BadgeConfig, BadgeCount } from '@/service/api/system/menu-badge';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import SvgIcon from '@/components/custom/svg-icon.vue';
import { $t } from '@/locales';
import MenuBadgeConfig from './MenuBadgeConfig.vue';

/** 菜单行使用全局 Api.System.Menu 契约（原 @/service/api/system/menu 的 Menu 导出已在去重中移除） */
type Menu = Api.System.Menu;

interface BadgeRow {
  menu: Menu;
  badge: BadgeCount | null;
  config: BadgeConfig | null;
}

const { loading, startLoading, endLoading } = useLoading();
const { bool: drawerVisible, setTrue: openDrawer, setFalse: closeDrawer } = useBoolean();

/** 红标数据 */
const badgeDataList = shallowRef<BadgeRow[]>([]);

/** 当前选中的菜单 */
const currentMenu = shallowRef<Menu | null>(null);

/** 当前红标配置 */
const currentBadgeConfig = shallowRef<BadgeConfig>({
  menuId: 0,
  isEnabled: false
});

/** 批量刷新加载状态 */
const batchRefreshLoading = shallowRef(false);

/** 定时器 */
let autoRefreshTimer: ReturnType<typeof setInterval> | null = null;

/** 红标状态映射 */
const badgeStatusMap = {
  enabled: { type: 'success' as const, text: '已启用' },
  disabled: { type: 'default' as const, text: '已禁用' },
  noConfig: { type: 'info' as const, text: '未配置' }
};

/** 表格列定义 */
const columns: DataTableColumns<BadgeRow> = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center',
    render: (_, index) => index + 1
  },
  {
    title: '菜单名称',
    key: 'menuName',
    minWidth: 150,
    ellipsis: { tooltip: true },
    render: row => row.menu?.menuName || '-'
  },
  {
    title: '菜单路径',
    key: 'path',
    minWidth: 150,
    ellipsis: { tooltip: true },
    render: row => row.menu?.path || '-'
  },
  {
    title: '红标状态',
    key: 'status',
    width: 100,
    align: 'center',
    render: row => {
      const config = row.config;
      if (!config) {
        return h(NTag, { type: 'info', size: 'small' }, () => badgeStatusMap.noConfig.text);
      }
      return h(NTag, { type: config.isEnabled ? 'success' : 'default', size: 'small' }, () =>
        config.isEnabled ? badgeStatusMap.enabled.text : badgeStatusMap.disabled.text
      );
    }
  },
  {
    title: '当前数量',
    key: 'count',
    width: 100,
    align: 'center',
    render: row => {
      const badge = row.badge;
      if (!badge) return '-';
      return h('span', { class: badge.count > 0 ? 'count-highlight' : '' }, () => badge.count);
    }
  },
  {
    title: '刷新间隔',
    key: 'refreshInterval',
    width: 100,
    align: 'center',
    render: row => {
      const interval = row.config?.refreshInterval;
      if (!interval) return '-';
      if (interval === 0) return '不刷新';
      return `${interval}秒`;
    }
  },
  {
    title: '之后更新',
    key: 'lastUpdate',
    width: 160,
    render: row => {
      const lastUpdate = row.badge?.lastUpdate;
      if (!lastUpdate) return '-';
      // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
      return formatCellTime(lastUpdate);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    align: 'center',
    fixed: 'right',
    render: row =>
      h(
        NSpace,
        { justify: 'center', size: 'small' },
        {
          default: () => [
            h(
              NTooltip,
              { scrollable: true },
              {
                trigger: () =>
                  h(NButton, {
                    text: true,
                    type: 'primary',
                    icon: () => h(SvgIcon, { icon: 'material-symbols:refresh' }),
                    onClick: () => handleRefreshBadge(row)
                  }),
                default: () => '刷新红标'
              }
            ),
            h(
              NTooltip,
              { scrollable: true },
              {
                trigger: () =>
                  h(NButton, {
                    text: true,
                    type: 'warning',
                    icon: () => h(SvgIcon, { icon: 'material-symbols:delete-outline' }),
                    onClick: () => handleClearCache(row)
                  }),
                default: () => '清除缓存'
              }
            ),
            h(
              NTooltip,
              { scrollable: true },
              {
                trigger: () =>
                  h(NButton, {
                    text: true,
                    type: 'info',
                    icon: () => h(SvgIcon, { icon: 'material-symbols:settings-outline' }),
                    onClick: () => handleConfigBadge(row)
                  }),
                default: () => '配置'
              }
            )
          ]
        }
      )
  }
];

/**
 * 获取菜单列表
 */
async function fetchMenuData() {
  startLoading();
  try {
    const { data, error } = await fetchGetMenuList({ status: '0' });
    if (error) return;

    const menus = (data || []).filter((m: Menu) => m.menuType === 'C');
    const badgeRows: BadgeRow[] = menus.map((menu: Menu) => ({
      menu,
      badge: null,
      config: null
    }));

    badgeDataList.value = badgeRows;
    await fetchBadgeCounts();
  } finally {
    endLoading();
  }
}

/**
 * 批量获取红标数量
 */
async function fetchBadgeCounts() {
  const menuIds = badgeDataList.value.map(row => row.menu.menuId);
  if (menuIds.length === 0) return;

  try {
    const { data } = await fetchBatchGetBadgeCount(menuIds);
    if (data) {
      const badgeMap = new Map<number, BadgeCount>();
      data.forEach((badge: BadgeCount) => badgeMap.set(badge.menuId, badge));

      badgeDataList.value = badgeDataList.value.map(row => ({
        ...row,
        badge: badgeMap.get(row.menu.menuId) || null
      }));
    }
  } catch {
    // 忽略错误
  }
}

/**
 * 刷新单个红标
 */
async function handleRefreshBadge(row: BadgeRow) {
  const { data } = await fetchBatchRefreshBadge([row.menu.menuId]);
  if (data && data.length > 0) {
    badgeDataList.value = badgeDataList.value.map(item =>
      item.menu.menuId === row.menu.menuId ? { ...item, badge: data[0] } : item
    );
    window.$message?.success('刷新成功');
  }
}

/**
 * 清除单个缓存
 */
async function handleClearCache(row: BadgeRow) {
  await fetchClearBadgeCache(row.menu.menuId);
  badgeDataList.value = badgeDataList.value.map(item =>
    item.menu.menuId === row.menu.menuId ? { ...item, badge: null } : item
  );
  window.$message?.success('缓存已清除');
}

/**
 * 配置红标
 */
async function handleConfigBadge(row: BadgeRow) {
  currentMenu.value = row.menu;
  try {
    const { data } = await fetchGetBadgeConfig(row.menu.menuId);
    currentBadgeConfig.value = data || {
      menuId: row.menu.menuId,
      isEnabled: false,
      refreshInterval: 30,
      badgeFormat: 'number',
      maxCount: 99
    };
  } catch {
    currentBadgeConfig.value = {
      menuId: row.menu.menuId,
      isEnabled: false,
      refreshInterval: 30,
      badgeFormat: 'number',
      maxCount: 99
    };
  }
  openDrawer();
}

/**
 * 保存红标配置
 */
async function handleSaveConfig(config: BadgeConfig) {
  await fetchUpdateBadgeConfig(config);
  window.$message?.success('配置已保存');
  closeDrawer();
  await fetchMenuData();
}

/**
 * 批量刷新所选项目
 */
async function handleBatchRefresh() {
  batchRefreshLoading.value = true;
  try {
    const menuIds = badgeDataList.value.map(row => row.menu.menuId);
    const { data } = await fetchBatchRefreshBadge(menuIds);
    if (data) {
      const badgeMap = new Map<number, BadgeCount>();
      data.forEach((badge: BadgeCount) => badgeMap.set(badge.menuId, badge));

      badgeDataList.value = badgeDataList.value.map(row => ({
        ...row,
        badge: badgeMap.get(row.menu.menuId) || null
      }));
      window.$message?.success('批量刷新完成');
    }
  } finally {
    batchRefreshLoading.value = false;
  }
}

/**
 * 清除所选缓存
 */
async function handleClearAllCache() {
  const menuIds = badgeDataList.value.map(row => row.menu.menuId);
  await fetchClearAllBadgeCache(menuIds);
  badgeDataList.value = badgeDataList.value.map(row => ({
    ...row,
    badge: null
  }));
  window.$message?.success('所选缓存已清除');
}

/**
 * 启用/禁用红标
 */
async function handleToggleBadge(row: BadgeRow) {
  const newEnabled = !row.config?.isEnabled;
  const config: BadgeConfig = {
    menuId: row.menu.menuId,
    isEnabled: newEnabled,
    badgeUrl: row.config?.badgeUrl,
    refreshInterval: row.config?.refreshInterval || 30,
    badgeFormat: row.config?.badgeFormat || 'number',
    maxCount: row.config?.maxCount || 99
  };
  await fetchUpdateBadgeConfig(config);
  badgeDataList.value = badgeDataList.value.map(item =>
    item.menu.menuId === row.menu.menuId
      ? { ...item, config: { ...item.config, isEnabled: newEnabled } as BadgeConfig }
      : item
  );
  window.$message?.success(newEnabled ? '红标已启用' : '红标已禁用');
}

/**
 * 启动自动刷新
 */
function startAutoRefresh() {
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer);
  }
  autoRefreshTimer = setInterval(() => {
    if (document.hidden) return;
    fetchBadgeCounts();
  }, 60000);
}

/**
 * 停止自动刷新
 */
function stopAutoRefresh() {
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
  }
}

onMounted(() => {
  fetchMenuData();
  startAutoRefresh();
});

onUnmounted(() => {
  stopAutoRefresh();
});
</script>

<template>
  <div class="menu-badge-manager">
    <NCard :bordered="false" size="small">
      <template #header>
        <NSpace align="center">
          <span class="text-16px font-medium">{{ $t('page.system.menuBadge.title') }}</span>
        </NSpace>
      </template>
      <template #header-extra>
        <NSpace>
          <NButton size="small" :loading="batchRefreshLoading" @click="handleBatchRefresh">
            <template #icon>
              <SvgIcon icon="material-symbols:refresh" />
            </template>
            {{ $t('page.system.menuBadge.batchRefresh') }}
          </NButton>
          <NButton size="small" type="warning" @click="handleClearAllCache">
            <template #icon>
              <SvgIcon icon="material-symbols:delete-outline" />
            </template>
            {{ $t('page.system.menuBadge.clearAllCache') }}
          </NButton>
          <NButton size="small" type="primary" @click="fetchMenuData">
            <template #icon>
              <SvgIcon icon="material-symbols:sync" />
            </template>
            {{ $t('common.refresh') }}
          </NButton>
        </NSpace>
      </template>

      <NDataTable
        :loading="loading"
        :columns="columns"
        :data="badgeDataList"
        :scroll-x="1000"
        :pagination="{
          pageSize: 10
        }"
        striped
      />
    </NCard>

    <NDrawer v-model:show="drawerVisible" :width="450" placement="right">
      <NDrawerContent :title="$t('page.system.menuBadge.configTitle')">
        <MenuBadgeConfig v-if="currentMenu" v-model="currentBadgeConfig" @save="handleSaveConfig" />
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped lang="scss">
.menu-badge-manager {
  height: 100%;
  padding: 16px;

  .count-highlight {
    color: #ee0a24;
    font-weight: 600;
  }
}
</style>

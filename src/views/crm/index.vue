<script setup lang="ts">
/**
 * CRM客户关系管理主容器页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { computed, defineOptions, h, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NBadge, NIcon, NLayout, NLayoutContent, NLayoutSider, NMenu, NScrollbar, NSpace, NTag, NText } from 'naive-ui';
import type { MenuOption } from 'naive-ui';
import { useI18n } from 'vue-i18n';
</script>

<script lang="ts">
// 确保使用h函数
defineOptions({});

defineOptions({ name: 'CrmIndex' });

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

// 当前激活的菜单key
const activeKey = ref('dashboard');

// CRM模块菜单配置 - 使用i18n
const menuOptions = computed<MenuOption[]>(() => [
  {
    label: t('crm.menu.dashboard'),
    key: 'dashboard',
    icon: () => renderIcon('M3 3h7v7H3V3zm11 0h7v7h-7V3zM3 14h7v7H3v-7zm11 0h7v7h-7v-7z')
  },
  {
    type: 'divider',
    key: 'd1'
  },
  {
    label: t('crm.menu.customerManagement'),
    key: 'list',
    icon: () =>
      renderIcon(
        'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'
      )
  },
  {
    label: t('crm.menu.publicPool'),
    key: 'public-pool',
    icon: () => renderIcon('M4 6h16v2H4V6zm0 5h16v2H4v-2zm0 5h16v2H4v-2z')
  },
  {
    label: t('crm.menu.leadManagement'),
    key: 'lead',
    icon: () =>
      renderIcon(
        'M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'
      )
  },
  {
    label: t('crm.menu.opportunityBoard'),
    key: 'opportunity',
    icon: () => renderIcon('M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6h-6z')
  },
  {
    type: 'divider',
    key: 'd2'
  },
  {
    label: t('crm.menu.contactManagement'),
    key: 'contact',
    icon: () => renderIcon('M20 0H4v2h16V0zm0 4H4v2h16V4zm0 8H4v2h16v-2zm0 4H4v2h16v-2zM0 4v16l4-4h16V4H0z')
  },
  {
    label: t('crm.menu.followupRecord'),
    key: 'followup',
    icon: () =>
      renderIcon(
        'M21 6h-2v9H6v2c0 .55.45 1 1 1h11l4 4V7c0-.55-.45-1-1-1zm-4 6V3c0-.55-.45-1-1-1H3c-.55 0-1 .45-1 1v14l4-4h10c.55 0 1-.45 1-1z'
      )
  },
  {
    label: t('crm.menu.contractManagement'),
    key: 'contract',
    icon: () =>
      renderIcon(
        'M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm4 18H6V4h7v5h5v11zM8 15h8v2H8v-2zm0-4h8v2H8v-2z'
      )
  },
  {
    // 20260423-财务管理及报价模块（放在合同管理下方）
    label: t('crm.menu.collectionManagement'),
    key: 'receive',
    icon: () =>
      renderIcon(
        'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1.41 16.09V20h-2.67v-1.93c-1.71-.36-3.16-1.46-3.27-3.4h1.96c.1 1.05.82 1.87 2.65 1.87 1.96 0 2.4-.98 2.4-1.59 0-.83-.44-1.61-2.67-2.14-2.48-.6-4.18-1.62-4.18-3.67 0-1.72 1.39-2.84 3.11-3.21V4h2.67v1.95c1.86.45 2.79 1.86 2.85 3.39H14.3c-.05-1.11-.64-1.87-2.22-1.87-1.5 0-2.4.68-2.4 1.64 0 .84.65 1.39 2.67 1.91s4.18 1.39 4.18 3.91c-.01 1.83-1.38 2.83-3.12 3.16z'
      )
  },
  {
    label: t('crm.menu.paymentManagement'),
    key: 'payment',
    icon: () =>
      renderIcon(
        'M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z'
      )
  },
  {
    label: t('crm.menu.invoiceManagement'),
    key: 'invoice',
    icon: () =>
      renderIcon(
        'M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm4 18H6V4h7v5h5v11zM9 13h6v2H9v-2zm0 3h6v2H9v-2z'
      )
  },
  {
    label: t('crm.menu.quoteManagement'),
    key: 'quote',
    icon: () =>
      renderIcon(
        'M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z'
      )
  },
  {
    type: 'divider',
    key: 'd3'
  },
  {
    label: t('crm.menu.customerOrder'),
    key: 'order',
    icon: () =>
      renderIcon(
        'M7 18c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z'
      )
  },
  {
    label: t('crm.menu.customerProject'),
    key: 'project',
    icon: () =>
      renderIcon(
        'M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3zm0 8.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z'
      )
  },
  {
    label: t('crm.menu.customerTask'),
    key: 'task',
    icon: () =>
      renderIcon(
        'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z'
      )
  },
  {
    label: t('crm.menu.customerProduct'),
    key: 'product',
    icon: () =>
      renderIcon(
        'M20 6h-8l-2-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-6 10H6v-2h8v2zm4-4H6v-2h12v2z'
      )
  },
  {
    label: t('crm.menu.customerService'),
    key: 'service',
    icon: () =>
      renderIcon(
        'M12 1c-4.97 0-9 4.03-9 9v7c0 1.66 1.34 3 3 3h3v-8H5v-2c0-3.87 3.13-7 7-7s7 3.13 7 7v2h-4v8h3c1.66 0 3-1.34 3-3v-7c0-4.97-4.03-9-9-9z'
      )
  },
  {
    label: t('crm.menu.workOrder'),
    key: 'work-order',
    icon: () =>
      renderIcon(
        'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z'
      )
  },
  {
    label: t('crm.menu.customerMarketing'),
    key: 'marketing',
    icon: () =>
      renderIcon(
        'M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z'
      )
  },
  {
    label: t('crm.menu.customerPurchase'),
    key: 'purchase',
    icon: () =>
      renderIcon(
        'M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9l1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z'
      )
  },
  {
    type: 'divider',
    key: 'd4'
  },
  {
    label: t('crm.menu.dataAnalysis'),
    key: 'statistics',
    icon: () =>
      renderIcon(
        'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z'
      )
  },
  {
    label: t('crm.menu.advancedCapability'),
    key: 'advanced',
    icon: () => renderIcon('M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71L12 2z')
  }
]);

// 图标渲染函数
function renderIcon(path: string) {
  return () =>
    h(NIcon, null, {
      default: () =>
        h(
          'svg',
          {
            viewBox: '0 0 24 24',
            fill: 'currentColor',
            style: { width: '18px', height: '18px' }
          },
          {
            default: () => h('path', { d: path })
          }
        )
    });
}

// 监听路由变化，更新激活的菜单
watch(
  () => route.path,
  path => {
    const match = path.match(/\/crm\/(\w+(?:-?\w+)*)/);
    if (match) {
      activeKey.value = match[1];
    } else {
      activeKey.value = 'dashboard';
    }
  },
  { immediate: true }
);

// 菜单点击事件
function handleMenuUpdate(key: string) {
  activeKey.value = key;
  router.push(`/crm/${key}`);
}

// 组件映射
const componentMap: Record<string, any> = {
  dashboard: () => import('./dashboard/index.vue'),
  list: () => import('./list/index.vue'),
  'public-pool': () => import('./public-pool/index.vue'),
  lead: () => import('./lead/index.vue'),
  opportunity: () => import('./opportunity/index.vue'),
  statistics: () => import('./statistics/index.vue'),
  contact: () => import('./contact/index.vue'),
  followup: () => import('./followup/index.vue'),
  contract: () => import('./contract/index.vue'),
  order: () => import('./order/index.vue'),
  project: () => import('./project/index.vue'),
  task: () => import('./task/index.vue'),
  product: () => import('./product/index.vue'),
  service: () => import('./service/index.vue'),
  'work-order': () => import('./work-order/index.vue'),
  marketing: () => import('./marketing/index.vue'),
  purchase: () => import('./purchase/index.vue'),
  // 20260423-财务管理及报价模块
  receive: () => import('./receive/index.vue'),
  payment: () => import('./payment/index.vue'),
  invoice: () => import('./invoice/index.vue'),
  quote: () => import('./quote/index.vue'),
  advanced: () => import('./advanced/index.vue')
};

// 当前动态组件
const currentComponent = computed(() => {
  const loader = componentMap[activeKey.value];
  return loader || null;
});
</script>

<template>
  <div class="crm-container">
    <NLayout has-sider class="crm-layout">
      <!-- 左侧菜单 -->
      <NLayoutSider bordered :width="240" :native-scrollbar="false" class="crm-sider">
        <!-- Logo区域 -->
        <div class="crm-logo">
          <div class="logo-icon">
            <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22">
              <path
                d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"
              />
            </svg>
          </div>
          <div class="logo-text">
            <span class="logo-title">{{ t('crm.moduleName') }}</span>
          </div>
        </div>

        <!-- 菜单 -->
        <NScrollbar class="crm-menu-scrollbar">
          <NMenu
            v-model:value="activeKey"
            :options="menuOptions"
            :indent="20"
            :root-indent="16"
            @update:value="handleMenuUpdate"
          />
        </NScrollbar>

        <!-- 底部信息 -->
        <div class="crm-sider-footer">
          <div class="footer-info">
            <NText depth="3" style="font-size: 11px">FlowEngine CRM v1.0</NText>
          </div>
        </div>
      </NLayoutSider>

      <!-- 主内容区 -->
      <NLayoutContent class="crm-content">
        <Suspense>
          <component :is="currentComponent" v-if="currentComponent" />
          <template #fallback>
            <div class="loading-container">
              <NSpace justify="center" align="center" style="height: 100%">
                <div class="loading-spinner">
                  <div class="spinner"></div>
                  <span style="margin-top: 16px; color: var(--text-color-3)">
                    {{ t('common.loading') || '加载中...' }}
                  </span>
                </div>
              </NSpace>
            </div>
          </template>
        </Suspense>
      </NLayoutContent>
    </NLayout>
  </div>
</template>

<style scoped>
/* CSS Variables for modern theming */
.crm-container {
  height: 100vh;
  width: 100%;
  overflow: hidden;
  background: var(--body-color);
  --primary-color: #4f46e5;
  --primary-hover: #4338ca;
  --sidebar-bg: #ffffff;
  --sidebar-hover: #f4f5f7;
  --text-color: #1f2937;
  --text-color-light: #6b7280;
  --text-color-3: #9ca3af;
  --border-color: #e5e7eb;
  --divider-color: #f3f4f6;
  --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
  --gradient-primary: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
  --gradient-hover: linear-gradient(135deg, #4338ca 0%, #6d28d9 100%);
}

.crm-layout {
  height: 100%;
}

.crm-sider {
  background: var(--sidebar-bg);
  display: flex;
  flex-direction: column;
  box-shadow: var(--shadow-sm);
  border-right: 1px solid var(--border-color);
}

.crm-logo {
  display: flex;
  align-items: center;
  padding: 20px 18px;
  border-bottom: 1px solid var(--divider-color);
  gap: 12px;
}

.logo-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--gradient-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  box-shadow: var(--shadow-md);
  flex-shrink: 0;
}

.logo-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.logo-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-color);
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.crm-menu-scrollbar {
  flex: 1;
  padding: 12px 8px;
}

.crm-sider-footer {
  padding: 14px 18px;
  border-top: 1px solid var(--divider-color);
  background: #fafbfc;
}

.footer-info {
  text-align: center;
}

.crm-content {
  background: var(--body-color);
  overflow: hidden;
}

/* Loading state */
.loading-container {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.loading-spinner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.spinner {
  width: 36px;
  height: 36px;
  border: 3px solid var(--divider-color);
  border-top-color: var(--primary-color);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* Menu item styling */
:deep(.n-menu) {
  padding: 0 4px;
}

:deep(.n-menu-item) {
  border-radius: 8px;
  margin: 2px 0;
  height: 40px;
  transition:
    transform 0.2s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.2s cubic-bezier(0.4, 0, 0.2, 1),
    background-color 0.2s cubic-bezier(0.4, 0, 0.2, 1),
    border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1),
    color 0.2s cubic-bezier(0.4, 0, 0.2, 1),
    box-shadow 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

:deep(.n-menu-item:hover:not(.n-menu-item--disabled)) {
  background: var(--sidebar-hover);
}

:deep(.n-menu-item-content) {
  padding: 0 12px !important;
  border-radius: 8px;
}

:deep(.n-menu-item-content::before) {
  border-radius: 8px;
  left: 0;
  right: 0;
  margin: 0;
}

:deep(.n-menu-item-content--selected) {
  background: var(--gradient-primary) !important;
  color: #fff !important;
  font-weight: 500;
  box-shadow: 0 4px 12px rgba(79, 70, 229, 0.25);
}

:deep(.n-menu-item-content--selected:hover) {
  background: var(--gradient-hover) !important;
  box-shadow: 0 6px 16px rgba(79, 70, 229, 0.35);
}

:deep(.n-menu-item-content__icon) {
  color: inherit;
  opacity: 0.8;
}

:deep(.n-menu-item-content--selected .n-menu-item-content__icon) {
  opacity: 1;
}

:deep(.n-menu-item-content__text) {
  color: inherit;
  font-size: 13.5px;
}

:deep(.n-menu-item-content-header) {
  color: inherit;
  font-size: 13.5px;
}

:deep(.n-menu-divider) {
  margin: 8px 12px;
  height: 1px;
  background: var(--divider-color);
}

/* Submenu styling */
:deep(.n-submenu) {
  padding: 0;
}

:deep(.n-submenu .n-menu-item) {
  padding-left: 20px !important;
}

:deep(.n-submenu .n-submenu .n-menu-item) {
  padding-left: 36px !important;
}
</style>

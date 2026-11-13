/**
 * 应用管理Composable
 * 20260515-陈伟华-应用管理功能状态管理和操作封装
 */

import { computed, ref } from 'vue';
import { useMessage } from 'naive-ui';
// 20261112-chenweihua：直引叶子模块，避免 dev 下从全量 barrel 转译 17 条 re-export 链
import {
  addQuickApp,
  batchSaveQuickApp,
  cancelAppTop,
  clearRecentApps,
  collectApp,
  deleteQuickApp,
  getBatchAppBadge,
  getMyAppList,
  getQuickAppList,
  getRecentAppList,
  getSingleAppBadge,
  isAppCollected,
  recordAppUse,
  setAppTop,
  uncollectApp,
  updateQuickAppSort
} from '@/service/api/newtab';
import type { AppBadge, MyApp, QuickApp, RecentApp } from '@/service/api/newtab/types';

/**
 * 应用管理Hook
 */
export function useAppManagement() {
  const message = useMessage();

  // 快捷应用列表
  const quickApps = ref<QuickApp[]>([]);
  const quickAppsLoading = ref(false);

  // 最近使用应用列表
  const recentApps = ref<RecentApp[]>([]);
  const recentAppsLoading = ref(false);

  // 我的应用列表
  const myApps = ref<MyApp[]>([]);
  const myAppsLoading = ref(false);

  // 应用角标
  const appBadges = ref<AppBadge>({});
  const badgesLoading = ref(false);

  /** ==================== 快捷应用操作 ==================== */

  /**
   * 加载快捷应用列表
   */
  async function loadQuickApps(source: string = 'pc') {
    quickAppsLoading.value = true;
    try {
      const { data, error } = await getQuickAppList(source);
      if (!error && data) {
        quickApps.value = data;
      }
    } catch (err) {
      console.error('加载快捷应用失败:', err);
      message.error('加载快捷应用失败');
    } finally {
      quickAppsLoading.value = false;
    }
  }

  /**
   * 添加到快捷应用
   */
  async function addToQuickApps(appId: number, source: string = 'pc') {
    try {
      const { error } = await addQuickApp(appId, source);
      if (!error) {
        message.success('添加成功');
        await loadQuickApps(source);
        return true;
      }
      message.error('添加失败');
      return false;
    } catch (err) {
      console.error('添加快捷应用失败:', err);
      message.error('添加失败');
      return false;
    }
  }

  /**
   * 从快捷应用移除
   */
  async function removeFromQuickApps(id: number, source: string = 'pc') {
    try {
      const { error } = await deleteQuickApp(id);
      if (!error) {
        message.success('移除成功');
        await loadQuickApps(source);
        return true;
      }
      message.error('移除失败');
      return false;
    } catch (err) {
      console.error('移除快捷应用失败:', err);
      message.error('移除失败');
      return false;
    }
  }

  /**
   * 批量保存快捷应用（用于拖拽排序）
   */
  async function saveQuickApps(apps: QuickApp[], source: string = 'pc') {
    try {
      const { error } = await batchSaveQuickApp(apps, source);
      if (!error) {
        message.success('保存成功');
        await loadQuickApps(source);
        return true;
      }
      message.error('保存失败');
      return false;
    } catch (err) {
      console.error('保存快捷应用失败:', err);
      message.error('保存失败');
      return false;
    }
  }

  /**
   * 更新快捷应用排序
   */
  async function updateQuickAppsSort(apps: QuickApp[]) {
    try {
      const { error } = await updateQuickAppSort(apps);
      if (!error) {
        return true;
      }
      return false;
    } catch (err) {
      console.error('更新排序失败:', err);
      return false;
    }
  }

  /** ==================== 最近使用应用操作 ==================== */

  /**
   * 加载最近使用应用列表
   */
  async function loadRecentApps(source: string = 'pc', limit: number = 20) {
    recentAppsLoading.value = true;
    try {
      const { data, error } = await getRecentAppList(source, limit);
      if (!error && data) {
        recentApps.value = data;
      }
    } catch (err) {
      console.error('加载最近使用应用失败:', err);
    } finally {
      recentAppsLoading.value = false;
    }
  }

  /**
   * 记录应用使用
   */
  async function recordUse(appId: number, source: string = 'pc') {
    try {
      await recordAppUse(appId, source);
    } catch (err) {
      console.error('记录应用使用失败:', err);
    }
  }

  /**
   * 清空最近使用
   */
  async function clearRecent(source: string = 'pc') {
    try {
      const { error } = await clearRecentApps(source);
      if (!error) {
        message.success('清空成功');
        await loadRecentApps(source);
        return true;
      }
      message.error('清空失败');
      return false;
    } catch (err) {
      console.error('清空最近使用失败:', err);
      message.error('清空失败');
      return false;
    }
  }

  /** ==================== 我的应用操作 ==================== */

  /**
   * 加载我的应用列表
   */
  async function loadMyApps() {
    myAppsLoading.value = true;
    try {
      const { data, error } = await getMyAppList();
      if (!error && data) {
        myApps.value = data;
      }
    } catch (err) {
      console.error('加载我的应用失败:', err);
    } finally {
      myAppsLoading.value = false;
    }
  }

  /**
   * 收藏应用
   */
  async function collect(appId: number) {
    try {
      const { error } = await collectApp(appId);
      if (!error) {
        message.success('收藏成功');
        await loadMyApps();
        return true;
      }
      message.error('收藏失败');
      return false;
    } catch (err) {
      console.error('收藏应用失败:', err);
      message.error('收藏失败');
      return false;
    }
  }

  /**
   * 取消收藏
   */
  async function uncollect(appId: number) {
    try {
      const { error } = await uncollectApp(appId);
      if (!error) {
        message.success('取消收藏成功');
        await loadMyApps();
        return true;
      }
      message.error('取消收藏失败');
      return false;
    } catch (err) {
      console.error('取消收藏失败:', err);
      message.error('取消收藏失败');
      return false;
    }
  }

  /**
   * 检查是否已收藏
   */
  async function checkCollected(appId: number) {
    try {
      const { data, error } = await isAppCollected(appId);
      if (!error && data !== undefined) {
        return data;
      }
      return false;
    } catch (err) {
      console.error('检查收藏状态失败:', err);
      return false;
    }
  }

  /**
   * 置顶应用
   */
  async function setTop(appId: number) {
    try {
      const { error } = await setAppTop(appId);
      if (!error) {
        message.success('置顶成功');
        await loadMyApps();
        return true;
      }
      message.error('置顶失败');
      return false;
    } catch (err) {
      console.error('置顶应用失败:', err);
      message.error('置顶失败');
      return false;
    }
  }

  /**
   * 取消置顶
   */
  async function cancelTop(appId: number) {
    try {
      const { error } = await cancelAppTop(appId);
      if (!error) {
        message.success('取消置顶成功');
        await loadMyApps();
        return true;
      }
      message.error('取消置顶失败');
      return false;
    } catch (err) {
      console.error('取消置顶失败:', err);
      message.error('取消置顶失败');
      return false;
    }
  }

  /** ==================== 应用角标操作 ==================== */

  /**
   * 批量加载应用角标
   */
  async function loadBatchBadges(appIds: number[]) {
    if (appIds.length === 0) return;

    badgesLoading.value = true;
    try {
      const { data, error } = await getBatchAppBadge(appIds);
      if (!error && data) {
        appBadges.value = { ...appBadges.value, ...data };
      }
    } catch (err) {
      console.error('加载应用角标失败:', err);
    } finally {
      badgesLoading.value = false;
    }
  }

  /**
   * 加载单个应用角标
   */
  async function loadSingleBadge(appId: number) {
    try {
      const { data, error } = await getSingleAppBadge(appId);
      if (!error && data !== undefined) {
        appBadges.value[appId] = data;
      }
    } catch (err) {
      console.error('加载应用角标失败:', err);
    }
  }

  /**
   * 获取应用角标数量
   */
  function getBadgeCount(appId: number) {
    return appBadges.value[appId] || 0;
  }

  /** ==================== 计算属性 ==================== */

  // 是否有快捷应用
  const hasQuickApps = computed(() => quickApps.value.length > 0);

  // 是否有最近使用
  const hasRecentApps = computed(() => recentApps.value.length > 0);

  // 是否有我的应用
  const hasMyApps = computed(() => myApps.value.length > 0);

  return {
    // 状态
    quickApps,
    quickAppsLoading,
    recentApps,
    recentAppsLoading,
    myApps,
    myAppsLoading,
    appBadges,
    badgesLoading,

    // 快捷应用操作
    loadQuickApps,
    addToQuickApps,
    removeFromQuickApps,
    saveQuickApps,
    updateQuickAppsSort,

    // 最近使用操作
    loadRecentApps,
    recordUse,
    clearRecent,

    // 我的应用操作
    loadMyApps,
    collect,
    uncollect,
    checkCollected,
    setTop,
    cancelTop,

    // 角标操作
    loadBatchBadges,
    loadSingleBadge,
    getBadgeCount,

    // 计算属性
    hasQuickApps,
    hasRecentApps,
    hasMyApps
  };
}

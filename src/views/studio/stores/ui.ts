/**
 * 外壳界面状态：面板页签与开合
 *
 * 20260916-chenweihua
 * 依赖：route.ts（枚举与取值类型）、stores/prefs.ts（折叠/浮动布局记忆）
 * 被依赖：index.vue、components/Toolbar.vue、components/PanelLeft.vue、components/PanelRight.vue
 * 约束：
 *   1. 只放「与文档数据无关」的界面态。凡是能由文档推导出来的（比如当前页有几层）
 *      都归 stores/document.ts，放进这里会出现两份真相。
 *   2. 放在 store 而不是 index.vue 的本地 ref：M3 之后会在列表页与编辑器之间跳转，
 *      界面态若随组件销毁，用户每次返回都要重新展开面板、重选页签。
 *   3. 「当前工具」与「左栏素材分类」暂不在此 —— 它们属于 M4 的工具系统与素材注册表，
 *      现在没有任何调用方，提前写出来就是死代码。
 *   4. 这里没有「当前形态」：设计 / 原型 / 白板是融合的（见 route.ts 的说明），
 *      任何按形态联动的 watch 都属于把三者重新拆开，不要再加回来。
 *   5. 右栏没有页签态：右面板是单一纵向属性面板，形态不参与显隐判断，
 *      因此这里只有 leftTab，没有 rightTab 与之对称。别为了「对称」把它加回来。
 *   6. 折叠/浮动真源在 prefs（localStorage 布局记忆）；本 store 的 collapsed/floating
 *      是会话内快捷引用，写入时同步 prefs。20260922-chenweihua
 */

import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type { LeftPanelTab } from '../route';
import { usePrefsStore } from './prefs';

export const useUiStore = defineStore('studio-ui', () => {
  const prefsStore = usePrefsStore();

  // 默认停在结构导航：画布列表是文档骨架入口（文档 17）；素材仍一键可达
  /**
   * 左栏当前页签。**真源在偏好**（stores/prefs.ts 的 leftTab，已随偏好后台化）——
   * 这里用可写 computed 代理，而不是像 collapsed/floating 那样另存一份 ref：
   * 页签写入是低频操作，单真源能让「后台同步回来的值」直接反映到界面，
   * 也省掉「ref 与 prefs 两边谁新」的同步逻辑。20261006-chenweihua
   */
  const leftTab = computed<LeftPanelTab>({
    get: () => prefsStore.prefs.leftTab,
    set: value => {
      if (prefsStore.prefs.leftTab !== value) prefsStore.updatePrefs({ leftTab: value });
    }
  });
  const leftCollapsed = ref(prefsStore.prefs.leftCollapsed);
  const rightCollapsed = ref(prefsStore.prefs.rightCollapsed);
  const leftFloating = ref(prefsStore.prefs.leftFloating);
  const rightFloating = ref(prefsStore.prefs.rightFloating);
  /** 专注模式：隐藏顶栏/底栏/左右面板，画布占满（Ctrl+\）。不落盘。20260922-chenweihua */
  const focusMode = ref(false);
  /** 性能面板（Shift+3）：会话态调试浮层，不落盘。20260922-chenweihua */
  const perfPanelOpen = ref(false);
  /** 命名规范检查浮层：会话态，不落盘。20260923-chenweihua（P1-T27-06） */
  const namingLintOpen = ref(false);
  /** 文字溢出检查浮层：会话态，不落盘。20260923-chenweihua（P1-T27-07） */
  const textOverflowLintOpen = ref(false);
  /** 质量检查面板（批量扫描+色盲）：会话态。20260923-chenweihua（P2-T37-01） */
  const qualityPanelOpen = ref(false);
  /**
   * 事件调试浮层（文档 34 E7）：检查器 + 日志。
   * 会话态不落盘。20260923-chenweihua
   */
  const eventDebugOpen = ref(false);
  /** 预览/编辑：可交互节点命中区外框（触发可视化） */
  const eventHitViz = ref(false);
  /**
   * 动作链断点（文档 34 §10.7 二期）。会话态；与 debugGate 同步。
   * 20260923-chenweihua
   */
  const eventDebugBreak = ref(false);
  /**
   * 低代码追加动作门控（文档 34 E8 / capability.lowcode）。
   * 会话态不落盘。20260923-chenweihua
   */
  const lowcodeEnabled = ref(false);
  /** 命令面板（Ctrl+K） */
  const commandPaletteOpen = ref(false);
  /** 快捷键总览（? / 帮助菜单） */
  const shortcutSheetOpen = ref(false);
  /** 底栏帮助菜单（问号） */
  const helpMenuOpen = ref(false);
  /** 资产面板搜索聚焦序（Shift+E 递增）。20260923-chenweihua */
  const assetsSearchFocusTick = ref(0);

  function setLeftTab(value: LeftPanelTab) {
    leftTab.value = value;
  }

  /** 打开资产面板并聚焦搜索（文档 11 §7.59）。 */
  function openAssetsPanel() {
    if (leftCollapsed.value) {
      leftCollapsed.value = false;
      prefsStore.updatePrefs({ leftCollapsed: false });
    }
    leftTab.value = 'assets';
    assetsSearchFocusTick.value += 1;
  }

  function toggleLeftCollapse() {
    leftCollapsed.value = !leftCollapsed.value;
    prefsStore.updatePrefs({ leftCollapsed: leftCollapsed.value });
  }

  function toggleRightCollapse() {
    rightCollapsed.value = !rightCollapsed.value;
    prefsStore.updatePrefs({ rightCollapsed: rightCollapsed.value });
  }

  /** 左面板停靠 ↔ 浮动；切入浮动时若处于折叠则先展开，否则浮窗只剩窄条难辨。 */
  function toggleLeftFloat() {
    const next = !leftFloating.value;
    leftFloating.value = next;
    if (next && leftCollapsed.value) {
      leftCollapsed.value = false;
      prefsStore.updatePrefs({ leftFloating: true, leftCollapsed: false });
      return;
    }
    prefsStore.updatePrefs({ leftFloating: next });
  }

  function toggleRightFloat() {
    const next = !rightFloating.value;
    rightFloating.value = next;
    if (next && rightCollapsed.value) {
      rightCollapsed.value = false;
      prefsStore.updatePrefs({ rightFloating: true, rightCollapsed: false });
      return;
    }
    prefsStore.updatePrefs({ rightFloating: next });
  }

  function toggleFocusMode() {
    focusMode.value = !focusMode.value;
  }

  function setFocusMode(on: boolean) {
    focusMode.value = on;
  }

  function togglePerfPanel() {
    perfPanelOpen.value = !perfPanelOpen.value;
  }

  function setPerfPanelOpen(on: boolean) {
    perfPanelOpen.value = on;
  }

  function toggleNamingLint() {
    namingLintOpen.value = !namingLintOpen.value;
    if (namingLintOpen.value) {
      textOverflowLintOpen.value = false;
      qualityPanelOpen.value = false;
    }
  }

  function setNamingLintOpen(on: boolean) {
    namingLintOpen.value = on;
    if (on) {
      textOverflowLintOpen.value = false;
      qualityPanelOpen.value = false;
    }
  }

  function toggleTextOverflowLint() {
    textOverflowLintOpen.value = !textOverflowLintOpen.value;
    if (textOverflowLintOpen.value) {
      namingLintOpen.value = false;
      qualityPanelOpen.value = false;
    }
  }

  function setTextOverflowLintOpen(on: boolean) {
    textOverflowLintOpen.value = on;
    if (on) {
      namingLintOpen.value = false;
      qualityPanelOpen.value = false;
    }
  }

  function toggleQualityPanel() {
    qualityPanelOpen.value = !qualityPanelOpen.value;
    if (qualityPanelOpen.value) {
      namingLintOpen.value = false;
      textOverflowLintOpen.value = false;
    }
  }

  function setQualityPanelOpen(on: boolean) {
    qualityPanelOpen.value = on;
    if (on) {
      namingLintOpen.value = false;
      textOverflowLintOpen.value = false;
    }
  }

  function toggleEventDebug() {
    eventDebugOpen.value = !eventDebugOpen.value;
  }

  function setEventDebugOpen(on: boolean) {
    eventDebugOpen.value = on;
  }

  function toggleEventHitViz() {
    eventHitViz.value = !eventHitViz.value;
  }

  function setEventHitViz(on: boolean) {
    eventHitViz.value = on;
  }

  function setEventDebugBreak(on: boolean) {
    eventDebugBreak.value = on;
  }

  function toggleEventDebugBreak() {
    eventDebugBreak.value = !eventDebugBreak.value;
  }

  function toggleLowcode() {
    lowcodeEnabled.value = !lowcodeEnabled.value;
  }

  function setLowcodeEnabled(on: boolean) {
    lowcodeEnabled.value = on;
  }

  function setCommandPaletteOpen(open: boolean) {
    commandPaletteOpen.value = open;
    if (open) {
      shortcutSheetOpen.value = false;
      helpMenuOpen.value = false;
    }
  }

  function setShortcutSheetOpen(open: boolean) {
    shortcutSheetOpen.value = open;
    if (open) {
      commandPaletteOpen.value = false;
      helpMenuOpen.value = false;
    }
  }

  function setHelpMenuOpen(open: boolean) {
    helpMenuOpen.value = open;
    if (open) commandPaletteOpen.value = false;
  }

  return {
    leftTab,
    leftCollapsed,
    rightCollapsed,
    leftFloating,
    rightFloating,
    focusMode,
    perfPanelOpen,
    namingLintOpen,
    textOverflowLintOpen,
    qualityPanelOpen,
    eventDebugOpen,
    eventHitViz,
    eventDebugBreak,
    lowcodeEnabled,
    commandPaletteOpen,
    shortcutSheetOpen,
    helpMenuOpen,
    assetsSearchFocusTick,
    setLeftTab,
    openAssetsPanel,
    toggleLeftCollapse,
    toggleRightCollapse,
    toggleLeftFloat,
    toggleRightFloat,
    toggleFocusMode,
    setFocusMode,
    togglePerfPanel,
    setPerfPanelOpen,
    toggleNamingLint,
    setNamingLintOpen,
    toggleTextOverflowLint,
    setTextOverflowLintOpen,
    toggleQualityPanel,
    setQualityPanelOpen,
    toggleEventDebug,
    setEventDebugOpen,
    toggleEventHitViz,
    setEventHitViz,
    setEventDebugBreak,
    toggleEventDebugBreak,
    toggleLowcode,
    setLowcodeEnabled,
    setCommandPaletteOpen,
    setShortcutSheetOpen,
    setHelpMenuOpen
  };
});

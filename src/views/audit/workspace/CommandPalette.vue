<script setup lang="ts">
/**
 * 20261227-W5：全局命令面板（规范 §7.2/§7.3）。
 * - Ctrl/Cmd+K 打开，Esc / 遮罩关闭；输入自动聚焦，↑↓/Enter 键盘选择；
 * - 数据源：语义对象 AUDIT_OBJECT_DEFS（纯 TS 语义层）、能力注册表
 *   listCapabilities()（只读，W2 缺失时降级为空）、旧视图 AUDIT_NAV_ALL 与
 *   AUDIT_LEGACY_REDIRECTS 键、当前角色快捷任务；
 * - 对象/能力/快捷任务 → /audit/workspace?prompt=... 或 prompt-bus 直接投递；
 *   旧视图/重定向 → 真实 /audit 路由；
 * - 挂在 audit-shell 内全壳层可用；不新增第二个 AI 悬浮球。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { AUDIT_LEGACY_REDIRECTS, AUDIT_NAV_ALL } from '../nav';
import { AUDIT_OBJECT_DEFS } from '../semantic/objects';
import { useAuditI18n, useAuditRole } from '../locales';
import { traditionalTargetForCurrentRoute } from '../traditional/fallback';
import { closeCommandPalette, commandPaletteOpen, toggleCommandPalette } from './command-bus';
import { type CapabilityOption, listRuntimeCapabilities } from './runtime-client';
import { getRoleProfile } from './roles';
import { requestWorkspacePrompt } from './prompt-bus';
import WsIcon from './WsIcon.vue';

interface PaletteOption {
  id: string;
  groupKey: 'quick' | 'objects' | 'capabilities' | 'views' | 'redirects' | 'fallback';
  label: string;
  hint?: string;
  icon: string;
  keywords?: string;
  /** 可选：覆盖默认 `command-option-<group>` 的稳定定位 testid */
  testId?: string;
  run: () => void;
}

const router = useRouter();
const route = useRoute();
const { messages, locale, tNav } = useAuditI18n();
const { role } = useAuditRole();

const keyword = ref('');
const activeIndex = ref(0);
const inputRef = ref<HTMLInputElement | null>(null);
const capabilities = ref<CapabilityOption[]>([]);
const capsLoaded = ref(false);

type CommandMessageKey = keyof typeof messages.value.workspace.command;
const GROUP_LABEL_KEY: Record<PaletteOption['groupKey'], CommandMessageKey> = {
  quick: 'groupQuick',
  objects: 'groupObjects',
  capabilities: 'groupCapabilities',
  views: 'groupViews',
  redirects: 'groupRedirects',
  fallback: 'groupFallback'
};

function hasCjk(text: string | undefined | null): boolean {
  return Boolean(text && /[一-鿿]/.test(text));
}

function goWorkspacePrompt(prompt: string) {
  if (route.path === '/audit/workspace' || route.name === 'audit_workspace') {
    requestWorkspacePrompt(prompt, role.value);
  } else {
    router.push({ path: '/audit/workspace', query: { prompt } }).catch(() => undefined);
  }
  closeCommandPalette();
}

function buildCapabilityOptions(caps: CapabilityOption[]): PaletteOption[] {
  return caps.map(cap => {
    const capLabel = locale.value === 'en-US' && hasCjk(cap.title) ? cap.id : cap.title || cap.id;
    const rawHint = [cap.type, cap.riskLevel, cap.write ? 'WRITE' : undefined].filter(Boolean).join(' · ');
    const capHint =
      locale.value === 'en-US' && hasCjk(rawHint)
        ? [cap.id, cap.write ? 'WRITE' : 'READ'].filter(Boolean).join(' · ')
        : rawHint;
    return {
      id: `cap-${cap.id}`,
      groupKey: 'capabilities' as const,
      label: capLabel,
      hint: capHint,
      icon: cap.write ? 'shield' : 'audit',
      keywords: `${cap.id} ${cap.title} ${cap.description ?? ''} ${cap.type ?? ''}`,
      run: () =>
        goWorkspacePrompt(
          `请使用审计能力 ${cap.id}（${cap.title}）执行任务${cap.description ? `：${cap.description}` : ''}`
        )
    };
  });
}

function buildOptions(): PaletteOption[] {
  const options: PaletteOption[] = [];
  const profile = getRoleProfile(role.value);

  for (const task of profile.quickTasks) {
    options.push({
      id: `quick-${task.id}`,
      groupKey: 'quick',
      label: task.label[locale.value],
      // EN 模式不展示中文 planner prompt，回退能力 ID
      hint: locale.value === 'en-US' ? task.capabilityId || task.prompt : task.prompt,
      icon: 'sparkles',
      keywords: task.prompt,
      run: () => goWorkspacePrompt(task.prompt)
    });
  }

  // W1 真实契约：AUDIT_OBJECT_DEFS 是 Record<AuditObjectType, AuditObjectDef>，
  // 条目字段为 type/title/idPrefix/fallbackRoutes（无 titleZh/titleEn/id）。
  for (const def of Object.values(AUDIT_OBJECT_DEFS)) {
    // semantic 对象标题仅中文：EN 模式回退英文类型枚举 + ID 前缀，避免中文 UI 节点
    const title = locale.value === 'zh-CN' ? def.title : `${def.type} (${def.idPrefix})`;
    options.push({
      id: `object-${def.type}`,
      groupKey: 'objects',
      label: title,
      hint: `${def.type} · ${def.idPrefix}`,
      icon: 'universe',
      keywords: `${def.type} ${def.idPrefix} ${def.title}`,
      run: () =>
        goWorkspacePrompt(
          `查询审计对象「${def.title}」（类型 ${def.type}，ID 前缀 ${def.idPrefix}）：请汇总其关键信息、关联风险/问题/证据与可执行动作。`
        )
    });
  }

  options.push(...buildCapabilityOptions(capabilities.value));

  for (const item of AUDIT_NAV_ALL) {
    // tNav 签名为单参 AuditNavItem（zh 分支返回 item.title），禁止传 (path, title)
    const title = tNav(item) || item.title || item.path;
    options.push({
      id: `view-${item.path}`,
      groupKey: 'views',
      label: title,
      hint: `/audit/${item.path}`,
      icon: item.icon || 'menu',
      keywords: `${item.path} ${item.title} ${item.group} ${title}`,
      run: () => {
        closeCommandPalette();
        router.push(`/audit/${item.path}`).catch(() => undefined);
      }
    });
  }

  for (const [from, legacy] of Object.entries(AUDIT_LEGACY_REDIRECTS)) {
    // 值为 AuditLegacyRedirect 对象 { to, tab?, external? }
    const target = legacy?.to ?? '';
    options.push({
      id: `redir-${from}`,
      groupKey: 'redirects',
      label: from,
      hint: `→ ${target}`,
      icon: 'refresh',
      keywords: `${from} ${target} ${legacy?.tab ?? ''} redirect 旧链接`,
      run: () => {
        closeCommandPalette();
        router.push(`/audit/${from}`).catch(() => undefined);
      }
    });
  }

  // 20261228-AUDIT-FALLBACK：显式传统视图（兜底）快捷命令，固定追加在所有既有命令之后，
  // 不改动原有快捷任务/能力/283 视图/44 重定向条目的行为与顺序。
  options.push({
    id: 'fallback-traditional',
    groupKey: 'fallback',
    label: messages.value.sidebar.traditionalFallback,
    hint: messages.value.sidebar.traditionalFallbackHint,
    icon: 'menu',
    keywords: '传统视图 兜底 传统页面 旧审计页面 traditional fallback legacy',
    testId: 'command-fallback-traditional',
    run: () => {
      closeCommandPalette();
      const target = traditionalTargetForCurrentRoute(route.path);
      if (route.path !== target) router.push(target).catch(() => undefined);
    }
  });

  return options;
}

const allOptions = computed<PaletteOption[]>(() => buildOptions());

const filteredOptions = computed<PaletteOption[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return allOptions.value;
  return allOptions.value.filter(option => {
    // 任意 option 字段缺失都不得让过滤崩溃（空标签按空串处理）
    const label = (option.label ?? '').toLowerCase();
    const hint = (option.hint ?? '').toLowerCase();
    const keywords = (option.keywords ?? '').toLowerCase();
    return label.includes(kw) || hint.includes(kw) || keywords.includes(kw);
  });
});

/**
 * A-NAV-006：不再每分组截断 30 条；展示全部分组结果，列表容器自身滚动，
 * 配合输入过滤（继续输入即收窄）覆盖 283 旧视图 + 能力注册表等全量条目。
 */
const groupedOptions = computed(() => {
  const groups: { key: PaletteOption['groupKey']; label: string; items: PaletteOption[] }[] = [];
  const order: PaletteOption['groupKey'][] = ['quick', 'objects', 'capabilities', 'views', 'redirects', 'fallback'];
  for (const key of order) {
    const items = filteredOptions.value.filter(o => o.groupKey === key);
    if (items.length) {
      groups.push({ key, label: messages.value.workspace.command[GROUP_LABEL_KEY[key]], items });
    }
  }
  return groups;
});

/** 键盘导航使用的扁平化列表（与渲染分组一致，全量） */
const flatOptions = computed<PaletteOption[]>(() => groupedOptions.value.flatMap(g => g.items));

watch(keyword, () => {
  activeIndex.value = 0;
});

watch(commandPaletteOpen, async open => {
  if (open) {
    keyword.value = '';
    activeIndex.value = 0;
    if (!capsLoaded.value) {
      capsLoaded.value = true;
      listRuntimeCapabilities().then(list => {
        capabilities.value = list;
      });
    }
    await nextTick();
    inputRef.value?.focus();
  }
});

watch(flatOptions, () => {
  if (activeIndex.value >= flatOptions.value.length) activeIndex.value = 0;
});

function scrollActiveIntoView() {
  nextTick(() => {
    document.getElementById(`cmd-option-${activeIndex.value}`)?.scrollIntoView({ block: 'nearest' });
  });
}

function onInputKeydown(event: KeyboardEvent) {
  const total = flatOptions.value.length;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    if (total) activeIndex.value = (activeIndex.value + 1) % total;
    scrollActiveIntoView();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    if (total) activeIndex.value = (activeIndex.value - 1 + total) % total;
    scrollActiveIntoView();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    const option = flatOptions.value[activeIndex.value];
    if (option) option.run();
  } else if (event.key === 'Escape') {
    event.preventDefault();
    closeCommandPalette();
  }
}

function onGlobalKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    toggleCommandPalette();
  } else if (event.key === 'Escape' && commandPaletteOpen.value) {
    closeCommandPalette();
  }
}

function onOverlayClick() {
  closeCommandPalette();
}

function optionIndex(option: PaletteOption): number {
  return flatOptions.value.findIndex(o => o.id === option.id);
}

onMounted(() => window.addEventListener('keydown', onGlobalKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onGlobalKeydown));
</script>

<template>
  <Teleport to="body">
    <div
      v-if="commandPaletteOpen"
      class="cmd-palette"
      data-testid="command-palette"
      role="dialog"
      aria-modal="true"
      :aria-label="messages.workspace.command.trigger"
    >
      <div class="cmd-palette__mask" @click="onOverlayClick" />
      <div class="cmd-palette__panel">
        <div class="cmd-palette__input-wrap">
          <WsIcon name="search" :size="17" />
          <input
            ref="inputRef"
            v-model="keyword"
            class="cmd-palette__input"
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="cmd-listbox"
            :aria-activedescendant="flatOptions.length && activeIndex >= 0 ? `cmd-option-${activeIndex}` : undefined"
            :aria-label="messages.workspace.command.placeholder"
            :placeholder="messages.workspace.command.placeholder"
            data-testid="command-palette-input"
            @keydown="onInputKeydown"
          />
          <kbd class="cmd-palette__kbd">ESC</kbd>
        </div>

        <div id="cmd-listbox" class="cmd-palette__list" role="listbox" :aria-label="messages.workspace.command.trigger">
          <p v-if="flatOptions.length === 0" class="cmd-palette__empty">{{ messages.workspace.command.empty }}</p>
          <template v-for="group in groupedOptions" :key="group.key">
            <div class="cmd-group-label" role="presentation">{{ group.label }}</div>
            <button
              v-for="option in group.items"
              :id="`cmd-option-${optionIndex(option)}`"
              :key="option.id"
              type="button"
              role="option"
              class="cmd-option"
              :class="{ 'cmd-option--active': optionIndex(option) === activeIndex }"
              :aria-selected="optionIndex(option) === activeIndex"
              :data-testid="option.testId || `command-option-${option.groupKey}`"
              @mouseenter="activeIndex = optionIndex(option)"
              @click="option.run()"
            >
              <WsIcon :name="option.icon" :size="15" />
              <span class="cmd-option__label">{{ option.label }}</span>
              <span v-if="option.hint" class="cmd-option__hint">{{ option.hint }}</span>
            </button>
          </template>
        </div>

        <footer class="cmd-palette__foot">
          <span>{{ messages.workspace.command.hint }}</span>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.cmd-palette {
  position: fixed;
  inset: 0;
  z-index: 1500;
  /* 20261228-chenweihua：面板 Teleport 到 body，脱离 .audit-app 的令牌作用域，
     这里自建同源令牌（直接取全局主题变量），暗色主题下面板底色/文字/边框才能跟着切换。 */
  --pv-primary: rgb(var(--primary-color));
  --pv-surface: rgb(var(--container-bg-color));
  --pv-bg: rgb(var(--base-text-color) / 0.045);
  --pv-text: rgb(var(--base-text-color));
  --pv-text-secondary: rgb(var(--base-text-color) / 0.62);
  --pv-border: rgb(var(--base-text-color) / 0.12);
}
.cmd-palette__mask {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
}
.cmd-palette__panel {
  position: relative;
  margin: 9vh auto 0;
  padding: 16px 0;
  width: min(680px, 94vw);
  max-height: 72vh;
  display: flex;
  flex-direction: column;
  background: var(--pv-surface, #fff);
  border: 1px solid var(--pv-border, #e3e8f0);
  border-radius: 14px;
  box-shadow: 0 24px 64px rgba(15, 23, 42, 0.28);
  overflow: hidden;
}
.cmd-palette__input-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px;
  height: 52px;
  border-bottom: 1px solid var(--pv-border, #eef2f7);
  color: var(--pv-text-secondary, #64748b);
}
.cmd-palette__input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 14.5px;
  color: var(--pv-text, #1f2937);
}
.cmd-palette__kbd {
  padding: 2px 7px;
  border: 1px solid var(--pv-border, #e3e8f0);
  border-radius: 6px;
  font-size: 11px;
  color: var(--pv-text-secondary, #94a3b8);
  background: var(--pv-bg, #f8fafc);
}
.cmd-palette__list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px;
}
.cmd-palette__empty {
  padding: 36px 0;
  text-align: center;
  font-size: 13px;
  color: var(--pv-text-secondary, #94a3b8);
}
.cmd-group-label {
  padding: 8px 10px 4px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--pv-text-secondary, #94a3b8);
}
.cmd-option {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--pv-text, #1f2937);
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;
}
.cmd-option--active {
  background: color-mix(in srgb, var(--pv-primary, #2563eb) 11%, var(--pv-surface, #fff));
  color: var(--pv-primary, #1d4ed8);
}
.cmd-option__label {
  flex: 0 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cmd-option__hint {
  margin-left: auto;
  flex: 0 1 auto;
  max-width: 46%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11.5px;
  color: var(--pv-text-secondary, #94a3b8);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.cmd-palette__foot {
  padding: 8px 16px;
  border-top: 1px solid var(--pv-border, #eef2f7);
  font-size: 11.5px;
  color: var(--pv-text-secondary, #94a3b8);
  background: var(--pv-bg, #f8fafc);
}
</style>

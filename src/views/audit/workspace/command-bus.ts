/**
 * 20261227-W5：命令面板全局开关总线。
 * CommandPalette 挂在 audit-shell 内（全壳层 Ctrl/Cmd+K 可用），工作台按钮与
 * 侧栏搜索入口只通过本模块打开，避免在壳层与工作台之间钻 props。
 * 不引入第二个 AI 悬浮球：这里只是命令面板的 UI 态。
 */
import { ref } from 'vue';

export const commandPaletteOpen = ref(false);

export function openCommandPalette(): void {
  commandPaletteOpen.value = true;
}

export function closeCommandPalette(): void {
  commandPaletteOpen.value = false;
}

export function toggleCommandPalette(): void {
  commandPaletteOpen.value = !commandPaletteOpen.value;
}

/**
 * 20261225-chenweihua：AuditCopilot 全局抽屉的轻量 UI 状态（模块级 reactive 单例）。
 * 顶栏按钮 / 右下角浮钮 / 页面内 AI 入口都通过 openCopilot() 打开同一抽屉；
 * createTaskTick / panelTick 用于抽屉内动作与 /audit/copilot/suggestions 页面面板联动。
 */
import { reactive } from 'vue';

export const copilotUi = reactive({
  open: false,
  /** 打开时附带的首条提问（快捷指令/页面入口使用） */
  pendingPrompt: '',
  /** 建议中心面板「新建审批任务」自增信号 */
  createTaskTick: 0,
  createScene: '' as string,
  /** 建议中心面板定位信号（抽屉「前往审批闭环」使用） */
  panelTick: 0
});

export function openCopilot(prompt = ''): void {
  copilotUi.pendingPrompt = prompt;
  copilotUi.open = true;
}

export function closeCopilot(): void {
  copilotUi.open = false;
}

/** 请求建议中心打开「新建 WRITE 审批任务」弹窗，可指定场景 */
export function requestCreateTask(scene = ''): void {
  copilotUi.createScene = scene;
  copilotUi.createTaskTick += 1;
}

/** 请求建议中心滚动/定位到闭环面板 */
export function requestOpenPanel(): void {
  copilotUi.panelTick += 1;
}

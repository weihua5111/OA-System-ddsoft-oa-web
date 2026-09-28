/**
 * 全局修饰键快照。
 *
 * 意图：es-drager 旋转等回调不带 KeyboardEvent，手势帧用这里读 Shift/Alt。
 * 监听只装一次；blur 清零防卡键。模块加载即安装，避免「先按 Shift 再旋转」丢状态。
 * 20260924-chenweihua
 */

let shiftKey = false;
let altKey = false;
let installed = false;

function install() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const sync = (event: KeyboardEvent) => {
    shiftKey = event.shiftKey;
    altKey = event.altKey;
  };
  window.addEventListener('keydown', sync, true);
  window.addEventListener('keyup', sync, true);
  window.addEventListener('blur', () => {
    shiftKey = false;
    altKey = false;
  });
}

/** 当前是否按住 Shift */
export function isShiftPressed(): boolean {
  install();
  return shiftKey;
}

/** 当前是否按住 Alt（拖拽绘制从中心等）。20260924-chenweihua（D3.14） */
export function isAltPressed(): boolean {
  install();
  return altKey;
}

install();

/**
 * 网页截图 composable
 * 使用 html2canvas 截取网页内容，支持任意环境
 */
import { ref } from 'vue';

// 20260822-性能优化：html2canvas（约 200KB）改为“触发截图时才加载”。
// 原实现顶层静态 import，IM 页面一进入就带上它；实际上截图是低频用户操作。
// 使用单例缓存：首次截图时下载，后续截图复用。
let html2canvasPromise: Promise<typeof import('html2canvas')> | null = null;
function loadHtml2Canvas() {
  if (!html2canvasPromise) {
    html2canvasPromise = import('html2canvas');
  }
  return html2canvasPromise;
}

export interface ScreenshotOptions {
  /** 隐藏的元素选择器（如 IM 窗口） */
  hideSelectors?: string[];
  /** 截图完成回调 */
  onCapture?: (blob: Blob, dataUrl: string) => void;
  /** 取消截图回调 */
  onCancel?: () => void;
  /** 截图质量 0-1 */
  quality?: number;
}

export interface SelectionRect {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export function useScreenCapture() {
  const isCapturing = ref(false);

  /**
   * 选择区域截图
   */
  async function captureWithSelection(
    options: ScreenshotOptions = {}
  ): Promise<{ blob: Blob; dataUrl: string } | null> {
    const { quality = 1, onCapture, onCancel } = options;

    isCapturing.value = true;
    const hiddenElements: HTMLElement[] = [];

    try {
      // 1. 获取网页截图（20260822-性能优化：首次截图时才加载 html2canvas）
      const { default: html2canvas } = await loadHtml2Canvas();
      const canvas = await html2canvas(document.body, {
        useCORS: true,
        allowTaint: true,
        scale: window.devicePixelRatio || 1,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: clonedDoc => {
          // 隐藏选择器指定的元素
          if (options.hideSelectors && options.hideSelectors.length > 0) {
            options.hideSelectors.forEach(selector => {
              clonedDoc.querySelectorAll(selector).forEach(el => {
                (el as HTMLElement).style.display = 'none';
              });
            });
          }
        }
      });

      // 2. 让用户选择区域
      const selection = await selectRegion(canvas, {
        onCancel: () => {
          onCancel?.();
        }
      });

      if (!selection) {
        return null;
      }

      // 3. 从原始截图中裁剪选中区域
      const { x, y, width, height } = normalizeRect(selection);

      const croppedCanvas = document.createElement('canvas');
      croppedCanvas.width = width;
      croppedCanvas.height = height;
      const croppedCtx = croppedCanvas.getContext('2d')!;
      croppedCtx.drawImage(canvas, x, y, width, height, 0, 0, width, height);

      // 4. 转换为 blob
      const blob = await new Promise<Blob>((resolve, reject) => {
        croppedCanvas.toBlob(
          b => {
            if (b) resolve(b);
            else reject(new Error('Canvas to Blob failed'));
          },
          'image/png',
          quality
        );
      });

      const dataUrl = croppedCanvas.toDataURL('image/png', quality);

      onCapture?.(blob, dataUrl);

      return { blob, dataUrl };
    } catch (error) {
      console.error('截图失败:', error);
      throw error;
    } finally {
      // 恢复隐藏的元素
      hiddenElements.forEach(el => {
        el.style.display = '';
      });
      isCapturing.value = false;
    }
  }

  /**
   * 全屏截图（隐藏指定元素）
   */
  async function captureFullScreen(options: ScreenshotOptions = {}): Promise<{ blob: Blob; dataUrl: string } | null> {
    const { quality = 1, hideSelectors = [], onCapture, onCancel } = options;

    isCapturing.value = true;
    const hiddenElements: HTMLElement[] = [];

    try {
      // 1. 隐藏指定元素
      if (hideSelectors.length > 0) {
        hideSelectors.forEach(selector => {
          document.querySelectorAll(selector).forEach(el => {
            const htmlEl = el as HTMLElement;
            if (htmlEl.style.display !== 'none') {
              hiddenElements.push(htmlEl);
              htmlEl.style.display = 'none';
            }
          });
        });
      }

      // 等待渲染
      await new Promise(resolve => setTimeout(resolve, 100));

      // 2. 获取网页截图（20260822-性能优化：首次截图时才加载 html2canvas，已加载则复用缓存）
      const { default: html2canvas } = await loadHtml2Canvas();
      const canvas = await html2canvas(document.body, {
        useCORS: true,
        allowTaint: true,
        scale: window.devicePixelRatio || 1,
        backgroundColor: '#ffffff',
        logging: false,
        ignoreElements: element => {
          // 忽略已隐藏的元素（html2canvas 回调形参为 Element，style 仅 HTMLElement 具备）
          return (element as HTMLElement).style.display === 'none';
        }
      });

      // 3. 恢复隐藏的元素
      hiddenElements.forEach(el => {
        el.style.display = '';
      });

      // 4. 转换为 blob
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          b => {
            if (b) resolve(b);
            else reject(new Error('Canvas to Blob failed'));
          },
          'image/png',
          quality
        );
      });

      const dataUrl = canvas.toDataURL('image/png', quality);

      onCapture?.(blob, dataUrl);

      return { blob, dataUrl };
    } catch (error) {
      // 确保恢复隐藏的元素
      hiddenElements.forEach(el => {
        el.style.display = '';
      });

      console.error('截图失败:', error);
      throw error;
    } finally {
      isCapturing.value = false;
    }
  }

  return {
    isCapturing,
    isSupported: true, // html2canvas 支持所有环境
    captureWithSelection,
    captureFullScreen
  };
}

/**
 * 区域选择函数
 */
function selectRegion(
  sourceCanvas: HTMLCanvasElement,
  options: {
    onCancel?: () => void;
  }
): Promise<SelectionRect | null> {
  return new Promise(resolve => {
    // 创建选择遮罩
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.3);
      z-index: 999998;
      cursor: crosshair;
    `;
    document.body.appendChild(overlay);

    // 创建选择框
    const selectionBox = document.createElement('div');
    selectionBox.style.cssText = `
      position: absolute;
      border: 2px solid #1890ff;
      background: transparent;
      z-index: 999999;
      display: none;
    `;
    overlay.appendChild(selectionBox);

    // 创建提示文字
    const hint = document.createElement('div');
    hint.style.cssText = `
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(0, 0, 0, 0.7);
      color: white;
      padding: 10px 20px;
      border-radius: 4px;
      font-size: 14px;
      z-index: 1000000;
    `;
    hint.textContent = '拖动选择区域，按 ESC 取消';
    document.body.appendChild(hint);

    // 缩放比例
    const scaleX = sourceCanvas.width / window.innerWidth;
    const scaleY = sourceCanvas.height / window.innerHeight;

    let startX = 0;
    let startY = 0;
    let isSelecting = false;

    function handleMouseDown(e: MouseEvent) {
      isSelecting = true;
      startX = e.clientX;
      startY = e.clientY;
      selectionBox.style.left = `${startX}px`;
      selectionBox.style.top = `${startY}px`;
      selectionBox.style.width = '0px';
      selectionBox.style.height = '0px';
      selectionBox.style.display = 'block';
    }

    function handleMouseMove(e: MouseEvent) {
      if (!isSelecting) return;

      const currentX = e.clientX;
      const currentY = e.clientY;

      const left = Math.min(startX, currentX);
      const top = Math.min(startY, currentY);
      const width = Math.abs(currentX - startX);
      const height = Math.abs(currentY - startY);

      selectionBox.style.left = `${left}px`;
      selectionBox.style.top = `${top}px`;
      selectionBox.style.width = `${width}px`;
      selectionBox.style.height = `${height}px`;
    }

    function handleMouseUp(e: MouseEvent) {
      if (!isSelecting) return;
      isSelecting = false;

      const currentX = e.clientX;
      const currentY = e.clientY;

      const left = Math.min(startX, currentX);
      const top = Math.min(startY, currentY);
      const width = Math.abs(currentX - startX);
      const height = Math.abs(currentY - startY);

      cleanup();

      if (width > 10 && height > 10) {
        resolve({
          startX: Math.round(left * scaleX),
          startY: Math.round(top * scaleY),
          endX: Math.round((left + width) * scaleX),
          endY: Math.round((top + height) * scaleY)
        });
      } else {
        resolve(null);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        cleanup();
        resolve(null);
      }
    }

    function cleanup() {
      overlay.remove();
      hint.remove();
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('keydown', handleKeyDown);
    }

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('keydown', handleKeyDown);
  });
}

/**
 * 规范化选区矩形
 */
function normalizeRect(rect: SelectionRect) {
  const x = Math.min(rect.startX, rect.endX);
  const y = Math.min(rect.startY, rect.endY);
  const width = Math.abs(rect.endX - rect.startX);
  const height = Math.abs(rect.endY - rect.startY);
  return { x, y, width, height };
}

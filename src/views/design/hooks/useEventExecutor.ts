/**
 * 事件执行器 Hook
 * 用于在预览模式下执行元素和页面的事件行为
 */

import { ref } from 'vue';
import { compileSafeCondition } from '@/utils/safeEvaluator';
import type {
  ActionConfig,
  ChangeColorAction,
  EventConfig,
  ExecuteApiAction,
  HideElementAction,
  OpenUrlAction,
  PageEventConfig,
  ShowElementAction,
  ToggleElementAction
} from '@/views/design/types/events';

// 全局变量存储
const globalVariables = ref<Record<string, any>>({});

// 设置全局变量
export const setGlobalVariable = (key: string, value: any) => {
  globalVariables.value[key] = value;
};

// 获取全局变量
export const getGlobalVariable = (key: string) => {
  return globalVariables.value[key];
};

// 变量替换
const replaceVariables = (str: string | undefined | null, context: Record<string, any> = {}): string => {
  if (!str) return '';
  return str.replace(/\{\{([^}]+)\}\}/g, (match, key) => {
    const [type, name] = key.split(':');

    switch (type) {
      case 'global':
        return globalVariables.value[name] ?? match;
      case 'elementValue':
        // 获取元素值（需要从 DOM 或 canvas 获取）
        const element = document.querySelector(`[data-element-id="${name}"]`) as HTMLInputElement;
        return element?.value ?? match;
      case 'pageParam':
        const urlParams = new URLSearchParams(window.location.search);
        return urlParams.get(name) ?? match;
      case 'timestamp':
        return Date.now().toString();
      case 'currentElementId':
        return context.currentElementId ?? match;
      default:
        return context[key] ?? match;
    }
  });
};

/**
 * 把事件配置里的地址收敛成安全的绝对 URL。
 *
 * 背景：url 由设计者填写，直接拼进 innerHTML 的 iframe src 时，
 * 只要出现一个双引号就能闭合属性、注入任意 HTML。这里先按 http/https 白名单校验，
 * 再交给 URL 归一化（href 会把引号等字符百分号编码），双重保证无法逃逸出属性。
 */
const resolveSafeUrl = (raw: string): string => {
  if (!raw) return '';
  try {
    const parsed = new URL(raw, window.location.href);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
};

// 执行打开URL行为 - 同步执行，极速响应
// 20260321-修复：性能优化，移除生成环境 console.log 日志输出，消除 I/O 阀值和序列化开销
const executeOpenUrl = (action: OpenUrlAction) => {
  const url = resolveSafeUrl(replaceVariables(action.url));

  if (!url) {
    return;
  }

  switch (action.openMode) {
    case 'newWindow':
      window.open(url, '_blank', 'noopener,noreferrer');
      break;
    case 'currentWindow':
      window.location.href = url;
      break;
    case 'modal':
      // 创建弹窗容器
      const modal = document.createElement('div');
      modal.className = 'event-modal-overlay';
      // 20261112-chenweihua：宽高/单位来自设计器 JSON，原样插进 style 属性可注入
      // 任意 CSS 甚至闭合属性（审计 L5）——数值夹取 + 单位白名单
      const dim = (v: unknown, fallback: number) => {
        const n = Number(v);
        return Number.isFinite(n) && n > 0 && n <= 10000 ? Math.floor(n) : fallback;
      };
      const unit = (u: unknown) => (u === '%' ? '%' : 'px');
      const modalWidth =
        action.modalConfig?.sizeType === 'fullscreen'
          ? '100%'
          : `${dim(action.modalConfig?.width, 800)}${unit(action.modalConfig?.widthUnit)}`;
      const modalHeight =
        action.modalConfig?.sizeType === 'fullscreen'
          ? '100%'
          : `${dim(action.modalConfig?.height, 600)}${unit(action.modalConfig?.heightUnit)}`;
      modal.innerHTML = `
        <div class="event-modal-content" style="
          width: ${modalWidth};
          height: ${modalHeight};
        ">
          <div class="event-modal-close">脑</div>
          <iframe src="${url}" style="width: 100%; height: 100%; border: none;"></iframe>
        </div>
      `;
      document.body.appendChild(modal);

      // 关闭按钮事件绑定（FE-07：消除内联 onclick 依赖，为 CSP 收紧消障）
      modal.querySelector('.event-modal-close')?.addEventListener('click', () => modal.remove());

      // 添加样式
      if (!document.getElementById('event-modal-styles')) {
        const style = document.createElement('style');
        style.id = 'event-modal-styles';
        style.textContent = `
          .event-modal-overlay {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10000;
          }
          .event-modal-content {
            position: relative;
            background: white;
            border-radius: 8px;
            overflow: hidden;
            max-width: 95%;
            max-height: 95%;
          }
          .event-modal-close {
            position: absolute;
            top: 10px;
            right: 10px;
            width: 30px;
            height: 30px;
            background: rgba(0, 0, 0, 0.5);
            color: white;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            font-size: 20px;
            z-index: 1;
          }
          .event-modal-close:hover {
            background: rgba(0, 0, 0, 0.7);
          }
        `;
        document.head.appendChild(style);
      }
      break;
    default:
      // 默认在新窗口打开
      window.open(url, '_blank', 'noopener,noreferrer');
      break;
  }
};

// 20260321-修复：性能优化，移除生成环境 console.log
const executeApi = async (action: ExecuteApiAction): Promise<{ success: boolean; data?: any; error?: any }> => {
  if (!action.url) {
    return { success: false, error: 'URL为空' };
  }

  try {
    const urlStr = replaceVariables(action.url);
    // 如果不是完整URL，尝试添加当前域名
    const url = urlStr.startsWith('http') ? new URL(urlStr) : new URL(urlStr, window.location.origin);

    // 添加 Query 参数
    if (action.params) {
      action.params.forEach(param => {
        if (param.enabled && param.key) {
          url.searchParams.append(param.key, replaceVariables(param.value));
        }
      });
    }

    // 构建请求头
    const headers: Record<string, string> = {};
    if (action.headers) {
      action.headers.forEach(header => {
        if (header.enabled && header.key) {
          headers[header.key] = replaceVariables(header.value);
        }
      });
    }

    // 构建请求体
    let body: any;
    if (action.method !== 'GET' && action.bodyType !== 'none') {
      switch (action.bodyType) {
        case 'json':
          headers['Content-Type'] = 'application/json';
          body = replaceVariables(action.body?.json || '{}');
          break;
        case 'form-data':
          const formData = new FormData();
          action.body?.formData?.forEach(item => {
            if (item.enabled && item.key) {
              formData.append(item.key, replaceVariables(item.value));
            }
          });
          body = formData;
          break;
        case 'x-www-form-urlencoded':
          headers['Content-Type'] = 'application/x-www-form-urlencoded';
          const params = new URLSearchParams();
          action.body?.urlencoded?.forEach(item => {
            if (item.enabled && item.key) {
              params.append(item.key, replaceVariables(item.value));
            }
          });
          body = params.toString();
          break;
        case 'raw':
          body = replaceVariables(action.body?.raw || '');
          break;
      }
    }

    const response = await fetch(url.toString(), {
      method: action.method,
      headers,
      body
    });

    const data = await response.json().catch(() => response.text());

    // 存储响应
    if (action.responseHandler?.storeResponse) {
      const { variableName, dataPath } = action.responseHandler.storeResponse;
      let valueToStore = data;
      if (dataPath) {
        valueToStore = dataPath.split('.').reduce((obj, key) => obj?.[key], data);
      }
      setGlobalVariable(variableName, valueToStore);
    }

    // 判断成功条件
    let isSuccess = response.ok;
    if (action.responseHandler?.successCondition) {
      try {
        // 20261029-安全审计 L-10：successCondition 是设计器配置的纯表达式
        // （形如 response.code === 200 && !!response.data），改用受限求值引擎，
        // 全程不触 eval。求值器拒绝赋值/越界标识符等一切子集外写法——失败即按
        // 求值异常处理（维持 response.ok），不回退 new Function：条件判断无需
        // 任意 JS 能力，收口求值面同时解锁 CSP 收紧。
        const checkSuccess = compileSafeCondition(action.responseHandler.successCondition);
        if (checkSuccess) isSuccess = Boolean(checkSuccess({ response: data }));
        else
          console.error(
            '[useEventExecutor] successCondition 超出受限求值子集，按失败处理:',
            action.responseHandler.successCondition
          );
      } catch (e) {
        console.error('Success condition evaluation failed:', e);
      }
    }

    return { success: isSuccess, data };
  } catch (error) {
    console.error('API call failed:', error);
    return { success: false, error };
  }
};

// 执行返回上一页行为
// 20260321-修复：性能优化，移除生成环境 console.log
const executeGoBack = () => {
  window.history.back();
};

// 执行刷新页面行为
// 20260321-修复：性能优化，移除生成环境 console.log
const executeRefresh = () => {
  window.location.reload();
};

// 执行显示元素行为
// 20260321-修复：性能优化，移除所有 console.log 和 JSON.stringify 日志，消除序列化开销和 I/O 阀值
const executeShowElement = (action: ShowElementAction, canvas: any) => {
  if (!canvas) return;
  if (!action.targetElementId) return;

  // 20260321-修复：性能优化，缓存 getObjects 结果，单次获取多次复用，避免重复遍历
  const objects = canvas.getObjects();
  const target = objects.find((obj: any) => obj.id === action.targetElementId);
  if (target) {
    target.set('visible', true);
    target.setCoords();
    canvas.requestRenderAll();
  }
};

// 执行隐藏元素行为
// 20260321-修复：性能优化，移除所有 console.log 和 JSON.stringify 日志，缓存 getObjects 结果
const executeHideElement = (action: HideElementAction, canvas: any) => {
  if (!canvas) return;
  if (!action.targetElementId) return;

  // 20260321-修复：性能优化，缓存 getObjects 结果，单次获取多次复用
  const objects = canvas.getObjects();
  const target = objects.find((obj: any) => obj.id === action.targetElementId);
  if (target) {
    target.set('visible', false);
    target.setCoords();
    canvas.requestRenderAll();
  }
};

// 执行切换元素行为
// 逻辑：将目标元素 B 移动到源元素 A 的位置，然后将 A 隐藏、B 显示
// 20260321-修复：性能优化，移除所有 console.log，缓存 getObjects 结果单次获取
const executeToggleElement = (action: ToggleElementAction, canvas: any) => {
  if (!canvas) return;

  // 20260321-修复：性能优化，一次性获取所有对象，避免重复调用 getObjects()
  const objects = canvas.getObjects();
  const source = objects.find((obj: any) => obj.id === action.sourceElementId);
  const target = objects.find((obj: any) => obj.id === action.targetElementId);

  if (!source || !target) return;

  // 将目标元素移动到源元素的确切位置
  target.set({
    left: source.left,
    top: source.top,
    originX: source.originX,
    originY: source.originY,
    visible: true
  });
  target.setCoords();
  target.dirty = true;

  // 隐藏源元素
  source.set('visible', false);
  source.dirty = true;

  canvas.requestRenderAll();
};

// 执行改变颜色行为
// 20260321-修复：性能优化，移除所有 console.log，缓存 getObjects 结果
const executeChangeColor = (action: ChangeColorAction, canvas: any) => {
  if (!canvas) return;

  // 20260321-修复：性能优化，缓存 getObjects 结果
  const objects = canvas.getObjects();
  const target = objects.find((obj: any) => obj.id === action.targetElementId);

  if (!target) return;

  // 设置元素的填充颜色（背景颜色）
  target.set('fill', action.color);
  target.dirty = true;

  canvas.requestRenderAll();
};

// 20260321-修复：性能优化，移除 executeAction 中的 console.log
export const executeAction = async (
  action: ActionConfig,
  canvas?: any,
  context: Record<string, any> = {}
): Promise<{ success: boolean; data?: any }> => {
  try {
    switch (action.type) {
      case 'openUrl':
        executeOpenUrl(action);
        return { success: true };
      case 'executeApi':
        return await executeApi(action);
      case 'goBack':
        executeGoBack();
        return { success: true };
      case 'refresh':
        executeRefresh();
        return { success: true };
      case 'showElement':
        executeShowElement(action, canvas);
        return { success: true };
      case 'hideElement':
        executeHideElement(action, canvas);
        return { success: true };
      case 'toggleElement':
        executeToggleElement(action, canvas);
        return { success: true };
      case 'changeColor':
        executeChangeColor(action, canvas);
        return { success: true };
      default:
        return { success: false };
    }
  } catch {
    return { success: false };
  }
};

// 执行事件的所有行
export const executeEventActions = async (actions: ActionConfig[], canvas?: any, context: Record<string, any> = {}) => {
  for (const action of actions) {
    await executeAction(action, canvas, context);
  }
};

// 绑定元素事件
// 20260321-修复：性能优化，移除所有 console.log 日志输出
export const bindElementEvents = (element: any, events: EventConfig[], canvas: any) => {
  if (!events || events.length === 0) {
    return;
  }

  events.forEach(event => {
    const handler = async (e?: any) => {
      await executeEventActions(event.actions, canvas, { currentElementId: element.id });
    };

    // Fabric.js 对象事件需要通过 canvas 监听
    // 使用 id 比较而不是引用比较，因为反序列化后对象引用可能不同
    const elementId = element.id;

    switch (event.eventType) {
      case 'click':
        // 使用 canvas 的 mouse:up 事件，判断目标是否是当前元素
        const clickHandler = (opt: any) => {
          if (opt.target && opt.target.id === elementId) {
            handler(opt);
          }
        };
        canvas.on('mouse:up', clickHandler);
        if (!element._eventCleanups) element._eventCleanups = [];
        element._eventCleanups.push(() => canvas.off('mouse:up', clickHandler));
        break;
      case 'dblclick':
        const dblclickHandler = (opt: any) => {
          if (opt.target && opt.target.id === elementId) {
            handler(opt);
          }
        };
        canvas.on('mouse:dblclick', dblclickHandler);
        if (!element._eventCleanups) element._eventCleanups = [];
        element._eventCleanups.push(() => canvas.off('mouse:dblclick', dblclickHandler));
        break;
      case 'mouseenter':
        const mouseenterHandler = (opt: any) => {
          if (opt.target && opt.target.id === elementId) {
            handler(opt);
          }
        };
        canvas.on('mouse:over', mouseenterHandler);
        if (!element._eventCleanups) element._eventCleanups = [];
        element._eventCleanups.push(() => canvas.off('mouse:over', mouseenterHandler));
        break;
      case 'mouseleave':
        const mouseleaveHandler = (opt: any) => {
          if (opt.target && opt.target.id === elementId) {
            handler(opt);
          }
        };
        canvas.on('mouse:out', mouseleaveHandler);
        if (!element._eventCleanups) element._eventCleanups = [];
        element._eventCleanups.push(() => canvas.off('mouse:out', mouseleaveHandler));
        break;
      case 'mousedown':
        const mousedownHandler = (opt: any) => {
          if (opt.target && opt.target.id === elementId) {
            handler(opt);
          }
        };
        canvas.on('mouse:down', mousedownHandler);
        if (!element._eventCleanups) element._eventCleanups = [];
        element._eventCleanups.push(() => canvas.off('mouse:down', mousedownHandler));
        break;
      case 'mouseup':
        const mouseupHandler = (opt: any) => {
          if (opt.target && opt.target.id === elementId) {
            handler(opt);
          }
        };
        canvas.on('mouse:up', mouseupHandler);
        if (!element._eventCleanups) element._eventCleanups = [];
        element._eventCleanups.push(() => canvas.off('mouse:up', mouseupHandler));
        break;
      case 'contextmenu':
        // 右键菜单需要特殊处理
        const contextmenuHandler = (opt: any) => {
          if (opt.e && opt.e.button === 2 && opt.target && opt.target.id === elementId) {
            opt.e.preventDefault();
            handler(opt);
          }
        };
        canvas.on('mouse:down', contextmenuHandler);
        if (!element._eventCleanups) element._eventCleanups = [];
        element._eventCleanups.push(() => canvas.off('mouse:down', contextmenuHandler));
        break;
      case 'keydown':
        // 键盘事件需要在全局监听
        if (event.keyboardKey) {
          const keyHandler = (e: KeyboardEvent) => {
            const keys: string[] = [];
            if (e.ctrlKey) keys.push('Ctrl');
            if (e.altKey) keys.push('Alt');
            if (e.shiftKey) keys.push('Shift');
            if (e.metaKey) keys.push('Meta');

            let keyName = e.key;
            if (keyName === ' ') keyName = 'Space';
            else if (!['Control', 'Alt', 'Shift', 'Meta'].includes(keyName)) {
              keys.push(keyName.length === 1 ? keyName.toUpperCase() : keyName);
            }

            if (keys.join('+') === event.keyboardKey) {
              e.preventDefault();
              handler();
            }
          };
          document.addEventListener('keydown', keyHandler);
          if (!element._eventCleanups) element._eventCleanups = [];
          element._eventCleanups.push(() => document.removeEventListener('keydown', keyHandler));
        }
        break;
      case 'mounted':
        // 载入时立即执行
        handler();
        break;
      case 'unmounted':
        // 元素卸载时执行（页面卸载时）
        const unmountedHandler = () => {
          handler();
        };
        window.addEventListener('beforeunload', unmountedHandler);
        if (!element._eventCleanups) element._eventCleanups = [];
        element._eventCleanups.push(() => window.removeEventListener('beforeunload', unmountedHandler));
        break;
      default:
        break;
    }
  });
};

// 绑定页面事件
// 20260321-修复：性能优化，移除所有 console.log
export const bindPageEvents = (events: PageEventConfig[], canvas: any) => {
  if (!events || events.length === 0) {
    return;
  }

  const cleanups: (() => void)[] = [];

  events.forEach(event => {
    const handler = async () => {
      await executeEventActions(event.actions, canvas);
    };

    switch (event.eventType) {
      case 'mounted':
        // 载入时立即执行
        handler();
        break;
      case 'unmounted':
        // 卸载时执行（需要在页面卸载时调用）
        const beforeUnloadHandler = () => handler();
        window.addEventListener('beforeunload', beforeUnloadHandler);
        cleanups.push(() => window.removeEventListener('beforeunload', beforeUnloadHandler));
        break;
      case 'timer':
        // 定时执行
        if (event.timerDelay && event.timerDelay > 0) {
          const timerId = setTimeout(handler, event.timerDelay * 1000);
          cleanups.push(() => clearTimeout(timerId));
        }
        break;
      default:
        break;
    }
  });

  return () => {
    cleanups.forEach(cleanup => cleanup());
  };
};

export const useEventExecutor = () => {
  return {
    executeAction,
    executeEventActions,
    bindElementEvents,
    bindPageEvents,
    setGlobalVariable,
    getGlobalVariable
  };
};

export default useEventExecutor;

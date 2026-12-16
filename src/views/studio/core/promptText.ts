/**
 * 单行输入弹窗（要一个短字符串的场景，如页面访问口令）。
 *
 * 依赖：window.$dialog（naive-ui，由 App 挂全局）
 * 被依赖：components/navigator/PageNavigator.vue、preview 访问闸门
 * 约束：
 *   1. 确定 → 返回输入值（已 trim，可为空串，由调用方决定是否当作「清除」）；取消/关闭 → null；
 *   2. 按钮自绘在 content 里，Enter 与点击共用同一闭包，不去 query naive 的内部类名；
 *   3. 没挂 $dialog（单测/异常宿主）退回 window.prompt，功能不整块失效。
 * 20261216-chenweihua
 */

import { type VNode, h } from 'vue';

export interface PromptStudioTextOptions {
  title: string;
  placeholder?: string;
  /** 输入框下方的辅助说明（可空） */
  tip?: string;
  /** 口令类输入用 password 掩码；普通文本用 text */
  secret?: boolean;
  /** 二次确认（如「再输一遍新口令」） */
  confirmPlaceholder?: string;
  okText?: string;
  cancelText?: string;
}

export interface PromptStudioTextResult {
  /** null = 用户取消 */
  value: string | null;
  /** 二次确认不匹配（调用方据此提示重试） */
  mismatch: boolean;
}

function inputNode(options: {
  placeholder?: string;
  secret: boolean;
  autofocus: boolean;
  onInput: (value: string) => void;
  onEnter: () => void;
}): VNode {
  return h('input', {
    class: 'studio-prompt__input',
    // 只给 type/placeholder，不绑 value：绑定会让 naive 的重渲染把已输入内容冲回旧值
    type: options.secret ? 'password' : 'text',
    placeholder: options.placeholder ?? '',
    autocomplete: options.secret ? 'new-password' : 'off',
    onVnodeMounted: (vnode: VNode) => {
      if (options.autofocus) (vnode.el as HTMLInputElement | null)?.focus();
    },
    onInput: (event: Event) => options.onInput((event.target as HTMLInputElement).value),
    onKeydown: (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        options.onEnter();
      }
    }
  });
}

/**
 * 当前 Studio 主题：弹窗内容 Teleport 到 body，读不到编辑器/预览外壳上的 --st-* 令牌，
 * 只能把 data-theme 抄到内容根上（studio.css 的 .studio-prompt 也挂在主题令牌块里）。
 * 只认 .studio-app —— 编辑器外壳与预览外壳（studio-app studio-preview-app）都带这个类，
 * 不去查泛用 [data-theme] 是为了避开外层管理端可能挂在 html 上的同名属性。
 */
function currentTheme(): string {
  return globalThis.document?.querySelector('.studio-app[data-theme]')?.getAttribute('data-theme') ?? 'light';
}

export function promptStudioText(options: PromptStudioTextOptions): Promise<PromptStudioTextResult> {
  const dialog = window.$dialog;
  if (!dialog) {
    // 降级路径：无 $dialog 时退回原生 prompt（同 confirmDanger.ts 的口径），不支持二次确认
    // eslint-disable-next-line no-alert
    const raw = window.prompt(options.title, '');
    if (raw === null) return Promise.resolve({ value: null, mismatch: false });
    return Promise.resolve({ value: raw.trim(), mismatch: false });
  }

  const secret = options.secret === true;
  const doubleCheck = Boolean(options.confirmPlaceholder);
  let first = '';
  let second = '';

  return new Promise(resolve => {
    let settled = false;
    // 先声明后赋值：dialog.create 要等 submit/content 闭包都就绪，否则回调里引用不到句柄。
    // 只取 destroy：dialog.create 返回的 DialogReactive 只暴露 destroy（内部转调实例 hide 走关闭动画），
    // naive 的类型里没有 hide，硬调会在版本升级后静默失效。
    let handle: { destroy: () => void } | undefined;
    const finish = (result: PromptStudioTextResult) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    const cancel = () => {
      finish({ value: null, mismatch: false });
      handle?.destroy();
    };
    const submit = () => {
      if (doubleCheck && first.trim() !== second.trim()) {
        // 两次不一致：收口并关窗，由调用方提示重试。留着窗体会让 Promise 已定但按钮还能再点，状态错乱
        finish({ value: null, mismatch: true });
        handle?.destroy();
        return;
      }
      finish({ value: first.trim(), mismatch: false });
      handle?.destroy();
    };

    handle = dialog.create({
      title: options.title,
      closable: true,
      maskClosable: false,
      showIcon: false,
      style: 'width:340px',
      content: () =>
        // 按钮并入 content 而不是 action 槽：整棵子树共用一个 data-theme，令牌不会只覆盖一半
        h('div', { class: 'studio-prompt', 'data-theme': currentTheme() }, [
          inputNode({
            placeholder: options.placeholder,
            secret,
            autofocus: true,
            onInput: value => {
              first = value;
            },
            onEnter: submit
          }),
          ...(doubleCheck
            ? [
                inputNode({
                  placeholder: options.confirmPlaceholder,
                  secret,
                  autofocus: false,
                  onInput: value => {
                    second = value;
                  },
                  onEnter: submit
                })
              ]
            : []),
          ...(options.tip ? [h('p', { class: 'studio-prompt__tip' }, options.tip)] : []),
          h('div', { class: 'studio-prompt__actions' }, [
            h(
              'button',
              {
                type: 'button',
                class: 'studio-prompt__btn',
                onClick: cancel
              },
              options.cancelText ?? '取消'
            ),
            h(
              'button',
              {
                type: 'button',
                class: 'studio-prompt__btn is-primary',
                onClick: submit
              },
              options.okText ?? '确定'
            )
          ])
        ]),
      onClose: () => finish({ value: null, mismatch: false }),
      // 关闭动画结束后兜底收口：ESC 等由 naive 内部消化的关闭路径也不该让 Promise 悬着
      onAfterLeave: () => finish({ value: null, mismatch: false })
    });
  });
}

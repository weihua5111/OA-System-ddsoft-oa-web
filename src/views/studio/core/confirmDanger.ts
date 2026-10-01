/**
 * Studio 危险操作确认 / 阻断提示（走全局 $dialog）。
 * 20260922-chenweihua
 */

/** 确认删除类操作；取消或关闭返回 false */
export function confirmStudioDanger(opts: { title: string; content: string; positiveText?: string }): Promise<boolean> {
  return new Promise(resolve => {
    const dialog = window.$dialog;
    if (!dialog) {
      // 降级路径：无 $dialog 时用原生 confirm（编辑器未挂载 UI 基建时）。20260922-chenweihua
      // eslint-disable-next-line no-alert
      resolve(typeof window !== 'undefined' && window.confirm(`${opts.title}\n${opts.content}`));
      return;
    }
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };
    dialog.warning({
      title: opts.title,
      content: opts.content,
      positiveText: opts.positiveText ?? '删除',
      negativeText: '取消',
      onPositiveClick: () => {
        done(true);
      },
      onNegativeClick: () => {
        done(false);
      },
      onClose: () => {
        done(false);
      }
    });
  });
}

/** 不允许继续时的提示 */
export function alertStudioBlock(opts: { title: string; content: string }): void {
  const dialog = window.$dialog;
  if (!dialog) {
    // 降级路径：无 $dialog 时用原生 alert。20260922-chenweihua
    // eslint-disable-next-line no-alert
    window.alert(`${opts.title}\n${opts.content}`);
    return;
  }
  dialog.warning({
    title: opts.title,
    content: opts.content,
    positiveText: '知道了'
  });
}

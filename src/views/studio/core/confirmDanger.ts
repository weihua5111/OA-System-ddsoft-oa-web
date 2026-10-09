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

/**
 * 离开有未保存修改的页时的二选一：保存该页 / 放弃修改。
 *
 * 20261009-chenweihua：保存语义改为「只保存当前编辑页」后，切走的页不再被后续保存覆盖，
 * 必须在离开时让用户决定它的未落库改动去留。
 * 关闭（X / ESC / 遮罩）按「保存」处理 —— 宁可多存一次，不可静默丢改动。
 */
export function confirmStudioUnsavedPage(opts: { title: string; content: string }): Promise<'save' | 'discard'> {
  return new Promise(resolve => {
    const dialog = window.$dialog;
    if (!dialog) {
      // 降级路径：无 $dialog 时用原生 confirm（同 confirmStudioDanger）。
      // eslint-disable-next-line no-alert
      const ok = window.confirm(`${opts.title}\n${opts.content}\n\n「确定」保存该页，「取消」放弃修改。`);
      resolve(ok ? 'save' : 'discard');
      return;
    }
    let settled = false;
    const done = (choice: 'save' | 'discard') => {
      if (settled) return;
      settled = true;
      resolve(choice);
    };
    dialog.warning({
      title: opts.title,
      content: opts.content,
      positiveText: '保存该页',
      negativeText: '放弃修改',
      onPositiveClick: () => {
        done('save');
      },
      onNegativeClick: () => {
        done('discard');
      },
      onClose: () => {
        done('save');
      }
    });
  });
}

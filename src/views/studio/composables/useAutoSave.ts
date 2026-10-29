/**
 * 自动保存
 *
 * 编辑器的保存策略（文档 08 §8.2）：编辑停顿后防抖落库、页面隐藏前强制落库、
 * 失败重试一次、仍失败则把改动留在内存并提示，绝不静默丢弃。
 *
 * 20260916-chenweihua: 这里刻意不依赖任何 store —— `save` 由调用方注入。
 * 自动保存的难点全在「时机与并发」，不在「存什么」；
 * 把数据来源留在外面，这段逻辑才能被单测直接驱动。
 *
 * 并发上只有一条规则：**同一时刻最多一个保存在飞**。
 * 在飞期间产生的新改动只打脏标记，等这次回来再排期，
 * 否则快速拖拽会并发发出十几个 PUT，而它们携带的 revision 是同一个值 ——
 * 除了第一个，其余全部会被乐观锁判为冲突，反倒把「已保存」变成一串报错。
 */

import { onScopeDispose, ref, shallowRef } from 'vue';
import type { Ref, ShallowRef } from 'vue';
import { AUTOSAVE_DEBOUNCE_MS } from '../core/constants';

export interface UseAutoSaveOptions {
  /** 真正执行保存的动作；返回新的 revision（无返回值也可接受） */
  save: () => Promise<number | undefined>;
  /** 防抖间隔，默认取 core/constants 的 AUTOSAVE_DEBOUNCE_MS */
  delay?: number;
  /** 保存成功回调，用于把新 revision 写回本地 */
  onSaved?: (revision?: number) => void;
  /** 两次尝试都失败时的回调 */
  onError?: (error: unknown) => void;
}

export interface UseAutoSaveReturn {
  /** 标记有改动，安排一次延迟保存（每次编辑都调用它即可） */
  schedule: () => void;
  /**
   * 立即保存并等待完成（Ctrl+S、路由离开、页面隐藏前调用）
   *
   * force=true：即使本模块内部没有脏标记也强制跑一轮。
   * 20261029：显式保存（Ctrl+S / 工具栏保存）必须传 true —— 会话层自己有一套 dirtyPageIds 脏账，
   * 自动保存的防抖轮可能只消费掉本模块的 dirty 却没把会话层的账销掉，两套账背离时
   * 无参 flush 会在 `if (!dirty) return` 处空转 resolve，用户按保存什么也没发生。
   */
  flush: (force?: boolean) => Promise<void>;
  /** 取消待执行的保存（组件卸载时自动调用） */
  cancel: () => void;
  /** 是否有保存在进行中，供状态栏显示「保存中」 */
  saving: ShallowRef<boolean>;
  /** 最近一次保存成功的时间戳，0 表示本次会话尚未成功保存过 */
  lastSavedAt: Ref<number>;
}

export function useAutoSave(options: UseAutoSaveOptions): UseAutoSaveReturn {
  const delay = options.delay ?? AUTOSAVE_DEBOUNCE_MS;

  /** 是否有未落库的改动 */
  let dirty = false;
  /** 是否有保存在飞（用普通变量而非 ref：它只用于控制流程，不需要触发渲染） */
  let inFlight = false;
  /** 在飞那一轮的 Promise；flush 靠它等到真正落库。20260930-chenweihua */
  let inFlightTask: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const saving = shallowRef(false);
  const lastSavedAt = ref(0);

  function cancelTimer() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function schedule() {
    dirty = true;
    cancelTimer();
    timer = setTimeout(trigger, delay);
  }

  /** 定时器回调：直接发起保存 */
  function trigger() {
    timer = null;
    startRun();
  }

  /**
   * 发起一轮保存，并返回「这一轮结束」的 Promise。
   *
   * 20260930-chenweihua：之所以要有这么一个包装，是因为 run() 撞上 inFlight 会直接返回，
   * 调用方 await 到的其实是「什么都没做的空轮」，改动还在飞就已经往下走了。
   * 这里把在飞的那一轮 Promise 记下来，让 flush() 能真正等到落库结束。
   * 无脏标记时返回已完成 Promise，await 不会挂起。
   */
  function startRun(): Promise<void> {
    if (inFlightTask) return inFlightTask;
    if (!dirty) return Promise.resolve();
    const task = run().finally(() => {
      inFlightTask = null;
    });
    inFlightTask = task;
    return task;
  }

  /**
   * 执行一次保存
   *
   * 20260916-chenweihua: 本方法**不会抛出**。定时器与生命周期钩子都是「发起即忘」的调用点，
   * 一旦这里抛出，就会变成未处理的 Promise 拒绝，静默污染控制台而不留任何可排查的痕迹。
   * 因此重试与回调都各自兜住异常，失败信息通过 `onError` 交给调用方展示。
   */
  async function run(): Promise<void> {
    // 已有保存在飞：留着脏标记，等它结束再排期，避免并发 PUT 互相撞版本号
    if (inFlight || !dirty) {
      return;
    }
    dirty = false;
    inFlight = true;
    saving.value = true;

    let revision: number | undefined;
    let succeeded = false;
    let failure: unknown = null;
    try {
      revision = await options.save();
      succeeded = true;
    } catch {
      // 网络抖动重试一次（页面保存是整体覆盖写，天然幂等，重试不会产生重复记录）
      try {
        revision = await options.save();
        succeeded = true;
      } catch (error) {
        failure = error;
      }
    }

    inFlight = false;
    saving.value = false;
    if (succeeded) {
      lastSavedAt.value = Date.now();
      invokeCallback(() => options.onSaved?.(revision));
    } else {
      // 两次都失败：脏标记放回去，改动仍在内存里，等下次编辑或显式 flush 再试
      dirty = true;
      invokeCallback(() => options.onError?.(failure));
    }
    if (dirty) {
      // 保存期间又有了新改动：重新排期（而不是立刻再存），让连续编辑合并成一次请求
      schedule();
    }
  }

  /**
   * 调用外部回调并吞掉其异常
   *
   * 回调属于展示层（写回 revision、弹提示），它抛错只应影响展示，不该反过来让保存流程失败。
   */
  function invokeCallback(callback: () => void): void {
    try {
      callback();
    } catch {
      // 展示层异常不影响已经落库的数据，这里无需再处理
    }
  }

  async function flush(force = false): Promise<void> {
    cancelTimer();
    // 强制轮：把脏标记立起来，让下面 startRun() 一定真的执行一次 save，
    // 而不是在 `if (!dirty) return Promise.resolve()` 处空转。
    // 只有显式保存会传 force；生命周期钩子（隐藏 / pagehide）沿用无参调用，
    // 保持「没改动就不发请求」，避免每次切后台都多打一次写接口。
    if (force) dirty = true;
    // run() 撞上 inFlight 会直接返回，所以这里必须走 startRun()：它把在飞那一轮的 Promise
    // 交出来，await 到的才是「真正落库完成」，而不是一个什么都没做的空轮。
    // 少这一步，flush 会在改动还在飞的时候就 resolve，点预览、刷新前落库都会拿着旧状态继续。
    await startRun();
    // 在飞期间产生的新改动，run() 只负责重排期（一个防抖周期后才存）；flush 的调用方要的是
    // 「此刻就是存的」，所以再补一轮，把这段窗口里攒下的改动一并落库。
    if (dirty) {
      cancelTimer();
      await startRun();
    }
  }

  function cancel() {
    cancelTimer();
    dirty = false;
  }

  /**
   * 页面隐藏时立即落库
   *
   * 20260916-chenweihua: 用 visibilitychange 而不是 beforeunload。
   * beforeunload 里发不出异步请求（浏览器不等待 Promise），
   * 而切后台 / 关标签页 / 移动端切应用都会先触发 visibilitychange → hidden，
   * 这是唯一还来得及把数据交出去的时机。
   */
  function handleVisibilityChange() {
    if (document.visibilityState === 'hidden') {
      flush();
    }
  }

  function handlePageHide() {
    flush();
  }

  document.addEventListener('visibilitychange', handleVisibilityChange);
  // pagehide 覆盖部分浏览器硬刷新时 visibility 不可靠的情况。20260922-chenweihua
  window.addEventListener('pagehide', handlePageHide);
  onScopeDispose(() => {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('pagehide', handlePageHide);
    cancelTimer();
  });

  return { schedule, flush, cancel, saving, lastSavedAt };
}

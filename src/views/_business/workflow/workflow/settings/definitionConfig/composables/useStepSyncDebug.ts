import type { Ref } from 'vue';

/**
 * 步骤配置同步诊断日志（带自动 stack trace + 上下文快照）。
 *
 * 20261013-chenweihua：从 ProcessDefSet.vue 抽出（该组件 8800+ 行，需减重）。
 *
 * 用法：控制台执行 `window.__STEP_SYNC_DEBUG__ = true; location.reload();`
 * 之后所有 logSync 调用会以 `[__stepSync]` 折叠分组输出，含调用者函数名、
 * 当前 activeStepKey / prevStepKey，以及「顶层 ref」与「按步骤缓存」的逐字段 diff ——
 * 用于定位"配置写进了缓存但顶层 ref 没同步"这类双向不同步问题。
 *
 * 本模块不持有业务状态，全部经 ctx 惰性读取，故抽取后行为与内联完全一致。
 */

/** dumpCache 时逐字段挑出的字段名（保持与原实现一致，便于 diff 输出对齐） */
const DUMP_FIELDS = [
  'showQuick',
  'showAgree',
  'showEvaluate',
  'showFeedbackTime',
  'enableNotice',
  'showCustomLabel',
  'showProcessStepChart',
  'showPublicAtt',
  'showOpinionEdit',
  'backUpOpinionAbled',
  'showRelatedData',
  'showAutographPhoto',
  'showStartTime',
  'showConsumeTime',
  'showEditDelOption'
] as const;

export interface StepSyncDebugContext {
  /** 当前激活步骤 key */
  activeStepKey: Ref<string>;
  /** 上一个步骤 key */
  prevStepKey: Ref<string>;
  /** 按步骤缓存的基本属性表 */
  basicOptionsMap: Ref<Record<string, any>>;
  /** 顶层（当前步骤）基本属性 ref */
  basicOptions: Ref<Record<string, any>>;
}

const STEP_SYNC_TAG = '%c[__stepSync]%c';
const STEP_SYNC_STYLE_TAG = 'background:#722ed1;color:#fff;padding:2px 6px;border-radius:3px;font-weight:bold';
const STEP_SYNC_STYLE_NORMAL = 'color:inherit';

// ===== 调试开关 =====
// 默认关闭。需要诊断时在控制台执行：
//   window.__STEP_SYNC_DEBUG__ = true;  location.reload();
// 然后再操作即可看到带 [__stepSync] 标签的 group 日志。
declare global {
  interface Window {
    __STEP_SYNC_DEBUG__?: boolean;
  }
}
if (typeof window !== 'undefined' && window.__STEP_SYNC_DEBUG__ === undefined) {
  window.__STEP_SYNC_DEBUG__ = false;
}

export function useStepSyncDebug(ctx: StepSyncDebugContext) {
  function dbgOn(): boolean {
    if (typeof window !== 'undefined' && typeof window.__STEP_SYNC_DEBUG__ === 'boolean') {
      return window.__STEP_SYNC_DEBUG__;
    }
    return false;
  }

  function getCallerName(): string {
    try {
      const err = new Error();
      const stack = err.stack?.split('\n') || [];
      // stack[0] = Error 自身；stack[1] = getCallerName；stack[2] = logSync；stack[3] = 真正的调用者
      const callerLine = stack[3] || stack[2] || '';
      const match = callerLine.match(/at\s+(\S+)/);
      return match?.[1] || 'anonymous';
    } catch {
      return 'unknown';
    }
  }

  function dumpCache(): Record<string, any> {
    const dump: Record<string, any> = {};
    for (const k of Object.keys(ctx.basicOptionsMap.value || {})) {
      const v: any = ctx.basicOptionsMap.value[k];
      dump[k] = {};
      for (const f of DUMP_FIELDS) {
        dump[k][f] = v?.[f];
      }
    }
    return dump;
  }

  function diffCacheAndTopRef(): {
    diffKeys: string[];
    onlyInTopRef: Record<string, any>;
    onlyInCache: Record<string, any>;
  } {
    const k = ctx.activeStepKey.value;
    const cached: any = ctx.basicOptionsMap.value[k] || {};
    const top: any = ctx.basicOptions.value || {};
    const diffKeys: string[] = [];
    const onlyInTopRef: Record<string, any> = {};
    const onlyInCache: Record<string, any> = {};
    const allKeys = new Set([...Object.keys(cached), ...Object.keys(top)]);
    for (const key of allKeys) {
      if (JSON.stringify(cached[key]) !== JSON.stringify(top[key])) {
        diffKeys.push(key);
        onlyInTopRef[key] = top[key];
        onlyInCache[key] = cached[key];
      }
    }
    return { diffKeys, onlyInTopRef, onlyInCache };
  }

  function logSync(event: string, payload: Record<string, any>): void {
    if (!dbgOn()) return;
    const caller = getCallerName();
    console.groupCollapsed(STEP_SYNC_TAG, STEP_SYNC_STYLE_TAG, STEP_SYNC_STYLE_NORMAL, `[${caller}] ${event}`);
    console.log('event:', event);
    console.log('caller:', caller);
    console.log('activeStepKey:', ctx.activeStepKey.value);
    console.log('prevStepKey:', ctx.prevStepKey.value);
    console.log('topRef.basicOptions:', JSON.parse(JSON.stringify(ctx.basicOptions.value || {})));
    console.log(
      'topRef.basicOptions.showQuick/showAgree:',
      ctx.basicOptions.value?.showQuick,
      '/',
      ctx.basicOptions.value?.showAgree
    );
    console.log('cache[activeStepKey]:', ctx.basicOptionsMap.value[ctx.activeStepKey.value] || null);
    console.log('allStepsInCache:', dumpCache());
    console.log('diff topRef vs cache[active]:', diffCacheAndTopRef());
    console.log('extra:', payload);
    console.groupEnd();
  }

  return { logSync, dumpCache, diffCacheAndTopRef, dbgOn };
}

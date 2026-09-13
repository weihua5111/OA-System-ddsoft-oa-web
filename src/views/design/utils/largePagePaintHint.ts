/**
 * 20260913-chenweihua-超大单页安全 UX：仅提示，不拦截编辑/保存，不改 loadFromJSON。
 */
import { ElLoading, ElMessage } from 'element-plus';

/** 超过该对象数时显示加载遮罩（与专项方案建议阈值一致，可按基线再调） */
export const LARGE_PAGE_OBJECT_HINT_THRESHOLD = 400;

const SPLIT_HINT_SESSION_KEY = 'design:largePageSplitHint';

type LoadingHandle = { close: () => void };

/**
 * 对象数较大时显示非模态友好文案；返回 closer（务必 finally 调用）。
 * fullscreen + 低透明度，不锁死交互语义上的「禁止保存」（用户仍可点其它 UI；灌画布期间本来也不可靠编辑）。
 */
export function openLargePagePaintLoading(objectCount: number | undefined): LoadingHandle | null {
  const n = objectCount ?? 0;
  if (n < LARGE_PAGE_OBJECT_HINT_THRESHOLD) return null;
  try {
    const inst = ElLoading.service({
      lock: false,
      text: `页面较大（约 ${n} 个对象），正在加载…`,
      background: 'rgba(255, 255, 255, 0.45)',
      customClass: 'design-large-page-paint-loading'
    });
    return { close: () => inst.close() };
  } catch {
    return null;
  }
}

/**
 * 同会话最多提示一次：建议拆成多页（meta 懒加载对多页更友好）。
 */
export function maybeHintSplitLargePage(objectCount: number | undefined) {
  const n = objectCount ?? 0;
  if (n < LARGE_PAGE_OBJECT_HINT_THRESHOLD) return;
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SPLIT_HINT_SESSION_KEY)) {
      return;
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(SPLIT_HINT_SESSION_KEY, '1');
    }
    ElMessage({
      type: 'info',
      duration: 6000,
      showClose: true,
      message: '当前页对象较多，加载可能较慢。若可接受，建议拆成多页以加快打开与编辑。'
    });
  } catch {
    /* ignore */
  }
}

/**
 * 2026-09-13 chenweihua：拖拽多源吸附一帧决议
 * 优先级：对象对齐 guide > 等间距 spacing > 网格 grid；每轴独立取最高优先级，每帧只写一次 left/top
 * 跟手：各源只提案，不在途中反复 set；本帧 Guide/Spacing 工作跑完后统一 flush
 * 松手：settleRelease 先落地本帧「移动+吸附」再钉位（吸附后坐标即最后位置），禁止再跳
 */
import type { Object as FabricObject } from 'fabric';

export type SnapSource = 'guide' | 'spacing' | 'grid';

const PRIORITY: Record<SnapSource, number> = {
  guide: 30,
  spacing: 20,
  grid: 10
};

type AxisProposal = { value: number; source: SnapSource; priority: number };

class DragSnapCoordinator {
  private propX: AxisProposal | null = null;
  private propY: AxisProposal | null = null;
  private target: FabricObject | null = null;
  private works = new Map<string, () => void>();
  private rafId: number | null = null;
  // 2026-09-14 chenweihua：移动过程最后合法 left/top，松手强制钉回
  private releasePin: { obj: FabricObject; left: number; top: number } | null = null;
  /** 2026-09-14 chenweihua：缩放中禁止 flush 写 left/top，避免与固定边缩放抢位跳动 */
  private scalingLocked = false;

  setScalingLock(locked: boolean) {
    if (this.scalingLocked === locked) {
      if (locked) {
        // 缩放帧内反复 lock：静默清提案即可
        this.propX = null;
        this.propY = null;
        this.works.clear();
        this.target = null;
        if (this.rafId !== null) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
        this.releasePin = null;
      }
      return;
    }
    this.scalingLocked = locked;
    if (locked) {
      this.propX = null;
      this.propY = null;
      this.works.clear();
      this.target = null;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.releasePin = null;
      console.log('[SCALE-GUARD] coordinator lock ON, proposals cleared');
    } else {
      console.log('[SCALE-GUARD] coordinator lock OFF');
    }
  }

  isScalingLocked() {
    return this.scalingLocked;
  }

  proposeX(value: number, source: SnapSource, obj: FabricObject) {
    if (this.scalingLocked) {
      console.log('[SCALE-GUARD] drop proposeX during scale', { source, value });
      return;
    }
    this.target = obj;
    const priority = PRIORITY[source];
    if (
      !this.propX ||
      priority > this.propX.priority ||
      (priority === this.propX.priority && source === this.propX.source)
    ) {
      this.propX = { value, source, priority };
    }
  }

  proposeY(value: number, source: SnapSource, obj: FabricObject) {
    if (this.scalingLocked) {
      console.log('[SCALE-GUARD] drop proposeY during scale', { source, value });
      return;
    }
    this.target = obj;
    const priority = PRIORITY[source];
    if (
      !this.propY ||
      priority > this.propY.priority ||
      (priority === this.propY.priority && source === this.propY.source)
    ) {
      this.propY = { value, source, priority };
    }
  }

  proposeLeftTop(left: number | null, top: number | null, source: SnapSource, obj: FabricObject) {
    if (this.scalingLocked) return;
    if (left != null) this.proposeX(left, source, obj);
    if (top != null) this.proposeY(top, source, obj);
  }

  ensureFrame(obj: FabricObject) {
    if (this.scalingLocked) return;
    this.target = obj;
    this.schedule();
  }

  requestWork(key: string, obj: FabricObject, work: () => void) {
    if (this.scalingLocked) {
      console.log('[SCALE-GUARD] drop requestWork during scale', key);
      return;
    }
    this.target = obj;
    this.works.set(key, work);
    this.schedule();
  }

  /** 记录移动中当前合法位置（非有限数忽略） */
  notePosition(obj: FabricObject) {
    if (this.scalingLocked) return;
    const left = obj.left;
    const top = obj.top;
    if (left == null || top == null) return;
    if (!Number.isFinite(left) || !Number.isFinite(top)) return;
    this.releasePin = { obj, left, top };
  }

  /** 丢弃未落地吸附，不写位 */
  clear() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.propX = null;
    this.propY = null;
    this.works.clear();
    this.target = null;
  }

  /**
   * 松手兜底：
   * 1）若本帧还有待落地的吸附（移动并吸附），先 flush 再记位——吸附后的坐标才是最后位置
   * 2）再钉回该位置，之后不再改
   */
  settleRelease(obj?: FabricObject) {
    if (this.scalingLocked) {
      console.log('[SCALE-GUARD] settleRelease skipped during scale');
      this.clear();
      this.releasePin = null;
      return;
    }
    // 先落地未完成的吸附帧，避免丢掉「移动+吸附」后的位置
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
      const jobs = [...this.works.values()];
      this.works.clear();
      for (const job of jobs) {
        job();
      }
      this.flush();
    } else {
      this.propX = null;
      this.propY = null;
      this.works.clear();
      this.target = null;
    }

    const pin = this.releasePin;
    this.releasePin = null;
    this.propX = null;
    this.propY = null;
    this.works.clear();
    this.target = null;
    if (!pin) return;
    if (obj && pin.obj !== obj) return;
    this.applyPin(pin);
  }

  private applyPin(pin: { obj: FabricObject; left: number; top: number }) {
    const { obj, left, top } = pin;
    if (obj.left === left && obj.top === top) return;
    const dx = left - (obj.left ?? 0);
    const dy = top - (obj.top ?? 0);
    if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
      console.log('[MOVE-GUARD] settleRelease pin', { dx, dy, left, top });
    }
    obj.set({ left, top });
    obj.setCoords();
    const canvas = obj.canvas as { requestRenderAll?: () => void } | undefined;
    canvas?.requestRenderAll?.();
  }

  private schedule() {
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      const jobs = [...this.works.values()];
      this.works.clear();
      for (const job of jobs) {
        job();
      }
      this.flush();
    });
  }

  /**
   * 2026-09-14 chenweihua：移动吸附写位后必须同步 Fabric transform.original，
   * 否则下一帧 object:moving 会按「按下时原点+鼠标位移」弹回，表现为非正常跳动。
   */
  private syncActiveTransformOriginal(obj: FabricObject) {
    const canvas = obj.canvas as any;
    const t = canvas?._currentTransform;
    if (!t || t.target !== obj || !t.original) return;
    const prev = { left: t.original.left, top: t.original.top };
    t.original.left = obj.left;
    t.original.top = obj.top;
    console.log('[MOVE-GUARD] sync transform.original', {
      from: prev,
      to: { left: obj.left, top: obj.top },
      action: t.action
    });
  }

  /** 软吸附单轴最大位移（px）；超出视为异常提案丢弃，避免一下子跳很远 */
  private static readonly MAX_SOFT_SNAP_DELTA = 4;

  private flush() {
    if (this.scalingLocked) {
      console.log('[SCALE-GUARD] flush blocked during scale');
      this.propX = null;
      this.propY = null;
      return;
    }
    const obj = this.target;
    let px = this.propX;
    let py = this.propY;
    this.propX = null;
    this.propY = null;
    if (!obj || (!px && !py)) return;

    const curLeft = obj.left ?? 0;
    const curTop = obj.top ?? 0;

    // 限幅：guide/spacing 等软吸附不得超过 MAX；grid 允许到自身提案（格子可能更大）但打日志
    if (px) {
      const d = px.value - curLeft;
      if (px.source !== 'grid' && Math.abs(d) > DragSnapCoordinator.MAX_SOFT_SNAP_DELTA) {
        console.warn('[MOVE-GUARD] drop oversized snap X', {
          source: px.source,
          d,
          max: DragSnapCoordinator.MAX_SOFT_SNAP_DELTA
        });
        px = null;
      } else if (Math.abs(d) > 0.01) {
        console.log('[MOVE-GUARD] apply snap X', { source: px.source, from: curLeft, to: px.value, d });
      }
    }
    if (py) {
      const d = py.value - curTop;
      if (py.source !== 'grid' && Math.abs(d) > DragSnapCoordinator.MAX_SOFT_SNAP_DELTA) {
        console.warn('[MOVE-GUARD] drop oversized snap Y', {
          source: py.source,
          d,
          max: DragSnapCoordinator.MAX_SOFT_SNAP_DELTA
        });
        py = null;
      } else if (Math.abs(d) > 0.01) {
        console.log('[MOVE-GUARD] apply snap Y', { source: py.source, from: curTop, to: py.value, d });
      }
    }
    if (!px && !py) {
      this.notePosition(obj);
      return;
    }

    const nextLeft = px ? px.value : obj.left;
    const nextTop = py ? py.value : obj.top;
    if (nextLeft == null || nextTop == null) return;
    if (!Number.isFinite(nextLeft) || !Number.isFinite(nextTop)) return;
    if (nextLeft === obj.left && nextTop === obj.top) {
      this.notePosition(obj);
      return;
    }

    obj.set({ left: nextLeft, top: nextTop });
    obj.setCoords();
    this.syncActiveTransformOriginal(obj);
    this.notePosition(obj);
    const canvas = obj.canvas as { requestRenderAll?: () => void } | undefined;
    canvas?.requestRenderAll?.();
  }
}

export const dragSnapCoordinator = new DragSnapCoordinator();

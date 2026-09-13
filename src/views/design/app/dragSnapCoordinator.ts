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

  proposeX(value: number, source: SnapSource, obj: FabricObject) {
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
    if (left != null) this.proposeX(left, source, obj);
    if (top != null) this.proposeY(top, source, obj);
  }

  ensureFrame(obj: FabricObject) {
    this.target = obj;
    this.schedule();
  }

  requestWork(key: string, obj: FabricObject, work: () => void) {
    this.target = obj;
    this.works.set(key, work);
    this.schedule();
  }

  /** 记录移动中当前合法位置（非有限数忽略） */
  notePosition(obj: FabricObject) {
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

  private flush() {
    const obj = this.target;
    const px = this.propX;
    const py = this.propY;
    this.propX = null;
    this.propY = null;
    if (!obj || (!px && !py)) return;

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
    this.notePosition(obj);
    const canvas = obj.canvas as { requestRenderAll?: () => void } | undefined;
    canvas?.requestRenderAll?.();
  }
}

export const dragSnapCoordinator = new DragSnapCoordinator();

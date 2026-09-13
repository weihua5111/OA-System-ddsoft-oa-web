/**
 * 2026-09-13 chenweihua：拖拽多源吸附一帧决议
 * 优先级：对象对齐 guide > 等间距 spacing > 网格 grid；每轴独立取最高优先级，每帧只写一次 left/top
 * 跟手：各源只提案，不在途中反复 set；本帧 Guide/Spacing 工作跑完后统一 flush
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

  proposeX(value: number, source: SnapSource, obj: FabricObject) {
    this.target = obj;
    const priority = PRIORITY[source];
    // 更高优先级覆盖；同级同源用最新值（同帧多次 moving 的网格提案）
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

  /** 仅提案有变化的轴，null 表示该轴不参与 */
  proposeLeftTop(left: number | null, top: number | null, source: SnapSource, obj: FabricObject) {
    if (left != null) this.proposeX(left, source, obj);
    if (top != null) this.proposeY(top, source, obj);
  }

  /** 网格等同步路径：已提案，登记本帧需要 flush */
  ensureFrame(obj: FabricObject) {
    this.target = obj;
    this.schedule();
  }

  /** Guide / Spacing：登记本帧工作，同一 key 合并为一次 */
  requestWork(key: string, obj: FabricObject, work: () => void) {
    this.target = obj;
    this.works.set(key, work);
    this.schedule();
  }

  /** 松手后清提案；若本帧 RAF 未跑完则同步跑完再清，避免最后一帧吸附丢失 */
  clear() {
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
    }
    this.target = null;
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
    if (nextLeft === obj.left && nextTop === obj.top) return;

    obj.set({ left: nextLeft, top: nextTop });
    obj.setCoords();
    // 写位在 Guide/Spacing 画辅助线之后，补一帧渲染保证跟手
    const canvas = obj.canvas as { requestRenderAll?: () => void } | undefined;
    canvas?.requestRenderAll?.();
  }
}

export const dragSnapCoordinator = new DragSnapCoordinator();

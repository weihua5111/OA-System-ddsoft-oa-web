/**
 * 2026-09-17 chenweihua：对齐参考线 LineMap（学 refline vLineMap/hLineMap）。
 * 意图：静物六线（角点+中心）入桶；活动边按容差查桶，支撑同轴合并线段。
 */
import { SnapAxis1D } from '@/views/design/app/snapAxis1D';

export type AlignLineSeg = {
  /** 竖线为 x，横线为 y */
  offset: number;
  start: number;
  end: number;
};

const TOP_K_DEFAULT = 5;

export class AlignLineMap {
  private vAxis = new SnapAxis1D();
  private hAxis = new SnapAxis1D();
  /** offset → 合并后的跨度 */
  private vSpan = new Map<number, { start: number; end: number }>();
  private hSpan = new Map<number, { start: number; end: number }>();

  clear() {
    this.vAxis.clear();
    this.hAxis.clear();
    this.vSpan.clear();
    this.hSpan.clear();
  }

  addVertical(offset: number, start: number, end: number) {
    this.addSeg(this.vAxis, this.vSpan, offset, start, end);
  }

  addHorizontal(offset: number, start: number, end: number) {
    this.addSeg(this.hAxis, this.hSpan, offset, start, end);
  }

  private addSeg(
    axis: SnapAxis1D,
    span: Map<number, { start: number; end: number }>,
    offset: number,
    start: number,
    end: number
  ) {
    if (!Number.isFinite(offset) || !Number.isFinite(start) || !Number.isFinite(end)) return;
    const a = Math.min(start, end);
    const b = Math.max(start, end);
    axis.add(offset);
    const prev = span.get(offset);
    if (!prev) {
      span.set(offset, { start: a, end: b });
      return;
    }
    if (a < prev.start) prev.start = a;
    if (b > prev.end) prev.end = b;
  }

  /** 查询竖向参考线（活动点 x 靠近静物 x） */
  queryVertical(x: number, tolerance: number): AlignLineSeg[] {
    return this.query(this.vAxis, this.vSpan, x, tolerance);
  }

  /** 查询横向参考线 */
  queryHorizontal(y: number, tolerance: number): AlignLineSeg[] {
    return this.query(this.hAxis, this.hSpan, y, tolerance);
  }

  private query(
    axis: SnapAxis1D,
    span: Map<number, { start: number; end: number }>,
    value: number,
    tolerance: number
  ): AlignLineSeg[] {
    const offsets = axis.collect(value, tolerance);
    const out: AlignLineSeg[] = [];
    for (let i = 0; i < offsets.length; i++) {
      const offset = offsets[i];
      const s = span.get(offset);
      if (!s) continue;
      out.push({ offset, start: s.start, end: s.end });
    }
    return out;
  }
}

/**
 * 2026-09-17 chenweihua：每轴只保留距 probe 最近的 K 条 offset（学 Konva Top-K）。
 */
export function topKOffsets(offsets: number[], probe: number, k: number = TOP_K_DEFAULT): number[] {
  if (offsets.length <= k) return offsets;
  return offsets
    .slice()
    .sort((a, b) => Math.abs(a - probe) - Math.abs(b - probe))
    .slice(0, k);
}

export { TOP_K_DEFAULT };

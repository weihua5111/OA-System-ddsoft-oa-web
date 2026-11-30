/**
 * @file 无 @types 的第三方库类型声明
 * @description 20261129-chenweihua：clipper-lib、beautify-qrcode 都没有类型包，
 *   原先靠 implicit any 静默通过（noImplicitAny 下会报 TS7016）。
 *   这里按项目实际用到的 API 补最小声明，只补类型、不改运行时。
 */

declare module 'clipper-lib' {
  export namespace ClipperLib {
    /** 整数点 */
    interface IntPoint {
      X: number;
      Y: number;
    }

    /** 多边形集合 */
    class Paths extends Array<IntPoint[]> {}

    /** 裁剪类型 */
    enum ClipType {
      ctIntersection = 0,
      ctUnion = 1,
      ctDifference = 2,
      ctXor = 3
    }

    /** 多边形类型 */
    enum PolyType {
      ptSubject = 0,
      ptClip = 1
    }

    /** 填充规则 */
    enum PolyFillType {
      pftEvenOdd = 0,
      pftNonZero = 1,
      pftPositive = 2,
      pftNegative = 3
    }

    /** 布尔运算器 */
    class Clipper {
      AddPaths(paths: IntPoint[][], polyType: PolyType, closed: boolean): boolean;
      Execute(
        clipType: ClipType,
        solution: IntPoint[][],
        subjFillType?: PolyFillType,
        clipFillType?: PolyFillType
      ): boolean;
    }
  }

  export default ClipperLib;
}

declare module 'beautify-qrcode' {
  /** encodeData 入参 */
  export interface QrEncodeOptions {
    text: string;
    width: number;
    height: number;
    correctLevel: number;
    isSpace: boolean;
  }

  /** 把文本编码成二维码矩阵 */
  export function encodeData(options: QrEncodeOptions): unknown;

  /** 把二维码矩阵渲染成 SVG 字符串 */
  export function rendererRect(data: unknown): string;
}

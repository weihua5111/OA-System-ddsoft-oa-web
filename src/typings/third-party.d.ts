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

/**
 * @umoteam/editor 11.x 发布包仅含 dist/umo-editor.js，未附带任何 .d.ts。
 * 这里按组件实际用法补最小声明：编辑器实例与选项在业务侧均按动态能力调用，
 * 先以宽松类型兜底，后续官方补类型后可删除本声明。
 */
declare module '@umoteam/editor' {
  /** UmoEditor 组件选项（透传给编辑器的 attrs） */
  export interface UmoEditorOptions {
    cdnUrl?: string;
    disabled?: boolean;
    [key: string]: unknown;
  }

  /** UmoEditor Vue 组件（实例方法 setContent/setLocale/saveContent 等经 ref 动态调用） */
  export const UmoEditor: any;
  /** Vue 插件：app.use(useUmoEditor, options) */
  export const useUmoEditor: any;
}

/**
 * simple-mind-map 0.14.x 同样未发布类型声明，且业务侧只通过动态 import 按需加载
 * 解析器/插件，这里为实际引用到的入口与深层子路径补宽松模块声明。
 */
declare module 'simple-mind-map' {
  const MindMap: any;
  export default MindMap;
}

declare module 'simple-mind-map/full.js' {
  const MindMap: any;
  export default MindMap;
}

declare module 'simple-mind-map/src/parse/xmind.js' {
  export const parseXmindFile: any;
  export const transformToXmind: any;
  const xmindParser: any;
  export default xmindParser;
}

declare module 'simple-mind-map/src/parse/markdownTo.js' {
  export const transformMarkdownTo: any;
}

declare module 'simple-mind-map/src/plugins/Demonstrate.js' {
  const Demonstrate: any;
  export default Demonstrate;
}

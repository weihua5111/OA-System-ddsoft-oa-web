import tinycolor from 'tinycolor2';
import { nanoid } from 'nanoid';
import type { Template } from '@/views/design/types/canvas';
import { CanvasElement } from '@/views/design/types/canvas';
import { ElementNames } from '@/views/design/types/elements';
// import { PPTElement, PPTLineElement, Slide } from '@/views/design/types/slides'

interface RotatedElementData {
  left: number;
  top: number;
  width: number;
  height: number;
  rotate: number;
}

/**
 * 计算元素在画布中的矩形范围旋转后的新位置范围
 * @param element 元素的位置大小和旋转角度信息
 */
export const getRectRotatedRange = (element: RotatedElementData) => {
  const { left, top, width, height, rotate = 0 } = element;

  const radius = Math.sqrt(width ** 2 + height ** 2) / 2;
  const auxiliaryAngle = (Math.atan(height / width) * 180) / Math.PI;

  const tlbraRadian = ((180 - rotate - auxiliaryAngle) * Math.PI) / 180;
  const trblaRadian = ((auxiliaryAngle - rotate) * Math.PI) / 180;

  const middleLeft = left + width / 2;
  const middleTop = top + height / 2;

  const xAxis = [
    middleLeft + radius * Math.cos(tlbraRadian),
    middleLeft + radius * Math.cos(trblaRadian),
    middleLeft - radius * Math.cos(tlbraRadian),
    middleLeft - radius * Math.cos(trblaRadian)
  ];
  const yAxis = [
    middleTop - radius * Math.sin(tlbraRadian),
    middleTop - radius * Math.sin(trblaRadian),
    middleTop + radius * Math.sin(tlbraRadian),
    middleTop + radius * Math.sin(trblaRadian)
  ];

  return {
    xRange: [Math.min(...xAxis), Math.max(...xAxis)],
    yRange: [Math.min(...yAxis), Math.max(...yAxis)]
  };
};

/**
 * 计算元素在画布中的矩形范围旋转后的新位置与旋转前位置的偏移距离
 * @param element 元素的位置大小和旋转角度信息
 */
export const getRectRotatedOffset = (element: RotatedElementData) => {
  const { xRange: originXRange, yRange: originYRange } = getRectRotatedRange({
    left: element.left,
    top: element.top,
    width: element.width,
    height: element.height,
    rotate: 0
  });
  const { xRange: rotatedXRange, yRange: rotatedYRange } = getRectRotatedRange({
    left: element.left,
    top: element.top,
    width: element.width,
    height: element.height,
    rotate: element.rotate
  });
  return {
    offsetX: rotatedXRange[0] - originXRange[0],
    offsetY: rotatedYRange[0] - originYRange[0]
  };
};

/**
 * 计算元素在画布中的位置范围
 * @param element 元素信息
 */
// export const getElementRange = (element: PPTElement) => {
//   let minX, maxX, minY, maxY

//   if (element.type === 'line') {
//     minX = element.left
//     maxX = element.left + Math.max(element.start[0], element.end[0])
//     minY = element.top
//     maxY = element.top + Math.max(element.start[1], element.end[1])
//   }
//   else if ('rotate' in element && element.rotate) {
//     const { left, top, width, height, rotate } = element
//     const { xRange, yRange } = getRectRotatedRange({ left, top, width, height, rotate })
//     minX = xRange[0]
//     maxX = xRange[1]
//     minY = yRange[0]
//     maxY = yRange[1]
//   }
//   else {
//     minX = element.left
//     maxX = element.left + element.width
//     minY = element.top
//     maxY = element.top + element.height
//   }
//   return { minX, maxX, minY, maxY }
// }

// /**
//  * 计算一组元素在画布中的位置范围
//  * @param elementList 一组元素信息
//  */
// export const getElementListRange = (elementList: PPTElement[]) => {
//   const leftValues: number[] = []
//   const topValues: number[] = []
//   const rightValues: number[] = []
//   const bottomValues: number[] = []

//   elementList.forEach(element => {
//     const { minX, maxX, minY, maxY } = getElementRange(element)
//     leftValues.push(minX)
//     topValues.push(minY)
//     rightValues.push(maxX)
//     bottomValues.push(maxY)
//   })

//   const minX = Math.min(...leftValues)
//   const maxX = Math.max(...rightValues)
//   const minY = Math.min(...topValues)
//   const maxY = Math.max(...bottomValues)

//   return { minX, maxX, minY, maxY }
// }

export interface AlignLine {
  value: number;
  range: [number, number];
}

/**
 * 将一组对齐吸附线进行去重：同位置的多条对齐线仅留下第一条，取该位置所有对齐吸附线的最大和最小值为新的范围
 * @param lines 一组对齐吸附线信息
 */
export const uniqAlignLines = (lines: AlignLine[]) => {
  const uniqLines: AlignLine[] = [];
  lines.forEach(line => {
    const index = uniqLines.findIndex(_line => _line.value === line.value);
    if (index === -1) uniqLines.push(line);
    else {
      const uniqLine = uniqLines[index];
      const rangeMin = Math.min(uniqLine.range[0], line.range[0]);
      const rangeMax = Math.max(uniqLine.range[1], line.range[1]);
      const range: [number, number] = [rangeMin, rangeMax];
      const _line = { value: line.value, range };
      uniqLines[index] = _line;
    }
  });
  return uniqLines;
};

/**
 * 以页面列表为基础，为每一个页面生成新的ID，并关联到旧ID形成一个字典型结构
 * 主要用于页面元素时，保持数据中各页面ID原来的关联关系
 * @param slides 页面列表
 */

export const createTemplateIdMap = (templates: Template[]) => {
  const templateIdMap = {};
  for (const template of templates) {
    templateIdMap[template.id] = nanoid(10);
  }
  return templateIdMap;
};

/**
 * 以元素列表为基础，为每一个元素生成新的ID，并关联到旧ID形成一个字典型结构
 * 主要用于复制元素时，保持数据中各元素ID原来的关联关系
 * 例如：原两个组合的元素拥有相同的groupId，复制后仍然会拥有另一个相同的groupId
 * @param elements 元素列表数据
 */
export const createElementIdMap = (elements: CanvasOption[]) => {
  const groupIdMap = {};
  const elIdMap = {};
  for (const element of elements) {
    const groupId = element.type === ElementNames.GROUP ? element.id : '';
    if (groupId && !groupIdMap[groupId]) {
      groupIdMap[groupId] = nanoid(10);
    }
    elIdMap[element.id] = nanoid(10);
  }
  return {
    groupIdMap,
    elIdMap
  };
};

/**
 * 根据表格的主题色，获取对应用于配色的子颜色
 * @param themeColor 主题色
 */
export const getTableSubThemeColor = (themeColor: string) => {
  const rgba = tinycolor(themeColor);
  return [rgba.setAlpha(0.3).toRgbString(), rgba.setAlpha(0.1).toRgbString()];
};

// /**
//  * 获取线段元素路径字符串
//  * @param element 线段元素
//  */
// export const getLineElementPath = (element: PPTLineElement) => {
//   const start = element.start.join(',')
//   const end = element.end.join(',')
//   if (element.broken) {
//     const mid = element.broken.join(',')
//     return `M${start} L${mid} L${end}`
//   }
//   else if (element.curve) {
//     const mid = element.curve.join(',')
//     return `M${start} Q${mid} ${end}`
//   }
//   else if (element.cubic) {
//     const [c1, c2] = element.cubic
//     const p1 = c1.join(',')
//     const p2 = c2.join(',')
//     return `M${start} C${p1} ${p2} ${end}`
//   }
//   return `M${start} L${end}`
// }

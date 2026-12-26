/**
 * FormCreate 表单设计器公共工具函数
 * 移植自 common.js (Vue 2)
 */

/**
 * 判断对象是否数组
 */
export function isArray(o: unknown): boolean {
  return Object.prototype.toString.call(o) === '[object Array]';
}

/**
 * 转换成对象（JSON解析）
 */
export function conversionArray<T = unknown>(o: string | T): T | null {
  try {
    if (typeof o === 'string') {
      return JSON.parse(o) as T;
    }
    return o;
  } catch {
    // JSON 解析失败时保持旧实现：原样返回入参（可能是字符串），类型上收敛为 T
    return o as T;
  }
}

/**
 * 判断是否为空，如果值不存在，返回 null
 */
export function dataIsNull<T>(_data: T | null | undefined | ''): T | null {
  if (_data === undefined || _data === null || _data === '') {
    return null;
  }
  return _data;
}

/**
 * 计算值的精确度
 */
export function calValuePrecision(_value: number | string, _precision?: number | string): string {
  if (_precision === undefined || _precision === null || _precision === '') {
    _precision = 0;
  }

  const dataStr = String(_value);
  let dLen = 0;
  let aArr: string[] | null = null;

  if (dataStr.includes('.')) {
    aArr = dataStr.split('.');
    dLen = aArr[aArr.length - 1].length;
  }

  let result = '';
  const precision = Number(_precision);

  if (precision > 0) {
    if (dLen > 0 && aArr) {
      result += aArr[0];
      result += '.';
      const len = precision - dLen;
      if (len > 0) {
        result += aArr[1];
        for (let i = 0; i < len; i++) {
          result += '0';
        }
      } else if (len < 0) {
        result += aArr[1].substring(0, precision);
      } else {
        result += aArr[1];
      }
    } else {
      result += dataStr;
      result += '.';
      for (let i = 0; i < precision; i++) {
        result += '0';
      }
    }
  } else if (precision === 0 && aArr !== null) {
    result += aArr[0];
  } else {
    result += dataStr;
  }

  return result;
}

/**
 * 获取表格表头样式
 */
export function getTHStyle(col: number, _data: { thWidth?: Record<string, string> }): Record<string, string> {
  const style: Record<string, string> = { width: 'auto' };

  if (_data.thWidth && _data.thWidth[col]) {
    const width = _data.thWidth[col];
    const num = width.replace(/\D/g, '');
    const unit = width.replace(/(\d+)|-/g, '');

    if (Number(num) > -1 && ['%', 'px'].includes(unit)) {
      style.width = width;
    }
  }

  return style;
}

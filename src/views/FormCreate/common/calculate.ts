/**
 * FormCreate 表单设计器计算公式函数
 * 移植自 calculate.js (Vue 2)
 */

/**
 * 计算结果
 */
export function calculateResult(
  _valueJson: Record<string, unknown>,
  _calFormula: string,
  _precision?: number | string
): string {
  let result = '';

  if (_calFormula.includes('DAY(')) {
    result = funDay('DAY(', _valueJson, _calFormula, _precision);
  } else if (_calFormula.includes('HOUR(')) {
    result = funHour('HOUR(', _valueJson, _calFormula, _precision);
  } else if (_calFormula.includes('DATE(')) {
    result = funDate('DATE(', _valueJson, _calFormula, _precision);
  } else if (_calFormula.includes('MAX(')) {
    result = funMax('MAX(', _valueJson, _calFormula, _precision);
  } else if (_calFormula.includes('MIN(')) {
    result = funMin('MIN(', _valueJson, _calFormula, _precision);
  } else if (_calFormula.includes('ABS(')) {
    result = funAbs('ABS(', _valueJson, _calFormula, _precision);
  } else if (_calFormula.includes('AVG(')) {
    result = funAvg('AVG(', _valueJson, _calFormula, _precision);
  } else if (_calFormula.includes('SUM(')) {
    result = funSum('SUM(', _valueJson, _calFormula, _precision);
  } else if (_calFormula.includes('DIFF')) {
    result = funDiff('DIFF(', _valueJson, _calFormula, _precision);
  } else if (_calFormula.includes('RMB(')) {
    result = funRmb('RMB(', _valueJson, _calFormula, _precision);
  } else if (_calFormula.includes('SPLICE(')) {
    result = funSplice('SPLICE(', _valueJson, _calFormula);
  }

  return result;
}

function funDay(
  _splitStr: string,
  _valueJson: Record<string, unknown>,
  _calFormula: string,
  _precision?: number | string
): string {
  const timeDayArr: number[] = [];
  const _calFormulaArr = _calFormula.split(_splitStr);

  for (const i in _calFormulaArr) {
    if (_calFormulaArr[i] !== '') {
      const childCal: string[] = [];

      const _arrList = _calFormulaArr[i].split('[');
      for (const j in _arrList) {
        const _arr = _arrList[j].split(']');
        for (const k in _arr) {
          const _value = _valueJson[_arr[k]];
          if (_value !== undefined && _value !== null && _value !== '') {
            if (isArray(_value)) {
              for (const d in _value as unknown[]) {
                if (isDate((_value as unknown[])[d] as string)) {
                  childCal.push(String((_value as unknown[])[d]));
                }
              }
            } else if (isDate(_value as string)) {
              childCal.push(String(_value));
            }
          }
        }
      }

      let timeDay = 0;
      if (childCal.length > 1) {
        const endTime = new Date(childCal[1]).getTime() / 1000 - new Date(childCal[0]).getTime() / 1000;
        timeDay = Number.parseInt(String(endTime / 60 / 60 / 24));
      }
      timeDayArr.push(timeDay);
    }
  }

  return appendZero(timeDayArr, _precision);
}

function funHour(
  _splitStr: string,
  _valueJson: Record<string, unknown>,
  _calFormula: string,
  _precision?: number | string
): string {
  const timeHourArr: number[] = [];
  const _calFormulaArr = _calFormula.split(_splitStr);

  for (const i in _calFormulaArr) {
    if (_calFormulaArr[i] !== '') {
      const childCal: string[] = [];

      const _arrList = _calFormulaArr[i].split('[');
      for (const j in _arrList) {
        const _arr = _arrList[j].split(']');
        for (const k in _arr) {
          const _value = _valueJson[_arr[k]];
          if (_value !== undefined && _value !== null && _value !== '') {
            if (isArray(_value)) {
              for (const d in _value as unknown[]) {
                if (isDate((_value as unknown[])[d] as string)) {
                  childCal.push(String((_value as unknown[])[d]));
                }
              }
            } else if (isDate(_value as string)) {
              childCal.push(String(_value));
            }
          }
        }
      }

      let timeHour = 0;
      if (childCal.length > 1) {
        const stime = new Date(childCal[0]).getTime();
        const etime = new Date(childCal[1]).getTime();
        const usedTime = etime - stime;
        timeHour = Math.floor(usedTime / (3600 * 1000));
      }
      timeHourArr.push(timeHour);
    }
  }

  return appendZero(timeHourArr, _precision);
}

function funDate(
  _splitStr: string,
  _valueJson: Record<string, unknown>,
  _calFormula: string,
  _precision?: number | string
): string {
  const timeDateArr: string[] = [];
  const _calFormulaArr = _calFormula.split(_splitStr);

  for (const i in _calFormulaArr) {
    if (_calFormulaArr[i] !== '') {
      const childCal: string[] = [];

      const _arrList = _calFormulaArr[i].split('[');
      for (const j in _arrList) {
        const _arr = _arrList[j].split(']');
        for (const k in _arr) {
          const _value = _valueJson[_arr[k]];
          if (_value !== undefined && _value !== null && _value !== '') {
            if (isArray(_value)) {
              for (const d in _value as unknown[]) {
                if (isDate((_value as unknown[])[d] as string)) {
                  childCal.push(String((_value as unknown[])[d]));
                }
              }
            } else if (isDate(_value as string)) {
              childCal.push(String(_value));
            }
          }
        }
      }

      let timeDate = '';
      if (childCal.length > 1) {
        let endTime = new Date(childCal[1]).getTime() / 1000 - new Date(childCal[0]).getTime() / 1000;
        const timeDay = Number.parseInt(String(endTime / 60 / 60 / 24));
        endTime -= timeDay * 60 * 60 * 24;
        const timeHour = Number.parseInt(String(endTime / 60 / 60));
        endTime -= timeHour * 60 * 60;
        const timeMinutes = Number.parseInt(String(endTime / 60));
        endTime -= timeMinutes * 60;

        timeDate = timeDay > 0 ? `${timeDay}天` : '';
        timeDate += timeHour > 0 || timeMinutes > 0 || endTime > 0 ? `${timeHour}小时` : '';
        timeDate += timeMinutes > 0 || endTime > 0 ? `${timeMinutes}分` : '';
        timeDate += endTime > 0 ? `${endTime}秒` : '';
      }
      timeDateArr.push(timeDate);
    }
  }

  return timeDateArr.join(',');
}

function funMax(
  _splitStr: string,
  _valueJson: Record<string, unknown>,
  _calFormula: string,
  _precision?: number | string
): string {
  const maxNumArr: number[] = [];
  const _calFormulaArr = _calFormula.split(_splitStr);

  for (const i in _calFormulaArr) {
    if (_calFormulaArr[i] !== '') {
      const childCal: number[] = [];

      const _arrList = _calFormulaArr[i].split('[');
      for (const j in _arrList) {
        const _arr = _arrList[j].split(']');
        for (const k in _arr) {
          const _value = _valueJson[_arr[k]];
          if (_value !== undefined && _value !== null && _value !== '') {
            if (isNumber(_value)) {
              childCal.push(Number(_value));
            }
          }
        }
      }

      if (childCal.length === 1) {
        maxNumArr.push(childCal[0]);
      } else if (childCal.length > 1) {
        let maxNum: number | null = null;
        for (const curNum of childCal) {
          if (isNumber(curNum)) {
            if (maxNum === null) {
              maxNum = curNum;
            } else if (Number.parseFloat(String(maxNum)) < Number.parseFloat(String(curNum))) {
              maxNum = curNum;
            }
          }
        }
        if (maxNum !== null) {
          maxNumArr.push(maxNum);
        }
      }
    }
  }

  return appendZero(maxNumArr, _precision);
}

function funMin(
  _splitStr: string,
  _valueJson: Record<string, unknown>,
  _calFormula: string,
  _precision?: number | string
): string {
  const minNumArr: number[] = [];
  const _calFormulaArr = _calFormula.split(_splitStr);

  for (const i in _calFormulaArr) {
    if (_calFormulaArr[i] !== '') {
      const childCal: number[] = [];

      const _arrList = _calFormulaArr[i].split('[');
      for (const j in _arrList) {
        const _arr = _arrList[j].split(']');
        for (const k in _arr) {
          const _value = _valueJson[_arr[k]];
          if (_value !== undefined && _value !== null && _value !== '') {
            if (isNumber(_value)) {
              childCal.push(Number(_value));
            }
          }
        }
      }

      if (childCal.length === 1) {
        minNumArr.push(childCal[0]);
      } else if (childCal.length > 1) {
        let minNum: number | null = null;
        for (const curNum of childCal) {
          if (isNumber(curNum)) {
            if (minNum === null) {
              minNum = curNum;
            } else if (Number.parseFloat(String(minNum)) > Number.parseFloat(String(curNum))) {
              minNum = curNum;
            }
          }
        }
        if (minNum !== null) {
          minNumArr.push(minNum);
        }
      }
    }
  }

  return appendZero(minNumArr, _precision);
}

function funAbs(
  _splitStr: string,
  _valueJson: Record<string, unknown>,
  _calFormula: string,
  _precision?: number | string
): string {
  const absNumArr: string[] = [];
  const _calFormulaArr = _calFormula.split(_splitStr);

  for (const i in _calFormulaArr) {
    if (_calFormulaArr[i] !== '') {
      const childCal: number[] = [];

      const _arrList = _calFormulaArr[i].split('[');
      for (const j in _arrList) {
        const _arr = _arrList[j].split(']');
        for (const k in _arr) {
          const _value = _valueJson[_arr[k]];
          if (_value !== undefined && _value !== null && _value !== '') {
            if (isNumber(_value)) {
              childCal.push(Number(_value));
            }
          }
        }
      }

      for (const curNum of childCal) {
        if (isNumber(curNum)) {
          let val = String(curNum);
          if (Number.parseInt(val) < 0) {
            val = val.replace('-', '');
          }
          absNumArr.push(val);
        }
      }
    }
  }

  return appendZero(absNumArr.map(Number), _precision);
}

function funAvg(
  _splitStr: string,
  _valueJson: Record<string, unknown>,
  _calFormula: string,
  _precision?: number | string
): string {
  const avgNumArr: number[] = [];
  const _calFormulaArr = _calFormula.split(_splitStr);

  for (const i in _calFormulaArr) {
    if (_calFormulaArr[i] !== '') {
      const childCal: number[] = [];

      const _arrList = _calFormulaArr[i].split('[');
      for (const j in _arrList) {
        const _arr = _arrList[j].split(']');
        for (const k in _arr) {
          const _value = _valueJson[_arr[k]];
          if (_value !== undefined && _value !== null && _value !== '') {
            if (isNumber(_value)) {
              childCal.push(Number(_value));
            }
          }
        }
      }

      let totalNum = 0;
      for (const curNum of childCal) {
        if (isNumber(curNum)) {
          totalNum = Number.parseFloat(String(totalNum)) + Number.parseFloat(String(curNum));
        }
      }
      avgNumArr.push(childCal.length === 0 ? 0 : totalNum / childCal.length);
    }
  }

  return appendZero(avgNumArr, _precision);
}

function funSum(
  _splitStr: string,
  _valueJson: Record<string, unknown>,
  _calFormula: string,
  _precision?: number | string
): string {
  const sumNumArr: number[] = [];
  const _calFormulaArr = _calFormula.split(_splitStr);

  for (const i in _calFormulaArr) {
    if (_calFormulaArr[i] !== '') {
      const childCal: number[] = [];

      const _arrList = _calFormulaArr[i].split('[');
      for (const j in _arrList) {
        const _arr = _arrList[j].split(']');
        for (const k in _arr) {
          const _value = _valueJson[_arr[k]];
          if (_value !== undefined && _value !== null && _value !== '') {
            if (isNumber(_value)) {
              childCal.push(Number(_value));
            }
          }
        }
      }

      let totalNum = 0;
      for (const curNum of childCal) {
        if (isNumber(curNum)) {
          if (totalNum === 0) {
            totalNum = curNum;
          } else {
            totalNum = Number.parseFloat(String(totalNum)) + Number.parseFloat(String(curNum));
          }
        }
      }
      sumNumArr.push(totalNum);
    }
  }

  return appendZero(sumNumArr, _precision);
}

function funDiff(
  _splitStr: string,
  _valueJson: Record<string, unknown>,
  _calFormula: string,
  _precision?: number | string
): string {
  const diffNumArr: number[] = [];
  const _calFormulaArr = _calFormula.split(_splitStr);

  for (const i in _calFormulaArr) {
    if (_calFormulaArr[i] !== '') {
      const childCal: number[] = [];

      const _arrList = _calFormulaArr[i].split('[');
      for (const j in _arrList) {
        const _arr = _arrList[j].split(']');
        for (const k in _arr) {
          const _value = _valueJson[_arr[k]];
          if (_value !== undefined && _value !== null && _value !== '') {
            if (isNumber(_value)) {
              childCal.push(Number(_value));
            }
          }
        }
      }

      let totalNum = 0;
      for (const curNum of childCal) {
        if (isNumber(curNum)) {
          if (totalNum === 0) {
            totalNum = curNum;
          } else {
            totalNum = Number.parseFloat(String(totalNum)) - Number.parseFloat(String(curNum));
          }
        }
      }
      diffNumArr.push(totalNum);
    }
  }

  return appendZero(diffNumArr, _precision);
}

function funRmb(
  _splitStr: string,
  _valueJson: Record<string, unknown>,
  _calFormula: string,
  _precision?: number | string
): string {
  const rmbNumArr: string[] = [];
  const _calFormulaArr = _calFormula.split(_splitStr);

  for (const i in _calFormulaArr) {
    if (_calFormulaArr[i] !== '') {
      const childCal: number[] = [];

      const _arrList = _calFormulaArr[i].split('[');
      for (const j in _arrList) {
        const _arr = _arrList[j].split(']');
        for (const k in _arr) {
          const _value = _valueJson[_arr[k]];
          if (_value !== undefined && _value !== null && _value !== '') {
            if (isNumber(_value)) {
              childCal.push(Number(_value));
            }
          }
        }
      }

      for (const curNum of childCal) {
        if (isNumber(curNum)) {
          rmbNumArr.push(numToText(curNum));
        }
      }
    }
  }

  return rmbNumArr.join(',');
}

function funSplice(_splitStr: string, _valueJson: Record<string, unknown>, _calFormula: string): string {
  const _calFormulaArr = _calFormula.split(_splitStr);
  const childCal: unknown[] = [];

  for (const i in _calFormulaArr) {
    if (_calFormulaArr[i] !== '') {
      const _arrList = _calFormulaArr[i].split('[');
      for (const j in _arrList) {
        const _arr = _arrList[j].split(']');
        for (const k in _arr) {
          const _value = _valueJson[_arr[k]];
          if (_value !== undefined && _value !== null && _value !== '') {
            childCal.push(_value);
          }
        }
      }
    }
  }

  return childCal.join('');
}

function appendZero(dataArr: number[], _precision?: number | string): string {
  let result = '';
  const precision = _precision !== undefined ? Number(_precision) : 0;

  for (const data of dataArr) {
    if (result.length > 0) {
      result += ',';
    }
    const dataStr = String(data);
    let dLen = 0;
    let aArr: string[] | null = null;

    if (dataStr.includes('.')) {
      aArr = dataStr.split('.');
      dLen = aArr[aArr.length - 1].length;
    }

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
  }

  return result;
}

function numToText(n: number): string {
  const fraction = ['角', '分'];
  const digit = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
  const unit = [
    ['元', '万', '亿'],
    ['', '拾', '佰', '仟']
  ];
  const head = n < 0 ? '欠' : '';
  n = Math.abs(n);
  let s = '';

  for (let i = 0; i < fraction.length; i++) {
    s += digit[Math.floor(n * 10 * 10 ** i) % 10] + fraction[i];
  }

  s ||= '整';
  n = Math.floor(n);

  for (let i = 0; i < unit[0].length && n > 0; i++) {
    let p = '';
    for (let j = 0; j < unit[1].length && n > 0; j++) {
      p = digit[n % 10] + unit[1][j] + p;
      n = Math.floor(n / 10);
    }
    s = p.replace(/(零.)*零$/, '').replace(/^$/, '零') + unit[0][i] + s;
  }

  let result =
    head +
    s
      .replace(/(零.)*零元/, '元')
      .replace(/(零.)+/g, '零')
      .replace(/^整$/, '零元整');

  if (result.lastIndexOf('零') === result.length - 1) {
    result = result.substring(0, result.length - 1);
  }

  return result;
}

function isNumber(_data: unknown): boolean {
  const str = String(_data).trim();
  if (str === '') {
    return false;
  }
  return !isNaN(Number(str));
}

function isDate(_date: unknown): boolean {
  if (!isNaN(Number(_date)) && !isNaN(Date.parse(String(_date)))) {
    return true;
  }
  return false;
}

function isArray(o: unknown): boolean {
  return Object.prototype.toString.call(o) === '[object Array]';
}

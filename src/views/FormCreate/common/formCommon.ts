/**
 * FormCreate 表单设计器表单公共函数
 * 移植自 formCommon.js (Vue 2)
 */

// 需要将值转换成json对象的组件
const dataJsonElements = ',dynamic,checkbox,cascader,daterange,timerange,datetimerange,upload,';

// 只读时需要设置disabled属性的元素
const disabledElements = ',checkbox,radio,select,cascader,ueditor,map,switch,rate,slider,color,dynamic,number,';

// 整数值的元素
const integerValueElements = ',radio,select,cascader,';

// 字段类型定义
export interface FormColumn {
  type?: string;
  value?: unknown;
  valueDefault?: unknown;
  prop?: string;
  label?: string;
  children?: { column?: FormColumn[] };
  component?: string;
  display?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  required?: boolean;
  rules?: Array<Record<string, unknown>>;
  multiple?: boolean;
  selectData?: Array<{
    id?: string | number;
    name?: string;
    title?: string;
    photo?: string;
    key?: string | number;
  }>;
  currentUser?: boolean;
  currentDept?: boolean;
  calFormula?: string;
  url?: string;
  link?: unknown;
  dynamicRowDo?: unknown;
  secret?: string;
  /** 运行时在 analyzeFormJson 中写入的列样式类名（如 `input0`） */
  class?: string;
}

export interface FormDataJson {
  column?: FormColumn[];
  group?: Array<{ column?: FormColumn[] }>;
  table?: Array<Array<{ column?: FormColumn[] }>>;
  formType?: string;
}

export interface FlowRuleJson {
  [key: string]: {
    hidden?: boolean;
    readonly?: boolean;
    secret?: boolean;
    required?: boolean;
    link?: { linkUrl?: string };
    dynamicRowDo?: unknown;
  };
}

/**
 * 解析表单JSON对象
 */
export function analyzeFormJson(
  _dataJson: FormDataJson,
  _marcoCallBackFun?: unknown,
  _flowRuleJson?: FlowRuleJson
): { formJson: FormDataJson; fromCalFormulaArr: unknown[] } {
  const fromCalFormulaArr: unknown[] = [];
  const columnJson = getFormColumnList(_dataJson);

  for (const i in columnJson) {
    const column = columnJson[i];
    const cType = column.type;

    if (_flowRuleJson) {
      if (cType === 'dynamic') {
        const childrens = column.children;
        if (childrens?.column) {
          for (const k in childrens.column) {
            childrens.column[k] = setFlowRule(childrens.column[k], _flowRuleJson);
          }
        }
      }
      columnJson[i] = setFlowRule(column, _flowRuleJson);
    }

    let _value = column.value ?? column.valueDefault;

    if (_value !== undefined && _value !== null && _value !== '') {
      if (dataJsonElements.includes(`,${cType},`)) {
        if ((cType === 'cascader' || cType === 'checkbox') && !String(_value).includes('[')) {
          _value = `[${_value}]`;
        }
        try {
          if (!String(_value).includes('[')) {
            column.valueDefault = _value;
            column.value = _value;
          } else {
            column.valueDefault = JSON.parse(String(_value));
            column.value = JSON.parse(String(_value));
          }
          if (cType === 'dynamic') {
            transferDynamicAttrValue(column);
          }
        } catch {
          // ignore parse error
        }
      } else if (cType === 'select' && column.multiple) {
        const _valueArr = String(_value).split(',');
        let _valueStr = '';
        for (const v in _valueArr) {
          if (_valueStr.length > 0) {
            _valueStr += ',';
          }
          if (isNumber(_valueArr[v])) {
            _valueStr += Number.parseInt(_valueArr[v]);
          } else {
            _valueStr += _valueArr[v];
          }
        }
        column.valueDefault = _valueStr;
        column.value = _valueStr;
      } else if (isNumber(_value) && cType === 'select') {
        column.valueDefault = _value;
        column.value = column.valueDefault;
      }
    }

    // 计算公式处理
    let calFormula: string | null = null;
    if (cType === 'dynamic' && column.children?.column) {
      for (const k in column.children.column) {
        try {
          calFormula = column.children.column[k].calFormula || null;
        } catch {
          calFormula = null;
        }
        if (calFormula) {
          fromCalFormulaArr.push(analyzeFormFormula(calFormula, columnJson, column.children.column[k]));
        }
      }
    } else {
      try {
        calFormula = column.calFormula || null;
      } catch {
        calFormula = null;
      }
      if (calFormula) {
        fromCalFormulaArr.push(analyzeFormFormula(calFormula, columnJson, column));
      }
    }

    // 默认显示
    if (column.display === undefined) {
      column.display = true;
    }

    // 字段摘要样式
    column.class = `${column.type}${i}`;
  }

  return { formJson: _dataJson, fromCalFormulaArr };
}

/**
 * 解析计算控件
 */
function analyzeFormFormula(
  calFormula: string,
  columnJson: FormColumn[],
  curColumn: FormColumn
): Record<string, unknown[]> {
  const fromCalFormulaObj: Record<string, unknown[]> = {};
  const calFormulaArr = calFormula.split('[');

  for (const c in calFormulaArr) {
    const cormulaArr = calFormulaArr[c].split(']');
    for (const j in cormulaArr) {
      for (const k in columnJson) {
        if (cormulaArr[j] !== '' && columnJson[k].prop === cormulaArr[j]) {
          const funParamJson: Record<string, unknown> = {
            param1: columnJson[k],
            param2: curColumn
          };

          const funArr = fromCalFormulaObj[columnJson[k].prop!];
          if (funArr) {
            funArr.push(funParamJson);
          } else {
            fromCalFormulaObj[columnJson[k].prop!] = [funParamJson];
          }
        }
      }
    }
  }

  return fromCalFormulaObj;
}

/**
 * 设置流程设定规则
 */
function setFlowRule(curColumn: FormColumn, _flowRuleJson: FlowRuleJson): FormColumn {
  const attrJson = _flowRuleJson[curColumn.prop || ''];
  if (attrJson) {
    if (attrJson.hidden !== undefined) {
      curColumn.display = !attrJson.hidden;
    }
    if (attrJson.readonly !== undefined || attrJson.secret !== undefined) {
      const colType = curColumn.type;
      if (disabledElements.includes(`,${colType},`)) {
        curColumn.disabled = attrJson.readonly;
        curColumn.readonly = attrJson.readonly;
      } else {
        curColumn.readonly = attrJson.readonly;
      }
    }
    if (attrJson.required !== undefined) {
      curColumn.required = attrJson.required;
      if (attrJson.required) {
        curColumn.rules = [{ required: true, message: `${curColumn.label}必须填写` }];
      } else {
        curColumn.rules = [];
      }
    }

    if (attrJson.link && JSON.stringify(attrJson.link) !== '{}') {
      const linkObj = attrJson.link as { linkUrl?: string };
      curColumn.url = linkObj.linkUrl;
      curColumn.link = attrJson.link;
    }

    if (attrJson.dynamicRowDo !== undefined) {
      curColumn.dynamicRowDo = attrJson.dynamicRowDo;
    }
  }
  return curColumn;
}

/**
 * 隐藏上传按钮
 */
export function hideUploadButton(_column: FormColumn): void {
  setTimeout(() => {
    const inputs = document.querySelectorAll('.el-upload__input');
    inputs.forEach(el => ((el as HTMLElement).style.display = 'none'));

    if (_column.readonly) {
      const uploads = document.querySelectorAll('.el-upload');
      uploads.forEach(el => ((el as HTMLElement).style.display = 'none'));
    }
  }, 200);
}

/**
 * 设置字段只读
 */
export function setReadOnly(_column: FormColumn, cType?: string, readOnly?: boolean): void {
  if (['checkbox', 'radio', 'select', 'cascader', 'dynamic'].includes(cType || '')) {
    _column.disabled = readOnly;
  } else {
    _column.readonly = readOnly;
  }
}

/**
 * 重新设置标签显示的值
 */
export function setColumnWidgetModels(
  _column: FormColumn,
  _widgetModels: Record<string, unknown>,
  _userInfo?: { id?: string | number; name?: string; photo?: string; office?: { id?: string | number; name?: string } }
): void {
  const prop = _column.prop;
  const cType = _column.type;

  if (_column.value === undefined) {
    _column.value = _column.valueDefault;
  }
  let valueDefault = _column.value;

  if (valueDefault !== undefined && valueDefault !== null) {
    if (['userSelector', 'deptSelector'].includes(cType || '')) {
      try {
        if (valueDefault !== '' && typeof JSON.parse(String(valueDefault)) === 'object') {
          _column.selectData = JSON.parse(String(valueDefault));
        }
        _widgetModels[prop!] = getValueByKey(_column.selectData || [], 'name');
      } catch {
        _widgetModels[prop!] = valueDefault;
      }
    } else if (['opinion'].includes(cType || '')) {
      try {
        valueDefault = JSON.parse(String(valueDefault));
        if (!Array.isArray(valueDefault)) {
          valueDefault = [];
        }
        _widgetModels[prop!] = valueDefault;
      } catch {
        _widgetModels[prop!] = [];
      }
    } else {
      _widgetModels[prop!] = valueDefault;
    }
  } else if (cType === 'userSelector' && _column.currentUser && _userInfo) {
    _column.selectData = [{ id: _userInfo.id, name: _userInfo.name, photo: _userInfo.photo }];
    _widgetModels[prop!] = _userInfo.name;
  } else if (cType === 'deptSelector' && _column.currentDept && _userInfo) {
    _column.selectData = [{ id: _userInfo.office?.id, name: _userInfo.office?.name }];
    _widgetModels[prop!] = _userInfo.office?.name;
  } else if (['dynamic', 'opinion'].includes(cType || '')) {
    _widgetModels[prop!] = [];
  } else if (['map'].includes(cType || '')) {
    _widgetModels[prop!] = {};
  } else {
    _widgetModels[prop!] = null;
  }
}

export function getValueByKey(_data: Array<Record<string, unknown>>, key: string): string {
  let val = '';
  _data.forEach(d => {
    if (val.length > 0) {
      val += '、';
    }
    val += d[key];
  });
  return val;
}

/**
 * 获取表单所有控件
 */
export function getFormColumnList(_dataJson: FormDataJson): FormColumn[] {
  const columnJson: FormColumn[] = [];

  if (_dataJson.column && _dataJson.column.length > 0) {
    if (_dataJson.formType === 'tabs') {
      _dataJson.column.forEach(tab => {
        const tabOption = tab as FormColumn & {
          option?: { group?: Array<{ column?: FormColumn[] }>; column?: FormColumn[] };
        };
        if (tabOption.option?.group && tabOption.option.group.length > 0) {
          tabOption.option.group.forEach(g => {
            if (g.column) {
              columnJson.push(...g.column);
            }
          });
        }
        if (tabOption.option?.column && tabOption.option.column.length > 0) {
          columnJson.push(...tabOption.option.column);
        }
      });
    } else {
      columnJson.push(..._dataJson.column);
    }
  }

  if (_dataJson.group && _dataJson.group.length > 0) {
    _dataJson.group.forEach(g => {
      if (g.column) {
        columnJson.push(...g.column);
      }
    });
  }

  if (_dataJson.table && _dataJson.table.length > 0) {
    _dataJson.table.forEach(tr => {
      tr.forEach(td => {
        if (td.column) {
          columnJson.push(...td.column);
        }
      });
    });
  }

  return columnJson;
}

/**
 * 转化动态子表单的控件值
 */
function transferDynamicAttrValue(dynamicObj: FormColumn): void {
  const columns: Record<string, string> = {};
  const childrenColumns = dynamicObj.children?.column;
  if (childrenColumns) {
    for (const i in childrenColumns) {
      columns[childrenColumns[i].prop!] = childrenColumns[i].type!;
    }

    const valueDefaults = dynamicObj.value as Array<Record<string, unknown>>;
    if (Array.isArray(valueDefaults)) {
      for (const i in valueDefaults) {
        const valueJson = valueDefaults[i];
        for (const j in valueJson) {
          const type = columns[j];
          if (type === 'checkbox') {
            const val = valueJson[j];
            if (val !== undefined && val !== null && val !== '') {
              if (String(val).includes('[')) {
                const newVal: string[] = [];
                const arr = JSON.parse(String(val));
                for (const k in arr) {
                  newVal.push(String(arr[k]));
                }
                valueJson[j] = newVal;
              }
            }
          } else if (type === 'upload') {
            const val = valueJson[j];
            if (String(val).includes('[')) {
              valueJson[j] = JSON.parse(String(val));
            }
          } else if (integerValueElements.includes(`,${type},`)) {
            valueJson[j] = String(valueJson[j]);
          }
        }
      }
    }
  }
}

/**
 * 验证是否有效数字
 */
function isNumber(_data: unknown): boolean {
  const str = String(_data).trim();
  if (str === '') {
    return false;
  }
  return !isNaN(Number(str));
}

/**
 * 获取表单数据JSON
 */
export function getdataJson(_data: Record<string, unknown>, _widgetForm: FormDataJson): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  const columnJson = getFormColumnList(_widgetForm);

  if (columnJson) {
    columnJson.forEach(c => {
      if (['userSelector', 'deptSelector'].includes(c.type || '')) {
        data[c.prop!] = JSON.stringify(c.selectData);
      } else if (['opinion'].includes(c.type || '')) {
        data[c.prop!] = JSON.stringify(_data[c.prop!]);
      } else {
        data[c.prop!] = _data[c.prop!];
      }
    });
  }

  return data;
}

/**
 * 获取默认值
 */
export function getValueDefault(componentType: string, _value: unknown): unknown {
  let newValue: unknown = '';
  if (dataJsonElements.includes(`,${componentType},`)) {
    try {
      let val = String(_value);
      if ((componentType === 'cascader' || componentType === 'checkbox') && !val.includes('[')) {
        val = `[${val}]`;
      }
      if (!val.includes('[')) {
        newValue = val;
      } else {
        newValue = JSON.parse(val);
      }
    } catch {
      newValue = _value;
    }
  } else {
    newValue = _value;
    if (newValue === null || newValue === 'null') {
      newValue = '';
    }
  }
  return newValue;
}

export function setColumnSelectData(
  _widgetForm: FormDataJson,
  _data: Array<{ id?: string | number; key?: string | number; name?: string; title?: string; photo?: string }>,
  prop: string
): void {
  const columnJson = getFormColumnList(_widgetForm);

  columnJson.forEach(column => {
    if (column.prop === prop) {
      const value: Array<{
        id?: string | number;
        name?: string;
        title?: string;
        photo?: string;
        key?: string | number;
      }> = [];
      if (column.type === 'userSelector') {
        _data.forEach(d => {
          value.push({ id: d.id, name: d.name, photo: d.photo });
        });
      }
      if (column.type === 'deptSelector') {
        _data.forEach(d => {
          value.push({ id: d.key, name: d.title });
        });
      }
      column.selectData = value;
    }
  });
}

/**
 * FormCreate 表单设计器 Widget 工具函数
 * 移植自 index.js (Vue 2)
 */
import { getFormColumnList } from '../common/formCommon';

/**
 * 隐藏部分标签
 */
export function getColumnLabel(_column: Record<string, any>): string {
  let label = _column.label;
  // 20261019-安全整改：ckeditor 已换成 richTextEditor（tiptap），两者都隐藏标签。
  if (['elDivider', 'tyeditor', 'ckeditor', 'richTextEditor'].includes(_column.type)) {
    label = '';
  }
  return label;
}

/**
 * 隐藏部分标签宽度
 */
export function getColumnLabelWidth(_column: Record<string, any>, labelWidth?: number): string {
  let width = `${labelWidth || 100}px`;
  if (['elDivider', 'tyeditor', 'ckeditor', 'richTextEditor'].includes(_column.type)) {
    width = '0px';
  }
  return width;
}

/**
 * 缓存组件
 */
export function setFcFormColumn(_data: Record<string, any>, _prop: string): void {
  localStorage.setItem('fc-form-field-arr', '[]');
  localStorage.setItem('fc-form-column-arr', '[]');
  localStorage.setItem('fc-form-column-json', '{}');

  const fieldArr: Array<{ key: string; value: string }> = [];
  const columnArr: Array<{ key: string; value: string }> = [];
  const columnJson: Record<string, string> = {};

  const setColumn = (columnList: Array<Record<string, any>>, value: string) => {
    columnList.forEach(c => {
      if (_prop !== c.prop) {
        const columnObj = {
          key: c.prop,
          value: value + (c.label || c.title)
        };
        fieldArr.push(columnObj);
        if (!['calculate', 'dynamic', 'title', 'font', 'elDivider'].includes(c.type)) {
          columnArr.push(columnObj);
          columnJson[columnObj.key] = columnObj.value;
        }
      }
    });
  };

  const setGroup = (groupList: Array<Record<string, any>>, value: string) => {
    groupList.forEach(g => {
      const colunmList = g.column || [];
      const cRes = colunmList.some((c: Record<string, any>) => c.prop === _prop);
      const groupObj = {
        key: g.prop,
        value: value + (g.label || g.title)
      };
      if (_prop !== g.prop && !cRes) {
        fieldArr.push(groupObj);
      }
      setColumn(colunmList, `${groupObj.value}__`);
    });
  };

  if (_data.formType === 'table') {
    const dataColumnArr = getFormColumnList(_data);
    setColumn(dataColumnArr, '');
  } else if (_data.formType === 'tabs' && _data.column && _data.column.length > 0) {
    _data.column.forEach((t: Record<string, any>) => {
      const tabValue = t.label || t.title;
      if (t.option?.column?.length) {
        setColumn(t.option.column, `${tabValue}__`);
      }
      if (t.option?.group?.length > 0) {
        setGroup(t.option.group, `${tabValue}__`);
      }
    });
  } else {
    if (_data.column?.length > 0) {
      setColumn(_data.column, '');
    }
    if (_data.group?.length > 0) {
      setGroup(_data.group, '');
    }
  }

  localStorage.setItem('fc-form-field-arr', JSON.stringify(fieldArr));
  localStorage.setItem('fc-form-column-arr', JSON.stringify(columnArr));
  localStorage.setItem('fc-form-column-json', JSON.stringify(columnJson));
}

/**
 * 重置控件数据
 */
export function resetControlData(
  condition: Array<any>,
  _that: any
): { condition: Array<any>; controlElement: Array<any> } {
  const fcFormFieldArr = localStorage.getItem('fc-form-field-arr');
  let controlElement: Array<any> = [];

  if (fcFormFieldArr !== null) {
    controlElement = JSON.parse(fcFormFieldArr);
  }

  for (const j in condition) {
    for (let i = 0; i < condition[j].controlFields.length; i++) {
      const e = _that.findObject(controlElement, condition[j].controlFields[i].key, 'key');
      if (e && e.value) {
        condition[j].controlFields[i].value = e.value;
      } else {
        condition[j].controlFields.splice(i, 1);
        i--;
      }
    }
  }

  return { condition, controlElement };
}

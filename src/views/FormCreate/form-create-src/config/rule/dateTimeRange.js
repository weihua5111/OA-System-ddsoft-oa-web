/**
 * 20261126-chenweihua：日期时间区间——开始时间 + 结束时间一起选择的范围组件。
 * 复用 Element Plus datePicker 的 datetimerange 形态（运行时组件已注册，无需新增 Vue 组件），
 * 与「日期区间」的区别：默认显式带 YYYY-MM-DD HH:mm:ss 格式和开始/结束占位文案，
 * 拖入即是完整的日期时间范围选择，属性面板沿用 datePicker.props 文案。
 */
import uniqueId from '@form-create/utils/lib/unique';
import { localeOptions, localeProps } from '../../utils';

const label = '日期时间区间';
const name = 'dateTimeRange';

export default {
  menu: 'main',
  icon: 'icon-date-range',
  label,
  name,
  input: true,
  event: ['change', 'blur', 'focus', 'calendarChange', 'panelChange', 'visibleChange'],
  rule({ t }) {
    return {
      type: 'datePicker',
      field: uniqueId(),
      title: t('com.dateTimeRange.name'),
      info: '',
      $required: false,
      props: {
        type: 'datetimerange',
        format: 'YYYY-MM-DD HH:mm:ss',
        startPlaceholder: '开始时间',
        endPlaceholder: '结束时间'
      }
    };
  },
  props(_, { t }) {
    return localeProps(t, 'datePicker.props', [
      { type: 'switch', field: 'readonly' },
      { type: 'switch', field: 'disabled' },
      {
        type: 'select',
        field: 'type',
        options: localeOptions(t, [
          { label: 'datetimerange', value: 'datetimerange' },
          { label: 'daterange', value: 'daterange' },
          { label: 'monthrange', value: 'monthrange' }
        ])
      },
      { type: 'switch', field: 'clearable', value: true },
      { type: 'switch', field: 'editable', value: true },
      { type: 'input', field: 'startPlaceholder' },
      { type: 'input', field: 'endPlaceholder' },
      { type: 'input', field: 'format' },
      {
        type: 'select',
        field: 'align',
        options: localeOptions(t, [
          { label: 'left', value: 'left' },
          { label: 'center', value: 'center' },
          { label: 'right', value: 'right' }
        ])
      },
      { type: 'input', field: 'rangeSeparator' },
      { type: 'switch', field: 'unlinkPanels' }
    ]);
  }
};

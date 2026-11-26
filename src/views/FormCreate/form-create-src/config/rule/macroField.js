/**
 * 20261126-chenweihua：宏控件——基础组件组的自动取值字段。
 * 右侧属性面板选择宏类型（当前日期时间 / 当前用户姓名 / 角色 / 部门 / 岗位 / 账号），
 * 渲染时由 components/MacroField.vue 按类型自动算值并写回表单数据，提交时随表单带走。
 * 写法对齐 signaturePad.js（menu:'main' 进基础组件组，input:true 参与表单取值，
 * mask:true 设计器画布里盖遮罩防误交互）。
 */
import uniqueId from '@form-create/utils/lib/unique';
import { localeProps } from '../../utils';

const label = '宏控件';
const name = 'macroField';

export default {
  menu: 'main',
  icon: 'icon-auto',
  label,
  name,
  input: true,
  mask: true,
  rule() {
    return {
      type: name,
      field: uniqueId(),
      title: label,
      info: '',
      $required: false,
      props: {
        // 默认宏类型：当前日期时间
        macroType: 'datetime',
        // 20261126-chenweihua：默认只读（系统自动填充）；关掉后宏值作默认值，用户可手改
        readonly: true
      }
    };
  },
  props(_, { t }) {
    return localeProps(t, `${name}.props`, [
      {
        type: 'select',
        field: 'macroType',
        value: 'datetime',
        options: [
          { label: '当前日期时间', value: 'datetime' },
          { label: '当前用户姓名', value: 'userName' },
          { label: '当前用户角色', value: 'userRole' },
          { label: '当前用户部门', value: 'userDept' },
          { label: '当前用户岗位', value: 'userPost' },
          { label: '当前用户账号', value: 'userAccount' }
        ]
      },
      // 20261126-chenweihua：是否只读。关闭后输入框放开，宏值仅作默认值，用户可改写/清空手写
      {
        type: 'switch',
        field: 'readonly',
        value: true
      }
    ]);
  }
};

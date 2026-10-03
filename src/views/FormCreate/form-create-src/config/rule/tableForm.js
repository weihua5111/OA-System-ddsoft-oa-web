import unique from '@form-create/utils/lib/unique';
import { getInjectArg, localeProps } from '../../utils';

const label = '表格表单';
const name = 'tableForm';

export default {
  menu: 'subform',
  icon: 'icon-table-form',
  label,
  name,
  mask: false,
  input: true,
  subForm: 'array',
  languageKey: ['add', 'operation', 'dataEmpty'],
  event: ['change', 'add', 'delete'],
  children: 'tableFormColumn',
  loadRule(rule) {
    if (!rule.props) rule.props = {};
    // 20261003-chenweihua-G2 行级子表物理化：发布态顶层 physical 回灌到配置面板，保证开关回显
    if (rule.physical !== undefined) {
      rule.props.physical = rule.physical;
      delete rule.physical;
    }
    const columns = rule.props.columns || [];
    rule.children = columns.map(column => {
      return {
        type: 'tableFormColumn',
        _fc_drag_tag: 'tableFormColumn',
        props: {
          label: column.label,
          align: column.align,
          required: column.required || false,
          hidden: column.hidden || false,
          width: column.style.width || '',
          color: column.style.color || ''
        },
        children: column.rule || []
      };
    });
    delete rule.props.columns;
  },
  parseRule(rule) {
    const children = rule.children || [];
    rule.props.columns = children.map(column => {
      return {
        label: column.props.label,
        required: column.props.required,
        hidden: column.hidden,
        align: column.props.align,
        style: {
          width: column.props.width,
          color: column.props.color
        },
        rule: column.children || []
      };
    });
    rule.children = [];
    // 20261003-chenweihua-G2 行级子表物理化：面板配置项提升到 rule 顶层，供后端解析启用
    if (rule.props.physical !== undefined) {
      rule.physical = rule.props.physical;
      delete rule.props.physical;
    }
  },
  rule({ t }) {
    return {
      type: name,
      field: unique(),
      title: t('com.tableForm.name'),
      info: '',
      props: {},
      children: [],
      // 20261003-chenweihua-G2 行级子表物理化：默认不启用（后端按顶层 physical 解析）
      physical: false
    };
  },
  props(_, { t }) {
    return localeProps(t, `${name}.props`, [
      {
        type: 'switch',
        field: 'disabled'
      },
      {
        type: 'switch',
        field: 'addable',
        value: true
      },
      {
        type: 'switch',
        field: 'deletable',
        value: true
      },
      {
        type: 'switch',
        field: 'showIndex',
        value: true
      },
      // 20261003-chenweihua-G2 行级子表物理化：勾选后子表单数据独立落物理子表（fe_frm_<key>_<field>_v<n>）
      {
        type: 'switch',
        field: 'physical',
        value: false
      },
      {
        type: 'FnInput',
        field: 'beforeRemove',
        warning: t('com.tableForm.info'),
        props: {
          body: true,
          button: true,
          fnx: true,
          args: [getInjectArg(t)],
          name: 'beforeRemove'
        }
      },
      {
        type: 'switch',
        field: 'filterEmptyColumn',
        value: true
      },
      {
        type: 'inputNumber',
        field: 'min',
        props: { min: 0 }
      },
      {
        type: 'inputNumber',
        field: 'max',
        props: { min: 0 }
      }
    ]);
  }
};

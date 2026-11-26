export default function validate({ t }) {
  return [
    {
      type: 'Required',
      field: '$required',
      title: t('validate.required')
    },
    // 20261126-chenweihua：「是否只读」进验证配置。全局面板项，仅拖拽规则声明
    // validateReadonly:true 的组件显示（FcDesigner 按组件显隐）；字段经 formCreateProps>
    // 前缀由 handleChange 写回 rule.props.readonly，与属性配置写 props 同一通道
    {
      type: 'switch',
      field: 'formCreateProps>readonly',
      title: t('validate.readonly'),
      value: false
    },
    {
      type: 'validate',
      field: 'validate',
      title: t('validate.rule'),
      value: []
    }
  ];
}

// 20260629-陈伟华-TinyMCE 富文本编辑器 drag rule 定义
//
// 注册链：config/index.js 导入 → addComponent(ruleList) → dragRuleList['tyeditor']
// 左侧显示位置："基础组件" 分组
// 画布渲染：FcTyeditor.vue（在 component/index.ts 已注册）
//
// FcTyeditor.vue 通过 props 接收以下字段：
//   - value: HTML 字符串
//   - placeholder: 占位符
//   - readonly: 是否只读
//   - disabled: 是否禁用
//   - enableVersion: 是否启用版本管理（showVersion 字段）
//   - formId / fieldProp / content: 版本管理用
//   - heightMode / height: 高度模式
import uniqueId from '@form-create/utils/lib/unique';

const label = 'ty编辑器';
const name = 'tyeditor';

export default {
    menu: 'main',
    icon: 'icon-tinymce',
    label,
    name,
    input: true,
    event: ['change'],
    validate: ['string'],
    rule({ t }) {
        return {
            type: name,
            field: uniqueId(),
            title: label,
            info: '',
            $required: false,
            props: {
                placeholder: '请输入内容...',
                heightMode: 'auto',
                height: 500,
                readonly: false,
                disabled: false,
                showVersion: true,
                // 以下字段由 WidgetFormItem.vue 动态注入到组件 props，无需在这里设
                // formId / fieldProp / content / enableVersion
            },
        };
    },
    props(_, { t }) {
        // 右侧属性面板配置项由 config/tyeditor.vue 渲染（WidgetConfig 按 type 查找）
        // 这里返回空数组避免与自定义 config 冲突
        return [];
    },
};
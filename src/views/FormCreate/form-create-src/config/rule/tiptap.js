// 20260629-陈伟华-Tiptap 富文本编辑器 drag rule 定义
//
// 注册链：config/index.js 导入 → addComponent(ruleList) → dragRuleList['tiptap']
// 左侧显示位置："辅助组件" 分组
// 画布渲染：FcTiptap.vue（在 component/index.ts 已注册，但实际引用了不存在的 ElementTiptapWrapper — 已知 BUG）
import uniqueId from '@form-create/utils/lib/unique';

const label = 'Tiptap编辑器';
const name = 'tiptap';

export default {
    menu: 'aide',
    icon: 'icon-tiptap',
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
                height: 400,
                readonly: false,
                disabled: false,
                maxLength: 0,
                toolbar: [],
                uploadUrl: '/api/upload/image',
            },
        };
    },
    props(_, { t }) {
        return [];
    },
};
import uniqueId from '@form-create/utils/lib/unique';
import {localeProps} from '../../utils';

/**
 * 20260629-陈伟华-Umo Editor drag rule 定义
 * 注册链：config/index.js 导入 → addComponent(ruleList) → dragRuleList['umoEditor']
 * 左侧显示位置：默认按 ruleList 顺序排在 umoEditor 所在分组
 * 画布渲染：FcUmoEditor.vue（在 component/index.ts 已注册）
 */
const label = '专业编辑器';
const name = 'umoEditor';

export default {
    // 20260629-陈伟华-菜单分组：main=基础，aide=辅助，layout=布局
    menu: 'aide',
    icon: 'icon-editor',
    label,
    name,
    input: true,
    event: ['change'],
    validate: ['string'],
    rule({t}) {
        return {
            type: name,
            field: uniqueId(),
            title: t('com.umoEditor.name') || '专业编辑器',
            info: '',
            $required: false,
            // 20260629-陈伟华-默认值：FcUmoEditor.vue 通过 props.options 接收 options，
            // 这里给个空对象即可，具体配置在右侧属性面板（umo.vue）里编辑。
            props: {
                options: '{}'
            },
        };
    },
    props(_, {t}) {
        return localeProps(t, name + '.props', [{
            type: 'switch',
            field: 'disabled'
        }]);
    }
};

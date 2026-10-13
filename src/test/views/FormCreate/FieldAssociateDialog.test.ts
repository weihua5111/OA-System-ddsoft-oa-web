/**
 * 20261013-chenweihua: 同名字段关联对话框 —— RK5「默认不关联」测试
 *
 * 🔴🔴 本文件最核心的断言是 ①：
 *   **默认必须选中「新建独立字段」**，绝不能默认关联。
 *
 *   为什么这是硬性要求：用户删了「备注」(Fabc) 又新建「备注」(Fxyz)，
 *   两个字段的语义可能完全不同（旧的=客户意见，新的=内部处理意见）。
 *   自动关联会把两批语义不同的数据混进同一列，且**没有任何提示**，
 *   用户要到查数据时才发现串了，那时已无法区分哪些值来自哪一批。
 *
 *   所以「默认」这个状态本身就是产品决策，必须被测试钉死 ——
 *   将来任何人手滑把初始值改成 'associate'，这里立刻红。
 *
 * @author chenweihua
 * @date 2026-10-13
 */
import { h, inject, provide, ref } from 'vue';
import type { Ref } from 'vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import FieldAssociateDialog from '@/views/FormCreate/component/FieldAssociateDialog.vue';
import type { RetiredField } from '@/types/api/formdata';

/**
 * 🔴 必须 `vi.mock('naive-ui')` 而不是 `global.stubs`
 *
 *   原因：组件里是从 'naive-ui' **显式 import** 的（naive-ui 没有自动注册），
 *   组件引用已经绑定了真实构造器，`global.stubs` 按组件名匹配不到
 *   已被 import 绑定的引用 —— 表现是「不报错，但 stub 完全没生效」，
 *   真NModal 会把内容 teleport 到 body，w.text() 拿到空串。
 *
 *   本项目既有先例：src/test/components/FormFieldAttriLink.test.vue.ts。
 */
vi.mock('naive-ui', () => ({
  NModal: {
    name: 'NModal',
    props: ['show', 'preset', 'style', 'maskClosable', 'closable'],
    template: '<div class="n-modal"><slot name="header" /><slot /><slot name="footer" /></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div class="n-spin"><slot /></div>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder', 'size', 'clearable'],
    emits: ['update:value'],
    template:
      '<input class="n-input" :value="value" :placeholder="placeholder" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size', 'bordered'],
    template: '<span class="n-tag" :class="\'n-tag--\' + type"><slot /></span>'
  },
  NAlert: {
    name: 'NAlert',
    props: ['type', 'bordered'],
    template: '<div class="n-alert" :class="\'n-alert--\' + type"><slot /></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description', 'size'],
    template: '<div class="n-empty">{{ description }}</div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'disabled', 'loading'],
    emits: ['click'],
    // 🔴 disabled 走 :disabled 而不是直接丢掉按钮：
    //    否则「提交中禁用」这类断言会永远通过（按钮压根不存在）
    template: '<button class="n-btn" :disabled="disabled" @click="$emit(\'click\')"><slot /></button>'
  },
  NRadioGroup: {
    name: 'NRadioGroup',
    props: ['value', 'name'],
    emits: ['update:value'],
    setup(props: any, { slots, emit }: any) {
      // 🔴 provide/inject 而不是纯模板：组件里用的是 v-model:value，
      //   真实 NRadioGroup 靠它把选中值回传给 group。
      //   纯模板 stub 收不到 update 事件 ⇒ 「关联到历史字段」那一项点了没反应，
      //   而「未选候选时确定应禁用」这条恰恰要靠这条路径才走得到。
      //   用 writable ref 而非 computed：子 NRadio 要通过它回写。
      const groupValue = ref<unknown>(props.value);
      provide('nRadioGroupValue', groupValue);
      provide('nRadioGroupSelect', (val: unknown) => {
        groupValue.value = val;
        emit('update:value', val);
      });
      return () => h('div', { class: 'n-radio-group', 'data-group-value': props.value }, slots.default?.());
    }
  },
  NRadio: {
    name: 'NRadio',
    props: ['value', 'checked'],
    emits: ['change', 'update:value'],
    setup(props: any, { slots, emit }: any) {
      const groupValue = inject<Ref<unknown>>('nRadioGroupValue', ref(undefined));
      const groupSelect = inject<(val: unknown) => void>('nRadioGroupSelect', () => undefined);
      // 在 group 内 ⇒ 选中时同时把值回传给 group（等价真实 NRadio 的行为）
      const onSelect = () => {
        emit('change');
        emit('update:value', props.value);
        groupSelect(props.value);
      };
      return () =>
        h(
          'label',
          {
            class: ['n-radio', { 'is-checked': props.checked === true || groupValue?.value === props.value }],
            'data-value': props.value,
            onClick: onSelect
          },
          [h('input', { type: 'radio', checked: props.checked === true, readonly: true }), slots.default?.()]
        );
    }
  }
}));

/** 候选列表：数字已是 API 层归一后的 number */
function makeCandidate(over: Partial<RetiredField> = {}): RetiredField {
  return {
    formKey: 'fd_6',
    formVersion: 1,
    fieldName: 'Fabc',
    title: '备注',
    dbColumn: 'f_Fabc',
    dbType: 'VARCHAR(255)',
    lifecycle: 'RETIRED',
    recordCount: 128,
    createTime: '2026-09-01T10:22:31',
    ...over
  };
}

function render(candidates: RetiredField[], submitting = false) {
  return mount(FieldAssociateDialog, {
    props: { newField: 'Fnew', newTitle: '备注', candidates, submitting }
  });
}

/** 找到底部「确定」按钮（NButton 里的最后一个） */
function confirmBtn(w: ReturnType<typeof render>) {
  const btns = w.findAll('.n-btn');
  return btns[btns.length - 1];
}

/** 找到「取消」按钮（第一个） */
function cancelBtn(w: ReturnType<typeof render>) {
  return w.findAll('.n-btn')[0];
}

/**
 * 找到弹窗里第一行候选的单选按钮
 *
 * ⚠️ 不能用 `.n-radio[data-value="associate"]` 来找：那个 data-value
 * 是**底部选项组**里「关联到历史字段」那一项，候选行的单选没有 value 属性。
 * 按候选行的样式类定位才不会搞混。
 */
function firstCandidateRadio(w: ReturnType<typeof render>) {
  return w.findAll('.field-associate-dialog__candidate .n-radio')[0];
}

/** 找到底部选项组里「关联到历史字段」那一项 */
function associateChoiceRadio(w: ReturnType<typeof render>) {
  return w.findAll('.field-associate-dialog__choices .n-radio')[0];
}

describe('FieldAssociateDialog —— RK5 默认不关联', () => {
  it('① 🔴 默认选中「新建独立字段」，绝不默认关联', () => {
    const w = render([makeCandidate()]);
    // 🔴 这是整个 FE5.5 最关键的一条断言
    expect(w.find('.n-radio-group').attributes('data-group-value')).toBe('standalone');
  });

  it('①b 只有一个候选时也必须默认不关联', () => {
    // 候选只有一个、看起来「关联很明显」，但语义风险不变 —— 仍必须用户显式确认
    const w = render([makeCandidate({ recordCount: 128 })]);
    expect(w.find('.n-radio-group').attributes('data-group-value')).toBe('standalone');
  });

  it('①c 直接点「确定」发出 associate=false 且不带 oldField', async () => {
    const w = render([makeCandidate()]);
    await confirmBtn(w).trigger('click');

    const events = w.emitted('confirm');
    expect(events).toBeTruthy();
    // 🔴 oldField 必须缺席而不是空串：调用方靠它判断「不要调关联接口」。
    //    传空串的话后端会落一条指向空字段的脏映射。
    expect(events![0][0]).toEqual({ associate: false });
  });
});

describe('FieldAssociateDialog —— 候选信息展示（验收项②）', () => {
  it('② 候选列表展示 标题 / 字段名 / 版本 / 类型 / 数据量 / 退役时间', () => {
    const w = render([makeCandidate()]);
    const text = w.text();
    expect(text).toContain('备注');
    expect(text).toContain('Fabc');
    expect(text).toContain('v1');
    expect(text).toContain('VARCHAR(255)');
    expect(text).toContain('已有 128 条数据');
    // createTime 是 ISO 8601（T 分隔），必须被格式化成可读日期
    expect(text).toContain('2026-09-01');
    expect(text).not.toContain('Invalid Date');
  });

  it('②b 头部明确说明是新字段与历史字段同名', () => {
    const w = render([makeCandidate()]);
    const text = w.text();
    expect(text).toContain('检测到同名历史字段');
    expect(text).toContain('Fnew');
  });

  it('②c recordCount 为 null 时显示「未统计」而不是「已有 0 条」', () => {
    // 🔴 0 与 null 语义不同：0=确实没数据，null=没统计到。
    // 显示「已有 0 条」会让用户以为关联毫无风险。
    const w = render([makeCandidate({ recordCount: null })]);
    const text = w.text();
    expect(text).toContain('数据量未统计');
    expect(text).not.toContain('已有 0 条数据');
  });

  it('②d 无候选时显示空态而不是空白', () => {
    const w = render([]);
    expect(w.text()).toContain('没有匹配的历史退役字段');
  });
});

describe('FieldAssociateDialog —— 选项说明文字（验收项③）', () => {
  it('③ 两个选项都必须有说明文字', () => {
    const w = render([makeCandidate()]);
    const text = w.text();
    expect(text).toContain('关联到历史字段');
    expect(text).toContain('历史数据立即可见');
    expect(text).toContain('新建独立字段');
    expect(text).toContain('视为全新字段，历史数据不显示');
  });

  it('③b 独立字段选项标注「默认」二字，明确告诉用户当前状态', () => {
    const w = render([makeCandidate()]);
    expect(w.text()).toContain('新建独立字段（默认）');
  });
});

describe('FieldAssociateDialog —— 关联路径', () => {
  it('④ 默认（独立字段）下「确定」是可点的 —— 默认选择本身是合法决定', () => {
    const w = render([makeCandidate()]);
    expect(confirmBtn(w).attributes('disabled')).toBeUndefined();
  });

  it('④b 切到「关联到历史字段」但未选具体字段时，「确定」必须禁用', async () => {
    // 🔴 这条路是真实可达的：用户点底部选项组切到关联模式，
    //    但还没在候选列表里挑字段。此时若放行，handleConfirm 会拿到
    //    associate=true + oldField=undefined 的残缺载荷。
    const w = render([makeCandidate()]);
    await associateChoiceRadio(w).trigger('click');

    expect(w.find('.n-radio-group').attributes('data-group-value')).toBe('associate');
    expect(confirmBtn(w).attributes('disabled')).toBeDefined();
    // 禁用状态下点它也不该发出任何载荷
    await confirmBtn(w).trigger('click');
    expect(w.emitted('confirm')).toBeFalsy();
  });

  it('④c 未选字段时提示「请先选择一个要关联的历史字段」', async () => {
    const w = render([makeCandidate()]);
    await associateChoiceRadio(w).trigger('click');
    expect(w.text()).toContain('请先选择一个要关联的历史字段');
  });

  it('⑤ 点某个候选后再点「确定」，发出 associate=true + oldField/oldVersion', async () => {
    const w = render([makeCandidate()]);
    await firstCandidateRadio(w).trigger('click');
    await confirmBtn(w).trigger('click');

    const events = w.emitted('confirm');
    expect(events![0][0]).toEqual({ associate: true, oldField: 'Fabc', oldVersion: 1 });
  });

  it('⑤b 关联模式下给出确认提示（含将读写的物理列名）', async () => {
    const w = render([makeCandidate()]);
    await firstCandidateRadio(w).trigger('click');

    const text = w.text();
    expect(text).toContain('f_Fabc');
    expect(text).toContain('历史数据');
  });

  it('⑤c 切换 newField 会重置选择，不残留上一次的关联目标', async () => {
    const w = render([makeCandidate()]);
    await firstCandidateRadio(w).trigger('click');
    expect(w.find('.n-radio-group').attributes('data-group-value')).toBe('associate');

    // 换了新字段 ⇒ 回到默认的「不关联」
    await w.setProps({ newField: 'Fother' });
    expect(w.find('.n-radio-group').attributes('data-group-value')).toBe('standalone');
    await confirmBtn(w).trigger('click');
    expect(w.emitted('confirm')![0][0]).toEqual({ associate: false });
  });

  it('⑥ 点「取消」只发 cancel，绝不发 confirm', async () => {
    const w = render([makeCandidate()]);
    await cancelBtn(w).trigger('click');

    expect(w.emitted('cancel')).toBeTruthy();
    expect(w.emitted('confirm')).toBeFalsy();
  });

  it('⑦ 提交中禁用两个按钮，防重复点击', () => {
    const w = render([makeCandidate()], true);
    w.findAll('.n-btn').forEach(btn => {
      expect(btn.attributes('disabled')).toBeDefined();
    });
  });
});

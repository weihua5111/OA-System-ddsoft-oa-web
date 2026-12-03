<script>
/**
 * 20261126-chenweihua：宏控件运行时组件（设计器画布预览与流程表单渲染共用）。
 * 按 props.macroType 自动取值：当前日期时间取挂载时刻，用户信息取登录态 authStore；
 * 值经 update:modelValue 写回 form-create 表单数据，提交时随表单一起保存。
 * 20261126-chenweihua：支持「是否只读」属性（默认只读）。只读=系统自动填充不可手改；
 * 非只读=宏值仍作为默认值自动填入，但输入框放开，用户可以改写或清空后手写。
 */
import { computed, watch } from 'vue';
import { useAuthStore } from '@/store/modules/auth';

export default {
  name: 'MacroField',
  props: {
    modelValue: { default: '' },
    // 宏类型：datetime / userName / userRole / userDept / userPost / userAccount
    macroType: { type: String, default: 'datetime' },
    // 是否只读：true=仅系统填值；false=宏值作默认值，用户可手改
    readonly: { type: Boolean, default: true },
    formCreateInject: { type: Object, default: () => ({}) }
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const authStore = useAuthStore();

    const pad = n => String(n).padStart(2, '0');
    // 当前日期时间：YYYY-MM-DD HH:mm:ss，取组件求值时刻（即表单打开/填写时刻）
    const nowText = () => {
      const d = new Date();
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    };

    const displayValue = computed(() => {
      const user = authStore.userInfo?.user || {};
      switch (props.macroType) {
        case 'datetime':
          return nowText();
        case 'userName':
          return user.nickName || '';
        case 'userRole':
          // user.roles 是角色对象数组（roleName 为显示名）；兜底用 userInfo.roles 角色键
          return (
            (user.roles || []).map(r => r.roleName).filter(Boolean).join('、') ||
            (authStore.userInfo?.roles || []).join('、')
          );
        case 'userDept':
          return user.deptName || '';
        case 'userPost':
          // 岗位名优先 postName（通讯录口径），登录态未带时退回主岗位公司部门名
          return user.postName || user.mainPostDeptName || '';
        case 'userAccount':
          return user.userName || '';
        default:
          return '';
      }
    });

    // 20261126-chenweihua：非只读模式下记录用户是否手动编辑过——编辑过就不再自动覆盖，
    // 宏值只在「只读」或「用户尚未动过」时写回（挂载填默认值、切宏类型、登录态就绪均适用）
    let userEdited = false;
    const onInput = v => {
      if (props.readonly) return;
      userEdited = true;
      emit('update:modelValue', v);
    };

    // 宏值写回表单数据：挂载即填一次；宏类型切换或登录态就绪（userInfo 异步到达）时重算回填。
    // 只读开关切回 true 时强制恢复系统值；非只读且用户已手改则保留用户输入
    watch(
      [displayValue, () => props.readonly],
      ([v, ro]) => {
        if (ro || !userEdited) emit('update:modelValue', v);
      },
      { immediate: true }
    );

    // 展示值：只读看宏值；非只读看表单数据（已被宏值填过默认值，用户可继续改写）
    // 20261203-chenweihua：显示兜底——历史实例/外部写入可能把宏字段值存成对象
    // （如 {deptName}/{id,name} 或数组），直接绑给 el-input 会显示 [object Object]；
    // 按常见键提取可读文本，数组 join、其余对象 JSON 化，字符串原样不受影响。
    // 20261203-chenweihua-修复：jsonb 包装（{null,type,value}）解出真实值后再剥字符串首尾双引号，
    // 之前 pick 命中包装对象的 value 键，显示成了 '"2026-12-03 00:12:50"' 这类带引号文本。
    const stripQuotes = s => (typeof s === 'string' ? s.replace(/^"+|"+$/g, '') : s);
    const readableOf = v => {
      if (v == null || typeof v === 'string') return stripQuotes(v);
      if (Array.isArray(v)) return v.map(readableOf).filter(Boolean).join('、');
      if (typeof v === 'object') {
        // PG jsonb 包装形态 {null, type:'jsonb', value:'<json文本>'}：解析 value 得真实值
        if ('type' in v && 'value' in v && 'null' in v) {
          let real = v.value;
          if (typeof real === 'string') {
            try {
              real = JSON.parse(real);
            } catch {
              // 不是合法 JSON 文本就保持原文，交给 stripQuotes 兜底
            }
          }
          return readableOf(real);
        }
        const pick = v.deptName ?? v.nickName ?? v.postName ?? v.roleName ?? v.name ?? v.label;
        if (typeof pick === 'string' && pick) return stripQuotes(pick);
        try {
          return JSON.stringify(v);
        } catch {
          return '';
        }
      }
      return stripQuotes(v);
    };
    const inputValue = computed(() => (props.readonly ? displayValue.value : readableOf(props.modelValue)));

    return { inputValue, onInput };
  }
};
</script>

<template>
  <el-input :model-value="inputValue" :disabled="readonly" @update:model-value="onInput" />
</template>

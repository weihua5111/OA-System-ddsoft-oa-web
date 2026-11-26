<script>
/**
 * 20261126-chenweihua：宏控件运行时组件（设计器画布预览与流程表单渲染共用）。
 * 按 props.macroType 自动取值：当前日期时间取挂载时刻，用户信息取登录态 authStore；
 * 值经 update:modelValue 写回 form-create 表单数据，提交时随表单一起保存。
 * 展示为只读输入框，用户不可手改（宏的语义就是系统自动填充）。
 */
import { computed, watch } from 'vue';
import { useAuthStore } from '@/store/modules/auth';

export default {
  name: 'MacroField',
  props: {
    modelValue: { default: '' },
    // 宏类型：datetime / userName / userRole / userDept / userPost / userAccount
    macroType: { type: String, default: 'datetime' },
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

    // 宏值写回表单数据：挂载即填一次；宏类型切换或登录态就绪（userInfo 异步到达）时重算回填
    watch(displayValue, v => emit('update:modelValue', v), { immediate: true });

    return { displayValue };
  }
};
</script>

<template>
  <el-input :model-value="displayValue" disabled />
</template>

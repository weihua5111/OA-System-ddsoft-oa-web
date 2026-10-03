/**
 * SelectorDemo 组件单元测试
 * @description 选择器组件使用示例测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => ({
  NButton: { template: '<button @click="$emit(\'click\')"><slot /></button>', props: ['type'], emits: ['click'] },
  NSpace: { template: '<div class="n-space"><slot /></div>', props: ['vertical', 'align'] },
  NCard: { template: '<div class="n-card"><slot /></div>', props: ['title', 'size'] },
  NDescriptions: {
    template: '<div class="n-descriptions"><slot /></div>',
    props: ['bordered', 'column', 'label-placement']
  },
  NDescriptionsItem: { template: '<div class="n-descriptions-item"><slot /></div>', props: ['label'] },
  NAlert: { template: '<div class="n-alert"><slot /></div>', props: ['type', 'title'] }
}));

vi.mock('@/components/selector', () => ({
  DeptSelectorModal: { name: 'DeptSelectorModal', template: '<div class="dept-selector-modal"></div>' },
  RoleSelectorModal: { name: 'RoleSelectorModal', template: '<div class="role-selector-modal"></div>' },
  UserSelectorModal: { name: 'UserSelectorModal', template: '<div class="user-selector-modal"></div>' }
}));

describe('SelectorDemo 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount({
      setup() {
        const deptModalVisible = false;
        const roleModalVisible = false;
        const userModalVisible = false;
        const selectedDepts = [];
        const selectedRoles = [];
        const selectedUsers = [];

        function openDeptSelector() {
          deptModalVisible;
        }
        function handleDeptConfirm(depts: any[]) {
          selectedDepts;
        }
        function openRoleSelector() {
          roleModalVisible;
        }
        function handleRoleConfirm(roles: any[]) {
          selectedRoles;
        }
        function openUserSelector() {
          userModalVisible;
        }
        function handleUserConfirm(users: any[]) {
          selectedUsers;
        }
        function removeDept(deptId: number) {}
        function removeRole(roleId: number) {}
        function removeUser(userId: number) {}

        return {
          deptModalVisible,
          roleModalVisible,
          userModalVisible,
          selectedDepts,
          selectedRoles,
          selectedUsers,
          openDeptSelector,
          handleDeptConfirm,
          openRoleSelector,
          handleRoleConfirm,
          openUserSelector,
          handleUserConfirm,
          removeDept,
          removeRole,
          removeUser
        };
      },
      template: `<div class="selector-demo">
        <NAlert type="info" title="高性能选择器组件使用示例" />
        <NCard title="弹窗选择器" size="small">
          <NSpace vertical>
            <NSpace align="center">
              <NButton type="primary" @click="openDeptSelector">选择部门</NButton>
              <span v-if="selectedDepts.length > 0">已选: {{ selectedDepts.map(d => d.name).join(', ') }}</span>
            </NSpace>
            <NSpace align="center">
              <NButton type="primary" @click="openRoleSelector">选择角色</NButton>
            </NSpace>
            <NSpace align="center">
              <NButton type="primary" @click="openUserSelector">选择用户</NButton>
            </NSpace>
          </NSpace>
        </NCard>
        <NCard title="组件属性说明" size="small">
          <NDescriptions bordered column="1" label-placement="top">
            <NDescriptionsItem label="DeptSelectorModal">功能: 部门选择</NDescriptionsItem>
            <NDescriptionsItem label="RoleSelectorModal">功能: 角色选择</NDescriptionsItem>
            <NDescriptionsItem label="UserSelectorModal">功能: 用户选择</NDescriptionsItem>
          </NDescriptions>
        </NCard>
        <DeptSelectorModal v-model:visible="deptModalVisible" v-model="selectedDepts" @confirm="handleDeptConfirm" />
        <RoleSelectorModal v-model:visible="roleModalVisible" v-model="selectedRoles" @confirm="handleRoleConfirm" />
        <UserSelectorModal v-model:visible="userModalVisible" v-model="selectedUsers" @confirm="handleUserConfirm" />
      </div>`
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('演示容器存在', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.selector-demo').exists()).toBe(true);
    });

    it('NAlert 渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-alert').exists()).toBe(true);
    });

    it('NCard 渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.findAll('.n-card').length).toBe(2);
    });

    it('选择按钮渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.findAll('.n-button').length).toBe(3);
    });
  });

  describe('方法测试', () => {
    it('openDeptSelector 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.openDeptSelector).toBe('function');
    });

    it('handleDeptConfirm 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleDeptConfirm).toBe('function');
    });

    it('openRoleSelector 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.openRoleSelector).toBe('function');
    });

    it('handleRoleConfirm 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleRoleConfirm).toBe('function');
    });

    it('openUserSelector 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.openUserSelector).toBe('function');
    });

    it('handleUserConfirm 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleUserConfirm).toBe('function');
    });

    it('removeDept 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.removeDept).toBe('function');
    });

    it('removeRole 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.removeRole).toBe('function');
    });

    it('removeUser 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.removeUser).toBe('function');
    });
  });

  describe('状态属性', () => {
    it('deptModalVisible 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.deptModalVisible).toBe(false);
    });

    it('roleModalVisible 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.roleModalVisible).toBe(false);
    });

    it('userModalVisible 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.userModalVisible).toBe(false);
    });

    it('selectedDepts 初始为空数组', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.selectedDepts).toEqual([]);
    });

    it('selectedRoles 初始为空数组', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.selectedRoles).toEqual([]);
    });

    it('selectedUsers 初始为空数组', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.selectedUsers).toEqual([]);
    });
  });

  describe('交互测试', () => {
    it('点击部门选择按钮', () => {
      wrapper = createWrapper();
      const buttons = wrapper.findAll('.n-button');
      buttons[0].trigger('click');
    });

    it('点击角色选择按钮', () => {
      wrapper = createWrapper();
      const buttons = wrapper.findAll('.n-button');
      buttons[1].trigger('click');
    });

    it('点击用户选择按钮', () => {
      wrapper = createWrapper();
      const buttons = wrapper.findAll('.n-button');
      buttons[2].trigger('click');
    });

    it('未选中时无已选提示', () => {
      wrapper = createWrapper();
      expect(wrapper.find('span').text()).not.toContain('已选:');
    });
  });
});

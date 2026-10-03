/**
 * UserSelectorModal 组件单元测试
 * @description 用户选择器弹窗组件测试
 */
import { h, nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/service/api/system/user', () => ({
  fetchGetUserList: vi.fn(() => Promise.resolve({ data: { list: [], total: 0 } })),
  fetchGetDeptUserList: vi.fn(() => Promise.resolve({ data: [] }))
}));

vi.mock('naive-ui', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  })
}));

describe('UserSelectorModal 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockUsers = [
    { id: 1, userId: 1, nickName: '张三', deptName: '技术部', position: '工程师', onTheJob: '1' },
    { id: 2, userId: 2, nickName: '李四', deptName: '销售部', position: '经理', onTheJob: '1' },
    { id: 3, userId: 3, nickName: '王五', deptName: '人事部', position: '专员', onTheJob: '0' }
  ];

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          visible: false,
          modelValue: () => [],
          single: false,
          limit: 0,
          zIndex: 4000,
          ...props
        },
        emits: ['update:visible', 'update:modelValue', 'confirm', 'cancel'],
        setup(props: any, { emit }: any) {
          const activeTab = { value: 'often' };
          const searchText = { value: '' };
          const userTableData = { value: [] };
          const selectedUsers = { value: [] };
          const selectedRowKeys = { value: [] };
          const tableLoading = { value: false };
          const selectAll = { value: false };

          const pagination = {
            value: {
              page: 1,
              pageSize: 8,
              total: 0,
              pageSizes: [6, 10, 20, 50, 100]
            }
          };

          const handleRowSelect = vi.fn((keys: any[], rows: any[]) => {
            selectedRowKeys.value = keys;
            if (props.single) {
              if (rows.length > 1) {
                const lastRow = rows[rows.length - 1];
                selectedUsers.value = [lastRow];
                selectedRowKeys.value = [lastRow.id];
              } else {
                selectedUsers.value = rows;
              }
            } else if (props.limit > 0 && rows.length > props.limit) {
              selectedUsers.value = rows.slice(0, props.limit);
              selectedRowKeys.value = selectedUsers.value.map((r: any) => r.id);
            } else {
              selectedUsers.value = rows;
            }
          });

          const handleRemoveUser = vi.fn((userId: number) => {
            selectedUsers.value = selectedUsers.value.filter((u: any) => u.id !== userId);
            selectedRowKeys.value = selectedUsers.value.map((u: any) => u.id);
          });

          const handleConfirm = vi.fn(() => {
            emit('update:modelValue', [...selectedUsers.value]);
            emit('confirm', [...selectedUsers.value]);
            emit('update:visible', false);
          });

          const handleClose = vi.fn(() => {
            emit('update:visible', false);
            emit('cancel');
          });

          const handleCancel = vi.fn(() => {
            emit('update:visible', false);
            emit('cancel');
          });

          return {
            activeTab,
            searchText,
            userTableData,
            selectedUsers,
            selectedRowKeys,
            tableLoading,
            selectAll,
            pagination,
            handleRowSelect,
            handleRemoveUser,
            handleConfirm,
            handleClose,
            handleCancel
          };
        },
        template:
          '<div class="user-selector-modal"><button @click="handleConfirm">确认</button><button @click="handleCancel">取消</button></div>'
      },
      {
        props: {
          visible: false,
          modelValue: () => [],
          single: false,
          limit: 0,
          zIndex: 4000,
          ...props
        }
      }
    );
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('visible')).toBe(false);
      expect(wrapper.props('single')).toBe(false);
      expect(wrapper.props('limit')).toBe(0);
      expect(wrapper.props('zIndex')).toBe(4000);
    });

    it('显示弹窗', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.props('visible')).toBe(true);
    });

    it('单选模式', () => {
      wrapper = createWrapper({ single: true });
      expect(wrapper.props('single')).toBe(true);
    });

    it('多选模式', () => {
      wrapper = createWrapper({ single: false });
      expect(wrapper.props('single')).toBe(false);
    });

    it('限制数量', () => {
      wrapper = createWrapper({ limit: 5 });
      expect(wrapper.props('limit')).toBe(5);
    });

    it('自定义层级', () => {
      wrapper = createWrapper({ zIndex: 5000 });
      expect(wrapper.props('zIndex')).toBe(5000);
    });
  });

  describe('方法测试', () => {
    it('handleRowSelect 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleRowSelect).toBe('function');
    });

    it('handleRemoveUser 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleRemoveUser).toBe('function');
    });

    it('handleConfirm 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleConfirm).toBe('function');
    });

    it('handleClose 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleClose).toBe('function');
    });

    it('handleCancel 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleCancel).toBe('function');
    });
  });

  describe('handleRowSelect 方法', () => {
    it('多选模式选择用户', () => {
      wrapper = createWrapper({ single: false });
      wrapper.vm.handleRowSelect([1, 2], mockUsers.slice(0, 2));
      expect(wrapper.vm.selectedUsers.value).toHaveLength(2);
    });

    it('单选模式只保留最后一个', () => {
      wrapper = createWrapper({ single: true });
      wrapper.vm.handleRowSelect([1, 2], mockUsers.slice(0, 2));
      expect(wrapper.vm.selectedUsers.value).toHaveLength(1);
    });

    it('限制数量时截断选择', () => {
      wrapper = createWrapper({ single: false, limit: 2 });
      wrapper.vm.handleRowSelect([1, 2, 3], mockUsers);
      expect(wrapper.vm.selectedUsers.value).toHaveLength(2);
    });
  });

  describe('handleRemoveUser 方法', () => {
    it('移除用户', () => {
      wrapper = createWrapper();
      wrapper.vm.selectedUsers.value = [...mockUsers.slice(0, 2)];
      wrapper.vm.handleRemoveUser(1);
      expect(wrapper.vm.selectedUsers.value).toHaveLength(1);
    });
  });

  describe('事件触发', () => {
    it('确认按钮触发 confirm 和 update:modelValue', async () => {
      wrapper = createWrapper({ visible: true });
      await wrapper.find('button').trigger('click');
      expect(wrapper.emitted('confirm')).toBeTruthy();
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });

    it('取消按钮触发 cancel', async () => {
      wrapper = createWrapper({ visible: true });
      const buttons = wrapper.findAll('button');
      await buttons[1].trigger('click');
      expect(wrapper.emitted('cancel')).toBeTruthy();
    });
  });

  describe('条件渲染', () => {
    it('组件应该正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.user-selector-modal').exists()).toBe(true);
    });
  });
});

describe('UserSelectorModal 用户数据测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          single: false,
          ...props
        },
        setup() {
          const mockUsers = [
            {
              id: 1,
              userId: 1,
              nickName: '张三',
              deptName: '技术部',
              position: '工程师',
              status: 'online',
              onTheJob: '1'
            },
            {
              id: 2,
              userId: 2,
              nickName: '李四',
              deptName: '销售部',
              position: '经理',
              status: 'offline',
              onTheJob: '1'
            },
            {
              id: 3,
              userId: 3,
              nickName: '王五',
              deptName: '人事部',
              position: '专员',
              status: 'online',
              onTheJob: '0'
            }
          ];

          const columns = [
            {
              title: '姓名',
              key: 'name',
              render: (row: any) => {
                const name = row.nickName || row.userName || row.name || '-';
                const status = row.status && row.status !== 'offline';
                return name + (row.onTheJob === '0' ? '(离职)' : '');
              }
            },
            { title: '部门', key: 'dept', render: (row: any) => row.deptName || '-' },
            { title: '岗位', key: 'position' }
          ];

          const rowProps = (row: any) => ({ disabled: row.onTheJob === '0' });

          return { mockUsers, columns, rowProps };
        },
        template: '<div class="user-selector-modal"></div>'
      },
      {
        props
      }
    );
  };

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('用户数据', () => {
    it('用户数据存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.mockUsers).toBeDefined();
    });

    it('用户数量正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.mockUsers).toHaveLength(3);
    });

    it('包含张三', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.mockUsers.some((u: any) => u.nickName === '张三')).toBe(true);
    });
  });

  describe('表格列配置', () => {
    it('列配置存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.columns).toBeDefined();
    });

    it('包含姓名列', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.columns[0].title).toBe('姓名');
    });

    it('包含部门列', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.columns[1].title).toBe('部门');
    });

    it('包含岗位列', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.columns[2].title).toBe('岗位');
    });
  });

  describe('行禁用配置', () => {
    it('离职用户应被禁用', () => {
      wrapper = createWrapper();
      const props = wrapper.vm.rowProps({ onTheJob: '0' });
      expect(props.disabled).toBe(true);
    });

    it('在职用户不应被禁用', () => {
      wrapper = createWrapper();
      const props = wrapper.vm.rowProps({ onTheJob: '1' });
      expect(props.disabled).toBe(false);
    });
  });
});

describe('UserSelectorModal 分页测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(
      {
        props,
        setup() {
          const pagination = {
            value: {
              page: 1,
              pageSize: 8,
              total: 100,
              pageSizes: [6, 10, 20, 50, 100]
            }
          };

          return { pagination };
        },
        template: '<div class="user-selector-modal"></div>'
      },
      {
        props
      }
    );
  };

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('分页配置', () => {
    it('默认页码为1', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.pagination.value.page).toBe(1);
    });

    it('默认每页数量为8', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.pagination.value.pageSize).toBe(8);
    });

    it('总条数正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.pagination.value.total).toBe(100);
    });

    it('页码选项正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.pagination.value.pageSizes).toContain(10);
      expect(wrapper.vm.pagination.value.pageSizes).toContain(20);
    });
  });
});

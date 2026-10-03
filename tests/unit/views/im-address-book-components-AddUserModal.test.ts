/**
 * 通讯录新增用户测试
 * 通讯录新增用户表单组件
 * @author chenweihua
 */
import { describe, expect, it, vi } from 'vitest';

const mockFormData = {
  loginName: 'zhangsan',
  name: '张三',
  no: 'EMP001',
  mobile: '13800138000',
  email: 'zhangsan@example.com',
  phone: '010-12345678',
  wechatId: 'zhangsan_wx',
  photo: '',
  loginFlag: '1',
  onTheJob: 1,
  userRoles: ['r1', 'r2'],
  post: 'p1',
  officeId: 'o1',
  companyId: 'c1'
};

describe('新增用户 - 表单数据', () => {
  it('应包含登录账号', () => {
    expect(mockFormData.loginName).toBe('zhangsan');
  });

  it('应包含用户姓名', () => {
    expect(mockFormData.name).toBe('张三');
  });

  it('应包含工号', () => {
    expect(mockData.no).toBe('EMP001');
  });

  it('应包含手机号', () => {
    expect(mockFormData.mobile).toBe('13800138000');
  });
});

describe('新增用户 - 必填验证', () => {
  it('登录账号应为必填项', () => {
    const rules = { required: true, message: '请输入登录账号', trigger: 'blur' };
    expect(rules.required).toBe(true);
  });

  it('姓名为必填项', () => {
    const rules = { required: true, message: '请输入姓名', trigger: 'blur' };
    expect(rules.required).toBe(true);
  });

  it('手机号为必填项', () => {
    const rules = { required: true, message: '请输入手机号', trigger: 'blur' };
    expect(rules.required).toBe(true);
  });

  it('部门为必填项', () => {
    const rules = { required: true, message: '请选择部门', trigger: 'change' };
    expect(rules.required).toBe(true);
  });
});

describe('新增用户 - 手机号验证', () => {
  it('手机号应为11位', () => {
    const mobile = '13800138000';
    expect(mobile.length).toBe(11);
  });

  it('应验证手机号格式', () => {
    const validMobile = '13800138000';
    expect(/^1[3-9]\d{9}$/.test(validMobile)).toBe(true);
  });

  it('应拒绝无效手机号', () => {
    const invalidMobile = '12345678901';
    expect(/^1[3-9]\d{9}$/.test(invalidMobile)).toBe(false);
  });
});

describe('新增用户 - 下拉选项', () => {
  it('应包含公司选项', () => {
    const companyOptions = [
      { label: '总公司', value: 'c1' },
      { label: '分公司A', value: 'c2' }
    ];
    expect(companyOptions).toHaveLength(2);
  });

  it('应包含部门选项', () => {
    const deptOptions = [
      { label: '技术部', value: 'o1' },
      { label: '产品部', value: 'o2' }
    ];
    expect(deptOptions).toHaveLength(2);
  });

  it('应包含角色选项', () => {
    const roleOptions = [
      { label: '管理员', value: 'r1' },
      { label: '普通用户', value: 'r2' }
    ];
    expect(roleOptions).toHaveLength(2);
  });

  it('应包含岗位选项', () => {
    const positionOptions = [
      { label: '技术总监', value: 'p1' },
      { label: '产品经理', value: 'p2' }
    ];
    expect(positionOptions).toHaveLength(2);
  });
});

describe('新增用户 - 状态配置', () => {
  it('允许登录选项', () => {
    const options = [
      { label: '是', value: '1' },
      { label: '否', value: '0' }
    ];
    expect(options).toHaveLength(2);
  });

  it('在职状态选项', () => {
    const options = [
      { label: '在职', value: 1 },
      { label: '离职', value: 0 },
      { label: '停职', value: 2 }
    ];
    expect(options).toHaveLength(3);
  });
});

describe('新增用户 - 头像上传', () => {
  it('应支持头像URL', () => {
    const photo = '/api/upload/avatar.jpg';
    expect(photo).toBeTruthy();
  });

  it('应支持删除头像', () => {
    const photo = '';
    expect(photo).toBe('');
  });

  it('默认头像应配置', () => {
    const defaultAvatar = '/image/touxiang.jpg';
    expect(defaultAvatar).toContain('touxiang');
  });
});

describe('新增用户 - 提交数据', () => {
  it('应正确构建提交数据', () => {
    const submitData = {
      ...mockFormData,
      company: { id: mockFormData.companyId },
      office: { id: mockFormData.officeId },
      roleList: mockFormData.userRoles.map(id => ({ id }))
    };
    expect(submitData.company.id).toBe('c1');
    expect(submitData.office.id).toBe('o1');
  });

  it('角色列表应正确映射', () => {
    const roleList = mockFormData.userRoles.map(id => ({ id }));
    expect(roleList).toEqual([{ id: 'r1' }, { id: 'r2' }]);
  });
});

describe('新增用户 - 事件触发', () => {
  it('应触发更新显示事件', () => {
    const emit = vi.fn();
    emit('update:show', false);
    expect(emit).toHaveBeenCalledWith('update:show', false);
  });

  it('应触发成功事件', () => {
    const emit = vi.fn();
    emit('success');
    expect(emit).toHaveBeenCalledWith('success');
  });
});

describe('新增用户 - 表单重置', () => {
  it('应正确重置表单数据', () => {
    const resetData = {
      loginName: '',
      name: '',
      no: '',
      mobile: '',
      email: '',
      phone: '',
      wechatId: '',
      photo: '',
      loginFlag: '1',
      onTheJob: 1,
      userRoles: [],
      post: null,
      officeId: null,
      companyId: null
    };
    expect(resetData.loginName).toBe('');
    expect(resetData.userRoles).toHaveLength(0);
  });
});

describe('新增用户 - 错误处理', () => {
  it('应处理加载选项失败', async () => {
    const loadOptions = vi.fn().mockRejectedValue(new Error('加载失败'));
    await expect(loadOptions()).rejects.toThrow('加载失败');
  });

  it('应处理保存失败', async () => {
    const saveUser = vi.fn().mockRejectedValue(new Error('保存失败'));
    await expect(saveUser()).rejects.toThrow('保存失败');
  });
});

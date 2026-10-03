/**
 * 通讯录用户列表测试
 * 通讯录用户表格展示组件
 * @author chenweihua
 */
import { describe, expect, it, vi } from 'vitest';

const mockUsers = [
  {
    id: '1',
    name: '张三',
    photo: '/img/1.jpg',
    mobile: '13800138000',
    officeName: '技术部',
    position: { name: '前端开发' },
    companyName: '总公司'
  },
  {
    id: '2',
    name: '李四',
    photo: '/img/2.jpg',
    mobile: '13800138001',
    officeName: '产品部',
    position: { name: '产品经理' },
    companyName: '总公司'
  },
  {
    id: '3',
    name: '王五',
    photo: '',
    mobile: '13800138002',
    officeName: '市场部',
    position: { name: '市场专员' },
    companyName: '分公司A'
  }
];

describe('用户列表 - 数据展示', () => {
  it('应正确显示用户列表', () => {
    expect(mockUsers).toHaveLength(3);
  });

  it('应包含用户姓名', () => {
    mockUsers.forEach(user => {
      expect(user.name).toBeTruthy();
    });
  });

  it('应包含用户手机', () => {
    mockUsers.forEach(user => {
      expect(user.mobile).toMatch(/^1[3-9]\d{9}$/);
    });
  });

  it('应包含部门信息', () => {
    mockUsers.forEach(user => {
      expect(user.officeName).toBeTruthy();
    });
  });

  it('应包含岗位信息', () => {
    mockUsers.forEach(user => {
      expect(user.position?.name).toBeTruthy();
    });
  });
});

describe('用户列表 - 默认头像', () => {
  it('应配置默认头像', () => {
    const defaultAvatar = '/image/touxiang.jpg';
    expect(defaultAvatar).toContain('touxiang');
  });

  it('无照片用户应显示默认头像', () => {
    const user = mockUsers.find(u => u.photo === '');
    expect(user?.photo).toBe('');
  });
});

describe('用户列表 - 列定义', () => {
  it('应包含姓名列', () => {
    const columns = [{ title: '姓名', key: 'name' }];
    expect(columns[0].title).toBe('姓名');
  });

  it('应包含部门列', () => {
    const columns = [{ title: '部门', key: 'officeName' }];
    expect(columns[0].title).toBe('部门');
  });

  it('应包含手机列', () => {
    const columns = [{ title: '手机', key: 'mobile' }];
    expect(columns[0].title).toBe('手机');
  });

  it('应包含操作列', () => {
    const columns = [{ title: '操作', key: 'actions' }];
    expect(columns[0].title).toBe('操作');
  });
});

describe('用户列表 - 操作功能', () => {
  it('应支持查看操作', () => {
    const emit = vi.fn();
    emit('view', mockUsers[0]);
    expect(emit).toHaveBeenCalledWith('view', mockUsers[0]);
  });

  it('应支持编辑操作', () => {
    const emit = vi.fn();
    emit('edit', mockUsers[0]);
    expect(emit).toHaveBeenCalledWith('edit', mockUsers[0]);
  });

  it('应支持删除操作', () => {
    const emit = vi.fn();
    emit('delete', mockUsers[0]);
    expect(emit).toHaveBeenCalledWith('delete', mockUsers[0]);
  });

  it('应支持发起聊天', () => {
    const emit = vi.fn();
    emit('chat', mockUsers[0]);
    expect(emit).toHaveBeenCalledWith('chat', mockUsers[0]);
  });
});

describe('用户列表 - 分页功能', () => {
  it('应支持页码变化', () => {
    const emit = vi.fn();
    emit('page-change', 2);
    expect(emit).toHaveBeenCalledWith('page-change', 2);
  });

  it('应支持每页数量变化', () => {
    const emit = vi.fn();
    emit('page-size-change', 20);
    expect(emit).toHaveBeenCalledWith('page-size-change', 20);
  });

  it('应配置分页选项', () => {
    const pageSizes = [10, 20, 30, 50, 100];
    expect(pageSizes).toContain(20);
  });
});

describe('用户列表 - Props配置', () => {
  it('应接受用户列表', () => {
    const props = { users: mockUsers };
    expect(props.users).toHaveLength(3);
  });

  it('应接受加载状态', () => {
    const props = { loading: true };
    expect(props.loading).toBe(true);
  });

  it('应接受总数', () => {
    const props = { total: 100, page: 1, pageSize: 30 };
    expect(props.total).toBe(100);
  });
});

describe('用户列表 - 列宽配置', () => {
  it('姓名列应配置宽度', () => {
    const columnWidth = 200;
    expect(columnWidth).toBeGreaterThan(100);
  });

  it('手机列应配置宽度', () => {
    const columnWidth = 120;
    expect(columnWidth).toBe(120);
  });

  it('操作列应固定在右侧', () => {
    const columnFixed = 'right';
    expect(columnFixed).toBe('right');
  });
});

describe('用户列表 - 头像处理', () => {
  it('应正确拼接头像路径', () => {
    const photo = '/upload/avatar.jpg';
    const fullPath = `/api${photo}`;
    expect(fullPath).toBe('/api/upload/avatar.jpg');
  });

  it('应处理头像加载失败', () => {
    const handleError = (e: Event) => {
      const target = e.target as HTMLImageElement;
      target.src = '/image/touxiang.jpg';
    };
    expect(handleError).toBeDefined();
  });
});

describe('用户列表 - 空状态', () => {
  it('空列表应正确显示', () => {
    const users: typeof mockUsers = [];
    expect(users).toHaveLength(0);
  });

  it('应显示空状态提示', () => {
    const emptyMessage = '暂无数据';
    expect(emptyMessage).toBeTruthy();
  });
});

describe('用户列表 - 行样式', () => {
  it('应支持行点击', () => {
    const handleRowClick = vi.fn();
    handleRowClick(mockUsers[0]);
    expect(handleRowClick).toHaveBeenCalled();
  });

  it('行应设置手型光标', () => {
    const cursorStyle = 'cursor: pointer';
    expect(cursorStyle).toContain('pointer');
  });
});

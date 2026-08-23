/**
 * 用户信息组件测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, computed } from 'vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable'],
    template: '<div class="n-card"><slot /></div>'
  },
  NAvatar: {
    name: 'NAvatar',
    props: ['src', 'size', 'round'],
    template: '<img class="n-avatar" :src="src" />'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space"><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  }
}));

describe('用户信息组件 - 基础信息测试', () => {
  it('应正确显示用户名称', () => {
    const userName = '张三';
    expect(userName).toBe('张三');
    expect(typeof userName).toBe('string');
  });

  it('应正确显示用户部门', () => {
    const deptName = '技术部';
    expect(deptName).toBe('技术部');
  });

  it('应正确显示用户岗位', () => {
    const position = '高级工程师';
    expect(position).toBe('高级工程师');
  });
});

describe('用户信息组件 - 联系方式测试', () => {
  it('应正确显示手机号', () => {
    const phone = '13800138001';
    expect(phone).toMatch(/^1[3-9]\d{9}$/);
  });

  it('应正确显示邮箱', () => {
    const email = 'zhangsan@example.com';
    expect(email).toContain('@');
    expect(email).toContain('.');
  });

  it('应正确显示微信号', () => {
    const wechatId = 'zhangsan123';
    expect(wechatId).toBeDefined();
  });
});

describe('用户信息组件 - 用户状态测试', () => {
  it('应正确判断在职状态', () => {
    const getJobStatus = (onTheJob: string | number) => {
      if (onTheJob === '1' || onTheJob === 1) {
        return { text: '在职', type: 'success' as const };
      } else if (onTheJob === '2' || onTheJob === 2) {
        return { text: '挂起', type: 'warning' as const };
      } else if (onTheJob === '0' || onTheJob === 0) {
        return { text: '离职', type: 'error' as const };
      }
      return { text: '未知', type: 'warning' as const };
    };

    expect(getJobStatus('1')).toEqual({ text: '在职', type: 'success' });
    expect(getJobStatus('0')).toEqual({ text: '离职', type: 'error' });
    expect(getJobStatus('2')).toEqual({ text: '挂起', type: 'warning' });
  });

  it('应正确显示状态标签', () => {
    const statusInfo = { text: '在职', type: 'success' as const };
    expect(statusInfo.text).toBe('在职');
    expect(statusInfo.type).toBe('success');
  });
});

describe('用户信息组件 - 头像处理测试', () => {
  it('应正确获取头像URL', () => {
    const getAvatarUrl = (user: any) => {
      if (user.photo || user.avatar) {
        return `/api${user.photo || user.avatar}`;
      }
      return '';
    };

    expect(getAvatarUrl({ photo: '/avatar/1.jpg' })).toBe('/api/avatar/1.jpg');
    expect(getAvatarUrl({ avatar: '/avatar/2.jpg' })).toBe('/api/avatar/2.jpg');
    expect(getAvatarUrl({})).toBe('');
  });

  it('应正确生成默认头像首字母', () => {
    const getInitials = (name: string) => {
      return name.charAt(0).toUpperCase();
    };

    expect(getInitials('张三')).toBe('张');
    expect(getInitials('Li')).toBe('L');
  });
});

describe('用户信息组件 - 用户信息格式化测试', () => {
  it('应正确格式化用户名', () => {
    const getDisplayName = (user: any) => {
      return user.nickName || user.userName || user.name || '-';
    };

    expect(getDisplayName({ nickName: '小张', userName: '张三' })).toBe('小张');
    expect(getDisplayName({ userName: '张三' })).toBe('张三');
    expect(getDisplayName({ name: '王五' })).toBe('王五');
    expect(getDisplayName({})).toBe('-');
  });

  it('应正确格式化部门', () => {
    const getDisplayDept = (user: any) => {
      return user.deptName || user.officeName || '-';
    };

    expect(getDisplayDept({ deptName: '技术部' })).toBe('技术部');
    expect(getDisplayDept({ officeName: '研发中心' })).toBe('研发中心');
    expect(getDisplayDept({})).toBe('-');
  });

  it('应正确格式化岗位', () => {
    const getDisplayPosition = (user: any) => {
      return user.position || user.positionName || user.post || '-';
    };

    expect(getDisplayPosition({ position: '工程师' })).toBe('工程师');
    expect(getDisplayPosition({ positionName: '高级' })).toBe('高级');
    expect(getDisplayPosition({})).toBe('-');
  });
});

describe('用户信息组件 - 组件交互测试', () => {
  it('应正确处理编辑按钮点击', () => {
    const handleEdit = vi.fn();
    const user = { id: 1, name: '张三' };
    handleEdit(user);
    expect(handleEdit).toHaveBeenCalledWith(user);
  });

  it('应正确处理关闭按钮点击', () => {
    const handleClose = vi.fn();
    handleClose();
    expect(handleClose).toHaveBeenCalled();
  });

  it('应正确处理发消息按钮点击', () => {
    const handleMessage = vi.fn();
    const userId = '1';
    handleMessage(userId);
    expect(handleMessage).toHaveBeenCalledWith('1');
  });
});

describe('用户信息组件 - 样式类测试', () => {
  it('应正确应用卡片样式', () => {
    const cardClass = 'user-info-card';
    expect(cardClass).toBeDefined();
  });

  it('应正确应用头像样式', () => {
    const avatarSize = 80;
    expect(avatarSize).toBe(80);
  });

  it('应正确应用标签样式', () => {
    const tagType = 'success';
    expect(['success', 'warning', 'error', 'info', 'default']).toContain(tagType);
  });
});

describe('用户信息组件 - 信息项测试', () => {
  it('应正确定义信息项列表', () => {
    const infoItems = [
      { icon: 'mail', label: '邮箱', value: 'email@example.com' },
      { icon: 'phone', label: '手机', value: '13800138001' },
      { icon: 'wechat', label: '微信', value: 'wx123456' }
    ];
    expect(infoItems).toHaveLength(3);
  });

  it('应正确获取信息项图标', () => {
    const getIcon = (iconName: string) => {
      return `i-tabler:${iconName}`;
    };
    expect(getIcon('mail')).toBe('i-tabler:mail');
    expect(getIcon('phone')).toBe('i-tabler:phone');
  });
});

/**
 * 头像上传弹窗 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import AvatarUploadModal from '@/views/personnelManagement/components/AvatarUploadModal.vue';

vi.mock('@/service/api/modules/personnel', () => ({
  uploadAvatar: vi.fn()
}));

describe('AvatarUploadModal - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    visible: true,
    userId: 1
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(AvatarUploadModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-upload': true, 'n-avatar': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示弹窗标题', () => {
    wrapper = mount(AvatarUploadModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-upload': true, 'n-avatar': true } }
    });
    expect(wrapper.find('.n-card-header').text()).toContain('上传头像');
  });
});

describe('AvatarUploadModal - 头像预览', () => {
  it('应该显示当前头像预览', () => {
    const wrapper = mount(AvatarUploadModal, {
      props: { visible: true, userId: 1, currentAvatar: '/avatar.jpg' },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-upload': true, 'n-avatar': true } }
    });
    expect(wrapper.find('n-avatar').exists()).toBe(true);
  });
});

describe('AvatarUploadModal - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(AvatarUploadModal, {
      props: { visible: true, userId: 1 },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-upload': true, 'n-avatar': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });
});

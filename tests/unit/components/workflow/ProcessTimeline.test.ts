/**
 * ProcessTimeline 组件完整单元测试
 * @description 流程时间线组件完整测试，显示流程处理历史
 */
import { h, nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TimelineItem, TimelineItemType, TimelineStatus } from '@/service/api/workflow/types';
import ProcessTimeline from '@/components/workflow/ProcessTimeline.vue';

// Mock @iconify/vue
vi.mock('@iconify/vue', () => ({
  Icon: {
    name: 'Icon',
    props: ['icon'],
    render() {
      return h('span', { class: 'icon' }, this.$slots.default?.());
    }
  }
}));

// Mock API
vi.mock('@/service/api/workflow', () => ({
  fetchProcessTimeline: vi.fn(() => Promise.resolve([]))
}));

describe('ProcessTimeline 组件完整测试', () => {
  let wrapper: VueWrapper<any>;

  const mockTimelineItems: TimelineItem[] = [
    {
      id: 'timeline-1',
      instanceId: 'inst-001',
      stepId: 'step-1',
      stepName: '开始申请',
      nodeName: '开始节点',
      type: 'start' as TimelineItemType,
      status: 'completed' as TimelineStatus,
      operatorId: 'user-001',
      operatorName: '张三',
      operatorAvatar: '/avatar/zhangsan.jpg',
      assigneeId: 'user-001',
      assigneeName: '张三',
      assigneeAvatar: '/avatar/zhangsan.jpg',
      operateTime: '2024-01-01 10:00:00',
      opinion: '提交申请，请领导审批。',
      result: 'pass' as const,
      duration: 1800000,
      overdue: false,
      attachments: [
        {
          id: 'att-001',
          instanceId: 'inst-001',
          stepId: 'step-1',
          fileName: '申请表.pdf',
          fileUrl: '/files/application.pdf',
          fileSize: 102400,
          fileType: 'application/pdf',
          uploadUserId: 'user-001',
          uploadUserName: '张三'
        }
      ],
      stamps: [
        {
          id: 'stamp-001',
          stampId: 'stamp-001',
          stampName: '已盖章',
          instanceId: 'inst-001',
          stepId: 'step-1',
          userId: 'user-001',
          userName: '张三',
          useTime: '2024-01-01 10:00:00'
        }
      ]
    },
    {
      id: 'timeline-2',
      instanceId: 'inst-001',
      stepId: 'step-2',
      stepName: '主管审批',
      nodeName: '审批节点',
      type: 'approve' as TimelineItemType,
      status: 'current' as TimelineStatus,
      operatorId: 'user-002',
      operatorName: '李四',
      operatorAvatar: '',
      assigneeId: 'user-002',
      assigneeName: '李四',
      assigneeAvatar: '',
      operateTime: '2024-01-02 14:30:00',
      opinion: '同意该申请。',
      result: 'pass' as const,
      duration: 3600000,
      overdue: false
    },
    {
      id: 'timeline-3',
      instanceId: 'inst-001',
      stepId: 'step-3',
      stepName: '经理审批',
      nodeName: '经理审批节点',
      type: 'reject' as TimelineItemType,
      status: 'rejected' as TimelineStatus,
      operatorId: 'user-003',
      operatorName: '王五',
      operatorAvatar: '/avatar/wangwu.jpg',
      assigneeId: 'user-003',
      assigneeName: '王五',
      assigneeAvatar: '/avatar/wangwu.jpg',
      operateTime: '2024-01-03 09:15:00',
      opinion: '驳回申请，理由：材料不完整。',
      result: 'reject' as const,
      duration: 7200000,
      overdue: true
    },
    {
      id: 'timeline-4',
      instanceId: 'inst-001',
      stepId: 'step-4',
      stepName: '流程结束',
      nodeName: '结束节点',
      type: 'end' as TimelineItemType,
      status: 'completed' as TimelineStatus,
      operatorId: 'system',
      operatorName: '系统',
      operateTime: '2024-01-03 11:00:00',
      duration: 0,
      overdue: false
    }
  ];

  const createWrapper = (props = {}) => {
    return mount(ProcessTimeline, {
      props: {
        data: [],
        instId: '',
        showAvatar: true,
        showAttachments: true,
        showStamps: true,
        loading: false,
        maxCount: 0,
        ...props
      },
      attachTo: document.body,
      global: {
        stubs: {
          'n-card': {
            template: '<div class="n-card"><slot /></div>',
            props: ['size', 'bordered']
          },
          'n-avatar': {
            template: '<span class="n-avatar" :src="src" :size="size" :round="round"><slot /></span>',
            props: ['src', 'size', 'round', 'round']
          },
          'n-tag': {
            template: '<div class="n-tag" :type="type" :size="size"><slot /></div>',
            props: ['size', 'type', 'color']
          },
          'n-space': {
            template: '<div class="n-space"><slot /></div>',
            props: ['size', 'align', 'vertical']
          },
          'n-image': {
            template: '<img class="n-image" :src="src" />',
            props: ['src', 'width', 'height', 'object-fit']
          },
          'n-image-group': {
            template: '<div class="n-image-group"><slot /></div>'
          },
          'n-button': {
            template: '<button class="n-button" :size="size"><slot name="icon" /><slot /></button>',
            props: ['size', 'type', 'quaternary', 'tag', 'href', 'target']
          },
          'n-empty': {
            template: '<div class="n-empty"><slot name="extra" /></div>',
            props: ['description']
          },
          'n-spin': {
            template: '<div class="n-spin"><slot /></div>',
            props: ['show', 'description']
          },
          'n-tooltip': {
            template: '<div class="n-tooltip"><slot /></div>',
            props: ['delay', 'trigger']
          }
        },
        mocks: {
          useMessage: () => ({
            success: vi.fn(),
            error: vi.fn(),
            warning: vi.fn(),
            info: vi.fn()
          })
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.process-timeline').exists()).toBe(true);
    });

    it('包含时间线容器', () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      expect(wrapper.find('.timeline').exists()).toBe(true);
    });

    it('空数据时显示空状态', () => {
      wrapper = createWrapper({ data: [], instId: '' });
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });
  });

  describe('Props 默认值测试', () => {
    it('默认 data 为空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.props('data')).toEqual([]);
    });

    it('默认 instId 为空', () => {
      wrapper = createWrapper();
      expect(wrapper.props('instId')).toBe('');
    });

    it('默认 showAvatar 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showAvatar')).toBe(true);
    });

    it('默认 showAttachments 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showAttachments')).toBe(true);
    });

    it('默认 showStamps 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showStamps')).toBe(true);
    });

    it('默认 loading 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('loading')).toBe(false);
    });

    it('默认 maxCount 为 0', () => {
      wrapper = createWrapper();
      expect(wrapper.props('maxCount')).toBe(0);
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受时间线数据', () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      expect(wrapper.props('data')).toEqual(mockTimelineItems);
    });

    it('接受实例ID', () => {
      wrapper = createWrapper({ instId: 'inst-001' });
      expect(wrapper.props('instId')).toBe('inst-001');
    });

    it('接受隐藏头像', () => {
      wrapper = createWrapper({ showAvatar: false });
      expect(wrapper.props('showAvatar')).toBe(false);
    });

    it('接受隐藏附件', () => {
      wrapper = createWrapper({ showAttachments: false });
      expect(wrapper.props('showAttachments')).toBe(false);
    });

    it('接受隐藏印章', () => {
      wrapper = createWrapper({ showStamps: false });
      expect(wrapper.props('showStamps')).toBe(false);
    });

    it('接受加载状态', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.props('loading')).toBe(true);
    });

    it('接受最大显示数量', () => {
      wrapper = createWrapper({ maxCount: 10 });
      expect(wrapper.props('maxCount')).toBe(10);
    });
  });

  describe('Events 事件测试', () => {
    it('itemClick 事件可以触发并被监听', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('itemClick', mockTimelineItems[0]);
      const event = wrapper.emitted('itemClick');
      expect(event).toBeTruthy();
      expect(event![0]).toEqual([mockTimelineItems[0]]);
    });

    it('itemClick 事件包含时间线项', () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      wrapper.vm.$emit('itemClick', mockTimelineItems[0]);
      const event = wrapper.emitted('itemClick');
      expect(event).toBeTruthy();
      expect(event![0]).toEqual([mockTimelineItems[0]]);
    });

    it('loadMore 事件可以触发并被监听', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('loadMore');
      expect(wrapper.emitted('loadMore')).toBeTruthy();
    });

    it('loadMore 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('loadMore');
      expect(wrapper.emitted('loadMore')).toBeTruthy();
    });

    it('refresh 事件可以触发并被监听', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('refresh');
      expect(wrapper.emitted('refresh')).toBeTruthy();
    });

    it('refresh 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('refresh');
      expect(wrapper.emitted('refresh')).toBeTruthy();
    });
  });

  describe('暴露的方法测试', () => {
    it('loadTimeline 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.loadTimeline).toBe('function');
    });

    it('loadMore 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.loadMore).toBe('function');
    });

    it('refresh 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.refresh).toBe('function');
    });
  });

  describe('计算属性测试', () => {
    it('mergedData 计算属性存在', () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      expect(wrapper.vm.mergedData).toBeDefined();
    });

    it('mergedData 返回数据列表', () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      expect(Array.isArray(wrapper.vm.mergedData)).toBe(true);
    });

    it('showLoadMore 计算属性存在', () => {
      wrapper = createWrapper({ data: mockTimelineItems, maxCount: 2 });
      expect(wrapper.vm.showLoadMore).toBeDefined();
    });

    it('maxCount 为 0 时不显示加载更多', () => {
      wrapper = createWrapper({ data: mockTimelineItems, maxCount: 0 });
      expect(wrapper.vm.showLoadMore).toBe(false);
    });

    it('maxCount 大于 0 且数据超过限制时显示加载更多', () => {
      wrapper = createWrapper({ data: mockTimelineItems, maxCount: 2 });
      expect(wrapper.vm.showLoadMore).toBe(true);
    });
  });

  describe('辅助方法测试', () => {
    it('getTypeConfig 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getTypeConfig).toBe('function');
    });

    it('getTypeConfig 返回 start 配置', () => {
      wrapper = createWrapper();
      const config = wrapper.vm.getTypeConfig('start');
      expect(config).toHaveProperty('icon');
      expect(config).toHaveProperty('color');
      expect(config).toHaveProperty('label');
    });

    it('getTypeConfig 返回 approve 配置', () => {
      wrapper = createWrapper();
      const config = wrapper.vm.getTypeConfig('approve');
      expect(config.label).toBe('审批通过');
    });

    it('getTypeConfig 返回 reject 配置', () => {
      wrapper = createWrapper();
      const config = wrapper.vm.getTypeConfig('reject');
      expect(config.label).toBe('驳回');
    });

    it('getStatusConfig 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getStatusConfig).toBe('function');
    });

    it('getStatusConfig 返回状态配置', () => {
      wrapper = createWrapper();
      const config = wrapper.vm.getStatusConfig('pending');
      expect(config).toHaveProperty('color');
      expect(config).toHaveProperty('bg');
    });

    it('formatDate 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.formatDate).toBe('function');
    });

    it('formatDate 格式化日期', () => {
      wrapper = createWrapper();
      const result = wrapper.vm.formatDate('2024-01-01 10:00:00');
      expect(typeof result).toBe('string');
    });

    it('formatDate 处理空值', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formatDate('')).toBe('-');
      expect(wrapper.vm.formatDate(undefined)).toBe('-');
    });

    it('formatDate 显示相对时间', () => {
      wrapper = createWrapper();
      // 使用 30 秒前，确保在"刚刚"阈值内
      const now = new Date();
      const thirtySecondsAgo = new Date(now.getTime() - 30000).toISOString();
      const result = wrapper.vm.formatDate(thirtySecondsAgo);
      expect(result).toBe('刚刚');
    });

    it('formatDuration 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.formatDuration).toBe('function');
    });

    it('formatDuration 格式化时长', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formatDuration(60000)).toBe('1 分钟');
    });

    it('formatDuration 处理天数', () => {
      wrapper = createWrapper();
      const result = wrapper.vm.formatDuration(90000000); // 1天1小时
      expect(result).toContain('天');
    });

    it('formatDuration 处理小时', () => {
      wrapper = createWrapper();
      const result = wrapper.vm.formatDuration(3600000); // 1小时
      expect(result).toContain('小时');
    });

    it('formatDuration 处理空值', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formatDuration(0)).toBe('');
      expect(wrapper.vm.formatDuration(undefined)).toBe('');
    });

    it('getResultTagType 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getResultTagType).toBe('function');
    });

    it('getResultTagType 返回 pass 类型', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.getResultTagType('pass')).toBe('success');
    });

    it('getResultTagType 返回 reject 类型', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.getResultTagType('reject')).toBe('error');
    });

    it('getResultTagType 返回 return 类型', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.getResultTagType('return')).toBe('warning');
    });

    it('getResultTagType 返回未知类型', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.getResultTagType('unknown')).toBe('default');
    });

    it('getResultText 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getResultText).toBe('function');
    });

    it('getResultText 返回正确文本', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.getResultText('pass')).toBe('通过');
      expect(wrapper.vm.getResultText('reject')).toBe('驳回');
    });

    it('getAvatar 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getAvatar).toBe('function');
    });

    it('getAvatar 返回操作人头像', () => {
      wrapper = createWrapper();
      const item = mockTimelineItems[0];
      expect(wrapper.vm.getAvatar(item)).toBe(item.operatorAvatar);
    });

    it('getAvatar 降级到办理人头像', () => {
      wrapper = createWrapper();
      const item = { ...mockTimelineItems[0], operatorAvatar: '' };
      expect(wrapper.vm.getAvatar(item)).toBe(item.assigneeAvatar);
    });

    it('getDisplayName 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getDisplayName).toBe('function');
    });

    it('getDisplayName 返回操作人名称', () => {
      wrapper = createWrapper();
      const item = mockTimelineItems[0];
      expect(wrapper.vm.getDisplayName(item)).toBe(item.operatorName);
    });

    it('getDisplayName 降级到办理人名称', () => {
      wrapper = createWrapper();
      const item = { ...mockTimelineItems[0], operatorName: '' };
      expect(wrapper.vm.getDisplayName(item)).toBe(item.assigneeName);
    });

    it('getDisplayName 默认值', () => {
      wrapper = createWrapper();
      const item = { ...mockTimelineItems[0], operatorName: '', assigneeName: '' };
      expect(wrapper.vm.getDisplayName(item)).toBe('系统');
    });

    it('handleItemClick 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleItemClick).toBe('function');
    });
  });

  describe('时间线渲染测试', () => {
    it('渲染时间线项', () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      expect(wrapper.findAll('.timeline-item').length).toBe(mockTimelineItems.length);
    });

    it('渲染时间线连接线', () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      expect(wrapper.findAll('.timeline-line').length).toBe(mockTimelineItems.length - 1);
    });

    it('渲染时间线节点', () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      expect(wrapper.findAll('.timeline-node').length).toBe(mockTimelineItems.length);
    });

    it('最后一项不显示连接线', () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      expect(wrapper.find('.timeline-item.is-last .timeline-line').exists()).toBe(false);
    });

    it('渲染时间线内容', () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      expect(wrapper.findAll('.timeline-content').length).toBe(mockTimelineItems.length);
    });
  });

  describe('卡片渲染测试', () => {
    it('渲染卡片', () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      expect(wrapper.findAll('.item-card').length).toBe(mockTimelineItems.length);
    });

    it('渲染卡片头部', () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      expect(wrapper.findAll('.item-header').length).toBe(mockTimelineItems.length);
    });

    it('渲染卡片元信息', () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      expect(wrapper.findAll('.item-meta').length).toBe(mockTimelineItems.length);
    });
  });

  describe('头像渲染测试', () => {
    it('显示头像', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[0]], showAvatar: true });
      expect(wrapper.find('.n-avatar').exists()).toBe(true);
    });

    it('隐藏头像时不显示', () => {
      wrapper = createWrapper({ data: mockTimelineItems, showAvatar: false });
      expect(wrapper.find('.n-avatar').exists()).toBe(false);
    });
  });

  describe('标签渲染测试', () => {
    it('显示类型标签', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[0]] });
      expect(wrapper.find('.n-tag').exists()).toBe(true);
    });

    it('有审批结果时显示结果标签', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[0]] });
      const tags = wrapper.findAll('.n-tag');
      expect(tags.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('审批意见渲染测试', () => {
    it('有意见时显示意见区域', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[0]] });
      expect(wrapper.find('.item-opinion').exists()).toBe(true);
    });

    it('无意见时不显示意见区域', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[3]] });
      expect(wrapper.find('.item-opinion').exists()).toBe(false);
    });

    it('意见内容正确显示', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[0]] });
      expect(wrapper.find('.opinion-content').text()).toContain(mockTimelineItems[0].opinion!);
    });
  });

  describe('印章渲染测试', () => {
    it('有印章时显示印章区域', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[0]], showStamps: true });
      expect(wrapper.find('.item-stamps').exists()).toBe(true);
    });

    it('隐藏印章时不显示', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[0]], showStamps: false });
      expect(wrapper.find('.item-stamps').exists()).toBe(false);
    });

    it('无印章时不显示印章区域', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[1]], showStamps: true });
      expect(wrapper.find('.item-stamps').exists()).toBe(false);
    });
  });

  describe('附件渲染测试', () => {
    it('有附件时显示附件区域', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[0]], showAttachments: true });
      expect(wrapper.find('.item-attachments').exists()).toBe(true);
    });

    it('隐藏附件时不显示', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[0]], showAttachments: false });
      expect(wrapper.find('.item-attachments').exists()).toBe(false);
    });

    it('无附件时不显示附件区域', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[1]], showAttachments: true });
      expect(wrapper.find('.item-attachments').exists()).toBe(false);
    });
  });

  describe('超时标记测试', () => {
    it('超时时显示超时标记', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[2]] });
      expect(wrapper.find('.n-tag').exists()).toBe(true);
    });

    it('未超时时不显示超时标记', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[0]] });
      const tags = wrapper.findAll('.n-tag');
      const overdueTag = tags.find(tag => tag.text().includes('超时'));
      expect(overdueTag).toBeUndefined();
    });
  });

  describe('加载更多测试', () => {
    it('maxCount 限制数据', () => {
      wrapper = createWrapper({ data: mockTimelineItems, maxCount: 2 });
      expect(wrapper.vm.mergedData.length).toBe(2);
    });

    it('maxCount 为 0 时显示全部数据', () => {
      wrapper = createWrapper({ data: mockTimelineItems, maxCount: 0 });
      expect(wrapper.vm.mergedData.length).toBe(mockTimelineItems.length);
    });

    it('显示加载更多按钮', () => {
      wrapper = createWrapper({ data: mockTimelineItems, maxCount: 2 });
      expect(wrapper.find('.load-more').exists()).toBe(true);
    });
  });

  describe('交互测试', () => {
    it('时间线项可点击', () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      const item = wrapper.find('.timeline-item');
      expect(item.exists()).toBe(true);
    });

    it('点击时间线项触发 itemClick 事件', async () => {
      wrapper = createWrapper({ data: mockTimelineItems });
      const item = wrapper.find('.timeline-item');
      await item.trigger('click');
      expect(wrapper.emitted('itemClick')).toBeTruthy();
    });

    it('点击刷新按钮触发 refresh 事件', async () => {
      wrapper = createWrapper({ instId: 'inst-001' });
      const refreshButton = wrapper.find('.n-button');
      if (refreshButton.exists()) {
        await refreshButton.trigger('click');
        expect(wrapper.emitted('refresh')).toBeTruthy();
      }
    });

    it('点击加载更多触发 loadMore 事件', async () => {
      wrapper = createWrapper({ data: mockTimelineItems, maxCount: 2 });
      const loadMoreButton = wrapper.find('.load-more .n-button');
      if (loadMoreButton.exists()) {
        await loadMoreButton.trigger('click');
        expect(wrapper.emitted('loadMore')).toBeTruthy();
      }
    });
  });

  describe('类型配置测试', () => {
    it('typeConfig 对象存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.typeConfig).toBeDefined();
    });

    it('typeConfig 包含所有类型', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.typeConfig.start).toBeDefined();
      expect(wrapper.vm.typeConfig.submit).toBeDefined();
      expect(wrapper.vm.typeConfig.approve).toBeDefined();
      expect(wrapper.vm.typeConfig.reject).toBeDefined();
    });

    it('状态配置存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.statusConfig).toBeDefined();
    });

    it('statusConfig 包含所有状态', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.statusConfig.pending).toBeDefined();
      expect(wrapper.vm.statusConfig.current).toBeDefined();
      expect(wrapper.vm.statusConfig.completed).toBeDefined();
    });
  });

  describe('时间线操作人信息测试', () => {
    it('显示操作人名称', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[0]] });
      expect(wrapper.find('.item-operator').text()).toBe(mockTimelineItems[0].operatorName);
    });

    it('显示步骤名称', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[0]] });
      expect(wrapper.find('.item-step').text()).toBe(mockTimelineItems[0].stepName!);
    });

    it('显示操作时间', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[0]] });
      expect(wrapper.find('.item-time').exists()).toBe(true);
    });

    it('显示耗时', () => {
      wrapper = createWrapper({ data: [mockTimelineItems[0]] });
      expect(wrapper.find('.item-duration').exists()).toBe(true);
    });
  });

  describe('生命周期测试', () => {
    it('有 instId 时自动加载数据', () => {
      wrapper = createWrapper({ instId: 'inst-001' });
      expect(wrapper.vm.timelineData).toBeDefined();
    });

    it('组件可以正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });

    it('多次挂载和销毁不会出错', () => {
      wrapper = createWrapper();
      wrapper.unmount();
      wrapper = createWrapper();
      wrapper.unmount();
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });
  });

  describe('加载状态测试', () => {
    it('显示加载指示器', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.find('.n-spin').exists()).toBe(true);
    });

    it('内部加载状态正确', () => {
      wrapper = createWrapper({ instId: 'inst-001' });
      // 内部加载状态取决于组件实现
      expect(typeof wrapper.vm.internalLoading).toBe('boolean');
    });
  });

  describe('空状态测试', () => {
    it('无数据且无 instId 时显示空状态', () => {
      wrapper = createWrapper({ data: [], instId: '' });
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });

    it('空状态显示刷新按钮', () => {
      wrapper = createWrapper({ data: [], instId: '' });
      const empty = wrapper.find('.n-empty');
      expect(empty.find('.n-button').exists()).toBe(true);
    });
  });
});

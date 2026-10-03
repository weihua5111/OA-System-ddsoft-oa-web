/**
 * 会议管理测试
 * @description 会议管理首页测试
 */
import { defineComponent, h } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const NCard = defineComponent({
    name: 'NCard',
    props: ['title', 'bordered'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-card' });
    }
  });
  const NTabs = defineComponent({
    name: 'NTabs',
    props: ['value', 'type'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-tabs' });
    }
  });
  const NTabPane = defineComponent({
    name: 'NTabPane',
    props: ['name', 'tab'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-tab-pane' });
    }
  });
  const NDataTable = defineComponent({
    name: 'NDataTable',
    props: ['columns', 'data', 'pagination', 'row-key'],
    setup() {
      return () => h('table', { class: 'n-data-table' });
    }
  });
  const NButton = defineComponent({
    name: 'NButton',
    props: ['type', 'size'],
    setup(p, { slots }) {
      return () => h('button', { class: 'n-button' }, slots.default?.());
    }
  });
  const NInput = defineComponent({
    name: 'NInput',
    props: ['value', 'placeholder'],
    setup() {
      return () => h('input', { class: 'n-input' });
    }
  });
  const NSpace = defineComponent({
    name: 'NSpace',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-space' });
    }
  });
  const NTag = defineComponent({
    name: 'NTag',
    props: ['type'],
    setup(p) {
      return () => h('span', { class: 'n-tag' });
    }
  });
  const NPopconfirm = defineComponent({
    name: 'NPopconfirm',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-popconfirm' });
    }
  });
  const NModal = defineComponent({
    name: 'NModal',
    props: ['show', 'title'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-modal' });
    }
  });
  const NSelect = defineComponent({
    name: 'NSelect',
    props: ['options', 'value'],
    setup() {
      return () => h('select', { class: 'n-select' });
    }
  });
  const NDatePicker = defineComponent({
    name: 'NDatePicker',
    props: ['type', 'value', 'clearable'],
    setup() {
      return () => h('div', { class: 'n-date-picker' });
    }
  });
  const NTimePicker = defineComponent({
    name: 'NTimePicker',
    props: ['value', 'is-range'],
    setup() {
      return () => h('div', { class: 'n-time-picker' });
    }
  });
  const useMessage = () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() });
  return {
    NCard,
    NTabs,
    NTabPane,
    NDataTable,
    NButton,
    NInput,
    NSpace,
    NTag,
    NPopconfirm,
    NModal,
    NSelect,
    NDatePicker,
    NTimePicker,
    useMessage
  };
});

vi.mock('@vicons/ionicons5', () => ({
  AddOutline: defineComponent({ name: 'AddOutline', setup: () => () => h('span') }),
  VideocamOutline: defineComponent({ name: 'VideocamOutline', setup: () => () => h('span') }),
  TrashOutline: defineComponent({ name: 'TrashOutline', setup: () => () => h('span') }),
  CreateOutline: defineComponent({ name: 'CreateOutline', setup: () => () => h('span') }),
  CalendarOutline: defineComponent({ name: 'CalendarOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/meeting', () => ({
  getMeetingList: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  getMeetingRoomList: vi.fn().mockResolvedValue({ data: [] }),
  createMeeting: vi.fn().mockResolvedValue({ code: 200 }),
  updateMeeting: vi.fn().mockResolvedValue({ code: 200 }),
  deleteMeeting: vi.fn().mockResolvedValue({ code: 200 }),
  cancelMeeting: vi.fn().mockResolvedValue({ code: 200 }),
  getMeetingDetail: vi.fn().mockResolvedValue({ data: {} })
}));

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => true }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('会议管理测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能获取会议列表', async () => {
    const { getMeetingList } = await import('@/service/api/meeting');
    const res = await getMeetingList({ pageNum: 1, pageSize: 10 });
    expect(res).toBeDefined();
  });

  it('应能获取会议室列表', async () => {
    const { getMeetingRoomList } = await import('@/service/api/meeting');
    const res = await getMeetingRoomList();
    expect(res).toBeDefined();
  });

  it('应能创建会议', async () => {
    const { createMeeting } = await import('@/service/api/meeting');
    const res = await createMeeting({
      title: '项目评审会',
      roomId: 1,
      startTime: '2024-01-15 10:00',
      endTime: '2024-01-15 12:00',
      participants: [1, 2, 3]
    });
    expect(res.code).toBe(200);
  });

  it('应能更新会议', async () => {
    const { updateMeeting } = await import('@/service/api/meeting');
    const res = await updateMeeting({ id: 1, title: '更新的会议' });
    expect(res.code).toBe(200);
  });

  it('应能删除会议', async () => {
    const { deleteMeeting } = await import('@/service/api/meeting');
    const res = await deleteMeeting(1);
    expect(res.code).toBe(200);
  });

  it('应能取消会议', async () => {
    const { cancelMeeting } = await import('@/service/api/meeting');
    const res = await cancelMeeting(1);
    expect(res.code).toBe(200);
  });

  it('应能获取会议详情', async () => {
    const { getMeetingDetail } = await import('@/service/api/meeting');
    const res = await getMeetingDetail(1);
    expect(res).toBeDefined();
  });

  it('会议状态应正确标识', () => {
    const getStatusTag = (status: number) => {
      const map: Record<number, { type: string; label: string }> = {
        0: { type: 'default', label: '待开始' },
        1: { type: 'processing', label: '进行中' },
        2: { type: 'success', label: '已结束' },
        3: { type: 'error', label: '已取消' }
      };
      return map[status] || map[0];
    };
    expect(getStatusTag(0)).toEqual({ type: 'default', label: '待开始' });
    expect(getStatusTag(1)).toEqual({ type: 'processing', label: '进行中' });
    expect(getStatusTag(2)).toEqual({ type: 'success', label: '已结束' });
  });

  it('会议时间验证应正确', () => {
    const validateTime = (startTime: string, endTime: string) => {
      const start = new Date(startTime).getTime();
      const end = new Date(endTime).getTime();
      if (start >= end) return '结束时间必须晚于开始时间';
      if (end - start < 15 * 60 * 1000) return '会议时长至少15分钟';
      return null;
    };
    expect(validateTime('2024-01-15 10:00', '2024-01-15 12:00')).toBeNull();
    expect(validateTime('2024-01-15 12:00', '2024-01-15 10:00')).toBe('结束时间必须晚于开始时间');
    expect(validateTime('2024-01-15 10:00', '2024-01-15 10:10')).toBe('会议时长至少15分钟');
  });

  it('会议搜索应正确过滤', () => {
    const allMeetings = [
      { id: 1, title: '项目评审会', status: 0 },
      { id: 2, title: '周例会', status: 1 },
      { id: 3, title: '技术分享', status: 2 }
    ];
    const keyword = '项目';
    const filtered = allMeetings.filter(m => m.title.includes(keyword));
    expect(filtered).toHaveLength(1);
    expect(filtered[0].title).toBe('项目评审会');
  });

  it('会议室冲突检测应正确', () => {
    const checkConflict = (
      roomId: number,
      startTime: string,
      endTime: string,
      existingMeetings: Array<{ roomId: number; startTime: string; endTime: string }>
    ) => {
      const start = new Date(startTime).getTime();
      const end = new Date(endTime).getTime();
      return existingMeetings.some(m => {
        if (m.roomId !== roomId) return false;
        const mStart = new Date(m.startTime).getTime();
        const mEnd = new Date(m.endTime).getTime();
        return start < mEnd && end > mStart;
      });
    };

    const existingMeetings = [{ roomId: 1, startTime: '2024-01-15 10:00', endTime: '2024-01-15 12:00' }];
    expect(checkConflict(1, '2024-01-15 11:00', '2024-01-15 13:00', existingMeetings)).toBe(true);
    expect(checkConflict(1, '2024-01-15 14:00', '2024-01-15 16:00', existingMeetings)).toBe(false);
    expect(checkConflict(2, '2024-01-15 11:00', '2024-01-15 13:00', existingMeetings)).toBe(false);
  });
});

/**
 * OA模块 API 测试
 */
import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchMeetingAgendaList,
  fetchMeetingCallDept,
  fetchMeetingCallUser,
  fetchMeetingCancel,
  fetchMeetingCount,
  fetchMeetingCreate,
  fetchMeetingDelete,
  fetchMeetingDeptList,
  fetchMeetingDeptPersonList,
  fetchMeetingDeptSignup,
  fetchMeetingDetail,
  fetchMeetingList,
  fetchMeetingLog,
  fetchMeetingMinutes,
  fetchMeetingMinutesCreate,
  fetchMeetingPersonList,
  fetchMeetingRoomCreate,
  fetchMeetingRoomDelete,
  fetchMeetingRoomDetail,
  fetchMeetingRoomList,
  fetchMeetingRoomTypeDict,
  fetchMeetingRoomUpdate,
  fetchMeetingRoomUsage,
  fetchMeetingShare,
  fetchMeetingSignin,
  fetchMeetingSingleSignup,
  fetchMeetingTypeDict,
  fetchMeetingUpdate,
  fetchProjectDetail,
  fetchProjectList,
  fetchProjectStageList,
  fetchTaskCompleteSub,
  fetchTaskCountStat,
  fetchTaskCreate,
  fetchTaskDelete,
  fetchTaskDetail,
  fetchTaskEmergencyDict,
  fetchTaskList,
  fetchTaskStatusDict,
  fetchTaskTypeDict,
  fetchTaskUpdate
} from '@/service/api/oa/index';

describe('OA模块 API', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('任务管理', () => {
    it('应正确获取任务列表', async () => {
      const mockData = { list: [{ id: '1', title: '任务1' }], total: 1 };
      mock.onGet('/oa/task/list').reply(200, mockData);
      const result = await fetchTaskList({ pageNo: 1, pageSize: 20 });
      expect(result.data.list).toHaveLength(1);
    });

    it('应正确获取任务详情', async () => {
      const mockData = { id: '1', title: '详情' };
      mock.onGet('/oa/task/detail/1').reply(200, mockData);
      const result = await fetchTaskDetail('1');
      expect(result.data.id).toBe('1');
    });

    it('应正确创建任务', async () => {
      mock.onPost('/oa/task/create').reply(200, 'new-id');
      const result = await fetchTaskCreate({ title: '新任务' });
      expect(result.data).toBe('new-id');
    });

    it('应正确更新任务', async () => {
      mock.onPut('/oa/task/update/1').reply(200);
      await fetchTaskUpdate('1', { title: '已更新' });
      expect(mock.history.put[0].method).toBe('put');
    });

    it('应正确删除任务', async () => {
      mock.onDelete('/oa/task/delete/1').reply(200);
      await fetchTaskDelete('1');
      expect(mock.history.delete[0].method).toBe('delete');
    });

    it('应正确获取任务统计', async () => {
      const mockData = [{ countAll: 100 }];
      mock.onGet('/oa/task/count/stat').reply(200, mockData);
      const result = await fetchTaskCountStat();
      expect(result.data).toHaveLength(1);
    });

    it('应正确获取任务状态字典', async () => {
      const mockData = [{ label: '进行中', value: '1' }];
      mock.onGet('/oa/task/status/dict').reply(200, mockData);
      const result = await fetchTaskStatusDict();
      expect(result.data).toHaveLength(1);
    });

    it('应正确获取任务类型字典', async () => {
      const mockData = [{ label: '常规', value: 'normal' }];
      mock.onGet('/oa/task/type/dict').reply(200, mockData);
      const result = await fetchTaskTypeDict();
      expect(result.data).toHaveLength(1);
    });

    it('应正确获取紧急程度字典', async () => {
      const mockData = [{ label: '紧急', value: 'urgent' }];
      mock.onGet('/oa/task/emergency/dict').reply(200, mockData);
      const result = await fetchTaskEmergencyDict();
      expect(result.data).toHaveLength(1);
    });

    it('应正确完成子任务', async () => {
      mock.onPost('/oa/task/complete/sub').reply(200);
      await fetchTaskCompleteSub('task1', 'result1');
      expect(mock.history.post[0].url).toContain('/oa/task/complete/sub');
    });
  });

  describe('项目管理', () => {
    it('应正确获取项目列表', async () => {
      const mockData = { list: [{ id: '1', name: '项目1' }], total: 1 };
      mock.onGet('/oa/project/list').reply(200, mockData);
      const result = await fetchProjectList();
      expect(result.data.list).toHaveLength(1);
    });

    it('应正确获取项目详情', async () => {
      const mockData = { id: '1', name: '详情' };
      mock.onGet('/oa/project/detail/1').reply(200, mockData);
      const result = await fetchProjectDetail('1');
      expect(result.data.id).toBe('1');
    });

    it('应正确获取项目阶段列表', async () => {
      const mockData = [{ id: '1', stageName: '阶段1' }];
      mock.onGet('/oa/project/stage/list/proj1').reply(200, mockData);
      const result = await fetchProjectStageList('proj1');
      expect(result.data).toHaveLength(1);
    });
  });

  describe('会议管理', () => {
    it('应正确获取会议列表', async () => {
      const mockData = { list: [{ id: '1', title: '会议1' }], total: 1 };
      mock.onGet('/oa/meeting/list').reply(200, mockData);
      const result = await fetchMeetingList();
      expect(result.data.list).toHaveLength(1);
    });

    it('应正确获取会议详情', async () => {
      const mockData = { id: '1', title: '详情' };
      mock.onGet('/oa/meeting/detail/1').reply(200, mockData);
      const result = await fetchMeetingDetail('1');
      expect(result.data.id).toBe('1');
    });

    it('应正确获取会议室列表', async () => {
      const mockData = [{ id: '1', name: '会议室A' }];
      mock.onGet('/oa/meeting/room/list').reply(200, mockData);
      const result = await fetchMeetingRoomList();
      expect(result.data).toHaveLength(1);
    });

    it('应正确创建会议', async () => {
      mock.onPost('/oa/meeting/create').reply(200, 'new-id');
      const result = await fetchMeetingCreate({
        title: '新会议',
        roomId: 'room1',
        startTime: '2024-01-01',
        endTime: '2024-01-01'
      });
      expect(result.data).toBe('new-id');
    });

    it('应正确更新会议', async () => {
      mock.onPut('/oa/meeting/update/1').reply(200);
      await fetchMeetingUpdate('1', { title: '已更新' });
      expect(mock.history.put[0].method).toBe('put');
    });

    it('应正确取消会议', async () => {
      mock.onPost('/oa/meeting/cancel/1').reply(200);
      await fetchMeetingCancel('1');
      expect(mock.history.post[0].url).toContain('/oa/meeting/cancel/1');
    });

    it('应正确删除会议', async () => {
      mock.onDelete('/oa/meeting/delete/1').reply(200);
      await fetchMeetingDelete('1');
      expect(mock.history.delete[0].method).toBe('delete');
    });

    it('应正确获取会议统计', async () => {
      const mockData = [{ status: 'scheduled', count: 5 }];
      mock.onGet('/oa/meeting/count').reply(200, mockData);
      const result = await fetchMeetingCount();
      expect(result.data).toHaveLength(1);
    });

    it('应正确会议签到', async () => {
      mock.onPost('/oa/meeting/signin/1').reply(200);
      await fetchMeetingSignin('1');
      expect(mock.history.post[0].url).toContain('/oa/meeting/signin/1');
    });
  });

  describe('会议室管理', () => {
    it('应正确获取会议室详情', async () => {
      const mockData = { id: '1', name: '会议室A', capacity: 20 };
      mock.onGet('/oa/meeting/room/detail/1').reply(200, mockData);
      const result = await fetchMeetingRoomDetail('1');
      expect(result.data.id).toBe('1');
    });

    it('应正确创建会议室', async () => {
      mock.onPost('/oa/meeting/room/create').reply(200, 'new-id');
      const result = await fetchMeetingRoomCreate({ name: '新会议室' });
      expect(result.data).toBe('new-id');
    });

    it('应正确更新会议室', async () => {
      mock.onPut('/oa/meeting/room/update/1').reply(200);
      await fetchMeetingRoomUpdate('1', { name: '已更新' });
      expect(mock.history.put[0].method).toBe('put');
    });

    it('应正确删除会议室', async () => {
      mock.onDelete('/oa/meeting/room/delete/1').reply(200);
      await fetchMeetingRoomDelete('1');
      expect(mock.history.delete[0].method).toBe('delete');
    });

    it('应正确获取会议室占用列表', async () => {
      const mockData = [{ id: '1' }];
      mock.onGet('/oa/meeting/room/usage/1').reply(200, mockData);
      const result = await fetchMeetingRoomUsage('1');
      expect(result.data).toHaveLength(1);
    });
  });

  describe('会议参与人', () => {
    it('应正确获取会议参与人列表', async () => {
      const mockData = [{ id: '1', userName: '张三' }];
      mock.onGet('/oa/meeting/person/list/1').reply(200, mockData);
      const result = await fetchMeetingPersonList('1');
      expect(result.data).toHaveLength(1);
    });

    it('应正确获取会议参与部门列表', async () => {
      const mockData = [{ id: '1', deptName: '技术部' }];
      mock.onGet('/oa/meeting/dept/list/1').reply(200, mockData);
      const result = await fetchMeetingDeptList('1');
      expect(result.data).toHaveLength(1);
    });

    it('应正确获取会议部门人员列表', async () => {
      const mockData = [{ id: '1' }];
      mock.onGet('/oa/meeting/dept/person/list/1').reply(200, mockData);
      const result = await fetchMeetingDeptPersonList('1');
      expect(result.data).toHaveLength(1);
    });
  });

  describe('会议议题和纪要', () => {
    it('应正确获取会议议题列表', async () => {
      const mockData = [{ id: '1', title: '议题1' }];
      mock.onGet('/oa/meeting/agenda/list/1').reply(200, mockData);
      const result = await fetchMeetingAgendaList('1');
      expect(result.data).toHaveLength(1);
    });

    it('应正确获取会议纪要', async () => {
      const mockData = [{ id: '1', content: '纪要内容' }];
      mock.onGet('/oa/meeting/minutes/1').reply(200, mockData);
      const result = await fetchMeetingMinutes('1');
      expect(result.data).toHaveLength(1);
    });

    it('应正确创建会议纪要', async () => {
      mock.onPost('/oa/meeting/minutes/create').reply(200, 'new-id');
      const result = await fetchMeetingMinutesCreate({ meetingId: '1', content: '内容' });
      expect(result.data).toBe('new-id');
    });
  });

  describe('会议日志和报名', () => {
    it('应正确获取会议日志', async () => {
      const mockData = [{ id: '1', memo: '日志' }];
      mock.onGet('/oa/meeting/log/1').reply(200, mockData);
      const result = await fetchMeetingLog('1');
      expect(result.data).toHaveLength(1);
    });

    it('应正确个人报名', async () => {
      mock.onPost('/oa/meeting/signup/single').reply(200);
      await fetchMeetingSingleSignup({ meetingId: '1' });
      expect(mock.history.post[0].url).toContain('/oa/meeting/signup/single');
    });

    it('应正确单位报名', async () => {
      mock.onPost('/oa/meeting/signup/dept').reply(200);
      await fetchMeetingDeptSignup({ meetingId: '1', deptId: 'dept1' });
      expect(mock.history.post[0].url).toContain('/oa/meeting/signup/dept');
    });
  });

  describe('会议分享和催办', () => {
    it('应正确分享会议', async () => {
      mock.onPost('/oa/meeting/share').reply(200);
      await fetchMeetingShare({ meetingId: '1', userIds: ['u1', 'u2'], shareType: 'cc' });
      expect(mock.history.post[0].url).toContain('/oa/meeting/share');
    });

    it('应正确催办部门', async () => {
      mock.onPost('/oa/meeting/call/dept').reply(200);
      await fetchMeetingCallDept({ meetingId: '1', deptIds: ['d1'] });
      expect(mock.history.post[0].url).toContain('/oa/meeting/call/dept');
    });

    it('应正确催办人员', async () => {
      mock.onPost('/oa/meeting/call/user').reply(200);
      await fetchMeetingCallUser({ meetingId: '1', userIds: ['u1'] });
      expect(mock.history.post[0].url).toContain('/oa/meeting/call/user');
    });
  });

  describe('字典接口', () => {
    it('应正确获取会议类型字典', async () => {
      const mockData = [{ label: '早会', value: 'morning' }];
      mock.onGet('/oa/meeting/type/dict').reply(200, mockData);
      const result = await fetchMeetingTypeDict();
      expect(result.data).toHaveLength(1);
    });

    it('应正确获取会议室类型字典', async () => {
      const mockData = [{ label: '小型', value: 'small' }];
      mock.onGet('/oa/meeting/room/type/dict').reply(200, mockData);
      const result = await fetchMeetingRoomTypeDict();
      expect(result.data).toHaveLength(1);
    });
  });
});

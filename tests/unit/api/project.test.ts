/**
 * 项目管理 API 测试
 * @description 测试 project.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  addCheckIn,
  addComment,
  deleteProject,
  deleteSchedule,
  deleteTask,
  fetchCheckDataByUser,
  fetchCheckInList,
  fetchCheckInStatistics,
  fetchCommentList,
  fetchDictList,
  fetchDutyList,
  fetchFlowCount,
  fetchFlowInstanceList,
  fetchFlowList,
  fetchFlowStatistics,
  fetchGanttData,
  fetchHomeInit,
  fetchHomePanelById,
  fetchKanbanBoard,
  fetchKanbanColumns,
  fetchMeetingCount,
  fetchMeetingDetail,
  fetchMeetingList,
  fetchMemberList,
  fetchMemberWorkload,
  fetchMySchedules,
  fetchNewsCategoryList,
  fetchNewsDetail,
  fetchNewsList,
  fetchOaProjectList,
  fetchOndutyList,
  fetchProjectAnalysisData,
  fetchProjectDetail,
  fetchProjectHomeData,
  fetchProjectList,
  fetchProjectStatistics,
  fetchRankingList,
  fetchScheduleList,
  fetchTaskCount,
  fetchTaskDetail,
  fetchTaskList,
  fetchTaskListNum,
  fetchTaskOfMonth,
  fetchTaskStatistics,
  fetchUserHomePanel,
  fetchUserInfo,
  finishTask,
  likeComment,
  moveTaskToColumn,
  publishNews,
  saveProject,
  saveSchedule,
  saveTask,
  updateOnduty,
  updateTaskStatus
} from '@/service/api/project';

const BASE_URL = '/api';

let mock: MockAdapter;

vi.mock('@/service/request', () => ({
  request: axios.create()
}));

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

describe('fetchDictList - 获取字典列表', () => {
  it('应正确返回字典列表', async () => {
    const mockData = [{ dictId: 1, dictLabel: '状态1', dictValue: '1' }];
    mock.onGet(`${BASE_URL}/oa/dict/list`).reply(200, mockData);
    const result = await fetchDictList('status');
    expect(result.data).toHaveLength(1);
  });

  it('应传递字典类型参数', async () => {
    mock.onGet(`${BASE_URL}/oa/dict/list`).reply(200, []);
    await fetchDictList('gender');
    expect(mock.history.get[0].params.type).toBe('gender');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/oa/dict/list`).reply(404);
    await expect(fetchDictList('unknown')).rejects.toThrow();
  });
});

describe('fetchProjectList - 获取项目列表', () => {
  it('应正确返回项目列表', async () => {
    const mockData = [
      { id: '1', name: '项目A' },
      { id: '2', name: '项目B' }
    ];
    mock.onGet(`${BASE_URL}/oa/project/list`).reply(200, mockData);
    const result = await fetchProjectList({ pageNum: 1, pageSize: 10 });
    expect(result.data).toHaveLength(2);
  });

  it('应支持分页参数', async () => {
    mock.onGet(`${BASE_URL}/oa/project/list`).reply(200, []);
    await fetchProjectList({ pageNum: 2, pageSize: 20 });
    expect(mock.history.get[0].params.pageNum).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/oa/project/list`).reply(200, []);
    const result = await fetchProjectList({});
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchOaProjectList - 获取OA项目列表', () => {
  it('应正确返回OA项目列表', async () => {
    mock.onGet(`${BASE_URL}/oa/project/list`).reply(200, [{ id: 'p1', name: 'OA项目' }]);
    const result = await fetchOaProjectList();
    expect(result.data).toHaveLength(1);
  });

  it('应传递ID参数', async () => {
    mock.onGet(`${BASE_URL}/oa/project/list`).reply(200, []);
    await fetchOaProjectList('123');
    expect(mock.history.get[0].params.id).toBe('123');
  });
});

describe('fetchProjectDetail - 获取项目详情', () => {
  it('应正确返回项目详情', async () => {
    const mockData = { id: '1', name: '项目详情' };
    mock.onGet(`${BASE_URL}/oa/project/1`).reply(200, mockData);
    const result = await fetchProjectDetail('1');
    expect(result.data.id).toBe('1');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/oa/project/999`).reply(404);
    await expect(fetchProjectDetail('999')).rejects.toThrow();
  });
});

describe('saveProject - 保存项目', () => {
  it('应正确保存项目', async () => {
    mock.onPost(`${BASE_URL}/oa/project`).reply(200, { code: 200 });
    const result = await saveProject({ name: '新项目' });
    expect(result).toBeDefined();
  });

  it('应发送正确的请求体', async () => {
    mock.onPost(`${BASE_URL}/oa/project`).reply(200, {});
    await saveProject({ name: '测试项目', description: '描述' });
    expect(mock.history.post[0].data.name).toBe('测试项目');
  });

  it('应处理保存失败', async () => {
    mock.onPost(`${BASE_URL}/oa/project`).reply(500);
    await expect(saveProject({ name: '失败项目' })).rejects.toThrow();
  });
});

describe('deleteProject - 删除项目', () => {
  it('应正确删除项目', async () => {
    mock.onDelete(`${BASE_URL}/oa/project/1`).reply(200);
    await expect(deleteProject('1')).resolves.toBeDefined();
  });

  it('应传递正确的项目ID', async () => {
    mock.onDelete(`${BASE_URL}/oa/project/prj-123`).reply(200);
    await deleteProject('prj-123');
    expect(mock.history.delete[0].url).toContain('prj-123');
  });
});

describe('fetchProjectStatistics - 获取项目统计数据', () => {
  it('应正确返回统计数据', async () => {
    const mockData = { total: 10, running: 5, completed: 3 };
    mock.onGet(`${BASE_URL}/oa/project/statistics`).reply(200, mockData);
    const result = await fetchProjectStatistics();
    expect(result.data.total).toBe(10);
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/oa/project/statistics`).reply(500);
    await expect(fetchProjectStatistics()).rejects.toThrow();
  });
});

describe('fetchTaskList - 获取任务列表', () => {
  it('应正确返回任务列表', async () => {
    const mockData = [{ id: 't1', title: '任务1' }];
    mock.onGet(`${BASE_URL}/oa/task/list`).reply(200, mockData);
    const result = await fetchTaskList({ pageNum: 1, pageSize: 10 });
    expect(result.data).toHaveLength(1);
  });

  it('应支持筛选参数', async () => {
    mock.onGet(`${BASE_URL}/oa/task/list`).reply(200, []);
    await fetchTaskList({ status: '1', projectId: 'p1' });
    expect(mock.history.get[0].params.status).toBe('1');
  });
});

describe('fetchTaskCount - 获取任务统计', () => {
  it('应正确返回任务统计', async () => {
    const mockData = { todo: 5, done: 10, overdue: 2 };
    mock.onGet(`${BASE_URL}/oa/task/count`).reply(200, mockData);
    const result = await fetchTaskCount();
    expect(result.data.todo).toBe(5);
  });

  it('应支持搜索类型参数', async () => {
    mock.onGet(`${BASE_URL}/oa/task/count`).reply(200, {});
    await fetchTaskCount('my');
    expect(mock.history.get[0].params.searchType).toBe('my');
  });
});

describe('fetchTaskDetail - 获取任务详情', () => {
  it('应正确返回任务详情', async () => {
    const mockData = { id: 't1', title: '任务详情' };
    mock.onGet(`${BASE_URL}/oa/task/t1`).reply(200, mockData);
    const result = await fetchTaskDetail('t1');
    expect(result.data.title).toBe('任务详情');
  });
});

describe('saveTask - 保存任务', () => {
  it('应正确保存任务', async () => {
    mock.onPost(`${BASE_URL}/oa/task`).reply(200, { code: 200 });
    const result = await saveTask({ title: '新任务' });
    expect(result).toBeDefined();
  });

  it('应处理保存失败', async () => {
    mock.onPost(`${BASE_URL}/oa/task`).reply(500);
    await expect(saveTask({ title: '失败' })).rejects.toThrow();
  });
});

describe('updateTaskStatus - 更新任务状态', () => {
  it('应正确更新任务状态', async () => {
    mock.onPut(`${BASE_URL}/oa/task/status/t1`).reply(200, { code: 200 });
    const result = await updateTaskStatus('t1', '2');
    expect(result).toBeDefined();
  });

  it('应传递状态参数', async () => {
    mock.onPut(`${BASE_URL}/oa/task/status/t1`).reply(200, {});
    await updateTaskStatus('t1', 'completed');
    expect(mock.history.put[0].params.status).toBe('completed');
  });
});

describe('finishTask - 完成任务', () => {
  it('应正确完成任务', async () => {
    mock.onPost(`${BASE_URL}/oa/task/finish/t1`).reply(200, { code: 200 });
    const result = await finishTask('t1');
    expect(result).toBeDefined();
  });

  it('应传递任务ID', async () => {
    mock.onPost(`${BASE_URL}/oa/task/finish/task-123`).reply(200, {});
    await finishTask('task-123');
    expect(mock.history.post[0].url).toContain('task-123');
  });
});

describe('fetchTaskOfMonth - 获取任务月历数据', () => {
  it('应正确返回月历数据', async () => {
    const mockData = [{ date: '2026-04-01', count: 5 }];
    mock.onGet(`${BASE_URL}/oa/task/month`).reply(200, mockData);
    const result = await fetchTaskOfMonth('2026-04');
    expect(result.data).toHaveLength(1);
  });

  it('应传递日期参数', async () => {
    mock.onGet(`${BASE_URL}/oa/task/month`).reply(200, []);
    await fetchTaskOfMonth('2026-05');
    expect(mock.history.get[0].params.date).toBe('2026-05');
  });
});

describe('fetchTaskListNum - 获取日历面板日期单元格数据', () => {
  it('应正确返回日期数据', async () => {
    const mockData = { '2026-04-01': 3, '2026-04-02': 5 };
    mock.onPost(`${BASE_URL}/oa/task/listNum`).reply(200, mockData);
    const result = await fetchTaskListNum({ year: 2026, month: 4 });
    expect(result.data['2026-04-01']).toBe(3);
  });

  it('应传递年月参数', async () => {
    mock.onPost(`${BASE_URL}/oa/task/listNum`).reply(200, {});
    await fetchTaskListNum({ year: 2026, month: 5 });
    expect(mock.history.post[0].data.year).toBe(2026);
    expect(mock.history.post[0].data.month).toBe(5);
  });
});

describe('fetchFlowInstanceList - 获取流程实例列表', () => {
  it('应正确返回流程实例列表', async () => {
    const mockData = [{ id: 'f1', name: '流程实例1' }];
    mock.onGet(`${BASE_URL}/flow/task/list`).reply(200, mockData);
    const result = await fetchFlowInstanceList({ pageNo: 1, pageSize: 10 });
    expect(result.data).toHaveLength(1);
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/flow/task/list`).reply(200, []);
    const result = await fetchFlowInstanceList({});
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchFlowList - 获取流程实例列表(新版)', () => {
  it('应正确返回流程列表', async () => {
    const mockData = [{ id: 'f2', name: '新流程' }];
    mock.onGet(`${BASE_URL}/flow/instance/list`).reply(200, mockData);
    const result = await fetchFlowList({});
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchFlowCount - 获取流程实例统计', () => {
  it('应正确返回流程统计', async () => {
    const mockData = { todo: 3, done: 7, cc: 2 };
    mock.onGet(`${BASE_URL}/flow/instance/count`).reply(200, mockData);
    const result = await fetchFlowCount({});
    expect(result.data.todo).toBe(3);
  });
});

describe('fetchFlowStatistics - 获取流程统计数据', () => {
  it('应正确返回统计数据', async () => {
    const mockData = { todo: 5, done: 10, cc: 3, start: 20 };
    mock.onGet(`${BASE_URL}/flow/instance/statistics`).reply(200, mockData);
    const result = await fetchFlowStatistics();
    expect(result.data.todo).toBe(5);
  });
});

describe('fetchMeetingList - 获取会议列表', () => {
  it('应正确返回会议列表', async () => {
    const mockData = [{ id: 'm1', title: '会议1' }];
    mock.onGet(`${BASE_URL}/oa/meeting/list`).reply(200, mockData);
    const result = await fetchMeetingList({ pageNum: 1, pageSize: 10 });
    expect(result.data).toHaveLength(1);
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/oa/meeting/list`).reply(200, []);
    const result = await fetchMeetingList({});
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchMeetingCount - 获取会议统计', () => {
  it('应正确返回会议统计', async () => {
    const mockData = { total: 10, today: 2 };
    mock.onGet(`${BASE_URL}/oa/meeting/count`).reply(200, mockData);
    const result = await fetchMeetingCount();
    expect(result.data.total).toBe(10);
  });
});

describe('fetchMeetingDetail - 获取会议详情', () => {
  it('应正确返回会议详情', async () => {
    const mockData = { id: 'm1', title: '会议详情' };
    mock.onGet(`${BASE_URL}/oa/meeting/m1`).reply(200, mockData);
    const result = await fetchMeetingDetail('m1');
    expect(result.data.title).toBe('会议详情');
  });
});

describe('fetchScheduleList - 获取日程列表', () => {
  it('应正确返回日程列表', async () => {
    const mockData = [{ id: 's1', title: '日程1' }];
    mock.onGet(`${BASE_URL}/oa/schedule/list`).reply(200, mockData);
    const result = await fetchScheduleList({ pageNum: 1, pageSize: 10 });
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchMySchedules - 获取我的日程', () => {
  it('应正确返回我的日程', async () => {
    const mockData = [{ id: 's2', title: '我的日程' }];
    mock.onGet(`${BASE_URL}/oa/schedule/my`).reply(200, mockData);
    const result = await fetchMySchedules({});
    expect(result.data).toHaveLength(1);
  });
});

describe('saveSchedule - 保存日程', () => {
  it('应正确保存日程', async () => {
    mock.onPost(`${BASE_URL}/oa/schedule`).reply(200, { code: 200 });
    const result = await saveSchedule({ title: '新日程' });
    expect(result).toBeDefined();
  });
});

describe('deleteSchedule - 删除日程', () => {
  it('应正确删除日程', async () => {
    mock.onDelete(`${BASE_URL}/oa/schedule/s1`).reply(200);
    await expect(deleteSchedule('s1')).resolves.toBeDefined();
  });
});

describe('fetchCheckInList - 获取打卡记录', () => {
  it('应正确返回打卡记录', async () => {
    const mockData = [{ id: 'c1', userId: 1, checkTime: '2026-04-01 09:00' }];
    mock.onGet(`${BASE_URL}/oa/checkin/list`).reply(200, mockData);
    const result = await fetchCheckInList({ pageNum: 1, pageSize: 10 });
    expect(result.data).toHaveLength(1);
  });
});

describe('addCheckIn - 打卡', () => {
  it('应正确打卡', async () => {
    mock.onPost(`${BASE_URL}/oa/checkin/add`).reply(200, { code: 200 });
    const result = await addCheckIn({ locationId: 'loc-1' });
    expect(result).toBeDefined();
  });

  it('应发送打卡数据', async () => {
    mock.onPost(`${BASE_URL}/oa/checkin/add`).reply(200, {});
    await addCheckIn({ locationId: 'loc-2', type: 'normal' });
    expect(mock.history.post[0].data.locationId).toBe('loc-2');
  });
});

describe('fetchCheckInStatistics - 获取打卡统计', () => {
  it('应正确返回打卡统计', async () => {
    const mockData = { totalDays: 22, normalDays: 20, lateDays: 2 };
    mock.onGet(`${BASE_URL}/oa/checkin/statistics`).reply(200, mockData);
    const result = await fetchCheckInStatistics({ startDate: '2026-04-01', endDate: '2026-04-30' });
    expect(result.data.totalDays).toBe(22);
  });
});

describe('fetchCheckDataByUser - 获取用户打卡数据', () => {
  it('应正确返回用户打卡数据', async () => {
    const mockData = [{ id: 'c1', checkTime: '09:00' }];
    mock.onGet(`${BASE_URL}/oa/checkin/dataByUser`).reply(200, mockData);
    const result = await fetchCheckDataByUser(1);
    expect(result.data).toHaveLength(1);
  });

  it('应传递用户ID参数', async () => {
    mock.onGet(`${BASE_URL}/oa/checkin/dataByUser`).reply(200, []);
    await fetchCheckDataByUser(123);
    expect(mock.history.get[0].params.userId).toBe(123);
  });
});

describe('fetchDutyList - 获取值班列表', () => {
  it('应正确返回值班列表', async () => {
    const mockData = [{ id: 'd1', dutyDate: '2026-04-01' }];
    mock.onGet(`${BASE_URL}/oa/duty/list`).reply(200, mockData);
    const result = await fetchDutyList({ pageNum: 1, pageSize: 10 });
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchOndutyList - 获取值班表', () => {
  it('应正确返回值班表', async () => {
    const mockData = [{ id: 'd2', userId: 1 }];
    mock.onGet(`${BASE_URL}/oa/duty/ondutyList`).reply(200, mockData);
    const result = await fetchOndutyList(2026, 4);
    expect(result.data).toHaveLength(1);
  });

  it('应传递年月参数', async () => {
    mock.onGet(`${BASE_URL}/oa/duty/ondutyList`).reply(200, []);
    await fetchOndutyList(2026, 5);
    expect(mock.history.get[0].params.year).toBe(2026);
    expect(mock.history.get[0].params.month).toBe(5);
  });
});

describe('updateOnduty - 更新值班记录', () => {
  it('应正确更新值班记录', async () => {
    mock.onPut(`${BASE_URL}/oa/duty/update/d1`).reply(200, { code: 200 });
    const result = await updateOnduty('d1', { dutyDate: '2026-04-02' });
    expect(result).toBeDefined();
  });
});

describe('fetchRankingList - 获取排行榜', () => {
  it('应正确返回排行榜', async () => {
    const mockData = [{ rank: 1, userName: '张三', score: 100 }];
    mock.onGet(`${BASE_URL}/oa/ranking/list`).reply(200, mockData);
    const result = await fetchRankingList({ type: 'score' });
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchNewsList - 获取新闻列表', () => {
  it('应正确返回新闻列表', async () => {
    const mockData = [{ id: 'n1', title: '新闻1' }];
    mock.onGet(`${BASE_URL}/oa/news/list`).reply(200, mockData);
    const result = await fetchNewsList({ pageNum: 1, pageSize: 10 });
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchNewsCategoryList - 获取新闻分类', () => {
  it('应正确返回新闻分类', async () => {
    const mockData = [{ id: 'c1', name: '公司新闻' }];
    mock.onGet(`${BASE_URL}/oa/news/categoryList`).reply(200, mockData);
    const result = await fetchNewsCategoryList();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchNewsDetail - 获取新闻详情', () => {
  it('应正确返回新闻详情', async () => {
    const mockData = { id: 'n1', title: '新闻详情' };
    mock.onGet(`${BASE_URL}/oa/news/n1`).reply(200, mockData);
    const result = await fetchNewsDetail('n1');
    expect(result.data.title).toBe('新闻详情');
  });
});

describe('publishNews - 发布新闻', () => {
  it('应正确发布新闻', async () => {
    mock.onPost(`${BASE_URL}/oa/news/publish`).reply(200, { code: 200 });
    const result = await publishNews({ title: '新新闻' });
    expect(result).toBeDefined();
  });
});

describe('fetchKanbanBoard - 获取看板数据', () => {
  it('应正确返回看板数据', async () => {
    const mockData = { columns: [{ id: 'col1', name: '待办', tasks: [] }] };
    mock.onGet(`${BASE_URL}/oa/kanban/board`).reply(200, mockData);
    const result = await fetchKanbanBoard('p1');
    expect(result.data.columns).toBeDefined();
  });

  it('应传递项目ID参数', async () => {
    mock.onGet(`${BASE_URL}/oa/kanban/board`).reply(200, {});
    await fetchKanbanBoard('proj-123');
    expect(mock.history.get[0].params.projectId).toBe('proj-123');
  });
});

describe('fetchKanbanColumns - 获取看板列', () => {
  it('应正确返回看板列', async () => {
    const mockData = [{ id: 'col1', name: '待办' }];
    mock.onGet(`${BASE_URL}/oa/kanban/columns`).reply(200, mockData);
    const result = await fetchKanbanColumns();
    expect(result.data).toHaveLength(1);
  });
});

describe('moveTaskToColumn - 移动任务到指定列', () => {
  it('应正确移动任务', async () => {
    mock.onPut(`${BASE_URL}/oa/kanban/move`).reply(200, { code: 200 });
    const result = await moveTaskToColumn('t1', 'col2');
    expect(result).toBeDefined();
  });

  it('应传递任务和列ID', async () => {
    mock.onPut(`${BASE_URL}/oa/kanban/move`).reply(200, {});
    await moveTaskToColumn('task-123', 'col-456');
    expect(mock.history.put[0].params.taskId).toBe('task-123');
    expect(mock.history.put[0].params.columnId).toBe('col-456');
  });
});

describe('fetchGanttData - 获取甘特图数据', () => {
  it('应正确返回甘特图数据', async () => {
    const mockData = [{ id: 'g1', name: '任务1', startDate: '2026-04-01' }];
    mock.onGet(`${BASE_URL}/oa/gantt/data`).reply(200, mockData);
    const result = await fetchGanttData('p1');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchHomeInit - 首页初始化', () => {
  it('应正确返回首页数据', async () => {
    const mockData = { apps: [{ id: 'a1', name: '应用1' }] };
    mock.onGet(`${BASE_URL}/oa/home/init`).reply(200, mockData);
    const result = await fetchHomeInit({ panelId: 'panel-1' });
    expect(result.data.apps).toHaveLength(1);
  });
});

describe('fetchUserHomePanel - 获取用户首页面板', () => {
  it('应正确返回用户面板', async () => {
    const mockData = { panelData: [{ id: 'item1' }] };
    mock.onGet(`${BASE_URL}/oa/home/panel`).reply(200, mockData);
    const result = await fetchUserHomePanel();
    expect(result.data.panelData).toHaveLength(1);
  });
});

describe('fetchHomePanelById - 获取指定面板', () => {
  it('应正确返回指定面板', async () => {
    const mockData = { panelData: [{ id: 'item2' }] };
    mock.onGet(`${BASE_URL}/oa/home/panelById`).reply(200, mockData);
    const result = await fetchHomePanelById('panel-2');
    expect(result.data.panelData).toHaveLength(1);
  });

  it('应传递面板ID参数', async () => {
    mock.onGet(`${BASE_URL}/oa/home/panelById`).reply(200, {});
    await fetchHomePanelById('panel-abc');
    expect(mock.history.get[0].params.panelId).toBe('panel-abc');
  });
});

describe('fetchUserInfo - 获取用户信息', () => {
  it('应正确返回用户信息', async () => {
    const mockData = { id: 1, name: '张三' };
    mock.onGet(`${BASE_URL}/system/user/info`).reply(200, mockData);
    const result = await fetchUserInfo(1);
    expect(result.data.name).toBe('张三');
  });

  it('应传递用户ID参数', async () => {
    mock.onGet(`${BASE_URL}/system/user/info`).reply(200, {});
    await fetchUserInfo(123);
    expect(mock.history.get[0].params.userid).toBe(123);
  });
});

describe('fetchCommentList - 获取评论列表', () => {
  it('应正确返回评论列表', async () => {
    const mockData = [{ id: 'c1', content: '评论1' }];
    mock.onGet(`${BASE_URL}/oa/comment/list`).reply(200, mockData);
    const result = await fetchCommentList('t1');
    expect(result.data).toHaveLength(1);
  });

  it('应传递任务ID参数', async () => {
    mock.onGet(`${BASE_URL}/oa/comment/list`).reply(200, []);
    await fetchCommentList('task-123');
    expect(mock.history.get[0].params.taskId).toBe('task-123');
  });
});

describe('addComment - 添加评论', () => {
  it('应正确添加评论', async () => {
    mock.onPost(`${BASE_URL}/oa/comment/add`).reply(200, { code: 200 });
    const result = await addComment('t1', '这是一条评论');
    expect(result).toBeDefined();
  });

  it('应发送评论数据', async () => {
    mock.onPost(`${BASE_URL}/oa/comment/add`).reply(200, {});
    await addComment('task-123', '测试评论内容');
    expect(mock.history.post[0].data.taskId).toBe('task-123');
    expect(mock.history.post[0].data.content).toBe('测试评论内容');
  });
});

describe('likeComment - 点赞评论', () => {
  it('应正确点赞评论', async () => {
    mock.onPost(`${BASE_URL}/oa/comment/like`).reply(200, { code: 200 });
    const result = await likeComment('c1');
    expect(result).toBeDefined();
  });

  it('应传递评论ID参数', async () => {
    mock.onPost(`${BASE_URL}/oa/comment/like`).reply(200, {});
    await likeComment('comment-456');
    expect(mock.history.post[0].params.commentId).toBe('comment-456');
  });
});

describe('fetchProjectAnalysisData - 获取项目分析数据', () => {
  it('应正确返回分析数据', async () => {
    const mockData = { totalTasks: 100, completedTasks: 80 };
    mock.onGet(`${BASE_URL}/oa/project/analysis`).reply(200, mockData);
    const result = await fetchProjectAnalysisData();
    expect(result.data.totalTasks).toBe(100);
  });
});

describe('fetchProjectHomeData - 获取首页综合数据', () => {
  it('应正确返回首页综合数据', async () => {
    const mockData = { statistics: {}, taskCount: {}, flowCount: {} };
    mock.onGet(`${BASE_URL}/oa/project/homeData`).reply(200, mockData);
    const result = await fetchProjectHomeData();
    expect(result.data.statistics).toBeDefined();
  });
});

describe('deleteTask - 删除任务', () => {
  it('应正确删除任务', async () => {
    mock.onDelete(`${BASE_URL}/oa/task/t1`).reply(200);
    await expect(deleteTask('t1')).resolves.toBeDefined();
  });

  it('应传递任务ID', async () => {
    mock.onDelete(`${BASE_URL}/oa/task/task-999`).reply(200);
    await deleteTask('task-999');
    expect(mock.history.delete[0].url).toContain('task-999');
  });
});

describe('fetchMemberWorkload - 获取项目成员工作量统计', () => {
  it('应正确返回工作量统计', async () => {
    const mockData = [{ userId: 1, userName: '张三', taskCount: 10 }];
    mock.onGet(`${BASE_URL}/oa/project/member/workload/p1`).reply(200, mockData);
    const result = await fetchMemberWorkload('p1');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchTaskStatistics - 获取任务统计数据', () => {
  it('应正确返回任务统计', async () => {
    const mockData = { total: 50, completed: 30, overdue: 5 };
    mock.onGet(`${BASE_URL}/oa/task/statistics`).reply(200, mockData);
    const result = await fetchTaskStatistics('p1');
    expect(result.data.total).toBe(50);
  });

  it('应传递项目ID参数', async () => {
    mock.onGet(`${BASE_URL}/oa/task/statistics`).reply(200, {});
    await fetchTaskStatistics('proj-123');
    expect(mock.history.get[0].params.projectId).toBe('proj-123');
  });
});

describe('fetchMemberList - 获取成员列表', () => {
  it('应正确返回成员列表', async () => {
    const mockData = [{ userId: 1, userName: '成员1' }];
    mock.onGet(`${BASE_URL}/oa/project/member/list`).reply(200, mockData);
    const result = await fetchMemberList({ projectId: 'p1' });
    expect(result.data).toHaveLength(1);
  });
});

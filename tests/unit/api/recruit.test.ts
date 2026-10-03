/**
 * 招聘管理 API 测试
 * @description 测试 recruit.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchAuditResume,
  fetchCancelApply,
  fetchCreateRecruit,
  fetchDeleteRecruit,
  fetchDeleteResume,
  fetchEducationList,
  fetchHotRecruitList,
  fetchMyResumeList,
  fetchPostTypeList,
  fetchPublicRecruitDetail,
  fetchPublicRecruitList,
  fetchRecruitDetail,
  fetchRecruitList,
  fetchResumeDetail,
  fetchResumeList,
  fetchResumeStatistics,
  fetchSalaryUnitList,
  fetchSubmitResume,
  fetchUpdateRecruit,
  fetchUpdateRecruitStatus,
  fetchUpdateResume,
  fetchWorkYearsList
} from '@/service/api/recruit';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

describe('fetchRecruitList - 获取招聘信息列表', () => {
  it('应正确返回招聘信息列表', async () => {
    const mockData = { code: 200, data: { list: [{ id: 1, postName: '前端工程师' }], total: 1 } };
    mock.onGet(`${BASE_URL}/oa/recruit/post/list`).reply(200, mockData);
    const result = await fetchRecruitList({ pageNum: 1, pageSize: 10 });
    expect(result.data?.data?.list).toHaveLength(1);
  });

  it('应支持筛选参数', async () => {
    mock.onGet(`${BASE_URL}/oa/recruit/post/list`).reply(200, { code: 200, data: { list: [], total: 0 } });
    await fetchRecruitList({ postName: '后端', status: 1 });
    expect(mock.history.get[0].params.postName).toBe('后端');
    expect(mock.history.get[0].params.status).toBe(1);
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/oa/recruit/post/list`).reply(200, { code: 200, data: { list: [], total: 0 } });
    const result = await fetchRecruitList({});
    expect(result.data?.data?.list).toHaveLength(0);
  });
});

describe('fetchRecruitDetail - 获取招聘信息详情', () => {
  it('应正确返回招聘信息详情', async () => {
    const mockData = { code: 200, data: { id: 1, postName: 'Java开发', salaryMin: 15000 } };
    mock.onGet(`${BASE_URL}/oa/recruit/post/1`).reply(200, mockData);
    const result = await fetchRecruitDetail(1);
    expect(result.data?.data?.postName).toBe('Java开发');
  });

  it('应支持字符串ID', async () => {
    mock.onGet(`${BASE_URL}/oa/recruit/post/rec-123`).reply(200, { code: 200, data: { id: 'rec-123' } });
    const result = await fetchRecruitDetail('rec-123');
    expect(result.data?.data?.id).toBe('rec-123');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/oa/recruit/post/999`).reply(404);
    await expect(fetchRecruitDetail(999)).rejects.toThrow();
  });
});

describe('fetchCreateRecruit - 新增招聘信息', () => {
  it('应正确创建招聘信息', async () => {
    mock.onPost(`${BASE_URL}/oa/recruit/post`).reply(200, { code: 200, msg: 'success' });
    const result = await fetchCreateRecruit({ postName: '测试工程师' });
    expect(result.data?.code).toBe(200);
  });

  it('应发送正确的招聘信息数据', async () => {
    mock.onPost(`${BASE_URL}/oa/recruit/post`).reply(200, { code: 200 });
    await fetchCreateRecruit({ postName: '算法工程师', salaryMin: 20000, salaryMax: 40000 });
    expect(mock.history.post[0].data.postName).toBe('算法工程师');
  });

  it('应处理创建失败', async () => {
    mock.onPost(`${BASE_URL}/oa/recruit/post`).reply(500);
    await expect(fetchCreateRecruit({ postName: '失败岗位' })).rejects.toThrow();
  });
});

describe('fetchUpdateRecruit - 更新招聘信息', () => {
  it('应正确更新招聘信息', async () => {
    mock.onPut(`${BASE_URL}/oa/recruit/post`).reply(200, { code: 200, msg: 'success' });
    const result = await fetchUpdateRecruit({ id: 1, postName: '已更新' });
    expect(result.data?.code).toBe(200);
  });

  it('应发送更新数据', async () => {
    mock.onPut(`${BASE_URL}/oa/recruit/post`).reply(200, { code: 200 });
    await fetchUpdateRecruit({ id: 2, postName: '修改岗位', salaryMin: 10000 });
    expect(mock.history.put[0].data.postName).toBe('修改岗位');
  });
});

describe('fetchDeleteRecruit - 删除招聘信息', () => {
  it('应正确删除招聘信息', async () => {
    mock.onDelete(`${BASE_URL}/oa/recruit/post/1`).reply(200, { code: 200, msg: 'success' });
    await expect(fetchDeleteRecruit(1)).resolves.toBeDefined();
  });

  it('应传递正确的ID', async () => {
    mock.onDelete(`${BASE_URL}/oa/recruit/post/rec-abc`).reply(200, { code: 200 });
    await fetchDeleteRecruit('rec-abc');
    expect(mock.history.delete[0].url).toContain('rec-abc');
  });
});

describe('fetchUpdateRecruitStatus - 更新招聘信息状态', () => {
  it('应正确更新状态', async () => {
    mock.onPut(`${BASE_URL}/oa/recruit/post/1/status`).reply(200, { code: 200 });
    const result = await fetchUpdateRecruitStatus(1, 1);
    expect(result.data?.code).toBe(200);
  });

  it('应发送状态参数', async () => {
    mock.onPut(`${BASE_URL}/oa/recruit/post/2/status`).reply(200, { code: 200 });
    await fetchUpdateRecruitStatus(2, 2);
    expect(mock.history.put[0].params.status).toBe(2);
  });
});

describe('fetchPublicRecruitList - 获取公开招聘信息列表', () => {
  it('应正确返回公开列表', async () => {
    const mockData = { code: 200, data: { list: [{ id: 1, postName: '公开岗位' }], total: 1 } };
    mock.onGet(`${BASE_URL}/oa/recruit/post/public/list`).reply(200, mockData);
    const result = await fetchPublicRecruitList({});
    expect(result.data?.data?.list).toHaveLength(1);
  });
});

describe('fetchPublicRecruitDetail - 获取公开招聘信息详情', () => {
  it('应正确返回公开详情', async () => {
    const mockData = { code: 200, data: { id: 1, postName: '公开详情' } };
    mock.onGet(`${BASE_URL}/oa/recruit/post/public/1`).reply(200, mockData);
    const result = await fetchPublicRecruitDetail(1);
    expect(result.data?.data?.postName).toBe('公开详情');
  });
});

describe('fetchHotRecruitList - 获取热门岗位', () => {
  it('应正确返回热门岗位', async () => {
    const mockData = { code: 200, data: { list: [{ id: 1, postName: '热门前端', viewCount: 500 }], total: 1 } };
    mock.onGet(`${BASE_URL}/oa/recruit/post/hot`).reply(200, mockData);
    const result = await fetchHotRecruitList({ limit: 10 });
    expect(result.data?.data?.list).toHaveLength(1);
  });

  it('应发送数量限制参数', async () => {
    mock.onGet(`${BASE_URL}/oa/recruit/post/hot`).reply(200, { code: 200, data: { list: [], total: 0 } });
    await fetchHotRecruitList({ limit: 5 });
    expect(mock.history.get[0].params.limit).toBe(5);
  });
});

describe('fetchResumeList - 获取简历列表', () => {
  it('应正确返回简历列表', async () => {
    const mockData = { code: 200, data: { list: [{ id: 1, name: '张三' }], total: 1 } };
    mock.onGet(`${BASE_URL}/oa/recruit/resume/list`).reply(200, mockData);
    const result = await fetchResumeList({ pageNum: 1, pageSize: 10 });
    expect(result.data?.data?.list).toHaveLength(1);
  });

  it('应支持筛选参数', async () => {
    mock.onGet(`${BASE_URL}/oa/recruit/resume/list`).reply(200, { code: 200, data: { list: [], total: 0 } });
    await fetchResumeList({ auditStatus: 1, name: '李四' });
    expect(mock.history.get[0].params.auditStatus).toBe(1);
    expect(mock.history.get[0].params.name).toBe('李四');
  });
});

describe('fetchResumeDetail - 获取简历详情', () => {
  it('应正确返回简历详情', async () => {
    const mockData = { code: 200, data: { id: 1, name: '王五', phone: '13800138000' } };
    mock.onGet(`${BASE_URL}/oa/recruit/resume/1`).reply(200, mockData);
    const result = await fetchResumeDetail(1);
    expect(result.data?.data?.name).toBe('王五');
  });
});

describe('fetchSubmitResume - 提交简历', () => {
  it('应正确提交简历', async () => {
    mock.onPost(`${BASE_URL}/oa/recruit/resume`).reply(200, { code: 200, msg: 'success' });
    const result = await fetchSubmitResume({ name: '求职者', phone: '13900139000' });
    expect(result.data?.code).toBe(200);
  });

  it('应发送完整的简历数据', async () => {
    mock.onPost(`${BASE_URL}/oa/recruit/resume`).reply(200, { code: 200 });
    await fetchSubmitResume({ name: '新简历', phone: '13900139001', education: '本科' });
    expect(mock.history.post[0].data.name).toBe('新简历');
    expect(mock.history.post[0].data.education).toBe('本科');
  });
});

describe('fetchUpdateResume - 更新简历', () => {
  it('应正确更新简历', async () => {
    mock.onPut(`${BASE_URL}/oa/recruit/resume`).reply(200, { code: 200 });
    const result = await fetchUpdateResume({ id: 1, name: '已更新' });
    expect(result.data?.code).toBe(200);
  });
});

describe('fetchDeleteResume - 删除简历', () => {
  it('应正确删除简历', async () => {
    mock.onDelete(`${BASE_URL}/oa/recruit/resume/1`).reply(200, { code: 200 });
    await expect(fetchDeleteResume(1)).resolves.toBeDefined();
  });
});

describe('fetchAuditResume - 审核简历', () => {
  it('应正确审核简历', async () => {
    mock.onPut(`${BASE_URL}/oa/recruit/resume/1/audit`).reply(200, { code: 200 });
    const result = await fetchAuditResume(1, 1, '审核通过');
    expect(result.data?.code).toBe(200);
  });

  it('应发送审核参数', async () => {
    mock.onPut(`${BASE_URL}/oa/recruit/resume/2/audit`).reply(200, { code: 200 });
    await fetchAuditResume(2, 2, '不符合要求');
    expect(mock.history.put[0].data.auditStatus).toBe(2);
    expect(mock.history.put[0].data.auditOpinion).toBe('不符合要求');
  });
});

describe('fetchMyResumeList - 获取我的投递记录', () => {
  it('应正确返回投递记录', async () => {
    const mockData = { code: 200, data: { list: [{ id: 1, targetPostName: '前端工程师' }], total: 1 } };
    mock.onGet(`${BASE_URL}/oa/recruit/resume/my`).reply(200, mockData);
    const result = await fetchMyResumeList({});
    expect(result.data?.data?.list).toHaveLength(1);
  });
});

describe('fetchCancelApply - 取消投递', () => {
  it('应正确取消投递', async () => {
    mock.onPut(`${BASE_URL}/oa/recruit/resume/1/cancel`).reply(200, { code: 200 });
    const result = await fetchCancelApply(1);
    expect(result.data?.code).toBe(200);
  });
});

describe('fetchResumeStatistics - 获取简历统计', () => {
  it('应正确返回简历统计', async () => {
    const mockData = { code: 200, data: { total: 100, pending: 30, passed: 50, rejected: 20, todayApply: 5 } };
    mock.onGet(`${BASE_URL}/oa/recruit/resume/statistics`).reply(200, mockData);
    const result = await fetchResumeStatistics();
    expect(result.data?.data?.total).toBe(100);
    expect(result.data?.data?.pending).toBe(30);
  });

  it('应处理空数据', async () => {
    mock
      .onGet(`${BASE_URL}/oa/recruit/resume/statistics`)
      .reply(200, { code: 200, data: { total: 0, pending: 0, passed: 0, rejected: 0, todayApply: 0 } });
    const result = await fetchResumeStatistics();
    expect(result.data?.data?.total).toBe(0);
  });
});

describe('fetchPostTypeList - 获取职位类型列表', () => {
  it('应正确返回职位类型列表', async () => {
    const mockData = {
      code: 200,
      data: [
        { value: 'fulltime', label: '全职' },
        { value: 'parttime', label: '兼职' }
      ]
    };
    mock.onGet(`${BASE_URL}/system/dict/data/type/recruit_post_type`).reply(200, mockData);
    const result = await fetchPostTypeList();
    expect(result.data?.data).toHaveLength(2);
  });
});

describe('fetchEducationList - 获取学历要求列表', () => {
  it('应正确返回学历列表', async () => {
    const mockData = { code: 200, data: [{ value: 'bachelor', label: '本科' }] };
    mock.onGet(`${BASE_URL}/system/dict/data/type/sys_education`).reply(200, mockData);
    const result = await fetchEducationList();
    expect(result.data?.data).toHaveLength(1);
  });
});

describe('fetchWorkYearsList - 获取工作年限列表', () => {
  it('应正确返回工作年限列表', async () => {
    const mockData = { code: 200, data: [{ value: '1-3', label: '1-3年' }] };
    mock.onGet(`${BASE_URL}/system/dict/data/type/work_years`).reply(200, mockData);
    const result = await fetchWorkYearsList();
    expect(result.data?.data).toHaveLength(1);
  });
});

describe('fetchSalaryUnitList - 获取薪资单位列表', () => {
  it('应正确返回薪资单位列表', async () => {
    const mockData = {
      code: 200,
      data: [
        { value: 'monthly', label: '月薪' },
        { value: 'yearly', label: '年薪' }
      ]
    };
    mock.onGet(`${BASE_URL}/system/dict/data/type/salary_unit`).reply(200, mockData);
    const result = await fetchSalaryUnitList();
    expect(result.data?.data).toHaveLength(2);
  });
});

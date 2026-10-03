/**
 * 问卷管理 API 测试
 * @description 测试 questionnaire.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  QuestionnaireState,
  closeQuestionnaire,
  createQuestionnaire,
  delQuestion,
  deleteQuestionnaire,
  editQuestionnaire,
  exportQuestionnaireData,
  findMyAlreadyInvolved,
  findMyInvolved,
  findUserAnswer,
  getAllQuestionnaire,
  getHomeTotalNum,
  getMyInitiated,
  getQuestionExcel,
  getQuestionStatistics,
  getQuestionSumExcel,
  getQuestionnaireDetail,
  getQuestionnaireList,
  getQuestionnaireParticipants,
  getQuestionnaireStatistics,
  getQuestionnaireStatisticsOverview,
  getQuestionnaireStatistics_old,
  previewQuestionnaire,
  publishQuestionnaire,
  saveQuestion,
  submitAnswer,
  updateQuestionnaire,
  updateQuestionnaireState
} from '@/service/api/questionnaire';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

describe('getQuestionnaireList - 获取问卷列表', () => {
  it('应正确返回问卷列表', async () => {
    const mockData = { list: [{ id: 1, title: '问卷A' }], total: 1, pageNo: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/community/questionnaire/list`).reply(200, mockData);
    const result = await getQuestionnaireList({ pageNo: 1, pageSize: 10 });
    expect(result.data.list).toHaveLength(1);
    expect(result.data.total).toBe(1);
  });

  it('应支持筛选参数', async () => {
    mock.onGet(`${BASE_URL}/community/questionnaire/list`).reply(200, { list: [], total: 0, pageNo: 1, pageSize: 10 });
    await getQuestionnaireList({ keyword: '测试', state: QuestionnaireState.PUBLISHED });
    expect(mock.history.get[0].params.keyword).toBe('测试');
    expect(mock.history.get[0].params.state).toBe(QuestionnaireState.PUBLISHED);
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/community/questionnaire/list`).reply(200, { list: [], total: 0, pageNo: 1, pageSize: 10 });
    const result = await getQuestionnaireList({ pageNo: 1, pageSize: 10 });
    expect(result.data.list).toHaveLength(0);
  });
});

describe('getQuestionnaireDetail - 获取问卷详情', () => {
  it('应正确返回问卷详情', async () => {
    const mockData = { id: 1, title: '问卷详情', questionList: [] };
    mock.onGet(`${BASE_URL}/community/questionnaire/1`).reply(200, mockData);
    const result = await getQuestionnaireDetail(1);
    expect(result.data.title).toBe('问卷详情');
    expect(result.data.questionList).toBeDefined();
  });

  it('应支持字符串类型ID', async () => {
    mock.onGet(`${BASE_URL}/community/questionnaire/q-123`).reply(200, { id: 'q-123', title: '测试' });
    const result = await getQuestionnaireDetail('q-123');
    expect(result.data.id).toBe('q-123');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/community/questionnaire/999`).reply(404);
    await expect(getQuestionnaireDetail(999)).rejects.toThrow();
  });
});

describe('createQuestionnaire - 创建问卷', () => {
  it('应正确创建问卷', async () => {
    mock.onPost(`${BASE_URL}/community/questionnaire`).reply(200, { code: 200, data: { id: 1 } });
    const result = await createQuestionnaire({ title: '新问卷' });
    expect(result.data.id).toBe(1);
  });

  it('应发送正确的问卷数据', async () => {
    mock.onPost(`${BASE_URL}/community/questionnaire`).reply(200, { code: 200, data: { id: 2 } });
    await createQuestionnaire({ title: '测试问卷', synopsis: '描述' });
    expect(mock.history.post[0].data.title).toBe('测试问卷');
  });

  it('应处理创建失败', async () => {
    mock.onPost(`${BASE_URL}/community/questionnaire`).reply(500);
    await expect(createQuestionnaire({ title: '失败' })).rejects.toThrow();
  });
});

describe('updateQuestionnaire - 更新问卷', () => {
  it('应正确更新问卷', async () => {
    mock.onPut(`${BASE_URL}/community/questionnaire/1`).reply(200, { code: 200 });
    const result = await updateQuestionnaire(1, { title: '已更新' });
    expect(result).toBeDefined();
  });

  it('应发送正确的更新数据', async () => {
    mock.onPut(`${BASE_URL}/community/questionnaire/1`).reply(200, {});
    await updateQuestionnaire(1, { title: '修改标题', synopsis: '修改描述' });
    expect(mock.history.put[0].data.title).toBe('修改标题');
  });

  it('应处理更新失败', async () => {
    mock.onPut(`${BASE_URL}/community/questionnaire/1`).reply(500);
    await expect(updateQuestionnaire(1, { title: '更新失败' })).rejects.toThrow();
  });
});

describe('deleteQuestionnaire - 删除问卷', () => {
  it('应正确删除问卷', async () => {
    mock.onDelete(`${BASE_URL}/community/questionnaire/1`).reply(200, { code: 200 });
    await expect(deleteQuestionnaire(1)).resolves.toBeDefined();
  });

  it('应传递正确的问卷ID', async () => {
    mock.onDelete(`${BASE_URL}/community/questionnaire/q-abc`).reply(200);
    await deleteQuestionnaire('q-abc');
    expect(mock.history.delete[0].url).toContain('q-abc');
  });
});

describe('publishQuestionnaire - 发布问卷', () => {
  it('应正确发布问卷', async () => {
    mock.onPost(`${BASE_URL}/community/questionnaire/1/publish`).reply(200, { code: 200 });
    const result = await publishQuestionnaire(1);
    expect(result).toBeDefined();
  });

  it('应处理发布失败', async () => {
    mock.onPost(`${BASE_URL}/community/questionnaire/1/publish`).reply(500);
    await expect(publishQuestionnaire(1)).rejects.toThrow();
  });
});

describe('closeQuestionnaire - 关闭问卷', () => {
  it('应正确关闭问卷', async () => {
    mock.onPost(`${BASE_URL}/community/questionnaire/1/close`).reply(200, { code: 200 });
    const result = await closeQuestionnaire(1);
    expect(result).toBeDefined();
  });
});

describe('getQuestionnaireStatistics - 获取问卷统计', () => {
  it('应正确返回问卷统计', async () => {
    const mockData = { totalCount: 100, participantCount: 80, submitCount: 75, answerRate: 0.75 };
    mock.onGet(`${BASE_URL}/community/questionnaire/1/statistics`).reply(200, mockData);
    const result = await getQuestionnaireStatistics(1);
    expect(result.data.totalCount).toBe(100);
    expect(result.data.participantCount).toBe(80);
  });
});

describe('getQuestionStatistics - 获取题目统计', () => {
  it('应正确返回题目统计', async () => {
    const mockData = [{ questionId: 1, problem: '问题1', options: [] }];
    mock.onGet(`${BASE_URL}/community/questionnaire/1/question-stats`).reply(200, mockData);
    const result = await getQuestionStatistics(1);
    expect(result.data).toHaveLength(1);
  });
});

describe('getQuestionnaireParticipants - 获取参与人员', () => {
  it('应正确返回参与人员列表', async () => {
    const mockData = { list: [{ userId: 'u1', userName: '用户1' }], total: 1, pageNo: 1, pageSize: 20 };
    mock.onGet(`${BASE_URL}/community/questionnaire/1/participants`).reply(200, mockData);
    const result = await getQuestionnaireParticipants(1);
    expect(result.data.list).toHaveLength(1);
  });

  it('应支持分页参数', async () => {
    mock
      .onGet(`${BASE_URL}/community/questionnaire/1/participants`)
      .reply(200, { list: [], total: 0, pageNo: 2, pageSize: 20 });
    await getQuestionnaireParticipants(1, 2, 20);
    expect(mock.history.get[0].params.pageNo).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });
});

describe('getQuestionnaireStatisticsOverview - 获取问卷统计概览', () => {
  it('应正确返回统计概览', async () => {
    const mockData = {
      totalQuestionnaires: 50,
      activeQuestionnaires: 20,
      totalParticipants: 500,
      totalSubmissions: 1000
    };
    mock.onGet(`${BASE_URL}/community/questionnaire/statistics`).reply(200, mockData);
    const result = await getQuestionnaireStatisticsOverview();
    expect(result.data.totalQuestionnaires).toBe(50);
  });
});

describe('exportQuestionnaireData - 导出问卷结果', () => {
  it('应正确导出问卷数据', async () => {
    const blobData = new Blob(['姓名,分数\n张三,90'], { type: 'application/vnd.ms-excel' });
    mock.onGet(`${BASE_URL}/community/questionnaire/export/1`).reply(200, blobData);
    const result = await exportQuestionnaireData(1);
    expect(result).toBeDefined();
  });
});

describe('getAllQuestionnaire - 旧版获取所有问卷 (兼容API)', () => {
  it('应正确获取问卷列表', async () => {
    const mockData = { list: [{ id: 1, title: '旧版问卷' }], total: 1 };
    mock.onPost(`${BASE_URL}/admin/questionnaire/getAllQuestionnaire`).reply(200, mockData);
    const result = await getAllQuestionnaire({});
    expect(result.data.list).toHaveLength(1);
  });
});

describe('editQuestionnaire - 旧版编辑问卷 (兼容API)', () => {
  it('应正确获取问卷详情', async () => {
    mock.onGet(`${BASE_URL}/community/questionnaire/1`).reply(200, { id: 1, title: '旧版详情' });
    const result = await editQuestionnaire({ id: '1' });
    expect(result.data.id).toBe(1);
  });
});

describe('saveQuestion - 旧版保存问卷 (兼容API)', () => {
  it('应正确创建问卷', async () => {
    mock.onPost(`${BASE_URL}/community/questionnaire`).reply(200, { code: 200, data: { id: 1 } });
    const result = await saveQuestion({ title: '新问卷' });
    expect(result.data.id).toBe(1);
  });

  it('应正确更新问卷', async () => {
    mock.onPut(`${BASE_URL}/community/questionnaire/1`).reply(200, { code: 200 });
    const result = await saveQuestion({ id: 1, title: '已更新' });
    expect(result).toBeDefined();
  });
});

describe('delQuestion - 旧版删除问卷 (兼容API)', () => {
  it('应正确删除问卷', async () => {
    mock.onDelete(`${BASE_URL}/community/questionnaire/1`).reply(200, { code: 200 });
    await expect(delQuestion({ id: '1' })).resolves.toBeDefined();
  });
});

describe('updateQuestionnaireState - 旧版更新问卷状态 (兼容API)', () => {
  it('应正确发布问卷', async () => {
    mock.onPost(`${BASE_URL}/community/questionnaire/1/publish`).reply(200, { code: 200 });
    const result = await updateQuestionnaireState({ id: '1', state: 2 });
    expect(result).toBeDefined();
  });

  it('应正确关闭问卷', async () => {
    mock.onPost(`${BASE_URL}/community/questionnaire/1/close`).reply(200, { code: 200 });
    const result = await updateQuestionnaireState({ id: '1', state: 4 });
    expect(result).toBeDefined();
  });

  it('应处理未知状态', async () => {
    await expect(updateQuestionnaireState({ id: '1', state: 99 })).rejects.toThrow('未知状态');
  });
});

describe('previewQuestionnaire - 旧版预览问卷 (兼容API)', () => {
  it('应正确预览问卷', async () => {
    mock.onGet(`${BASE_URL}/community/questionnaire/1`).reply(200, { id: 1, title: '预览' });
    const result = await previewQuestionnaire({ id: '1' });
    expect(result.data.id).toBe(1);
  });
});

describe('getHomeTotalNum - 旧版获取首页数据 (兼容API)', () => {
  it('应正确返回统计概览', async () => {
    const mockData = { totalQuestionnaires: 30 };
    mock.onGet(`${BASE_URL}/community/questionnaire/statistics`).reply(200, mockData);
    const result = await getHomeTotalNum();
    expect(result.data.totalQuestionnaires).toBe(30);
  });
});

describe('findMyInvolved - 旧版获取我参与的问卷 (兼容API)', () => {
  it('应正确返回我参与的问卷', async () => {
    const mockData = { list: [{ id: 1, state: 2 }], total: 1, pageNo: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/community/questionnaire/list`).reply(200, mockData);
    const result = await findMyInvolved({});
    expect(result.data.list).toHaveLength(1);
  });
});

describe('findMyAlreadyInvolved - 旧版获取我已参与的问卷 (兼容API)', () => {
  it('应正确返回已参与问卷', async () => {
    const mockData = { list: [], total: 0, pageNo: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/community/questionnaire/list`).reply(200, mockData);
    const result = await findMyAlreadyInvolved({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('getMyInitiated - 旧版获取我发起的问卷 (兼容API)', () => {
  it('应正确返回我发起的问卷', async () => {
    const mockData = { list: [{ id: 1, title: '我发起的' }], total: 1, pageNo: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/community/questionnaire/list`).reply(200, mockData);
    const result = await getMyInitiated({});
    expect(result.data.list).toHaveLength(1);
  });
});

describe('submitAnswer - 旧版提交问卷答案 (兼容API)', () => {
  it('应正确提交答案', async () => {
    mock.onPost(`${BASE_URL}/admin/questionnaire/submitAnswer`).reply(200, { code: 200 });
    const result = await submitAnswer({ questionnaireId: '1', answerList: [{ questionId: 1, answer: 'A' }] });
    expect(result).toBeDefined();
  });
});

describe('getQuestionnaireStatistics_old - 旧版获取问卷统计 (兼容API)', () => {
  it('应正确返回问卷统计', async () => {
    const mockData = { totalCount: 50 };
    mock.onGet(`${BASE_URL}/community/questionnaire/1/statistics`).reply(200, mockData);
    const result = await getQuestionnaireStatistics_old({ id: '1' });
    expect(result.data.totalCount).toBe(50);
  });
});

describe('findUserAnswer - 旧版获取用户答案 (兼容API)', () => {
  it('应正确返回用户答案', async () => {
    const mockData = { list: [{ questionId: 1, answer: 'B' }], total: 1 };
    mock.onGet(`${BASE_URL}/admin/questionnaire/findUserAnswer`).reply(200, mockData);
    const result = await findUserAnswer({ id: '1', pageNo: 1, pageSize: 20 });
    expect(result.data.list).toHaveLength(1);
  });
});

describe('getQuestionSumExcel - 旧版导出问卷结果 (兼容API)', () => {
  it('应正确导出问卷数据', async () => {
    const blobData = new Blob([''], { type: 'application/vnd.ms-excel' });
    mock.onGet(`${BASE_URL}/community/questionnaire/export/1`).reply(200, blobData);
    const result = await getQuestionSumExcel({ id: '1' });
    expect(result).toBeDefined();
  });
});

describe('getQuestionExcel - 旧版导入问卷Excel (兼容API)', () => {
  it('应正确获取导入模板', async () => {
    const mockData = { headers: ['姓名', '年龄'] };
    mock.onGet(`${BASE_URL}/admin/questionnaire/uploadFile`).reply(200, mockData);
    const result = await getQuestionExcel({ file: 'template.xlsx' });
    expect(result.data).toBeDefined();
  });
});

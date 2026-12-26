/**
 * 20261225-chenweihua：CSA 内控自评价 + 控制测试 数据出口（FE-W01-07 / FE-W01-08）。
 * 约束：与 api.ts / api-grc.ts 同手法——演示态走 ../demo/csa-test（同步内存库），后台态走 /audit/v1/** 接口，两态返回形状一致；
 *      接口报错原样抛出（页面展示加载失败），不静默回退演示数据；路径/方法/入参以契约 w1-csa-test.md 为准。
 */
import * as demo from '../demo/csa-test';
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import type {
  ControlTest,
  ControlTestCmd,
  ControlTestDetail,
  ControlTestPage,
  ControlTestQuery,
  CsaItem,
  CsaLaunchCmd,
  CsaQuestion,
  CsaQuestionCmd,
  CsaResponse,
  CsaReviewCmd,
  CsaScheme,
  CsaSchemeCmd,
  CsaSchemeDetail,
  CsaSchemePage,
  CsaSchemeQuery,
  CsaSubmitCmd,
  CsaSummary,
  CsaTask,
  CsaTaskPage,
  CsaTaskQuery,
  SampleExtractCmd,
  SampleExtractResult,
  SampleItem,
  TestExecuteCmd,
  TestSample
} from '../types/csa-test';

// 20261225-chenweihua：后台态这些字段可能是字符串数字，统一归一化后页面按 number 使用
registerNumericKeys([
  'weight',
  'score',
  'completionRate',
  'reviewedRate',
  'avgScore',
  'sampleSize',
  'sampleCount',
  'stepCount',
  'taskCount',
  'totalScore',
  'questionCount',
  'answeredCount',
  'submittedCount',
  'reviewedCount',
  'populationSize',
  'deviationCount',
  'evidenceRequired',
  'sort',
  'count',
  'isKeyControl',
  'deficiencyCandidate'
]);

export const csaTestApi = {
  csa: {
    schemePage: (params: CsaSchemeQuery): Promise<CsaSchemePage> =>
      via(
        () => demo.schemePage(params),
        () => http<CsaSchemePage>({ url: `${BASE}/csa/scheme/page`, method: 'get', params })
      ),
    schemeDetail: (id: string): Promise<CsaSchemeDetail> =>
      via(
        () => demo.schemeDetail(id),
        () => http<CsaSchemeDetail>({ url: `${BASE}/csa/scheme/${id}`, method: 'get' })
      ),
    schemeCreate: (data: CsaSchemeCmd): Promise<CsaScheme> =>
      via(
        () => demo.schemeCreate(data),
        () => http<CsaScheme>({ url: `${BASE}/csa/scheme/create`, method: 'post', data })
      ),
    schemeUpdate: (id: string, data: CsaSchemeCmd) =>
      via(
        () => {
          demo.schemeUpdate(id, data);
        },
        () => http({ url: `${BASE}/csa/scheme/${id}/update`, method: 'post', data })
      ),
    schemeStatus: (id: string, status: string) =>
      via(
        () => {
          demo.schemeStatus(id, status);
        },
        () => http({ url: `${BASE}/csa/scheme/${id}/status`, method: 'post', data: { status } })
      ),
    schemeLaunch: (id: string, data: CsaLaunchCmd): Promise<{ generated: number }> =>
      via(
        () => demo.schemeLaunch(id, data),
        () => http<{ generated: number }>({ url: `${BASE}/csa/scheme/${id}/launch`, method: 'post', data })
      ),
    questionList: (schemeId: string): Promise<CsaQuestion[]> =>
      via(
        () => demo.questionList(schemeId),
        () => http<CsaQuestion[]>({ url: `${BASE}/csa/scheme/${schemeId}/question/list`, method: 'get' })
      ),
    questionSave: (schemeId: string, data: CsaQuestionCmd): Promise<CsaQuestion> =>
      via(
        () => demo.questionSave(schemeId, data),
        () => http<CsaQuestion>({ url: `${BASE}/csa/scheme/${schemeId}/question/save`, method: 'post', data })
      ),
    questionRemove: (qid: string) =>
      via(
        () => {
          demo.questionRemove(qid);
        },
        () => http({ url: `${BASE}/csa/question/${qid}`, method: 'delete' })
      ),
    taskPage: (params: CsaTaskQuery): Promise<CsaTaskPage> =>
      via(
        () => demo.taskPage(params),
        () => http<CsaTaskPage>({ url: `${BASE}/csa/task/page`, method: 'get', params })
      ),
    taskDetail: (id: string): Promise<CsaTask> =>
      via(
        () => demo.taskDetail(id),
        () => http<CsaTask>({ url: `${BASE}/csa/task/${id}`, method: 'get' })
      ),
    responseList: (taskId: string): Promise<CsaResponse[]> =>
      via(
        () => demo.responseList(taskId),
        () => http<CsaResponse[]>({ url: `${BASE}/csa/task/${taskId}/response/list`, method: 'get' })
      ),
    draft: (id: string, data: CsaSubmitCmd): Promise<CsaTask> =>
      via(
        () => demo.draft(id, data),
        () => http<CsaTask>({ url: `${BASE}/csa/task/${id}/draft`, method: 'post', data })
      ),
    submit: (id: string, data: CsaSubmitCmd): Promise<CsaTask> =>
      via(
        () => demo.submit(id, data),
        () => http<CsaTask>({ url: `${BASE}/csa/task/${id}/submit`, method: 'post', data })
      ),
    review: (id: string, data: CsaReviewCmd): Promise<CsaTask> =>
      via(
        () => demo.review(id, data),
        () => http<CsaTask>({ url: `${BASE}/csa/task/${id}/review`, method: 'post', data })
      ),
    summary: (schemeId?: string): Promise<CsaSummary> =>
      via(
        () => demo.summary(schemeId),
        () => http<CsaSummary>({ url: `${BASE}/csa/summary`, method: 'get', params: { schemeId } })
      ),
    issueCandidates: (): Promise<CsaItem[]> =>
      via(
        () => demo.issueCandidates(),
        () => http<CsaItem[]>({ url: `${BASE}/csa/issue/candidates`, method: 'get' })
      )
  },

  test: {
    planPage: (params: ControlTestQuery): Promise<ControlTestPage> =>
      via(
        () => demo.planPage(params),
        () => http<ControlTestPage>({ url: `${BASE}/test/plan/page`, method: 'get', params })
      ),
    planDetail: (id: string): Promise<ControlTestDetail> =>
      via(
        () => demo.planDetail(id),
        () => http<ControlTestDetail>({ url: `${BASE}/test/plan/${id}`, method: 'get' })
      ),
    planCreate: (data: ControlTestCmd): Promise<ControlTest> =>
      via(
        () => demo.planCreate(data),
        () => http<ControlTest>({ url: `${BASE}/test/plan/create`, method: 'post', data })
      ),
    planUpdate: (id: string, data: ControlTestCmd) =>
      via(
        () => {
          demo.planUpdate(id, data);
        },
        () => http({ url: `${BASE}/test/plan/${id}/update`, method: 'post', data })
      ),
    planRemove: (id: string) =>
      via(
        () => {
          demo.planRemove(id);
        },
        () => http({ url: `${BASE}/test/plan/${id}`, method: 'delete' })
      ),
    execute: (id: string, data: TestExecuteCmd): Promise<ControlTest> =>
      via(
        () => demo.execute(id, data),
        () => http<ControlTest>({ url: `${BASE}/test/${id}/execute`, method: 'post', data })
      ),
    review: (id: string, data: CsaReviewCmd): Promise<ControlTest> =>
      via(
        () => demo.reviewTest(id, data),
        () => http<ControlTest>({ url: `${BASE}/test/${id}/review`, method: 'post', data })
      ),
    sampleList: (id: string): Promise<TestSample[]> =>
      via(
        () => demo.sampleList(id),
        () => http<TestSample[]>({ url: `${BASE}/test/${id}/sample/list`, method: 'get' })
      ),
    sampleSave: (id: string, data: SampleItem): Promise<TestSample> =>
      via(
        () => demo.sampleSave(id, data),
        () => http<TestSample>({ url: `${BASE}/test/${id}/sample/save`, method: 'post', data })
      ),
    sampleRemove: (sampleId: string) =>
      via(
        () => {
          demo.sampleRemove(sampleId);
        },
        () => http({ url: `${BASE}/test/sample/${sampleId}`, method: 'delete' })
      ),
    extract: (data: SampleExtractCmd): Promise<SampleExtractResult> =>
      via(
        () => demo.extractSamples(data),
        () => http<SampleExtractResult>({ url: `${BASE}/test/sample/extract`, method: 'post', data })
      ),
    feedback: (id: string) =>
      via(
        () => {
          demo.feedbackResult();
        },
        () => http({ url: `${BASE}/test/${id}/result/feedback`, method: 'post' })
      ),
    deficiencyCandidates: (): Promise<ControlTest[]> =>
      via(
        () => demo.deficiencyCandidates(),
        () => http<ControlTest[]>({ url: `${BASE}/test/deficiency-candidates`, method: 'get' })
      )
  }
};

export default csaTestApi;

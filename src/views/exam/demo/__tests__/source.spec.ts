// 20261115-chenweihua：数据源桥接单测（DEM-T03/T04/T05：开关切换/不静默回退/序列号守卫）。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db, resetDemo } from '../store';
import { backendReady, demoMode, setDemoMode } from '../mode';
import { reloadExamData, resourceOf } from '../source';
import { saveQuestion } from '../questions';

const api = vi.hoisted(() => ({
  examList: vi.fn(),
  examCreate: vi.fn(),
  examUpdate: vi.fn(),
  examRemove: vi.fn()
}));
vi.mock('@/service/api/exam', () => api);

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  setDemoMode(true);
  resetDemo();
});

describe('resourceOf 资源映射', () => {
  it('各数据集映射到后台资源名', () => {
    expect(resourceOf(db.questions)).toBe('question');
    expect(resourceOf(db.exams)).toBe('exam');
    expect(resourceOf(db.scores)).toBe('score');
    expect(resourceOf([])).toBeUndefined();
  });

  it('数组整体替换后映射仍有效（实时比对）', () => {
    db.questions = [...db.questions];
    expect(resourceOf(db.questions)).toBe('question');
  });
});

describe('DEM-T03 开关关闭走后台', () => {
  it('关闭后读操作调用后台接口并回填', async () => {
    api.examList.mockResolvedValue([{ id: 'remote1', name: '后台考试' }]);
    setDemoMode(false);
    await reloadExamData();
    expect(api.examList).toHaveBeenCalledWith('exam');
    expect(db.exams).toEqual([{ id: 'remote1', name: '后台考试' }]);
    expect(backendReady.value).toBe(true);
    expect(demoMode.value).toBe(false);
  });

  it('关闭后写操作走后台而非本地', async () => {
    api.examList.mockResolvedValue([]);
    api.examCreate.mockResolvedValue(undefined);
    setDemoMode(false);
    await reloadExamData();
    const before = db.questions.length;
    await saveQuestion({
      id: '',
      type: 'judge',
      categoryId: 'c1',
      difficulty: 1,
      stem: '后台态写测试题',
      options: [],
      answer: ['true'],
      referenceAnswer: '',
      analysis: '',
      score: 2,
      tags: [],
      status: 'pending',
      children: [],
      createdBy: '测试',
      createdAt: '',
      usageCount: 0
    });
    expect(api.examCreate).toHaveBeenCalledWith('question', expect.objectContaining({ stem: '后台态写测试题' }));
    expect(db.questions.length).toBe(before);
  });
});

describe('DEM-T04 后台失败不静默回退', () => {
  it('后台接口失败 → 数据集清空 + backendReady=false，不显示假数据', async () => {
    api.examList.mockRejectedValue(new Error('connect ECONNREFUSED'));
    setDemoMode(false);
    await reloadExamData();
    expect(db.exams).toEqual([]);
    expect(db.questions).toEqual([]);
    expect(backendReady.value).toBe(false);
  });

  it('部分资源失败 → 该资源空态，整体 backendReady=false', async () => {
    api.examList.mockImplementation((res: string) =>
      res === 'exam' ? Promise.resolve([{ id: 'e_remote' }]) : Promise.reject(new Error('404'))
    );
    setDemoMode(false);
    await reloadExamData();
    expect(db.exams).toHaveLength(1);
    expect(db.questions).toEqual([]);
    expect(backendReady.value).toBe(false);
  });
});

describe('DEM-T05 并发切换序列号守卫', () => {
  it('慢的旧加载完成后不覆盖新数据', async () => {
    let resolveOld: (v: unknown[]) => void = () => {};
    api.examList.mockImplementation(
      (res: string) =>
        new Promise(resolve => {
          if (res === 'exam') {
            resolveOld = resolve as (v: unknown[]) => void;
          } else {
            resolve([]);
          }
        })
    );
    setDemoMode(false);
    const oldReload = reloadExamData();
    // 旧加载未完成时切回演示态 → 重播种子
    setDemoMode(true);
    await reloadExamData();
    expect(db.exams.length).toBe(5);
    // 旧后台加载此刻才返回，不得覆盖演示数据
    resolveOld([{ id: 'stale' }]);
    await oldReload;
    expect(db.exams.length).toBe(5);
    expect(db.exams.some(e => e.id === 'stale')).toBe(false);
  });
});

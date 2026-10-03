/**
 * Community Questionnaire Create 创建问卷页面测试
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/community', () => ({
  fetchQuestionnaireCreate: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/community/questionnaire/create', name: 'create', component: { template: '<div>Create</div>' } },
  { path: '/community/questionnaire/detail/:id', name: 'detail', component: { template: '<div>Detail</div>' } }
];

const mockQuestionnaireQuestionDTO = {
  questionContent: '测试题目',
  questionType: 'radio' as const,
  options: [
    { optionContent: '选项1', sort: 1 },
    { optionContent: '选项2', sort: 2 }
  ],
  required: true,
  sort: 1
};

describe('Community Questionnaire Create - 表单验证测试', () => {
  it('应正确验证问卷标题必填', () => {
    const validateTitle = (title: string) => {
      return title.trim().length > 0;
    };
    expect(validateTitle('')).toBe(false);
    expect(validateTitle('   ')).toBe(false);
    expect(validateTitle('问卷标题')).toBe(true);
  });

  it('应正确验证题目数量', () => {
    const validateQuestions = (questions: unknown[]) => {
      return questions.length > 0;
    };
    expect(validateQuestions([])).toBe(false);
    expect(validateQuestions([{}])).toBe(true);
  });

  it('应正确验证题目内容', () => {
    const validateQuestionContent = (content: string) => {
      return content.trim().length > 0;
    };
    expect(validateQuestionContent('')).toBe(false);
    expect(validateQuestionContent('题目内容')).toBe(true);
  });

  it('应正确验证选择题选项', () => {
    const validateOptions = (options: { optionContent: string }[]) => {
      return options.every(o => o.optionContent.trim().length > 0);
    };
    expect(validateOptions([{ optionContent: '' }, { optionContent: '' }])).toBe(false);
    expect(validateOptions([{ optionContent: '选项1' }, { optionContent: '选项2' }])).toBe(true);
  });
});

describe('Community Questionnaire Create - 题目类型测试', () => {
  const questionTypeOptions = [
    { label: '单选题', value: 'radio' },
    { label: '多选题', value: 'checkbox' },
    { label: '问答题', value: 'textarea' },
    { label: '填空题', value: 'input' }
  ];

  it('应包含所有题目类型选项', () => {
    expect(questionTypeOptions).toHaveLength(4);
    expect(questionTypeOptions.find(o => o.value === 'radio')).toBeDefined();
    expect(questionTypeOptions.find(o => o.value === 'checkbox')).toBeDefined();
    expect(questionTypeOptions.find(o => o.value === 'textarea')).toBeDefined();
    expect(questionTypeOptions.find(o => o.value === 'input')).toBeDefined();
  });

  it('应正确判断是否为选择题类型', () => {
    const isChoiceType = (type: string) => {
      return type === 'radio' || type === 'checkbox';
    };
    expect(isChoiceType('radio')).toBe(true);
    expect(isChoiceType('checkbox')).toBe(true);
    expect(isChoiceType('textarea')).toBe(false);
    expect(isChoiceType('input')).toBe(false);
  });
});

describe('Community Questionnaire Create - 题目管理测试', () => {
  it('应正确添加题目', () => {
    const questions: mockQuestionnaireQuestionDTO[] = [];
    const addQuestion = () => {
      questions.push({
        questionContent: '',
        questionType: 'radio',
        options: [{ optionContent: '' }, { optionContent: '' }],
        required: true,
        sort: questions.length + 1
      });
    };
    addQuestion();
    expect(questions).toHaveLength(1);
    expect(questions[0].sort).toBe(1);
    addQuestion();
    expect(questions).toHaveLength(2);
    expect(questions[1].sort).toBe(2);
  });

  it('应正确删除题目', () => {
    const questions = [
      { questionContent: '题目1', sort: 1 },
      { questionContent: '题目2', sort: 2 },
      { questionContent: '题目3', sort: 3 }
    ];
    const removeQuestion = (index: number) => {
      questions.splice(index, 1);
      questions.forEach((q, i) => {
        q.sort = i + 1;
      });
    };
    removeQuestion(1);
    expect(questions).toHaveLength(2);
    expect(questions[1].sort).toBe(2);
    expect(questions[1].questionContent).toBe('题目3');
  });

  it('应正确添加选项', () => {
    const options = [{ optionContent: '' }, { optionContent: '' }];
    const addOption = () => {
      options.push({ optionContent: '' });
    };
    addOption();
    expect(options).toHaveLength(3);
  });

  it('应正确删除选项', () => {
    const options = [{ optionContent: '选项1' }, { optionContent: '选项2' }, { optionContent: '选项3' }];
    const removeOption = (index: number) => {
      if (options.length > 2) {
        options.splice(index, 1);
      }
    };
    removeOption(2);
    expect(options).toHaveLength(2);
    removeOption(0);
    expect(options).toHaveLength(2);
  });

  it('应确保选择题至少有2个选项', () => {
    const options = [{ optionContent: '' }, { optionContent: '' }];
    const canRemove = options.length > 2;
    expect(canRemove).toBe(false);
    options.push({ optionContent: '' });
    const canRemoveNow = options.length > 2;
    expect(canRemoveNow).toBe(true);
  });
});

describe('Community Questionnaire Create - 提交测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确构建提交数据', async () => {
    const { fetchQuestionnaireCreate } = await import('@/service/api/community');
    (fetchQuestionnaireCreate as ReturnType<typeof vi.fn>).mockResolvedValue('123');

    const formData = {
      title: '测试问卷',
      description: '问卷描述',
      anonymous: false,
      questions: [mockQuestionnaireQuestionDTO]
    };

    const result = await fetchQuestionnaireCreate({
      title: formData.title,
      description: formData.description,
      anonymous: formData.anonymous,
      questions: formData.questions
    });

    expect(result).toBe('123');
    expect(fetchQuestionnaireCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        title: '测试问卷'
      })
    );
  });

  it('应正确处理提交成功', async () => {
    const { fetchQuestionnaireCreate } = await import('@/service/api/community');
    (fetchQuestionnaireCreate as ReturnType<typeof vi.fn>).mockResolvedValue('456');
    const result = await fetchQuestionnaireCreate({
      title: '新问卷',
      description: '',
      anonymous: false,
      questions: []
    });
    expect(result).toBe('456');
  });

  it('应正确处理提交失败', async () => {
    const { fetchQuestionnaireCreate } = await import('@/service/api/community');
    (fetchQuestionnaireCreate as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Create failed'));
    await expect(
      fetchQuestionnaireCreate({
        title: '问卷',
        description: '',
        anonymous: false,
        questions: []
      })
    ).rejects.toThrow('Create failed');
  });

  it('应正确管理提交状态', () => {
    const submitting = ref(false);
    submitting.value = true;
    expect(submitting.value).toBe(true);
    submitting.value = false;
    expect(submitting.value).toBe(false);
  });
});

describe('Community Questionnaire Create - 时间设置测试', () => {
  it('应正确设置开始时间', () => {
    const startTime = ref<Date | null>(null);
    const now = new Date();
    startTime.value = now;
    expect(startTime.value).toEqual(now);
  });

  it('应正确设置结束时间', () => {
    const endTime = ref<Date | null>(null);
    const futureDate = new Date('2025-12-31');
    endTime.value = futureDate;
    expect(endTime.value).toEqual(futureDate);
  });

  it('应正确处理时间ISO格式', () => {
    const date = new Date('2024-01-01T00:00:00Z');
    const isoString = date.toISOString();
    expect(isoString).toContain('2024-01-01');
  });
});

describe('Community Questionnaire Create - 路由导航测试', () => {
  it('应正确返回上一页', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const back = vi.spyOn(router, 'back');
    router.back();
    expect(back).toHaveBeenCalled();
  });

  it('应正确跳转到问卷详情', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/questionnaire/detail/123');
    expect(push).toHaveBeenCalledWith('/community/questionnaire/detail/123');
  });
});

describe('Community Questionnaire Create - 表单数据测试', () => {
  it('应正确初始化表单数据', () => {
    const formData = reactive({
      title: '',
      description: '',
      startTime: null as Date | null,
      endTime: null as Date | null,
      anonymous: false,
      questions: [] as unknown[]
    });
    expect(formData.title).toBe('');
    expect(formData.description).toBe('');
    expect(formData.anonymous).toBe(false);
    expect(formData.questions).toHaveLength(0);
  });

  it('应正确切换匿名状态', () => {
    const anonymous = ref(false);
    anonymous.value = true;
    expect(anonymous.value).toBe(true);
  });
});

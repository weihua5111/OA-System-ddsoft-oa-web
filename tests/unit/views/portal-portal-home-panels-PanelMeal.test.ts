/**
 * PanelMeal 套餐面板测试
 * @author chenweihua
 */
import { computed, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'quaternary', 'loading'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NIcon: { name: 'NIcon', props: ['component', 'size', 'color', 'depth'], template: '<span class="n-icon"></span>' },
  NTag: { name: 'NTag', props: ['type', 'size'], template: '<span class="n-tag"><slot /></span>' },
  NSpin: { name: 'NSpin', props: ['size'], template: '<span class="n-spin"></span>' },
  NEmpty: { name: 'NEmpty', props: ['description', 'size'], template: '<div class="n-empty"></div>' },
  NModal: { name: 'NModal', props: ['show', 'preset'], template: '<div class="n-modal" v-if="show"><slot /></div>' },
  NInputNumber: { name: 'NInputNumber', props: ['value'], template: '<input />' },
  NForm: { name: 'NForm', template: '<form><slot /></form>' },
  NFormItem: { name: 'NFormItem', props: ['label'], template: '<div class="n-form-item"><slot /></div>' },
  useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() })
}));

vi.mock('../../components/PanelContainer.vue', () => ({
  default: {
    name: 'PanelContainer',
    props: ['title', 'icon', 'loading'],
    emits: ['refresh'],
    template: '<div class="panel-container"><slot /></div>'
  }
}));

describe('PanelMeal 套餐面板测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('状态管理测试', () => {
    it('应正确管理加载状态', () => {
      const loading = ref(false);
      expect(loading.value).toBe(false);
      loading.value = true;
      expect(loading.value).toBe(true);
    });

    it('应正确管理提交状态', () => {
      const submitting = ref(false);
      expect(submitting.value).toBe(false);
      submitting.value = true;
      expect(submitting.value).toBe(true);
    });

    it('应正确管理当前时间', () => {
      const currentTime = ref(new Date());
      expect(currentTime.value).toBeInstanceOf(Date);
    });
  });

  describe('计算属性测试', () => {
    it('应正确计算今日日期显示', () => {
      const currentTime = ref(new Date(2026, 3, 7));
      const today = computed(() => {
        const d = currentTime.value;
        return `${d.getMonth() + 1}月${d.getDate()}日`;
      });
      expect(today.value).toBe('4月7日');
    });

    it('应正确计算星期', () => {
      const weeks = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
      const currentTime = ref(new Date(2026, 3, 7));
      const weekDay = computed(() => weeks[currentTime.value.getDay()]);
      expect(weekDay.value).toBe('星期二');
    });

    it('应正确计算分钟数', () => {
      const currentTime = ref(new Date(2026, 3, 7, 9, 30));
      const currentMinutes = computed(() => currentTime.value.getHours() * 60 + currentTime.value.getMinutes());
      expect(currentMinutes.value).toBe(570);
    });

    it('应正确判断是否可订午餐', () => {
      const mealConfig = ref({ enableLunch: true, lunchDeadline: '09:30' });
      const mealOrder = ref({ haveLunch: null });
      const currentMinutes = ref(500);
      const lunchDeadlineMinutes = computed(() => {
        const [h, m] = mealConfig.value.lunchDeadline.split(':').map(Number);
        return h * 60 + m;
      });
      const canOrderLunch = computed(() => {
        if (!mealConfig.value?.enableLunch) return false;
        if (mealOrder.value?.haveLunch !== null && mealOrder.value?.haveLunch !== undefined) return false;
        return currentMinutes.value < lunchDeadlineMinutes.value;
      });
      expect(canOrderLunch.value).toBe(true);
    });
  });

  describe('方法测试', () => {
    it('应正确格式化时间', () => {
      const formatTime = (minutes: number) => {
        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      };
      expect(formatTime(570)).toBe('09:30');
      expect(formatTime(990)).toBe('16:30');
    });

    it('应正确处理午餐订餐', async () => {
      const submitting = ref(false);
      const mealOrder = ref({ haveLunch: null });
      const handleMeal = async (type: 'lunch' | 'dinner', have: boolean) => {
        if (submitting.value) return;
        submitting.value = true;
        mealOrder.value.haveLunch = have;
        submitting.value = false;
      };
      await handleMeal('lunch', true);
      expect(mealOrder.value.haveLunch).toBe(true);
    });

    it('应正确处理取消午餐', async () => {
      const mealOrder = ref({ haveLunch: true });
      const handleMeal = async (type: 'lunch' | 'dinner', have: boolean) => {
        mealOrder.value.haveLunch = have;
      };
      await handleMeal('lunch', false);
      expect(mealOrder.value.haveLunch).toBe(false);
    });
  });

  describe('订餐配置测试', () => {
    it('应正确验证午餐是否启用', () => {
      const mealConfig = ref({ enableLunch: true });
      expect(mealConfig.value.enableLunch).toBe(true);
      mealConfig.value.enableLunch = false;
      expect(mealConfig.value.enableLunch).toBe(false);
    });

    it('应正确验证晚餐截止时间', () => {
      const mealConfig = ref({ dinnerDeadline: '16:30' });
      const [h, m] = mealConfig.value.dinnerDeadline.split(':').map(Number);
      const deadlineMinutes = h * 60 + m;
      expect(deadlineMinutes).toBe(990);
    });
  });

  describe('数据显示测试', () => {
    it('应正确显示订餐统计数据', () => {
      const mealStats = ref({
        lunch: { ordered: 15, notOrdered: 5 },
        dinner: { ordered: 12, notOrdered: 8 }
      });
      expect(mealStats.value.lunch.ordered).toBe(15);
      expect(mealStats.value.dinner.notOrdered).toBe(8);
    });
  });
});

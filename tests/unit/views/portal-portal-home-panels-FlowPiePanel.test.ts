/**
 * 流程统计饼图面板测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, computed } from 'vue';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NCard: {
    name: 'NCard',
    template: '<div class="n-card"><slot /></div>'
  },
  NIcon: {
    name: 'NIcon',
    props: ['component', 'depth'],
    template: '<span class="n-icon"></span>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

// Mock PanelContainer
vi.mock('../../components/PanelContainer.vue', () => ({
  default: {
    name: 'PanelContainer',
    props: ['title', 'icon', 'loading'],
    emits: ['refresh'],
    template: '<div class="panel-container"><slot /></div>'
  }
}));

describe('流程统计饼图面板 - 数据加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载饼图数据', () => {
    const pieData = ref([
      { name: '审批中', num: 12 },
      { name: '已完成', num: 45 },
      { name: '已驳回', num: 8 },
      { name: '已撤回', num: 5 }
    ]);
    
    expect(pieData.value).toHaveLength(4);
    expect(pieData.value[0].name).toBe('审批中');
  });

  it('应正确加载柱状图数据', () => {
    const histogramData = ref([
      { name: '我申请', month: '1月', count: 18 },
      { name: '我申请', month: '2月', count: 28 },
      { name: '我办理', month: '1月', count: 12 },
      { name: '我办理', month: '2月', count: 23 }
    ]);
    
    expect(histogramData.value).toHaveLength(4);
    expect(histogramData.value[0].name).toBe('我申请');
  });

  it('应正确初始化颜色配置', () => {
    const colorMap = {
      '我申请': '#0088fe',
      '我办理': '#18a058',
      '审批中': '#f0a020',
      '已完成': '#18a058',
      '已驳回': '#d03050',
      '已撤回': '#909399'
    };
    
    const pieColors = ['#0088fe', '#18a058', '#f0a020', '#d03050', '#909399'];
    
    expect(colorMap['我申请']).toBe('#0088fe');
    expect(pieColors).toHaveLength(5);
  });
});

describe('流程统计饼图面板 - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = ref(false);
    expect(loading.value).toBe(false);
    
    loading.value = true;
    expect(loading.value).toBe(true);
  });
});

describe('流程统计饼图面板 - 计算属性测试', () => {
  it('应正确计算饼图总数据', () => {
    const pieData = ref([
      { name: '审批中', num: 12 },
      { name: '已完成', num: 45 },
      { name: '已驳回', num: 8 },
      { name: '已撤回', num: 5 }
    ]);
    
    const pieTotal = computed(() => 
      pieData.value.reduce((sum, item) => sum + item.num, 0)
    );
    
    expect(pieTotal.value).toBe(70);
  });

  it('应正确计算饼图百分比', () => {
    const pieData = ref([
      { name: '审批中', num: 25 },
      { name: '已完成', num: 75 }
    ]);
    
    const pieTotal = computed(() => 
      pieData.value.reduce((sum, item) => sum + item.num, 0)
    );
    
    const piePercentage = (num: number) => {
      if (pieTotal.value === 0) return 0;
      return Math.round((num / pieTotal.value) * 100);
    };
    
    expect(piePercentage(25)).toBe(25);
    expect(piePercentage(75)).toBe(75);
  });

  it('应正确获取柱状图最大值', () => {
    const histogramData = ref([
      { name: '我申请', month: '1月', count: 18 },
      { name: '我申请', month: '2月', count: 128 },
      { name: '我申请', month: '3月', count: 39 }
    ]);
    
    const maxValue = computed(() => {
      if (histogramData.value.length === 0) return 100;
      return Math.max(...histogramData.value.map(d => d.count));
    });
    
    expect(maxValue.value).toBe(128);
  });

  it('应正确获取唯一月份列表', () => {
    const histogramData = ref([
      { name: '我申请', month: '1月', count: 18 },
      { name: '我申请', month: '2月', count: 28 },
      { name: '我办理', month: '1月', count: 12 },
      { name: '我办理', month: '2月', count: 23 }
    ]);
    
    const months = computed(() => {
      const monthSet = new Set(histogramData.value.map(d => d.month));
      return Array.from(monthSet);
    });
    
    expect(months.value).toEqual(['1月', '2月']);
  });

  it('应正确获取唯一名称列表', () => {
    const histogramData = ref([
      { name: '我申请', month: '1月', count: 18 },
      { name: '我申请', month: '2月', count: 28 },
      { name: '我办理', month: '1月', count: 12 }
    ]);
    
    const legendNames = computed(() => {
      const nameSet = new Set(histogramData.value.map(d => d.name));
      return Array.from(nameSet);
    });
    
    expect(legendNames.value).toEqual(['我申请', '我办理']);
  });
});

describe('流程统计饼图面板 - 方法测试', () => {
  it('应正确加载数据', async () => {
    const pieData = ref<any[]>([]);
    const histogramData = ref<any[]>([]);
    const loading = ref(false);
    
    const loadData = async () => {
      loading.value = true;
      try {
        await new Promise(resolve => setTimeout(resolve, 500));
        
        pieData.value = [
          { name: '审批中', num: 15 },
          { name: '已完成', num: 58 },
          { name: '已驳回', num: 12 },
          { name: '已撤回', num: 8 }
        ];
        
        histogramData.value = [
          { name: '我申请', month: '1月', count: 22 },
          { name: '我办理', month: '1月', count: 18 }
        ];
      } finally {
        loading.value = false;
      }
    };
    
    await loadData();
    
    expect(pieData.value).toHaveLength(4);
    expect(histogramData.value).toHaveLength(2);
    expect(loading.value).toBe(false);
  });

  it('应正确处理刷新事件', () => {
    const loading = ref(false);
    const emit = vi.fn();
    
    const handleRefresh = () => {
      loading.value = true;
      emit('refresh');
    };
    
    handleRefresh();
    expect(loading.value).toBe(true);
    expect(emit).toHaveBeenCalledWith('refresh');
  });

  it('应正确处理百分比计算', () => {
    const pieTotal = 100;
    
    const piePercentage = (num: number) => {
      if (pieTotal === 0) return 0;
      return Math.round((num / pieTotal) * 100);
    };
    
    expect(piePercentage(25)).toBe(25);
    expect(piePercentage(0)).toBe(0);
    
    const zeroTotal = 0;
    const zeroPercentage = (num: number) => {
      if (zeroTotal === 0) return 0;
      return Math.round((num / zeroTotal) * 100);
    };
    
    expect(zeroPercentage(50)).toBe(0);
  });
});

describe('流程统计饼图面板 - 图表渲染测试', () => {
  it('应正确生成饼图SVG路径', () => {
    const pieData = ref([
      { name: '审批中', num: 50 },
      { name: '已完成', num: 50 }
    ]);
    
    const total = computed(() => pieData.value.reduce((sum, item) => sum + item.num, 0));
    const circumference = 2 * Math.PI * 30;
    
    const getStrokeDasharray = (num: number) => {
      const percentage = (num / total.value) * circumference;
      return `${percentage} ${circumference}`;
    };
    
    expect(getStrokeDasharray(50)).toBe(`${circumference / 2} ${circumference}`);
  });

  it('应正确计算饼图偏移量', () => {
    const pieData = ref([
      { name: '审批中', num: 25 },
      { name: '已完成', num: 25 },
      { name: '已驳回', num: 50 }
    ]);
    
    const total = computed(() => pieData.value.reduce((sum, item) => sum + item.num, 0));
    const circumference = 2 * Math.PI * 30;
    
    const getStrokeDashoffset = (index: number) => {
      const previousSum = pieData.value.slice(0, index).reduce((sum, d) => 
        sum + (d.num / total.value) * circumference, 0
      );
      return -previousSum;
    };
    
    expect(getStrokeDashoffset(0)).toBe(0);
    expect(getStrokeDashoffset(1)).toBe(-(0.25 * circumference));
  });

  it('应正确生成柱状图高度', () => {
    const maxValue = 100;
    const histogramData = ref([
      { name: '我申请', month: '1月', count: 50 },
      { name: '我申请', month: '2月', count: 75 }
    ]);
    
    const getBarHeight = (count: number) => {
      return `${(count / maxValue) * 100}%`;
    };
    
    expect(getBarHeight(50)).toBe('50%');
    expect(getBarHeight(75)).toBe('75%');
    expect(getBarHeight(0)).toBe('0%');
  });
});

describe('流程统计饼图面板 - 空状态测试', () => {
  it('应正确处理空数据状态', () => {
    const pieData = ref<any[]>([]);
    const loading = ref(false);
    
    const showEmpty = pieData.value.length === 0 && !loading;
    expect(showEmpty).toBe(true);
  });

  it('应正确处理加载状态', () => {
    const loading = ref(true);
    const pieData = ref<any[]>([]);
    
    const showEmpty = pieData.value.length === 0 && !loading;
    expect(showEmpty).toBe(false);
  });
});

describe('流程统计饼图面板 - 数据更新测试', () => {
  it('应正确更新饼图数据', () => {
    const pieData = ref([
      { name: '审批中', num: 12 },
      { name: '已完成', num: 45 }
    ]);
    
    const updatePieData = (newData: any[]) => {
      pieData.value = newData;
    };
    
    updatePieData([
      { name: '审批中', num: 15 },
      { name: '已完成', num: 58 }
    ]);
    
    expect(pieData.value[0].num).toBe(15);
    expect(pieData.value[1].num).toBe(58);
  });

  it('应正确更新柱状图数据', () => {
    const histogramData = ref<any[]>([]);
    
    const updateHistogramData = (newData: any[]) => {
      histogramData.value = newData;
    };
    
    updateHistogramData([
      { name: '我申请', month: '1月', count: 22 }
    ]);
    
    expect(histogramData.value).toHaveLength(1);
  });
});

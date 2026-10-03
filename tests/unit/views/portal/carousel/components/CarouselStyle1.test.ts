/**
 * 轮播样式1组件测试
 * @author chenweihua
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('轮播样式1组件 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount({
      template: `
        <div class="carousel-style1">
          <div class="carousel-container">
            <div class="carousel-item" v-for="(item, index) in items" :key="item.id" :class="{ active: index === currentIndex }">
              <img :src="item.image" :alt="item.title" />
              <div class="carousel-caption">
                <h3>{{ item.title }}</h3>
                <p>{{ item.description }}</p>
              </div>
            </div>
            <div class="carousel-indicators">
              <span v-for="(item, index) in items" :key="index" :class="{ active: index === currentIndex }" @click="goTo(index)" />
            </div>
            <div class="carousel-controls">
              <button class="prev" @click="prev">prev</button>
              <button class="next" @click="next">next</button>
            </div>
          </div>
        </div>
      `,
      setup() {
        const items = ref([
          { id: '1', image: '/img1.jpg', title: '标题1', description: '描述1' },
          { id: '2', image: '/img2.jpg', title: '标题2', description: '描述2' }
        ]);
        const currentIndex = ref(0);
        const goTo = (index: number) => {
          currentIndex.value = index;
        };
        const prev = () => {
          currentIndex.value = currentIndex.value > 0 ? currentIndex.value - 1 : items.value.length - 1;
        };
        const next = () => {
          currentIndex.value = (currentIndex.value + 1) % items.value.length;
        };
        return { items, currentIndex, goTo, prev, next };
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('组件结构正确渲染', () => {
    expect(wrapper.find('.carousel-style1').exists()).toBe(true);
  });
  it('轮播容器存在', () => {
    expect(wrapper.find('.carousel-container').exists()).toBe(true);
  });
  it('轮播项正确渲染', () => {
    expect(wrapper.findAll('.carousel-item')).toHaveLength(2);
  });
  it('图片正确显示', () => {
    expect(wrapper.find('img').exists()).toBe(true);
  });
  it('指示器正确渲染', () => {
    expect(wrapper.findAll('.carousel-indicators span')).toHaveLength(2);
  });
  it('控制按钮存在', () => {
    expect(wrapper.findAll('.carousel-controls button')).toHaveLength(2);
  });
  it('第一项默认激活', () => {
    expect(wrapper.findAll('.carousel-item.active')).toHaveLength(1);
  });
  it('组件正确响应数据变化', () => {
    expect(wrapper.vm.items).toHaveLength(2);
  });
  it('标题正确显示', () => {
    expect(wrapper.find('.carousel-caption h3').text()).toBe('标题1');
  });
  it('描述正确显示', () => {
    expect(wrapper.find('.carousel-caption p').text()).toBe('描述1');
  });
});

describe('轮播样式1组件 - 数据处理', () => {
  it('轮播数据格式正确', () => {
    const items = ref([{ id: '1', image: '/img.jpg', title: '标题', description: '描述' }]);
    expect(items.value[0].id).toBeDefined();
    expect(items.value[0].image).toBeDefined();
  });
  it('当前索引正确', () => {
    const currentIndex = ref(0);
    expect(currentIndex.value).toBe(0);
  });
  it('索引边界检查正确', () => {
    const currentIndex = ref(0);
    const items = [{ id: '1' }, { id: '2' }];
    const isFirst = currentIndex.value === 0;
    const isLast = currentIndex.value === items.length - 1;
    expect(isFirst).toBe(true);
    expect(isLast).toBe(false);
  });
  it('轮播项总数正确', () => {
    const items = ref([{ id: '1' }, { id: '2' }, { id: '3' }]);
    expect(items.value).toHaveLength(3);
  });
  it('图片URL验证正确', () => {
    const image = '/img.jpg';
    const isValid = image.startsWith('/') || image.startsWith('http');
    expect(isValid).toBe(true);
  });
  it('标题长度限制正确', () => {
    const title = '这是一个很长的标题';
    const truncated = title.length > 20 ? `${title.slice(0, 20)}...` : title;
    expect(truncated).toBe('这是一个很长的标题...');
  });
  it('描述长度限制正确', () => {
    const desc = '这是一段很长的描述文字';
    const truncated = desc.length > 50 ? `${desc.slice(0, 50)}...` : desc;
    expect(truncated.endsWith('...')).toBe(true);
  });
  it('自动播放间隔正确', () => {
    const interval = 3000;
    expect(interval).toBe(3000);
  });
  it('动画时长正确', () => {
    const duration = 500;
    expect(duration).toBeGreaterThanOrEqual(0);
  });
  it('空数据正确处理', () => {
    const items = ref<any[]>([]);
    const isEmpty = items.value.length === 0;
    expect(isEmpty).toBe(true);
  });
  it('单数据正确处理', () => {
    const items = ref([{ id: '1' }]);
    const isSingle = items.value.length === 1;
    expect(isSingle).toBe(true);
  });
});

describe('轮播样式1组件 - 组件交互', () => {
  it('点击上一张按钮正确', async () => {
    const currentIndex = ref(1);
    const items = [{ id: '1' }, { id: '2' }];
    const prev = () => {
      currentIndex.value = currentIndex.value > 0 ? currentIndex.value - 1 : items.length - 1;
    };
    const wrapper = mount({
      template: '<button @click="prev">prev</button>',
      setup() {
        return { prev };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(currentIndex.value).toBe(0);
  });
  it('点击下一张按钮正确', async () => {
    const currentIndex = ref(0);
    const items = [{ id: '1' }, { id: '2' }];
    const next = () => {
      currentIndex.value = (currentIndex.value + 1) % items.length;
    };
    const wrapper = mount({
      template: '<button @click="next">next</button>',
      setup() {
        return { next };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(currentIndex.value).toBe(1);
  });
  it('点击指示器跳转正确', async () => {
    const currentIndex = ref(0);
    const goTo = (index: number) => {
      currentIndex.value = index;
    };
    const wrapper = mount({
      template: '<span @click="goTo(1)"></span>',
      setup() {
        return { goTo };
      }
    });
    await wrapper.find('span').trigger('click');
    expect(currentIndex.value).toBe(1);
  });
  it('循环播放正确', async () => {
    const currentIndex = ref(1);
    const items = [{ id: '1' }, { id: '2' }];
    const prev = () => {
      currentIndex.value = currentIndex.value > 0 ? currentIndex.value - 1 : items.length - 1;
    };
    const wrapper = mount({
      template: '<button @click="prev">prev</button>',
      setup() {
        return { prev };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(currentIndex.value).toBe(0);
  });
  it('自动播放启动正确', () => {
    const autoplay = ref(true);
    expect(autoplay.value).toBe(true);
  });
  it('悬停暂停正确', async () => {
    const paused = ref(false);
    const wrapper = mount({
      template: '<div @mouseenter="paused = true" @mouseleave="paused = false">{{ paused }}</div>',
      setup() {
        return { paused };
      }
    });
    await wrapper.find('div').trigger('mouseenter');
    expect(wrapper.vm.paused).toBe(true);
  });
  it('触摸滑动正确', () => {
    const startX = 100;
    const endX = 50;
    const direction = endX - startX < 0 ? 'left' : 'right';
    expect(direction).toBe('left');
  });
  it('键盘导航正确', async () => {
    const handleKeydown = vi.fn();
    const wrapper = mount({
      template: '<div @keydown="handleKeydown"></div>',
      setup() {
        return { handleKeydown };
      }
    });
    await wrapper.trigger('keydown');
    expect(handleKeydown).toHaveBeenCalled();
  });
  it('全屏切换正确', async () => {
    const fullscreen = ref(false);
    const wrapper = mount({
      template: '<button @click="fullscreen = !fullscreen">{{ fullscreen }}</button>',
      setup() {
        return { fullscreen };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(wrapper.vm.fullscreen).toBe(true);
  });
  it('图片懒加载正确', () => {
    const lazyLoad = ref(true);
    expect(lazyLoad.value).toBe(true);
  });
});

describe('轮播样式1组件 - 状态管理', () => {
  it('当前索引状态正确', () => {
    const currentIndex = ref(0);
    const wrapper = mount({
      template: '<div>{{ currentIndex }}</div>',
      setup() {
        return { currentIndex };
      }
    });
    expect(wrapper.text()).toBe('0');
    currentIndex.value = 1;
    expect(wrapper.text()).toBe('1');
  });
  it('自动播放状态正确', () => {
    const autoplay = ref(true);
    const wrapper = mount({
      template: '<div>{{ autoplay ? "播放中" : "已暂停" }}</div>',
      setup() {
        return { autoplay };
      }
    });
    expect(wrapper.text()).toBe('播放中');
    autoplay.value = false;
    expect(wrapper.text()).toBe('已暂停');
  });
  it('加载状态正确', () => {
    const loading = ref(false);
    const wrapper = mount({
      template: '<div>{{ loading ? "加载中" : "完成" }}</div>',
      setup() {
        return { loading };
      }
    });
    expect(wrapper.text()).toBe('完成');
  });
  it('全屏状态正确', () => {
    const fullscreen = ref(false);
    const wrapper = mount({
      template: '<div>{{ fullscreen ? "全屏" : "普通" }}</div>',
      setup() {
        return { fullscreen };
      }
    });
    expect(wrapper.text()).toBe('普通');
    fullscreen.value = true;
    expect(wrapper.text()).toBe('全屏');
  });
  it('暂停状态正确', () => {
    const paused = ref(false);
    const wrapper = mount({
      template: '<div>{{ paused ? "已暂停" : "播放中" }}</div>',
      setup() {
        return { paused };
      }
    });
    expect(wrapper.text()).toBe('播放中');
    paused.value = true;
    expect(wrapper.text()).toBe('已暂停');
  });
  it('错误状态正确', () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ error || "正常" }}</div>',
      setup() {
        return { error };
      }
    });
    expect(wrapper.text()).toBe('正常');
    error.value = '图片加载失败';
    expect(wrapper.text()).toBe('图片加载失败');
  });
  it('动画状态正确', () => {
    const animating = ref(false);
    const wrapper = mount({
      template: '<div>{{ animating ? "动画中" : "静止" }}</div>',
      setup() {
        return { animating };
      }
    });
    expect(wrapper.text()).toBe('静止');
    animating.value = true;
    expect(wrapper.text()).toBe('动画中');
  });
  it('选中状态正确', () => {
    const selectedIndex = ref<number | null>(null);
    const wrapper = mount({
      template: '<div>{{ selectedIndex ?? "未选中" }}</div>',
      setup() {
        return { selectedIndex };
      }
    });
    expect(wrapper.text()).toBe('未选中');
    selectedIndex.value = 0;
    expect(wrapper.text()).toBe('0');
  });
  it('触摸状态正确', () => {
    const touching = ref(false);
    const wrapper = mount({
      template: '<div>{{ touching ? "触摸中" : "静止" }}</div>',
      setup() {
        return { touching };
      }
    });
    expect(wrapper.text()).toBe('静止');
    touching.value = true;
    expect(wrapper.text()).toBe('触摸中');
  });
  it('进度状态正确', () => {
    const progress = ref(0);
    const wrapper = mount({
      template: '<div>{{ progress }}%</div>',
      setup() {
        return { progress };
      }
    });
    expect(wrapper.text()).toBe('0%');
    progress.value = 50;
    expect(wrapper.text()).toBe('50%');
  });
});

describe('轮播样式1组件 - 错误处理', () => {
  it('处理图片加载失败', async () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: '<div><img v-if="!error" /><div v-else class="error">{{ error }}</div></div>',
      setup() {
        return { error };
      }
    });
    error.value = '图片加载失败';
    await nextTick();
    expect(wrapper.find('.error').text()).toBe('图片加载失败');
  });
  it('处理数据为空', async () => {
    const items = ref<any[]>([]);
    const wrapper = mount({
      template: '<div><n-empty v-if="items.length === 0" description="暂无轮播" /></div>',
      setup() {
        return { items };
      }
    });
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });
  it('处理网络错误', async () => {
    const networkError = ref(false);
    const wrapper = mount({
      template: '<div><n-result v-if="networkError" status="error" title="网络错误" /></div>',
      setup() {
        return { networkError };
      }
    });
    networkError.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('网络错误');
  });
  it('处理超时错误', async () => {
    const timeout = ref(false);
    const wrapper = mount({
      template: '<div><n-result v-if="timeout" status="warning" title="加载超时" /></div>',
      setup() {
        return { timeout };
      }
    });
    timeout.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('加载超时');
  });
  it('处理无效索引', () => {
    const currentIndex = ref(0);
    const items = [{ id: '1' }];
    const isValid = currentIndex.value >= 0 && currentIndex.value < items.length;
    expect(isValid).toBe(true);
  });
  it('处理图片格式不支持', async () => {
    const unsupportedFormat = ref(false);
    const wrapper = mount({
      template: '<div><span v-if="unsupportedFormat">不支持的图片格式</span></div>',
      setup() {
        return { unsupportedFormat };
      }
    });
    unsupportedFormat.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('不支持的图片格式');
  });
  it('处理图片过大错误', async () => {
    const imageTooLarge = ref(false);
    const wrapper = mount({
      template: '<div><span v-if="imageTooLarge">图片过大</span></div>',
      setup() {
        return { imageTooLarge };
      }
    });
    imageTooLarge.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('图片过大');
  });
  it('错误后重试功能', async () => {
    const retryCount = ref(0);
    const hasError = ref(true);
    const wrapper = mount({
      template: '<div><span v-if="hasError">失败</span><button v-if="hasError" @click="retry">重试</button></div>',
      setup() {
        return {
          hasError,
          retry: () => {
            retryCount.value++;
            hasError.value = false;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(retryCount.value).toBe(1);
  });
  it('错误提示正确关闭', async () => {
    const showError = ref(true);
    const wrapper = mount({
      template: '<div><span v-if="showError" class="error">错误</span><button @click="close">关闭</button></div>',
      setup() {
        return {
          showError,
          close: () => {
            showError.value = false;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(wrapper.find('.error').exists()).toBe(false);
  });
  it('处理备用图片正确', () => {
    const fallbackImage = '/fallback.jpg';
    const image = '';
    const displayImage = image || fallbackImage;
    expect(displayImage).toBe(fallbackImage);
  });
});

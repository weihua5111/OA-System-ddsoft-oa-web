/**
 * FlowEngine IM 录音工具
 * 使用 MediaRecorder API 实现语音录制
 * @author chenweihua
 */
import { onUnmounted, shallowRef } from 'vue';
import type { ShallowRef } from 'vue';

export interface RecorderOptions {
  /** 最大录音时长（秒），默认 60 秒 */
  maxDuration?: number;
  /** 采样率，默认 44100 */
  sampleRate?: number;
  /** 音频类型，默认 webm/opus */
  mimeType?: string;
}

export interface RecorderState {
  /** 是否正在录音 */
  isRecording: boolean;
  /** 录音时长（秒） */
  duration: number;
  /** 音频波形数据 */
  waveformData: number[];
  /** 错误信息 */
  error: string | null;
}

export interface UseRecorderReturn {
  /** 响应式录音状态（shallowRef，组件内以 state.value 访问） */
  state: ShallowRef<RecorderState>;
  /** 开始录音 */
  start: () => Promise<void>;
  /** 停止录音并返回音频 Blob */
  stop: () => Promise<{ blob: Blob; duration: number; file: File }>;
  /** 取消录音 */
  cancel: () => void;
  /** 获取音频 URL */
  getAudioUrl: (blob: Blob) => string;
}

export function useRecorder(options: RecorderOptions = {}): UseRecorderReturn {
  const { maxDuration = 60, sampleRate = 44100, mimeType = 'audio/webm;codecs=opus' } = options;

  // 状态
  const state = shallowRef<RecorderState>({
    isRecording: false,
    duration: 0,
    waveformData: [],
    error: null
  });

  // 内部变量
  let mediaRecorder: MediaRecorder | null = null;
  let audioContext: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let mediaStream: MediaStream | null = null;
  let audioChunks: Blob[] = [];
  let durationTimer: ReturnType<typeof setInterval> | null = null;
  let waveformTimer: ReturnType<typeof setInterval> | null = null;
  let startTime = 0;

  /**
   * 清理资源
   */
  function cleanup() {
    if (durationTimer) {
      clearInterval(durationTimer);
      durationTimer = null;
    }
    if (waveformTimer) {
      clearInterval(waveformTimer);
      waveformTimer = null;
    }
    if (audioContext) {
      audioContext.close();
      audioContext = null;
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach(track => track.stop());
      mediaStream = null;
    }
    analyser = null;
    mediaRecorder = null;
  }

  /**
   * 检测浏览器是否支持录音
   */
  function isSupported(): boolean {
    return Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  /**
   * 获取录音 mimetype
   */
  function getSupportedMimeType(): string {
    const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];

    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }
    return '';
  }

  /**
   * 开始录音
   */
  async function start(): Promise<void> {
    // 清理之前的资源
    cleanup();
    state.value.error = null;
    audioChunks = [];

    // 检测支持
    if (!isSupported()) {
      state.value.error = '当前浏览器不支持录音功能';
      window.$message?.error('当前浏览器不支持录音功能');
      return;
    }

    try {
      // 请求麦克风权限
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true, // 回声消除
          noiseSuppression: true, // 降噪
          autoGainControl: true, // 自动增益
          sampleRate
        }
      });

      // 创建音频分析器（用于波形显示）
      audioContext = new AudioContext({ sampleRate });
      const source = audioContext.createMediaStreamSource(mediaStream);
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);

      // 获取支持的 mimetype
      const supportedMimeType = getSupportedMimeType() || mimeType;

      // 创建 MediaRecorder
      mediaRecorder = new MediaRecorder(mediaStream, {
        mimeType: supportedMimeType,
        audioBitsPerSecond: 128000
      });

      // 收集音频数据
      mediaRecorder.ondataavailable = event => {
        if (event.data && event.data.size > 0) {
          audioChunks.push(event.data);
        }
      };

      // 录音错误处理
      mediaRecorder.onerror = event => {
        console.error('录音错误:', event);
        state.value.error = '录音过程中发生错误';
        cleanup();
        state.value.isRecording = false;
      };

      // 开始录音
      mediaRecorder.start(100); // 每 100ms 收集一次数据
      startTime = Date.now();
      state.value.isRecording = true;
      state.value.duration = 0;
      state.value.waveformData = [];

      // 定时更新时长
      durationTimer = setInterval(() => {
        state.value.duration = Math.floor((Date.now() - startTime) / 1000);

        // 超过最大时长自动停止
        if (state.value.duration >= maxDuration) {
          stop().catch(console.error);
        }
      }, 100);

      // 定时更新波形
      waveformTimer = setInterval(() => {
        if (analyser) {
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(dataArray);
          // 取前 32 个频段的数据
          const waveform = Array.from(dataArray.slice(0, 32)).map(v => v / 255);
          state.value.waveformData = waveform;
        }
      }, 50);
    } catch (error: any) {
      console.error('开始录音失败:', error);
      cleanup();

      if (error.name === 'NotAllowedError') {
        state.value.error = '请允许麦克风权限';
        window.$message?.error('请允许麦克风权限');
      } else if (error.name === 'NotFoundError') {
        state.value.error = '未找到麦克风设备';
        window.$message?.error('未找到麦克风设备');
      } else {
        state.value.error = '无法访问麦克风';
        window.$message?.error('无法访问麦克风');
      }
      state.value.isRecording = false;
      throw error;
    }
  }

  /**
   * 停止录音
   */
  async function stop(): Promise<{ blob: Blob; duration: number; file: File }> {
    return new Promise((resolve, reject) => {
      if (!mediaRecorder || mediaRecorder.state === 'inactive') {
        reject(new Error('录音未开始'));
        return;
      }

      const finalDuration = Math.floor((Date.now() - startTime) / 1000);

      mediaRecorder.onstop = () => {
        // 生成 Blob
        const supportedMimeType = getSupportedMimeType() || mimeType;
        const blob = new Blob(audioChunks, { type: supportedMimeType });

        // 生成 File
        const fileName = `voice_${Date.now()}.webm`;
        const file = new File([blob], fileName, { type: supportedMimeType });

        cleanup();
        state.value.isRecording = false;
        state.value.duration = finalDuration;

        resolve({
          blob,
          duration: finalDuration,
          file
        });
      };

      mediaRecorder.stop();
    });
  }

  /**
   * 取消录音
   */
  function cancel(): void {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    }
    cleanup();
    audioChunks = [];
    state.value.isRecording = false;
    state.value.duration = 0;
    state.value.waveformData = [];
    state.value.error = null;
  }

  /**
   * 获取音频 URL
   */
  function getAudioUrl(blob: Blob): string {
    return URL.createObjectURL(blob);
  }

  // 组件卸载时清理
  onUnmounted(() => {
    cleanup();
  });

  return {
    state,
    start,
    stop,
    cancel,
    getAudioUrl
  };
}

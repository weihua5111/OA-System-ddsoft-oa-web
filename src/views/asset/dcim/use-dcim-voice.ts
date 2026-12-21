// DCIM 浏览器语音能力：Web Speech API 中文语音识别（麦克风 → 文字指令）+ 语音合成播报。
// 纯浏览器能力，不调用任何外部模型或服务；不支持/无权限时优雅降级，由调用方提示。
// 依赖：vue。被依赖：DcimRoom3D.vue（智能巡检助手）。

/* eslint-disable @typescript-eslint/no-explicit-any */
import { onBeforeUnmount, ref } from 'vue';

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function useDcimVoice() {
  const supported = Boolean(getRecognitionCtor()) && typeof window !== 'undefined' && 'speechSynthesis' in window;
  const listening = ref(false);
  const transcript = ref('');
  const error = ref('');
  let recognition: SpeechRecognitionLike | null = null;

  /** 开始录音识别；onFinal 收到最终中文文本。返回 false 表示不支持或已被权限拒绝。 */
  function start(onFinal: (text: string) => void): boolean {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      error.value = '当前浏览器不支持语音识别，请使用 Chrome / Edge 或改用文字输入';
      return false;
    }
    error.value = '';
    transcript.value = '';
    try {
      recognition = new Ctor();
      recognition.lang = 'zh-CN';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => {
        listening.value = true;
      };
      recognition.onresult = e => {
        let final = '';
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i += 1) {
          const alt = e.results[i][0]?.transcript || '';
          if (e.results[i].isFinal) final += alt;
          else interim += alt;
        }
        transcript.value = final || interim;
        if (final.trim()) onFinal(final.trim());
      };
      recognition.onerror = e => {
        listening.value = false;
        const code = String(e?.error || '');
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          error.value = '麦克风权限被拒绝，请在浏览器设置中允许后重试';
        } else if (code === 'no-speech') {
          error.value = '未听到语音，请靠近麦克风重试';
        } else {
          error.value = `语音识别失败（${code || '未知错误'}），请改用文字输入`;
        }
      };
      recognition.onend = () => {
        listening.value = false;
      };
      recognition.start();
      return true;
    } catch {
      error.value = '语音识别启动失败，请改用文字输入';
      listening.value = false;
      return false;
    }
  }

  function stop(): void {
    recognition?.stop();
    recognition = null;
    listening.value = false;
  }

  /** TTS 播报助手回复；用户可随时停止。 */
  function speak(text: string): void {
    if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-CN';
      utter.rate = 1;
      window.speechSynthesis.speak(utter);
    } catch {
      // 语音合成失败不影响主流程，静默降级
    }
  }

  function stopSpeak(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }

  onBeforeUnmount(() => {
    stop();
    stopSpeak();
  });

  return { supported, listening, transcript, error, start, stop, speak, stopSpeak };
}

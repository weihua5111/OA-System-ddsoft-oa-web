/**
 * IM敏感词过滤工具
 * <p>
 * 功能：
 * 1. 本地敏感词库缓存
 * 2. 实时敏感词检测
 * 3. 敏感词替换
 *
 * @author FlowEngine
 * @date 2026-09-12
 */

interface SensitiveWordConfig {
  enabled: boolean;
  replaceChar: string;
  words: string[];
}

class SensitiveWordFilter {
  private config: SensitiveWordConfig = {
    enabled: false,
    replaceChar: '***',
    words: []
  };

  private patternCache: Map<string, RegExp> = new Map();

  /**
   * 初始化敏感词配置
   */
  init(config: Partial<SensitiveWordConfig>) {
    this.config = { ...this.config, ...config };
    this.compilePatterns();
  }

  /**
   * 编译正则表达式
   */
  private compilePatterns() {
    this.patternCache.clear();
    for (const word of this.config.words) {
      if (word.startsWith('/') && word.endsWith('/')) {
        try {
          const regex = word.slice(1, -1);
          this.patternCache.set(word, new RegExp(regex, 'gi'));
        } catch (e) {
          console.warn('[SensitiveWord] 正则表达式编译失败:', word, e);
        }
      }
    }
  }

  /**
   * 检查文本是否包含敏感词
   */
  containsSensitiveWord(text: string): boolean {
    if (!this.config.enabled || !text) return false;

    for (const word of this.config.words) {
      if (this.isSensitiveWord(text, word)) {
        return true;
      }
    }

    return false;
  }

  /**
   * 过滤敏感词
   */
  filterSensitiveWord(text: string): string {
    if (!this.config.enabled || !text) return text;

    // 按长度降序排序，先匹配长的词（避免"测试"和"测试词"的问题）
    const sortedWords = [...this.config.words].sort((a, b) => b.length - a.length);

    let result = text;
    for (const word of sortedWords) {
      result = this.replaceSensitiveWord(result, word);
    }
    return result;
  }

  /**
   * 获取文本中的敏感词列表
   */
  getSensitiveWords(text: string): string[] {
    const foundWords: string[] = [];
    if (!this.config.enabled || !text) return foundWords;

    for (const word of this.config.words) {
      if (this.isSensitiveWord(text, word)) {
        foundWords.push(word);
      }
    }

    return foundWords;
  }

  /**
   * 检查单个敏感词
   */
  private isSensitiveWord(text: string, word: string): boolean {
    if (word.startsWith('/') && word.endsWith('/')) {
      const pattern = this.patternCache.get(word);
      if (pattern) {
        return pattern.test(text);
      }
    } else {
      return text.includes(word);
    }
    return false;
  }

  /**
   * 替换单个敏感词
   */
  private replaceSensitiveWord(text: string, word: string): string {
    if (word.startsWith('/') && word.endsWith('/')) {
      const pattern = this.patternCache.get(word);
      if (pattern) {
        return text.replace(pattern, this.config.replaceChar);
      }
    } else {
      return text.split(word).join(this.config.replaceChar);
    }
    return text;
  }

  /**
   * 添加敏感词
   */
  addSensitiveWord(word: string) {
    if (!this.config.words.includes(word)) {
      this.config.words.push(word);
      if (word.startsWith('/') && word.endsWith('/')) {
        try {
          const regex = word.slice(1, -1);
          this.patternCache.set(word, new RegExp(regex, 'gi'));
        } catch (e) {
          console.warn('[SensitiveWord] 正则表达式编译失败:', word, e);
        }
      }
    }
  }

  /**
   * 删除敏感词
   */
  removeSensitiveWord(word: string) {
    const index = this.config.words.indexOf(word);
    if (index > -1) {
      this.config.words.splice(index, 1);
      this.patternCache.delete(word);
    }
  }

  /**
   * 获取所有敏感词
   */
  getAllSensitiveWords(): string[] {
    return [...this.config.words];
  }

  /**
   * 清空敏感词库
   */
  clearSensitiveWords() {
    this.config.words = [];
    this.patternCache.clear();
  }

  /**
   * 是否启用敏感词过滤
   */
  isEnabled(): boolean {
    return this.config.enabled;
  }

  /**
   * 设置是否启用敏感词过滤
   */
  setEnabled(enabled: boolean) {
    this.config.enabled = enabled;
  }

  /**
   * 获取替换字符
   */
  getReplaceChar(): string {
    return this.config.replaceChar;
  }
}

// 导出单例
export const sensitiveWordFilter = new SensitiveWordFilter();

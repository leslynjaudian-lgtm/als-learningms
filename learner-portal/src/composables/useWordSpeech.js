import { onBeforeUnmount, ref } from 'vue';

/**
 * Browser-native Text-to-Speech composable using the Web Speech API
 * (SpeechSynthesis & SpeechSynthesisUtterance).
 *
 * - 100% free, zero external TTS APIs or keys, never sends learner data externally.
 * - Supports English (en-US/en-GB), Filipino (fil-PH/tl-PH), and Cebuano/Bisaya (ceb-PH)
 *   strictly when compatible device/browser voices are available.
 * - Never falls back to an English voice for Filipino or Bisaya text.
 */
export function useWordSpeech() {
  const isSupported = ref(
    typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.SpeechSynthesisUtterance === 'function'
  );

  const voices = ref([]);
  const activeKey = ref(null); // e.g. 'word', 'en-meaning', 'fil-meaning', 'bisaya-meaning'
  const noticeMessage = ref('');
  const noticeKey = ref(null);

  let playbackToken = 0;
  let intentionalStop = false;
  let pendingStartTimer = null;

  function loadVoices() {
    if (!isSupported.value) return [];
    try {
      const list = window.speechSynthesis.getVoices() || [];
      if (list.length > 0) {
        voices.value = list;
      }
      return voices.value;
    } catch {
      return [];
    }
  }

  function handleVoicesChanged() {
    loadVoices();
  }

  if (isSupported.value) {
    loadVoices();
    try {
      window.speechSynthesis.addEventListener?.('voiceschanged', handleVoicesChanged);
    } catch {
      // Fallback for older browsers
      if ('onvoiceschanged' in window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = handleVoicesChanged;
      }
    }
  }

  function clearNotice() {
    noticeMessage.value = '';
    noticeKey.value = null;
  }

  /**
   * Find the best compatible voice for 'en', 'fil', or 'ceb'.
   * Strictly returns null if no genuine compatible voice exists for that language.
   */
  function findCompatibleVoice(langCode) {
    const available = loadVoices();
    if (!available.length) return null;

    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

    const scoreLocal = (v) => {
      if (isOffline) return v.localService ? 10 : -100;
      return v.localService ? 2 : 0;
    };

    const normalizeLang = (v) => String(v.lang || '').toLowerCase().replace(/_/g, '-');
    const normalizeName = (v) => String(v.name || '').toLowerCase();

    let candidates = [];

    if (langCode === 'en') {
      candidates = available
        .filter((v) => {
          const l = normalizeLang(v);
          return l === 'en-us' || l === 'en-gb' || l.startsWith('en-');
        })
        .map((v) => {
          const l = normalizeLang(v);
          let score = scoreLocal(v);
          if (l === 'en-us') score += 10;
          else if (l === 'en-gb') score += 8;
          else score += 5;
          if (v.default) score += 1;
          return { voice: v, score };
        });
    } else if (langCode === 'fil') {
      candidates = available
        .filter((v) => {
          const l = normalizeLang(v);
          const n = normalizeName(v);
          return (
            l === 'fil-ph' ||
            l === 'tl-ph' ||
            l === 'fil' ||
            l === 'tl' ||
            l.startsWith('fil-') ||
            l.startsWith('tl-') ||
            n.includes('filipino') ||
            n.includes('tagalog')
          );
        })
        .map((v) => {
          const l = normalizeLang(v);
          let score = scoreLocal(v);
          if (l === 'fil-ph') score += 10;
          else if (l === 'tl-ph') score += 9;
          else score += 6;
          return { voice: v, score };
        });
    } else if (langCode === 'ceb') {
      candidates = available
        .filter((v) => {
          const l = normalizeLang(v);
          const n = normalizeName(v);
          return (
            l === 'ceb-ph' ||
            l === 'ceb' ||
            l.startsWith('ceb-') ||
            n.includes('cebuano') ||
            n.includes('bisaya') ||
            n.includes('visayan')
          );
        })
        .map((v) => {
          const l = normalizeLang(v);
          let score = scoreLocal(v);
          if (l === 'ceb-ph') score += 10;
          else score += 7;
          return { voice: v, score };
        });
    }

    if (!candidates.length) return null;

    candidates.sort((a, b) => b.score - a.score);
    // If offline and best candidate is a network-only voice, return an offline marker
    if (isOffline && !candidates[0].voice.localService) {
      return { offlineNetworkVoice: true, voice: candidates[0].voice };
    }
    return { offlineNetworkVoice: false, voice: candidates[0].voice };
  }

  function stop(clearErrorNotice = false) {
    playbackToken++;
    if (pendingStartTimer) {
      clearTimeout(pendingStartTimer);
      pendingStartTimer = null;
    }
    activeKey.value = null;
    if (clearErrorNotice) {
      clearNotice();
    }
    if (!isSupported.value) return;
    try {
      intentionalStop = true;
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    } finally {
      setTimeout(() => {
        intentionalStop = false;
      }, 60);
    }
  }

  /**
   * Toggle playback for a specific button key.
   * @param {string} key - Unique key for the speaker button ('word', 'en-meaning', 'fil-meaning', 'bisaya-meaning')
   * @param {string} text - Text to read aloud
   * @param {'en' | 'fil' | 'ceb'} langCode - Language of the text
   * @param {{ isSingleWord?: boolean }} options
   */
  function toggleSpeak(key, text, langCode = 'en', options = {}) {
    const cleanText = String(text || '').trim();
    if (!cleanText) return;

    // If clicking the currently playing button -> stop immediately
    if (activeKey.value === key) {
      stop(true);
      return;
    }

    clearNotice();

    if (!isSupported.value) {
      noticeKey.value = key;
      noticeMessage.value = 'Read Aloud is not available on this device.';
      return;
    }

    const match = findCompatibleVoice(langCode);
    if (!match) {
      stop(false);
      noticeKey.value = key;
      noticeMessage.value = 'Voice not available for this language.';
      return;
    }

    if (match.offlineNetworkVoice) {
      stop(false);
      noticeKey.value = key;
      noticeMessage.value = 'Try again. Dili ma-play ang audio.';
      return;
    }

    const wasPlaying = activeKey.value !== null || window.speechSynthesis.speaking;
    stop(false);

    const token = ++playbackToken;
    const startSpeech = () => {
      if (token !== playbackToken) return;
      try {
        const utterance = new window.SpeechSynthesisUtterance(cleanText);
        utterance.voice = match.voice;
        utterance.lang =
          match.voice.lang ||
          (langCode === 'fil' ? 'fil-PH' : langCode === 'ceb' ? 'ceb-PH' : 'en-US');
        // Clear, natural pace suitable for ALS learners with reading difficulties
        utterance.rate = options.isSingleWord ? 0.85 : 0.9;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        utterance.onend = () => {
          if (token !== playbackToken) return;
          activeKey.value = null;
        };

        utterance.onerror = (event) => {
          if (token !== playbackToken) return;
          const errType = String(event?.error || '').toLowerCase();
          activeKey.value = null;
          if (intentionalStop || errType === 'canceled' || errType === 'interrupted') {
            return;
          }
          noticeKey.value = key;
          noticeMessage.value = 'Try again. Dili ma-play ang audio.';
        };

        activeKey.value = key;
        window.speechSynthesis.speak(utterance);
      } catch {
        if (token !== playbackToken) return;
        activeKey.value = null;
        noticeKey.value = key;
        noticeMessage.value = 'Try again. Dili ma-play ang audio.';
      }
    };

    // Short defer after cancel() avoids a known Chromium/Android Chrome bug where
    // an immediate synchronous speak() after cancel() is silently dropped.
    if (wasPlaying) {
      pendingStartTimer = setTimeout(() => {
        pendingStartTimer = null;
        startSpeech();
      }, 40);
    } else {
      startSpeech();
    }
  }

  onBeforeUnmount(() => {
    stop(true);
    if (isSupported.value) {
      try {
        window.speechSynthesis.removeEventListener?.('voiceschanged', handleVoicesChanged);
      } catch {}
    }
  });

  return {
    isSupported,
    activeKey,
    noticeMessage,
    noticeKey,
    toggleSpeak,
    stop,
    clearNotice,
  };
}

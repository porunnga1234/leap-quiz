// =========================================================================
    // 1. 共通SVGアイコン定義（絵文字完全排除・統一線幅 1.75px）
    // =========================================================================
    const SVG_ICONS = {
      speaker: `<svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z"/></svg>`,
      check: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5"/></svg>`,
      cross: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>`,
      minus: `<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14"/></svg>`,
      checkSm: `<svg class="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5"/></svg>`,
      crossSm: `<svg class="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>`,
      flagOutline: `<svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M3 3v1.5M3 21v-6m0 0l2.77-.693a9 9 0 016.208.682l.108.054a9 9 0 006.086.71l3.114-.732a48.524 48.524 0 01-.005-10.499l-3.11.732a9 9 0 01-6.085-.711l-.108-.054a9 9 0 00-6.208-.682L3 4.5M3 15V4.5"/></svg>`,
      flagSolid: `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M3 2.25a.75.75 0 01.75.75v.54l1.838-.46a9.75 9.75 0 016.725.738l.108.054a8.25 8.25 0 005.58.652l3.109-.732a.75.75 0 01.917.81 47.784 47.784 0 00.005 10.337.75.75 0 01-.574.812l-3.114.733a9.75 9.75 0 01-6.594-.77l-.108-.054a8.25 8.25 0 00-5.69-.625l-2.202.55V21a.75.75 0 01-1.5 0V3A.75.75 0 013 2.25z" clip-rule="evenodd"/></svg>`,
    };

    // =========================================================================
    // 2. 初期サンプルデータ & ブラウザ保存設定
    // =========================================================================
    const SAMPLE_RAW_TEXT = `
1 balance [名] ①バランス，均衡 ②残高 [他] ③～の釣り合いをとる
2 bridge [名] ①橋 ②橋渡し [他] ③（隔たり）を埋める
3 clear [形] ①明確な ②晴れた [他] ③～を片づける
4 draft [名] ①下書き ②すきま風 [他] ③～を起草する
5 figure [名] ①数字 ②人物 ③図 [自] ④重要である
6 light [名] ①光 [形] ②軽い ③明るい [他] ④～に火をつける
7 match [名] ①試合 ②マッチ [他] ③～と調和する
8 note [名] ①メモ ②音符 [他] ③～に気づく
9 plant [名] ①植物 ②工場 [他] ③～を植える
10 spring [名] ①春 ②泉 ③ばね [自] ④飛び跳ねる
11 train [名] ①列車 [他] ②～を訓練する
12 watch [他] ①～を注意して見る [名] ②腕時計 ③見張り
`.trim();

    const CIRCLED_NUMS = ['①','②','③','④','⑤','⑥','⑦','⑧','⑨','⑩','⑪','⑫'];
    const RING_CIRCUMFERENCE = 2 * Math.PI * 50;

    let storageMode = 'memory'; // 'browser' | 'memory'
    let idbInstance = null;

    let isDataLoaded = false;
    let isSavingWords = false;
    let metaSaveTimer = null;

    // =========================================================================
    // 3. ブラウザ永続化（IndexedDB: 外部公開時・大容量2,300語対応）
    // =========================================================================
    const IDB_NAME = 'LeapVocabQuizDB_v1';
    const IDB_STORE = 'kvStore';

    function openBrowserDB() {
      return new Promise((resolve, reject) => {
        if (!('indexedDB' in window)) {
          reject(new Error('IndexedDB is not supported'));
          return;
        }
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = (e) => {
          const database = e.target.result;
          if (!database.objectStoreNames.contains(IDB_STORE)) {
            database.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB open error'));
      });
    }

    function idbGet(key) {
      return new Promise((resolve, reject) => {
        if (!idbInstance) { resolve(undefined); return; }
        const tx = idbInstance.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }

    function idbSet(key, value) {
      return new Promise((resolve, reject) => {
        if (!idbInstance) { reject(new Error('No IDB instance')); return; }
        const tx = idbInstance.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }

    function idbClear() {
      return new Promise((resolve, reject) => {
        if (!idbInstance) { resolve(); return; }
        const tx = idbInstance.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }

    // =========================================================================
    // 4. アプリケーション状態
    // =========================================================================
    let words = [];
    let isCustomData = false;
    let progress = {};
    let dailyStats = { date: '', count: 0 };
    let currentChunkCount = 0;

    let settings = {
      direction: 'en-ja',      // 'en-ja' | 'ja-en' | 'ja-en-type'
      meaningMode: 'first',    // 'first' | 'secondary' | 'all'
      filterMode: 'all',       // 'all' | 'unmastered' | 'wrong'
      questionCount: 10,       // 0 = 全問
      rangeStart: 1,
      rangeEnd: 100,
      shuffle: true,
      autoSpeak: false,
      soundEnabled: true,
      darkMode: false,
      masterThreshold: 2,
    };

    let quizState = {
      active: false,
      questions: [],
      currentIndex: 0,
      answered: false,
      correctCount: 0,
      combo: 0,
      history: [],
      typingHintLevel: 0,
    };

    let listState = {
      filtered: [],
      page: 1,
      perPage: 50,
    };

    // =========================================================================
    // 5. 単語リストパーサー（2,300語・多義語・表記ゆれ完全対応）
    // =========================================================================
    function parseWordListText(rawText) {
      if (!rawText || typeof rawText !== 'string') return [];

      const lines = rawText.replace(/\r\n/g, '\n').split('\n');
      const result = [];
      const seenIds = new Set();
      const POS_TAG_REGEX = /\[(自|他|名|形|副|前|接|助|熟|動|代|間|冠|自・他|他・自)\]/g;

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;

        const numMatch = line.match(/^(\d+)\s+(.+)$/);
        if (!numMatch) continue;

        const id = parseInt(numMatch[1], 10);
        const rest = numMatch[2].trim();

        POS_TAG_REGEX.lastIndex = 0;
        const firstPosMatch = POS_TAG_REGEX.exec(rest);

        let wordText = '';
        let bodyText = '';

        if (firstPosMatch) {
          wordText = rest.slice(0, firstPosMatch.index).trim();
          bodyText = rest.slice(firstPosMatch.index).trim();
        } else {
          const spIdx = rest.search(/\s+/);
          if (spIdx === -1) continue;
          wordText = rest.slice(0, spIdx).trim();
          bodyText = rest.slice(spIdx).trim();
        }

        if (!wordText || !bodyText) continue;

        const meanings = parseMeaningsBody(bodyText, POS_TAG_REGEX);
        if (meanings.length === 0) continue;

        if (!seenIds.has(id)) {
          seenIds.add(id);
          result.push({ id, word: wordText, meanings });
        }
      }

      result.sort((a, b) => a.id - b.id);
      return result;
    }

    function parseMeaningsBody(bodyText, posTagRegex) {
      const segments = [];
      posTagRegex.lastIndex = 0;
      let match;
      let lastIdx = 0;
      let currentPos = '';

      while ((match = posTagRegex.exec(bodyText)) !== null) {
        if (match.index > lastIdx) {
          const text = bodyText.slice(lastIdx, match.index).trim();
          if (text) segments.push({ pos: currentPos, text });
        }
        currentPos = match[1];
        lastIdx = posTagRegex.lastIndex;
      }
      if (lastIdx < bodyText.length) {
        const tail = bodyText.slice(lastIdx).trim();
        if (tail) segments.push({ pos: currentPos, text: tail });
      }

      if (segments.length === 0) {
        return [{ num: 1, pos: '', text: bodyText.trim() }];
      }

      const meanings = [];
      let nextExpected = 1;
      const hasNum2Overall = bodyText.includes('②');

      for (const seg of segments) {
        const txt = seg.text.trim();
        if (!txt) continue;

        const foundMarkers = [];
        let scanFrom = 0;
        let tempExpected = nextExpected;

        while (tempExpected <= CIRCLED_NUMS.length) {
          const markerChar = CIRCLED_NUMS[tempExpected - 1];
          const idx = txt.indexOf(markerChar, scanFrom);
          if (idx === -1) break;

          if (tempExpected === 1 && idx > 0) {
            const prefix = txt.slice(0, idx).trim();
            const isParenPrefix = /^[（(][^）)]*[）)]$/.test(prefix);
            if (!hasNum2Overall && !isParenPrefix) break;
          }

          foundMarkers.push({ num: tempExpected, index: idx });
          scanFrom = idx + 1;
          tempExpected++;
        }

        if (foundMarkers.length === 0) {
          meanings.push({ num: nextExpected, pos: seg.pos, text: txt });
          nextExpected++;
        } else {
          const leadPrefix = txt.slice(0, foundMarkers[0].index).trim();
          for (let i = 0; i < foundMarkers.length; i++) {
            const start = foundMarkers[i].index + 1;
            const end = (i + 1 < foundMarkers.length) ? foundMarkers[i + 1].index : txt.length;
            let mText = txt.slice(start, end).trim();
            if (i === 0 && leadPrefix) mText = `${leadPrefix} ${mText}`.trim();
            if (mText) meanings.push({ num: foundMarkers[i].num, pos: seg.pos, text: mText });
          }
          nextExpected = foundMarkers[foundMarkers.length - 1].num + 1;
        }
      }

      return meanings.map((m, idx) => ({ num: idx + 1, pos: m.pos, text: m.text }));
    }

    // =========================================================================
    // 6. 音声・効果音（落ち着いたトーン設計）
    // =========================================================================
    let synth = null;

    function playSound(type) {
      if (!settings.soundEnabled || typeof Tone === 'undefined') return;
      try {
        if (Tone.context.state !== 'running') Tone.start();
        if (!synth) {
          synth = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: 'sine' },
            envelope: { attack: 0.008, decay: 0.12, sustain: 0.02, release: 0.2 },
          }).toDestination();
          synth.volume.value = -12;
        }
        const now = Tone.now();
        if (type === 'correct') {
          synth.triggerAttackRelease('C5', '16n', now);
          synth.triggerAttackRelease('G5', '16n', now + 0.06);
        } else if (type === 'wrong') {
          synth.triggerAttackRelease('D3', '16n', now);
        } else if (type === 'finish') {
          synth.triggerAttackRelease('C5', '16n', now);
          synth.triggerAttackRelease('E5', '16n', now + 0.07);
          synth.triggerAttackRelease('G5', '8n', now + 0.14);
        }
      } catch (e) {}
    }

    function speakEnglish(text) {
      if (!('speechSynthesis' in window) || !text) return;
      try {
        window.speechSynthesis.cancel();
        const clean = text.replace(/～/g, '').replace(/\(s\)/gi, '').trim();
        if (!clean) return;
        const uttr = new SpeechSynthesisUtterance(clean);
        uttr.lang = 'en-US';
        uttr.rate = 0.95;
        window.speechSynthesis.speak(uttr);
      } catch (e) {}
    }

    function speakCurrentWord() {
      const q = quizState.questions[quizState.currentIndex];
      if (q) speakEnglish(q.word.word);
    }

    // =========================================================================
    // 7. ブラウザ永続化（IndexedDB）
    // =========================================================================
    function getTodayStr() {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function getSavedLabel() {
      if (storageMode === 'browser') return 'ブラウザ保存済';
      return '一時モード';
    }

    function setSyncStatus(state, text) {
      const dot = document.getElementById('sync-status-dot');
      const label = document.getElementById('sync-status-text');
      const pill = document.getElementById('import-storage-pill');
      if (label) label.textContent = text;
      if (dot) {
        if (state === 'saved') dot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-500';
        else if (state === 'saving' || state === 'loading') dot.className = 'w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse';
        else dot.className = 'w-1.5 h-1.5 rounded-full bg-rose-500';
      }
      if (pill && state === 'saved') {
        pill.textContent = 'ブラウザ自動保存（IndexedDB）';
      }
    }

    function adjustRangeBounds() {
      if (words.length > 0) {
        const minId = words[0].id;
        const maxId = words[words.length - 1].id;
        if (settings.rangeStart < minId || settings.rangeStart > maxId) settings.rangeStart = minId;
        if (settings.rangeEnd > maxId || settings.rangeEnd < settings.rangeStart) {
          settings.rangeEnd = Math.min(maxId, Math.max(100, minId + 99));
        }
      }
    }

    async function initStorageAndLoad() {
      setSyncStatus('loading', '読込中');
      dailyStats = { date: getTodayStr(), count: 0 };
      try {
        idbInstance = await openBrowserDB();
        storageMode = 'browser';
        await loadAllDataFromBrowser();
        setSyncStatus('saved', getSavedLabel());
      } catch (err) {
        console.error('ブラウザ保存初期化エラー:', err);
        storageMode = 'memory';
        words = await loadBuiltinWords();
        isCustomData = false;
        adjustRangeBounds();
        setSyncStatus('offline', '一時モード');
        showToast('ブラウザ保存が制限されているため、一時モードで動作します', 'error');
      }
      finishInitUI();
      window.dispatchEvent(new Event('leap:app-ready'));
    }

    function finishInitUI() {
      isDataLoaded = true;
      applyTheme();
      updateSoundIcon();
      switchView('home');
    }

    function readLegacyCache() {
      try { return JSON.parse(localStorage.getItem('leap-study-desk-v1') || '{}') || {}; }
      catch { return {}; }
    }

    function mapLegacySettings(old = {}) {
      const mode = old.direction || (old.mode === 'typing' ? 'ja-en-type' : old.mode) || 'en-ja';
      return {
        direction: mode === 'typing' ? 'ja-en-type' : mode,
        meaningMode: old.meaningMode || 'first',
        filterMode: old.filterMode || 'all',
        questionCount: old.questionCount ?? old.count ?? 10,
        rangeStart: old.rangeStart ?? old.start ?? 1,
        rangeEnd: old.rangeEnd ?? old.end ?? 100,
        shuffle: old.shuffle ?? true,
        autoSpeak: old.autoSpeak ?? false,
        soundEnabled: old.soundEnabled ?? true,
        darkMode: old.darkMode ?? false,
        masterThreshold: old.masterThreshold ?? 2,
      };
    }

    function normalizeProgressMap(source = {}) {
      const out = {};
      for (const [id, p] of Object.entries(source || {})) {
        if (!p || typeof p !== 'object') continue;
        out[id] = {
          streak: Number(p.streak) || 0,
          correct: Number(p.correct) || 0,
          wrong: Number(p.wrong) || 0,
          inWrongList: Boolean(p.inWrongList ?? p.wrongList),
          lastStudied: Number(p.lastStudied) || 0,
          ...(typeof p.manualWrong === 'boolean' ? { manualWrong: p.manualWrong } : {}),
        };
      }
      return out;
    }

    async function loadBuiltinWords() {
      try {
        const res = await fetch('/vocab.json', { cache: 'no-cache' });
        if (!res.ok) throw new Error(`語彙データ読み込みエラー: ${res.status}`);
        const data = await res.json();
        if (!Array.isArray(data) || data.length === 0) throw new Error('語彙データが空です');
        return data;
      } catch (err) {
        console.error('内蔵語彙の読み込みに失敗:', err);
        return parseWordListText(SAMPLE_RAW_TEXT);
      }
    }

    async function loadAllDataFromBrowser() {
      const [meta, savedWords, savedProgress] = await Promise.all([
        idbGet('meta'), idbGet('words'), idbGet('progress'),
      ]);
      const legacy = readLegacyCache();
      window.__leapLegacyCache = legacy;
      isCustomData = Boolean(meta && meta.isCustomData && Array.isArray(savedWords) && savedWords.length > 0);
      if (isCustomData) {
        words = savedWords.sort((a, b) => a.id - b.id);
      } else {
        words = await loadBuiltinWords();
      }

      const hadSavedProgress = savedProgress && Object.keys(savedProgress).length > 0;
      if (hadSavedProgress) {
        progress = normalizeProgressMap(savedProgress);
      } else {
        const localUser = legacy.user?.username;
        const legacyProgress = localUser
          ? (legacy.progressByUser?.[localUser] || legacy.progress || {})
          : (legacy.guestProgress || legacy.progress || {});
        progress = normalizeProgressMap(legacyProgress);
      }

      if (meta && meta.settings && typeof meta.settings === 'object') {
        settings = { ...settings, ...meta.settings };
      } else if (legacy.settings && typeof legacy.settings === 'object') {
        settings = { ...settings, ...mapLegacySettings(legacy.settings) };
      }
      if (meta && meta.dailyStats && meta.dailyStats.date === getTodayStr()) {
        dailyStats = meta.dailyStats;
      } else {
        const dayMap = legacy.user?.username
          ? (legacy.dailyByUser?.[legacy.user.username] || legacy.daily || {})
          : (legacy.guestDaily || legacy.daily || {});
        dailyStats = { date: getTodayStr(), count: Number(dayMap[getTodayStr()]) || 0 };
      }
      adjustRangeBounds();
      if (!meta) await writeMetaNow();
    }

    async function writeMetaNow() {
      if (storageMode === 'memory') return;
      try {
        setSyncStatus('saving', '保存中');
        const payload = {
          isCustomData,
          chunkCount: currentChunkCount,
          totalWords: words.length,
          settings,
          dailyStats,
          updatedAt: Date.now(),
        };
        if (storageMode === 'browser' && idbInstance) {
          await idbSet('meta', payload);
        }
        setSyncStatus('saved', getSavedLabel());
      } catch (e) {
        console.error('設定保存エラー:', e);
        setSyncStatus('error', '保存エラー');
      }
    }

    function saveSettings() {
      if (storageMode === 'memory') return;
      clearTimeout(metaSaveTimer);
      metaSaveTimer = setTimeout(() => writeMetaNow(), 300);
    }

    async function saveProgress() {
      if (storageMode === 'memory') return;
      try {
        setSyncStatus('saving', '保存中');
        const metaPayload = {
          isCustomData,
          chunkCount: currentChunkCount,
          totalWords: words.length,
          settings,
          dailyStats,
          updatedAt: Date.now(),
        };
        if (storageMode === 'browser' && idbInstance) {
          await Promise.all([
            idbSet('progress', progress),
            idbSet('meta', metaPayload),
          ]);
        }
        setSyncStatus('saved', getSavedLabel());
      } catch (e) {
        console.error('学習記録保存エラー:', e);
        setSyncStatus('error', '保存エラー');
        showToast('学習記録の保存に失敗しました', 'error');
      }
    }

    async function saveWords(newWords, customFlag) {
      words = newWords;
      isCustomData = customFlag;

      if (storageMode === 'memory') {
        showToast('一時モードのため、次回起動時にリセットされます', 'error');
        return true;
      }

      try {
        isSavingWords = true;
        setSyncStatus('saving', '保存中');

        if (storageMode === 'browser' && idbInstance) {
          clearTimeout(metaSaveTimer);
          await Promise.all([
            idbSet('words', newWords),
            idbSet('meta', {
              isCustomData: customFlag,
              chunkCount: 0,
              totalWords: newWords.length,
              settings,
              dailyStats,
              updatedAt: Date.now(),
            }),
          ]);
        }

        setSyncStatus('saved', getSavedLabel());
        return true;
      } catch (e) {
        console.error('単語データ保存エラー:', e);
        setSyncStatus('error', '保存エラー');
        showToast('単語データの保存に失敗しました', 'error');
        return false;
      } finally {
        isSavingWords = false;
      }
    }

    // =========================================================================
    // 8. 習熟度計算
    // =========================================================================
    function getWordProgress(wordId) {
      return progress[wordId] || { streak: 0, correct: 0, wrong: 0, inWrongList: false, lastStudied: 0 };
    }

    function getWordStatus(wordId) {
      const p = progress[wordId];
      if (!p) return 'unseen';
      if (p.manualWrong === true) return 'wrong';
      if (p.manualWrong !== false && p.inWrongList) return 'wrong';
      if (p.streak >= settings.masterThreshold) return 'mastered';
      if (p.correct > 0 || p.wrong > 0) return 'learning';
      return 'unseen';
    }

    function computeOverallStats() {
      let mastered = 0, learning = 0, wrong = 0, unseen = 0, polysemy = 0;
      for (const w of words) {
        if (w.meanings.length >= 2) polysemy++;
        const st = getWordStatus(w.id);
        if (st === 'mastered') mastered++;
        else if (st === 'wrong') wrong++;
        else if (st === 'learning') learning++;
        else unseen++;
      }
      const total = words.length;
      const pct = total > 0 ? Math.round((mastered / total) * 100) : 0;
      return { total, mastered, learning, wrong, unseen, polysemy, pct };
    }

    // =========================================================================
    // 9. 画面遷移・テーマ・ナビゲーション状態
    // =========================================================================
    function switchView(viewName) {
      const views = ['home', 'quiz', 'result', 'stats', 'list', 'import', 'ranking'];
      views.forEach((v) => {
        const el = document.getElementById(`view-${v}`);
        if (el) el.classList.toggle('hidden', v !== viewName);
      });

      const isQuiz = (viewName === 'quiz');
      const desktopNav = document.getElementById('desktop-nav');
      const mobileNav = document.getElementById('mobile-bottom-nav');
      if (desktopNav) desktopNav.classList.toggle('invisible', isQuiz);
      if (mobileNav) mobileNav.classList.toggle('hidden', isQuiz);
      document.getElementById('demo-banner').classList.toggle('hidden', !isDataLoaded || isCustomData || isQuiz || viewName === 'import' || viewName === 'ranking');

      // デスクトップタブのアクティブ状態
      document.querySelectorAll('.nav-tab-desktop').forEach((btn) => {
        const active = btn.dataset.nav === viewName;
        btn.className = active
          ? 'nav-tab-desktop px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-card'
          : 'nav-tab-desktop px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200';
      });

      // モバイル下部タブのアクティブ状態
      document.querySelectorAll('.nav-tab-mobile').forEach((btn) => {
        const active = btn.dataset.nav === viewName;
        btn.className = active
          ? 'nav-tab-mobile flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400 transition-colors'
          : 'nav-tab-mobile flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-zinc-400 dark:text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 transition-colors';
      });

      const polyCount = words.filter(w => w.meanings.length >= 2).length;
      document.getElementById('header-word-count').textContent =
        isCustomData
          ? `${words.length.toLocaleString()}語 登録済 ・ 多義語 ${polyCount.toLocaleString()}`
          : `LEAP内蔵 ${words.length.toLocaleString()}語`;

      if (viewName === 'home') renderHome();
      if (viewName === 'stats') renderStats();
      if (viewName === 'list') renderWordList(true);
      window.dispatchEvent(new CustomEvent('leap:view-change', { detail: { viewName } }));
    }

    function applyTheme() {
      document.documentElement.classList.toggle('dark', !!settings.darkMode);
    }

    function toggleTheme() {
      settings.darkMode = !settings.darkMode;
      applyTheme();
      saveSettings();
    }

    function updateSoundIcon() {
      document.getElementById('icon-sound-on').classList.toggle('hidden', !settings.soundEnabled);
      document.getElementById('icon-sound-off').classList.toggle('hidden', settings.soundEnabled);
    }

    function toggleSound() {
      settings.soundEnabled = !settings.soundEnabled;
      updateSoundIcon();
      saveSettings();
      if (settings.soundEnabled) playSound('correct');
    }

    // =========================================================================
    // 10. ホーム画面レンダリング & 設定操作
    // =========================================================================
    function getFilteredPool(overrideFilter = null) {
      const filter = overrideFilter || settings.filterMode;
      const start = Math.min(settings.rangeStart, settings.rangeEnd);
      const end = Math.max(settings.rangeStart, settings.rangeEnd);

      return words.filter((w) => {
        if (overrideFilter !== 'wrong-all') {
          if (w.id < start || w.id > end) return false;
        }
        if (settings.meaningMode === 'secondary' && w.meanings.length < 2) return false;

        const st = getWordStatus(w.id);
        if (filter === 'wrong' || filter === 'wrong-all') return st === 'wrong';
        if (filter === 'unmastered') return st !== 'mastered';
        return true;
      });
    }

    function renderHome() {
      const st = computeOverallStats();
      document.getElementById('home-mastery-pct').textContent = `${st.pct}%`;
      document.getElementById('home-mastery-sub').textContent = `${st.mastered.toLocaleString()} / ${st.total.toLocaleString()} 語習得（連続${settings.masterThreshold}回正解）`;
      document.getElementById('home-today-count').textContent = dailyStats.date === getTodayStr() ? dailyStats.count : 0;

      const ringEl = document.getElementById('home-ring-circle');
      if (ringEl) {
        ringEl.style.strokeDashoffset = RING_CIRCUMFERENCE * (1 - st.pct / 100);
      }

      const total = Math.max(1, st.total);
      document.getElementById('bar-mastered').style.width = `${(st.mastered / total) * 100}%`;
      document.getElementById('bar-learning').style.width = `${(st.learning / total) * 100}%`;
      document.getElementById('bar-wrong').style.width = `${(st.wrong / total) * 100}%`;

      document.getElementById('cnt-mastered').textContent = st.mastered.toLocaleString();
      document.getElementById('cnt-learning').textContent = st.learning.toLocaleString();
      document.getElementById('cnt-wrong').textContent = st.wrong.toLocaleString();
      document.getElementById('cnt-unseen').textContent = st.unseen.toLocaleString();

      const quickWrap = document.getElementById('btn-quick-wrong-wrap');
      if (st.wrong > 0) {
        quickWrap.classList.remove('hidden');
        document.getElementById('home-wrong-badge').textContent = st.wrong;
      } else {
        quickWrap.classList.add('hidden');
      }

      // 選択ボタンの洗練されたアクティブ表現
      document.querySelectorAll('.setting-btn').forEach((btn) => {
        const key = btn.dataset.setting;
        const val = btn.dataset.value;
        const isActive = String(settings[key]) === String(val);
        if (isActive) {
          btn.classList.add('border-zinc-900', 'dark:border-zinc-100', 'bg-zinc-900/[0.03]', 'dark:bg-zinc-100/[0.07]', 'text-zinc-950', 'dark:text-zinc-50', 'ring-1', 'ring-zinc-900', 'dark:ring-zinc-100');
          btn.classList.remove('border-zinc-200', 'dark:border-zinc-800', 'bg-white', 'dark:bg-transparent', 'text-zinc-600', 'dark:text-zinc-400', 'hover:border-zinc-300', 'dark:hover:border-zinc-700');
        } else {
          btn.classList.remove('border-zinc-900', 'dark:border-zinc-100', 'bg-zinc-900/[0.03]', 'dark:bg-zinc-100/[0.07]', 'text-zinc-950', 'dark:text-zinc-50', 'ring-1', 'ring-zinc-900', 'dark:ring-zinc-100');
          btn.classList.add('border-zinc-200', 'dark:border-zinc-800', 'bg-white', 'dark:bg-transparent', 'text-zinc-600', 'dark:text-zinc-400', 'hover:border-zinc-300', 'dark:hover:border-zinc-700');
        }
      });

      const minId = words.length ? words[0].id : 1;
      const maxId = words.length ? words[words.length - 1].id : 1;
      const startEl = document.getElementById('input-range-start');
      const endEl = document.getElementById('input-range-end');
      startEl.min = minId;
      startEl.max = maxId;
      endEl.min = minId;
      endEl.max = maxId;
      startEl.value = settings.rangeStart;
      endEl.value = settings.rangeEnd;
      document.getElementById('range-available-hint').textContent = `登録範囲 No.${minId} — ${maxId}`;

      renderRangePresets(minId, maxId);

      document.getElementById('chk-shuffle').checked = settings.shuffle;
      document.getElementById('chk-autospeak').checked = settings.autoSpeak;

      updateStartButtonState();
    }

    function renderRangePresets(minId, maxId) {
      const container = document.getElementById('range-presets');
      const presets = [{ label: `全範囲 (${minId}–${maxId})`, s: minId, e: maxId }];

      if (maxId >= 2000) {
        presets.push(
          { label: 'Part 1 (1–400)', s: 1, e: 400 },
          { label: 'Part 2 (401–1000)', s: 401, e: 1000 },
          { label: 'Part 3 (1001–1400)', s: 1001, e: 1400 },
          { label: 'Part 4 (1401–2000)', s: 1401, e: 2000 },
          { label: `後半 (2001–${maxId})`, s: 2001, e: maxId }
        );
      } else if (maxId > 100) {
        for (let s = 1; s <= maxId; s += 100) {
          const e = Math.min(maxId, s + 99);
          presets.push({ label: `${s}–${e}`, s, e });
        }
      }

      container.innerHTML = presets.map((p) => {
        const active = (settings.rangeStart === p.s && settings.rangeEnd === p.e);
        return `<button onclick="applyRangePreset(${p.s}, ${p.e})"
          class="px-2.5 py-1 rounded-md text-[11px] font-medium tabular-nums transition-colors ${
            active
              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
              : 'bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800/80 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
          }">${p.label}</button>`;
      }).join('');
    }

    function applyRangePreset(s, e) {
      settings.rangeStart = s;
      settings.rangeEnd = e;
      saveSettings();
      renderHome();
    }

    function setSetting(key, value) {
      settings[key] = value;
      saveSettings();
      renderHome();
    }

    function onRangeInputChange() {
      const s = parseInt(document.getElementById('input-range-start').value, 10);
      const e = parseInt(document.getElementById('input-range-end').value, 10);
      if (!isNaN(s) && s >= 1) settings.rangeStart = s;
      if (!isNaN(e) && e >= 1) settings.rangeEnd = e;
      saveSettings();
      const minId = words.length ? words[0].id : 1;
      const maxId = words.length ? words[words.length - 1].id : 1;
      renderRangePresets(minId, maxId);
      updateStartButtonState();
    }

    function toggleShuffle() {
      settings.shuffle = document.getElementById('chk-shuffle').checked;
      saveSettings();
    }

    function toggleAutoSpeak() {
      settings.autoSpeak = document.getElementById('chk-autospeak').checked;
      saveSettings();
    }

    function updateStartButtonState() {
      const pool = getFilteredPool();
      const btn = document.getElementById('btn-start-quiz');
      const label = document.getElementById('btn-start-label');
      const info = document.getElementById('start-match-info');

      if (pool.length === 0) {
        btn.disabled = true;
        label.textContent = '対象単語なし';
        info.textContent = '条件に一致する単語がありません。範囲やフィルタを変更してください。';
      } else {
        const actualCount = settings.questionCount === 0 ? pool.length : Math.min(settings.questionCount, pool.length);
        btn.disabled = false;
        label.textContent = `クイズを開始（${actualCount}問）`;
        info.textContent = `条件に一致: ${pool.length.toLocaleString()}語`;
      }
    }

    // =========================================================================
    // 11. クイズ生成＆実行ロジック
    // =========================================================================
    function shuffleArray(arr) {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }

    function pickTargetMeaning(word) {
      if (settings.meaningMode === 'first') return word.meanings[0];
      if (settings.meaningMode === 'secondary') {
        const sec = word.meanings.filter((meaning) => meaning.num > 1);
        return sec[Math.floor(Math.random() * sec.length)];
      }
      return word.meanings[Math.floor(Math.random() * word.meanings.length)];
    }

    function buildQuestionItem(word) {
      const meaning = pickTargetMeaning(word);
      if (!meaning) return null;
      const isChoiceMode = settings.direction !== 'ja-en-type';
      let choices = [];

      if (isChoiceMode) {
        const distractorPool = shuffleArray(words.filter((w) =>
          w.id !== word.id && (settings.meaningMode !== 'secondary' || w.meanings.some((item) => item.num > 1))
        ));
        const pickedWords = [];
        const usedTexts = new Set([meaning.text]);
        for (const cand of distractorPool) {
          if (pickedWords.length >= 3) break;
          const eligibleMeanings = settings.meaningMode === 'secondary'
            ? cand.meanings.filter((item) => item.num > 1)
            : cand.meanings;
          const candMeaning = settings.meaningMode === 'all' || settings.meaningMode === 'secondary'
            ? eligibleMeanings[Math.floor(Math.random() * eligibleMeanings.length)]
            : eligibleMeanings[0];
          if (candMeaning && !usedTexts.has(candMeaning.text)) {
            usedTexts.add(candMeaning.text);
            pickedWords.push({ word: cand, meaning: candMeaning, isCorrect: false });
          }
        }

        choices = shuffleArray([
          { word, meaning, isCorrect: true },
          ...pickedWords,
        ]);
      }

      return { word, meaning, choices };
    }

    function startQuiz(customPool = null) {
      const pool = customPool || getFilteredPool();
      if (pool.length === 0) {
        showToast('出題できる単語がありません', 'error');
        return;
      }

      const ordered = settings.shuffle ? shuffleArray(pool) : [...pool];
      const count = customPool
        ? ordered.length
        : (settings.questionCount === 0 ? ordered.length : Math.min(settings.questionCount, ordered.length));
      const selected = ordered.slice(0, count);
      const questions = selected.map(buildQuestionItem).filter(Boolean);
      if (questions.length === 0) {
        showToast('選択した語義の問題がありません。対象範囲を変更してください', 'error');
        return;
      }

      quizState = {
        active: true,
        questions,
        currentIndex: 0,
        answered: false,
        correctCount: 0,
        combo: 0,
        history: [],
        typingHintLevel: 0,
      };

      switchView('quiz');
      renderCurrentQuestion();
    }

    function startWrongQuickQuiz() {
      const wrongPool = getFilteredPool('wrong-all');
      if (wrongPool.length === 0) {
        showToast('要復習リストに単語がありません', 'info');
        return;
      }
      startQuiz(wrongPool);
    }

    function retrySessionWrong() {
      const wrongWords = quizState.history.filter(h => !h.isCorrect).map(h => h.word);
      if (wrongWords.length === 0) return;
      startQuiz(wrongWords);
    }

    function confirmQuitQuiz() {
      openConfirmModal('セッションを終了', '現在のクイズを終了して設定画面に戻りますか？（解答済みの学習記録は保存されています）', () => {
        quizState.active = false;
        switchView('home');
      });
    }

    function renderCurrentQuestion() {
      const q = quizState.questions[quizState.currentIndex];
      if (!q) return;

      quizState.answered = false;
      quizState.typingHintLevel = 0;

      const total = quizState.questions.length;
      const curNum = quizState.currentIndex + 1;

      document.getElementById('quiz-progress-text').textContent = `${curNum} / ${total}`;
      document.getElementById('quiz-score-text').textContent = `正解 ${quizState.correctCount}`;
      document.getElementById('quiz-progress-bar').style.width = `${(quizState.currentIndex / total) * 100}%`;

      const comboBadge = document.getElementById('quiz-combo-badge');
      const comboText = document.getElementById('quiz-combo-text');
      if (quizState.combo >= 2) {
        comboBadge.classList.remove('hidden');
        comboText.textContent = `${quizState.combo}連続正解`;
      } else {
        comboBadge.classList.add('hidden');
      }

      document.getElementById('quiz-word-no').textContent = `No.${q.word.id}`;
      const modeBadge = document.getElementById('quiz-mode-badge');
      if (q.meaning.num === 1) {
        modeBadge.textContent = '第1義';
        modeBadge.className = 'px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 text-[11px] font-semibold';
      } else {
        modeBadge.textContent = `第${q.meaning.num}義`;
        modeBadge.className = 'px-2 py-0.5 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-[11px] font-semibold';
      }

      const posBadge = document.getElementById('quiz-pos-badge');
      if (q.meaning.pos) {
        posBadge.classList.remove('hidden');
        posBadge.textContent = `[${q.meaning.pos}]`;
      } else {
        posBadge.classList.add('hidden');
      }

      const wp = getWordProgress(q.word.id);
      const streakBadge = document.getElementById('quiz-streak-badge');
      if (wp.inWrongList) {
        streakBadge.textContent = '要復習';
        streakBadge.className = 'px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 text-[11px] font-semibold';
      } else if (wp.streak >= settings.masterThreshold) {
        streakBadge.textContent = '習得済';
        streakBadge.className = 'px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold';
      } else {
        streakBadge.textContent = `習得度 ${wp.streak}/${settings.masterThreshold}`;
        streakBadge.className = 'px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 text-[11px] font-semibold tabular-nums';
      }

      const mainEl = document.getElementById('quiz-question-main');
      const subEl = document.getElementById('quiz-question-sub');
      const speakWrap = document.getElementById('quiz-speak-wrap');

      if (settings.direction === 'en-ja') {
        mainEl.textContent = q.word.word;
        mainEl.className = 'text-3xl sm:text-5xl font-bold text-zinc-950 dark:text-zinc-50 tracking-tight my-2 break-words leading-snug';
        subEl.textContent = q.meaning.num >= 2
          ? `この単語の「第${q.meaning.num}義」を選択してください`
          : (q.word.meanings.length >= 2 ? '第1義（最も基本的な意味）を選択してください' : '');
        speakWrap.classList.remove('hidden');
        if (settings.autoSpeak) speakEnglish(q.word.word);
      } else {
        mainEl.textContent = q.meaning.text;
        mainEl.className = 'text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-zinc-50 my-2 break-words leading-relaxed';
        subEl.textContent = settings.direction === 'ja-en-type'
          ? '対応する英単語をキーボードで入力してください'
          : '対応する英単語を選択してください';
        speakWrap.classList.add('hidden');
      }

      document.getElementById('quiz-feedback-area').classList.add('hidden');

      if (settings.direction === 'ja-en-type') {
        document.getElementById('quiz-choices-area').classList.add('hidden');
        document.getElementById('quiz-typing-area').classList.remove('hidden');
        const input = document.getElementById('typing-input');
        input.value = '';
        input.disabled = false;
        document.getElementById('btn-typing-submit').disabled = false;
        document.getElementById('btn-typing-dont-know').disabled = false;
        document.getElementById('btn-typing-hint').disabled = false;
        document.getElementById('typing-hint-display').classList.add('hidden');
        setTimeout(() => input.focus(), 50);
      } else {
        document.getElementById('quiz-typing-area').classList.add('hidden');
        document.getElementById('quiz-choices-area').classList.remove('hidden');
        document.getElementById('btn-dont-know').classList.remove('hidden');

        const grid = document.getElementById('quiz-choices-grid');
        grid.innerHTML = q.choices.map((ch, idx) => {
          const label = settings.direction === 'en-ja' ? ch.meaning.text : ch.word.word;
          return `<button data-choice-idx="${idx}" onclick="handleChoiceSelect(${idx})"
            class="choice-btn group w-full px-4 py-3.5 rounded-xl bg-white dark:bg-[#111215] border border-zinc-200/90 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 shadow-card hover:shadow-card-hover text-left transition-all flex items-center gap-3.5 active:scale-[0.995]">
            <span class="shrink-0 w-7 h-7 rounded-lg bg-zinc-100 group-hover:bg-zinc-900 dark:bg-zinc-800 dark:group-hover:bg-zinc-100 text-zinc-500 group-hover:text-white dark:text-zinc-400 dark:group-hover:text-zinc-950 font-mono font-semibold text-xs flex items-center justify-center transition-colors">${idx + 1}</span>
            <span class="font-medium text-sm sm:text-base text-zinc-900 dark:text-zinc-100 leading-snug break-words">${escapeHtml(label)}</span>
          </button>`;
        }).join('');
      }
    }

    function handleChoiceSelect(choiceIdx) {
      if (quizState.answered) return;
      const q = quizState.questions[quizState.currentIndex];
      const selected = q.choices[choiceIdx];
      if (!selected) return;
      finalizeAnswer(selected.isCorrect, false, choiceIdx, settings.direction === 'en-ja' ? selected.meaning.text : selected.word.word);
    }

    function handleDontKnow() {
      if (quizState.answered) return;
      finalizeAnswer(false, true, -1, '分からない');
    }

    function isTypingAnswerMatch(userInput, targetWord) {
      const norm = (s) => s.trim().toLowerCase().replace(/\s+/g, ' ');
      const u = norm(userInput);
      if (!u) return false;
      const tRaw = norm(targetWord);
      const candidates = new Set([tRaw]);
      const noTilde = norm(tRaw.replace(/～/g, ''));
      if (noTilde) candidates.add(noTilde);
      if (tRaw.includes('(') && tRaw.includes(')')) {
        candidates.add(norm(tRaw.replace(/\([^)]*\)/g, '')));
        candidates.add(norm(tRaw.replace(/[()]/g, '')));
      }
      return candidates.has(u);
    }

    function handleTypingSubmit(e) {
      if (e) e.preventDefault();
      if (quizState.answered) return;
      const input = document.getElementById('typing-input');
      const val = input.value.trim();
      if (!val) { input.focus(); return; }
      const q = quizState.questions[quizState.currentIndex];
      const isCorrect = isTypingAnswerMatch(val, q.word.word);
      finalizeAnswer(isCorrect, false, -1, val);
    }

    function showTypingHint() {
      if (quizState.answered) return;
      const q = quizState.questions[quizState.currentIndex];
      const cleanWord = q.word.word.replace(/～/g, '').trim();
      quizState.typingHintLevel++;

      const revealCount = Math.min(quizState.typingHintLevel, Math.max(1, cleanWord.length - 1));
      let hintStr = '';
      for (let i = 0; i < cleanWord.length; i++) {
        const ch = cleanWord[i];
        if (ch === ' ' || ch === '-' || ch === '(' || ch === ')') hintStr += ch;
        else if (i < revealCount) hintStr += ch;
        else hintStr += '_';
      }

      const disp = document.getElementById('typing-hint-display');
      disp.classList.remove('hidden');
      disp.textContent = `${hintStr}  (${cleanWord.length}文字)`;
      document.getElementById('typing-input').focus();
    }

    function finalizeAnswer(isCorrect, skipped, selectedChoiceIdx, userAnswerText) {
      quizState.answered = true;
      const q = quizState.questions[quizState.currentIndex];
      const wordId = q.word.id;

      const prev = getWordProgress(wordId);
      const updated = {
        streak: isCorrect ? (prev.streak + 1) : 0,
        correct: prev.correct + (isCorrect ? 1 : 0),
        wrong: prev.wrong + (isCorrect ? 0 : 1),
        inWrongList: !isCorrect,
        lastStudied: Date.now(),
      };
      progress[wordId] = updated;

      const today = getTodayStr();
      if (dailyStats.date !== today) dailyStats = { date: today, count: 0 };
      dailyStats.count++;

      if (isCorrect) {
        quizState.correctCount++;
        quizState.combo++;
        playSound('correct');
      } else {
        quizState.combo = 0;
        playSound('wrong');
      }

      quizState.history.push({
        word: q.word,
        meaning: q.meaning,
        isCorrect,
        skipped,
        userAnswer: userAnswerText,
      });

      saveProgress();
      window.dispatchEvent(new CustomEvent('leap:answer', { detail: { wordId, correct: !!isCorrect, day: getTodayStr(), occurredAt: updated.lastStudied } }));

      document.getElementById('quiz-speak-wrap').classList.remove('hidden');
      if (settings.autoSpeak && settings.direction !== 'en-ja') {
        speakEnglish(q.word.word);
      }

      if (settings.direction === 'ja-en-type') {
        document.getElementById('typing-input').disabled = true;
        document.getElementById('btn-typing-submit').disabled = true;
        document.getElementById('btn-typing-dont-know').disabled = true;
        document.getElementById('btn-typing-hint').disabled = true;
      } else {
        document.getElementById('btn-dont-know').classList.add('hidden');
        document.querySelectorAll('.choice-btn').forEach((btn) => {
          const idx = parseInt(btn.dataset.choiceIdx, 10);
          const ch = q.choices[idx];
          btn.disabled = true;
          btn.classList.remove('hover:border-zinc-400', 'dark:hover:border-zinc-600', 'hover:shadow-card-hover');

          if (ch.isCorrect) {
            btn.classList.add('!border-emerald-500', '!bg-emerald-50/70', 'dark:!bg-emerald-950/40', 'ring-1', 'ring-emerald-500');
          } else if (idx === selectedChoiceIdx) {
            btn.classList.add('!border-rose-500', '!bg-rose-50/70', 'dark:!bg-rose-950/40', 'ring-1', 'ring-rose-500');
          } else {
            btn.classList.add('opacity-45');
          }
        });
      }

      renderFeedbackCard(q, updated, isCorrect, skipped, selectedChoiceIdx, userAnswerText);

      document.getElementById('quiz-score-text').textContent = `正解 ${quizState.correctCount}`;
      document.getElementById('quiz-progress-bar').style.width = `${((quizState.currentIndex + 1) / quizState.questions.length) * 100}%`;
    }

    function renderFeedbackCard(q, updatedProg, isCorrect, skipped, selectedChoiceIdx, userAnswerText) {
      const fbArea = document.getElementById('quiz-feedback-area');
      const fbCard = document.getElementById('feedback-card');
      const iconWrap = document.getElementById('feedback-icon-wrap');
      const title = document.getElementById('feedback-title');
      const subtitle = document.getElementById('feedback-subtitle');

      if (isCorrect) {
        fbCard.className = 'rounded-2xl p-5 border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-100 shadow-card';
        iconWrap.className = 'w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0';
        iconWrap.innerHTML = SVG_ICONS.check;
        title.textContent = '正解';
        subtitle.textContent = updatedProg.streak >= settings.masterThreshold
          ? `連続${updatedProg.streak}回正解で「習得済み」になりました`
          : `連続正解 ${updatedProg.streak} / ${settings.masterThreshold} 回`;
      } else if (skipped) {
        fbCard.className = 'rounded-2xl p-5 border border-amber-200 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/30 text-amber-950 dark:text-amber-100 shadow-card';
        iconWrap.className = 'w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0';
        iconWrap.innerHTML = SVG_ICONS.minus;
        title.textContent = '未解答';
        subtitle.textContent = '要復習リストに記録しました';
      } else {
        fbCard.className = 'rounded-2xl p-5 border border-rose-200 dark:border-rose-900/70 bg-rose-50/60 dark:bg-rose-950/30 text-rose-950 dark:text-rose-100 shadow-card';
        iconWrap.className = 'w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0';
        iconWrap.innerHTML = SVG_ICONS.cross;
        title.textContent = '不正解';
        subtitle.textContent = settings.direction === 'ja-en-type'
          ? `あなたの入力: "${userAnswerText}"（要復習に記録）`
          : '要復習リストに記録しました';
      }

      document.getElementById('fb-word-id').textContent = `No.${q.word.id}`;
      document.getElementById('fb-word-en').textContent = q.word.word;

      const statusBadge = document.getElementById('fb-mastery-status');
      const st = getWordStatus(q.word.id);
      if (st === 'mastered') {
        statusBadge.textContent = '習得済み';
        statusBadge.className = 'text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300';
      } else if (st === 'wrong') {
        statusBadge.textContent = '要復習';
        statusBadge.className = 'text-[11px] font-semibold px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300';
      } else {
        statusBadge.textContent = `学習中 ${updatedProg.streak}/${settings.masterThreshold}`;
        statusBadge.className = 'text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 tabular-nums';
      }

      const meaningsEl = document.getElementById('fb-all-meanings');
      meaningsEl.innerHTML = q.word.meanings.map((m) => {
        const isAsked = m.num === q.meaning.num;
        const numMark = CIRCLED_NUMS[m.num - 1] || `(${m.num})`;
        const posTag = m.pos ? `<span class="inline-block px-1.5 py-0.5 mr-1.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[10px] font-semibold text-zinc-600 dark:text-zinc-300">${escapeHtml(m.pos)}</span>` : '';
        return `<li class="${isAsked ? 'font-semibold text-zinc-950 dark:text-zinc-50 bg-blue-50/80 dark:bg-blue-950/50 px-2.5 py-1.5 rounded-lg border border-blue-200/70 dark:border-blue-900/60' : 'px-2.5 py-0.5 text-zinc-600 dark:text-zinc-400'}">
          ${posTag}<span>${numMark} ${escapeHtml(m.text)}</span>
          ${isAsked ? '<span class="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-600 text-white">出題語義</span>' : ''}
        </li>`;
      }).join('');

      const isLast = quizState.currentIndex >= quizState.questions.length - 1;
      document.getElementById('btn-next-label').textContent = isLast ? '結果を確認する' : '次の問題へ';

      const otherPanel = document.getElementById('other-choices-panel');
      const otherList = document.getElementById('other-choices-list');

      if (settings.direction !== 'ja-en-type' && q.choices.length > 1) {
        otherPanel.classList.remove('hidden');
        const others = q.choices
          .map((ch, idx) => ({ ...ch, idx }))
          .filter((ch) => !ch.isCorrect);

        otherList.innerHTML = others.map((ch) => {
          const pickedByMe = (ch.idx === selectedChoiceIdx);
          const allMeaningsStr = ch.word.meanings.map((m) => {
            const numMark = ch.word.meanings.length > 1 ? (CIRCLED_NUMS[m.num - 1] || `${m.num}.`) : '';
            const posStr = m.pos ? `[${m.pos}]` : '';
            return `${posStr}${numMark}${m.text}`;
          }).join(' / ');

          return `<div class="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[11px] font-medium text-zinc-400 tabular-nums">No.${ch.word.id}</span>
                <span class="font-semibold text-sm text-zinc-950 dark:text-zinc-50">${escapeHtml(ch.word.word)}</span>
                ${pickedByMe ? '<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">選択した回答</span>' : ''}
              </div>
              <p class="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed break-words">${escapeHtml(allMeaningsStr)}</p>
            </div>
            <button onclick="speakEnglish('${escapeJs(ch.word.word)}')" title="発音を再生"
              class="shrink-0 w-8 h-8 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 flex items-center justify-center transition-colors">
              ${SVG_ICONS.speaker}
            </button>
          </div>`;
        }).join('');
      } else {
        otherPanel.classList.add('hidden');
      }

      fbArea.classList.remove('hidden');
      fbArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function nextQuestion() {
      if (!quizState.active || !quizState.answered) return;
      if (quizState.currentIndex >= quizState.questions.length - 1) {
        finishQuiz();
      } else {
        quizState.currentIndex++;
        renderCurrentQuestion();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }

    function finishQuiz() {
      quizState.active = false;
      playSound('finish');
      switchView('result');

      const total = quizState.questions.length;
      const correct = quizState.correctCount;
      const acc = total > 0 ? Math.round((correct / total) * 100) : 0;

      document.getElementById('result-score-num').textContent = correct;
      document.getElementById('result-score-total').textContent = `/ ${total}`;
      document.getElementById('result-accuracy').textContent = `${acc}%`;
      document.getElementById('result-headline').textContent =
        acc === 100 ? '全問正解' : acc >= 80 ? '高い正答率です' : acc >= 50 ? 'セッション完了' : '復習して定着させましょう';

      const ringEl = document.getElementById('result-ring-circle');
      if (ringEl) {
        ringEl.style.strokeDashoffset = RING_CIRCUMFERENCE;
        requestAnimationFrame(() => {
          ringEl.style.strokeDashoffset = RING_CIRCUMFERENCE * (1 - acc / 100);
        });
      }

      const wrongInSession = quizState.history.filter(h => !h.isCorrect);
      const retryBtn = document.getElementById('btn-retry-session-wrong');
      const retryTxt = document.getElementById('btn-retry-wrong-text');
      if (wrongInSession.length > 0) {
        retryBtn.classList.remove('hidden');
        retryTxt.textContent = `今回間違えた${wrongInSession.length}問をやり直す`;
      } else {
        retryBtn.classList.add('hidden');
      }

      const histEl = document.getElementById('result-history-list');
      histEl.innerHTML = quizState.history.map((h) => {
        const numMark = h.word.meanings.length > 1 ? `第${h.meaning.num}義` : '第1義';
        return `<div class="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
          <div class="flex items-start gap-2.5 min-w-0">
            <div class="mt-0.5">${h.isCorrect ? SVG_ICONS.checkSm : SVG_ICONS.crossSm}</div>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[11px] font-medium text-zinc-400 tabular-nums">No.${h.word.id}</span>
                <span class="font-semibold text-sm text-zinc-950 dark:text-zinc-50">${escapeHtml(h.word.word)}</span>
                <span class="text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 font-medium">${numMark}</span>
              </div>
              <p class="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 truncate">${escapeHtml(h.meaning.text)}</p>
            </div>
          </div>
          <button onclick="speakEnglish('${escapeJs(h.word.word)}')" title="発音を再生"
            class="shrink-0 w-8 h-8 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 flex items-center justify-center transition-colors">
            ${SVG_ICONS.speaker}
          </button>
        </div>`;
      }).join('');
    }

    // =========================================================================
    // 12. 習熟度画面レンダリング
    // =========================================================================
    function renderStats() {
      const st = computeOverallStats();
      document.getElementById('stat-mastered').textContent = st.mastered.toLocaleString();
      document.getElementById('stat-mastered-pct').textContent = `${st.pct}% / 全${st.total.toLocaleString()}語`;
      document.getElementById('stat-learning').textContent = st.learning.toLocaleString();
      document.getElementById('stat-wrong').textContent = st.wrong.toLocaleString();
      document.getElementById('stat-polysemy').textContent = st.polysemy.toLocaleString();

      document.querySelectorAll('.threshold-btn').forEach((btn) => {
        const active = parseInt(btn.dataset.threshold, 10) === settings.masterThreshold;
        btn.className = active
          ? 'threshold-btn px-3.5 py-1.5 rounded-md text-xs font-semibold bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-card transition-all'
          : 'threshold-btn px-3.5 py-1.5 rounded-md text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 transition-all';
      });

      const grid = document.getElementById('section-map-grid');
      if (words.length === 0) { grid.innerHTML = ''; return; }

      const maxId = words[words.length - 1].id;
      const step = maxId <= 100 ? maxId : 100;
      const cards = [];

      for (let s = 1; s <= maxId; s += step) {
        const e = Math.min(maxId, s + step - 1);
        const secWords = words.filter(w => w.id >= s && w.id <= e);
        if (secWords.length === 0) continue;

        let mCount = 0, wCount = 0;
        for (const w of secWords) {
          const wst = getWordStatus(w.id);
          if (wst === 'mastered') mCount++;
          else if (wst === 'wrong') wCount++;
        }
        const pct = Math.round((mCount / secWords.length) * 100);

        cards.push(`<button onclick="jumpToSection(${s}, ${e})"
          class="p-3.5 rounded-xl border border-zinc-200/90 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 bg-zinc-50/50 dark:bg-zinc-900/40 text-left transition-all">
          <div class="flex items-center justify-between text-xs font-semibold tabular-nums">
            <span class="text-zinc-900 dark:text-zinc-100">${s}–${e}</span>
            <span class="${pct === 100 ? 'text-emerald-600 dark:text-emerald-400' : 'text-blue-600 dark:text-blue-400'}">${pct}%</span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-zinc-200/80 dark:bg-zinc-800 overflow-hidden mt-2.5">
            <div class="h-full rounded-full ${pct === 100 ? 'bg-emerald-500' : 'bg-blue-600 dark:bg-blue-500'} transition-all" style="width: ${pct}%"></div>
          </div>
          <div class="flex items-center justify-between text-[11px] font-medium text-zinc-400 mt-2 tabular-nums">
            <span>習得 ${mCount}/${secWords.length}</span>
            ${wCount > 0 ? `<span class="text-rose-600 dark:text-rose-400">要復習 ${wCount}</span>` : '<span>完了</span>'}
          </div>
        </button>`);
      }

      grid.innerHTML = cards.join('');
    }

    function jumpToSection(s, e) {
      settings.rangeStart = s;
      settings.rangeEnd = e;
      settings.filterMode = 'all';
      saveSettings();
      switchView('home');
      showToast(`範囲を No.${s}–${e} に設定しました`, 'info');
    }

    function setMasterThreshold(val) {
      settings.masterThreshold = val;
      saveSettings();
      renderStats();
      showToast(`連続${val}回正解で習得済みに変更しました`, 'info');
    }

    // =========================================================================
    // 13. 単語帳一覧・検索
    // =========================================================================
    function onListFilterChange() {
      listState.page = 1;
      renderWordList(true);
    }

    function changeListPage(delta) {
      const totalPages = Math.max(1, Math.ceil(listState.filtered.length / listState.perPage));
      listState.page = Math.min(totalPages, Math.max(1, listState.page + delta));
      renderWordList(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function renderWordList(refilter) {
      if (refilter) {
        const q = (document.getElementById('list-search-input').value || '').trim().toLowerCase();
        const f = document.getElementById('list-status-filter').value;

        listState.filtered = words.filter((w) => {
          const st = getWordStatus(w.id);
          if (f === 'wrong' && st !== 'wrong') return false;
          if (f === 'unmastered' && st === 'mastered') return false;
          if (f === 'mastered' && st !== 'mastered') return false;
          if (f === 'polysemy' && w.meanings.length < 2) return false;

          if (q) {
            const matchId = String(w.id) === q;
            const matchEn = w.word.toLowerCase().includes(q);
            const matchJa = w.meanings.some(m => m.text.toLowerCase().includes(q));
            if (!matchId && !matchEn && !matchJa) return false;
          }
          return true;
        });
      }

      const total = listState.filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / listState.perPage));
      if (listState.page > totalPages) listState.page = totalPages;

      document.getElementById('list-result-count').textContent = `${total.toLocaleString()}件`;
      document.getElementById('list-page-info').textContent = `${listState.page} / ${totalPages}`;
      document.getElementById('btn-list-prev').disabled = listState.page <= 1;
      document.getElementById('btn-list-next').disabled = listState.page >= totalPages;

      const startIdx = (listState.page - 1) * listState.perPage;
      const slice = listState.filtered.slice(startIdx, startIdx + listState.perPage);
      const container = document.getElementById('word-list-container');

      if (slice.length === 0) {
        container.innerHTML = `<div class="p-10 text-center text-sm text-zinc-400">条件に一致する単語がありません</div>`;
        return;
      }

      container.innerHTML = slice.map((w) => {
        const st = getWordStatus(w.id);
        const wp = getWordProgress(w.id);
        let badgeHtml = `<span class="px-2 py-0.5 rounded text-[10px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-500">未学習</span>`;
        if (st === 'mastered') badgeHtml = `<span class="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">習得済</span>`;
        else if (st === 'wrong') badgeHtml = `<span class="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300">要復習</span>`;
        else if (st === 'learning') badgeHtml = `<span class="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 tabular-nums">学習中 ${wp.streak}/${settings.masterThreshold}</span>`;

        const meaningsHtml = w.meanings.map((m) => {
          const numMark = w.meanings.length > 1 ? (CIRCLED_NUMS[m.num - 1] || `(${m.num})`) : '';
          const posStr = m.pos ? `<span class="inline-block px-1.5 py-0.5 mr-1 rounded bg-zinc-100 dark:bg-zinc-800 text-[10px] font-semibold text-zinc-500">${escapeHtml(m.pos)}</span>` : '';
          return `<div class="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">${posStr}${numMark} ${escapeHtml(m.text)}</div>`;
        }).join('');

        return `<div class="p-4 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 transition-colors flex items-start justify-between gap-3">
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2 mb-1.5">
              <span class="text-xs font-medium text-zinc-400 tabular-nums">No.${w.id}</span>
              <span class="text-base font-semibold text-zinc-950 dark:text-zinc-50">${escapeHtml(w.word)}</span>
              ${badgeHtml}
            </div>
            <div class="space-y-0.5">${meaningsHtml}</div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button onclick="speakEnglish('${escapeJs(w.word)}')" title="発音を再生"
              class="w-8 h-8 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 flex items-center justify-center transition-colors">
              ${SVG_ICONS.speaker}
            </button>
            <button onclick="toggleWrongFlagManual(${w.id})" title="要復習フラグを切替"
              class="w-8 h-8 rounded-lg border flex items-center justify-center transition-colors ${
                wp.inWrongList
                  ? 'border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                  : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
              }">
              ${wp.inWrongList ? SVG_ICONS.flagSolid : SVG_ICONS.flagOutline}
            </button>
          </div>
        </div>`;
      }).join('');
    }

    function toggleWrongFlagManual(wordId) {
      const prev = getWordProgress(wordId);
      const nextWrong = !prev.inWrongList;
      progress[wordId] = {
        ...prev,
        inWrongList: nextWrong,
        manualWrong: nextWrong,
        streak: nextWrong ? 0 : prev.streak,
      };
      saveProgress();
      window.dispatchEvent(new CustomEvent('leap:manual-progress', { detail: { wordId } }));
      renderWordList(false);
    }

    // =========================================================================
    // 14. データ読み込み & バックアップ
    // =========================================================================
    async function applyImportedText(rawText) {
      if (isSavingWords) {
        showToast('保存処理中です。完了までお待ちください', 'info');
        return;
      }

      const parsed = parseWordListText(rawText);
      if (parsed.length === 0) {
        showToast('単語を読み取れませんでした。形式を確認してください', 'error');
        return;
      }

      const pasteBtn = document.getElementById('btn-paste-import');
      const originalBtnText = pasteBtn ? pasteBtn.textContent : '';
      if (pasteBtn) {
        pasteBtn.disabled = true;
        pasteBtn.textContent = '保存中...';
      }

      const multiCount = parsed.filter(w => w.meanings.length >= 2).length;
      settings.rangeStart = parsed[0].id;
      settings.rangeEnd = Math.min(parsed[parsed.length - 1].id, parsed[0].id + 99);

      const savedOk = await saveWords(parsed, true);

      if (pasteBtn) {
        pasteBtn.disabled = false;
        pasteBtn.textContent = originalBtnText;
      }

      if (savedOk) {
        document.getElementById('paste-textarea').value = '';
        document.getElementById('parse-preview-msg').textContent = '';
        showToast(`${parsed.length.toLocaleString()}語（多義語 ${multiCount.toLocaleString()}語）を保存しました`, 'success');
        switchView('home');
      }
    }

    function handleFileUpload(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        applyImportedText(String(reader.result || ''));
        e.target.value = '';
      };
      reader.readAsText(file, 'UTF-8');
    }

    function handlePasteImport() {
      const text = document.getElementById('paste-textarea').value;
      if (!text.trim()) {
        showToast('テキストを貼り付けてください', 'error');
        return;
      }
      applyImportedText(text);
    }

    function exportProgressJSON() {
      const payload = {
        exportedAt: new Date().toISOString(),
        settings,
        progress,
        dailyStats,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `leap_quiz_progress_${getTodayStr()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('学習記録を書き出しました', 'success');
    }

    function importProgressJSON(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const data = JSON.parse(String(reader.result || '{}'));
          if (data.progress && typeof data.progress === 'object') progress = data.progress;
          if (data.settings && typeof data.settings === 'object') settings = { ...settings, ...data.settings };
          if (data.dailyStats && data.dailyStats.date === getTodayStr()) dailyStats = data.dailyStats;
          applyTheme();
          updateSoundIcon();
          await saveProgress();
          window.dispatchEvent(new CustomEvent('leap:progress-restored', { detail: { progress } }));
          showToast('学習記録を復元しました（この端末）', 'success');
          switchView('home');
        } catch (err) {
          showToast('JSONファイルの読み込みに失敗しました', 'error');
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file, 'UTF-8');
    }

    async function resetProgressOnly() {
      progress = {};
      dailyStats = { date: getTodayStr(), count: 0 };
      await saveProgress();
      window.dispatchEvent(new Event('leap:progress-reset'));
      showToast('学習記録をリセットしました', 'info');
      switchView('home');
    }

    async function resetAllData() {
      progress = {};
      dailyStats = { date: getTodayStr(), count: 0 };
      words = await loadBuiltinWords();
      isCustomData = false;
      currentChunkCount = 0;
      settings.rangeStart = 1;
      settings.rangeEnd = words.length;

      try {
        setSyncStatus('saving', '初期化中');
        if (storageMode === 'browser' && idbInstance) {
          await idbClear();
        }
        setSyncStatus('saved', getSavedLabel());
      } catch (e) {
        console.error('初期化エラー:', e);
        setSyncStatus('error', 'エラー');
      }

      window.dispatchEvent(new Event('leap:progress-reset'));
      showToast('全データを初期化しました', 'info');
      switchView('home');
    }

    // =========================================================================
    // 15. モーダル・トースト・イベントリスナー
    // =========================================================================
    let pendingModalAction = null;

    function openConfirmModal(title, message, onConfirm) {
      document.getElementById('modal-title').textContent = title;
      document.getElementById('modal-message').textContent = message;
      pendingModalAction = onConfirm;
      document.getElementById('confirm-modal').classList.remove('hidden');
    }

    function closeConfirmModal() {
      document.getElementById('confirm-modal').classList.add('hidden');
      pendingModalAction = null;
    }

    document.getElementById('modal-confirm-btn').addEventListener('click', () => {
      const fn = pendingModalAction;
      closeConfirmModal();
      if (typeof fn === 'function') fn();
    });

    function showToast(message, type = 'info') {
      const container = document.getElementById('toast-container');
      const el = document.createElement('div');
      const colorClass = type === 'success'
        ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 border border-zinc-800 dark:border-zinc-200'
        : type === 'error'
          ? 'bg-rose-600 text-white border border-rose-500'
          : 'bg-zinc-900 dark:bg-zinc-800 text-white border border-zinc-800 dark:border-zinc-700';

      el.className = `px-4 py-2.5 rounded-xl shadow-elevated text-xs font-medium text-center animate-panel pointer-events-auto ${colorClass}`;
      el.textContent = message;
      container.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transition = 'opacity 0.2s';
        setTimeout(() => el.remove(), 220);
      }, 3000);
    }

    // ドラッグ＆ドロップ
    const dropZone = document.getElementById('file-drop-zone');
    if (dropZone) {
      ['dragenter', 'dragover'].forEach((ev) => {
        dropZone.addEventListener(ev, (e) => {
          e.preventDefault();
          dropZone.classList.add('border-blue-500', 'bg-blue-50/50', 'dark:bg-blue-950/30');
        });
      });
      ['dragleave', 'drop'].forEach((ev) => {
        dropZone.addEventListener(ev, (e) => {
          e.preventDefault();
          dropZone.classList.remove('border-blue-500', 'bg-blue-50/50', 'dark:bg-blue-950/30');
        });
      });
      dropZone.addEventListener('drop', (e) => {
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => applyImportedText(String(reader.result || ''));
        reader.readAsText(file, 'UTF-8');
      });
    }

    // リアルタイム語数検出
    const pasteArea = document.getElementById('paste-textarea');
    if (pasteArea) {
      pasteArea.addEventListener('input', () => {
        const txt = pasteArea.value.trim();
        const msg = document.getElementById('parse-preview-msg');
        if (!txt) { msg.textContent = ''; return; }
        const count = (txt.match(/^\s*\d+\s+/gm) || []).length;
        msg.textContent = count > 0 ? `${count.toLocaleString()} 語を検出` : '形式を確認してください（例: 1 agree [自] ①賛成する）';
      });
    }

    // キーボードショートカット
    document.addEventListener('keydown', (e) => {
      if (!quizState.active) return;
      const activeTag = document.activeElement ? document.activeElement.tagName : '';
      const isTypingFocused = (activeTag === 'INPUT' || activeTag === 'TEXTAREA');

      if (quizState.answered) {
        if (e.key === 'Enter') {
          e.preventDefault();
          nextQuestion();
        }
        return;
      }

      if (isTypingFocused) return;

      if (settings.direction !== 'ja-en-type') {
        if (e.key >= '1' && e.key <= '4') {
          const idx = parseInt(e.key, 10) - 1;
          if (idx < (quizState.questions[quizState.currentIndex]?.choices.length || 0)) {
            e.preventDefault();
            handleChoiceSelect(idx);
          }
        } else if (e.key === '0') {
          e.preventDefault();
          handleDontKnow();
        }
      }
      if (e.key.toLowerCase() === 'r') {
        speakCurrentWord();
      }
    });

    // =========================================================================
    // 16. ユーティリティ & 起動処理
    // =========================================================================
    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function escapeJs(str) {
      return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    }

    Object.assign(window, {
      switchView,
      toggleSound,
      toggleTheme,
      startWrongQuickQuiz,
      setSetting,
      applyRangePreset,
      onRangeInputChange,
      toggleAutoSpeak,
      toggleShuffle,
      startQuiz,
      confirmQuitQuiz,
      speakCurrentWord,
      speakEnglish,
      handleChoiceSelect,
      handleDontKnow,
      handleTypingSubmit,
      showTypingHint,
      nextQuestion,
      retrySessionWrong,
      setMasterThreshold,
      jumpToSection,
      onListFilterChange,
      changeListPage,
      toggleWrongFlagManual,
      handleFileUpload,
      handlePasteImport,
      exportProgressJSON,
      importProgressJSON,
      openConfirmModal,
      closeConfirmModal,
      resetProgressOnly,
      resetAllData,
      showToast,
      leapQuizAdapter: {
        getProgress: () => progress,
        getSettings: () => settings,
        getDailyStats: () => dailyStats,
        setProgress: (incoming) => {
          progress = normalizeProgressMap(incoming || {});
          saveProgress();
          renderHome();
          if (document.getElementById('view-stats') && !document.getElementById('view-stats').classList.contains('hidden')) renderStats();
          if (document.getElementById('view-list') && !document.getElementById('view-list').classList.contains('hidden')) renderWordList(true);
        },
        setDailyStats: (incoming) => {
          if (incoming && incoming.date === getTodayStr()) dailyStats = { date: incoming.date, count: Number(incoming.count) || 0 };
          saveProgress(); renderHome();
        },
        isReady: () => isDataLoaded,
      },
    });

    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', initStorageAndLoad);
    } else {
      initStorageAndLoad();
    }

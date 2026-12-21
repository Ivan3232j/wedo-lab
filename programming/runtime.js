/*
 * programming/runtime.js
 * Среда выполнения визуальных программ LEGO WeDo 2.0.
 * Поддерживает:
 *  - Параллельные потоки событий (Старт, Клавиши, Наклон, Расстояние)
 *  - Подсветку активного блока на поле (highlightBlock)
 *  - Асинхронные команды и безопасные циклы (не вешают вкладку)
 *  - Режимы «Старт», «Пауза», «Стоп» и «По шагам»
 *  - Генерацию звуков через Web Audio API
 */

(function () {
  'use strict';

  // ── Web Audio API: синтезатор звуков ────────────────────────
  let audioCtx = null;
  const voices = new Set();
  function oscillator(ctx) {
    const voice = ctx.createOscillator();
    voices.add(voice);
    voice.onended = () => voices.delete(voice);
    return voice;
  }
  function getAudioContext() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) audioCtx = new AudioCtx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = 'sine', gainVal = 0.2, offset = 0) {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = oscillator(ctx);
    const gain = ctx.createGain();
    const at = ctx.currentTime + offset;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    gain.gain.setValueAtTime(gainVal, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + duration);
  }

  function playSoundEffect(name) {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (name) {
      case 'beep': // короткий чистый писк WeDo
        playTone(700, 0.15, 'sine', 0.25);
        break;

      case 'siren': { // двухтональная сирена
        const osc = oscillator(ctx);
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        gain.gain.setValueAtTime(0.12, now);
        // Модуляция частоты
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.setValueAtTime(600, now + 0.25);
        osc.frequency.setValueAtTime(800, now + 0.5);
        osc.frequency.setValueAtTime(600, now + 0.75);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(now + 1.0);
        break;
      }

      case 'motor': { // урчание и разгон мотора
        const osc = oscillator(ctx);
        const gain = ctx.createGain();
        osc.type = 'triangle';
        gain.gain.setValueAtTime(0.18, now);
        osc.frequency.setValueAtTime(70, now);
        osc.frequency.linearRampToValueAtTime(160, now + 0.6);
        osc.frequency.linearRampToValueAtTime(80, now + 1.2);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(now + 1.2);
        break;
      }

      case 'cheer':
        [392, 523.25, 784].forEach((freq, i) => playTone(freq, 0.18, 'sine', 0.2, i * 0.09));
        break;
      case 'victory':
        [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => playTone(freq, 0.35, 'triangle', 0.2, i * 0.11));
        break;

      case 'laser': { // sci-fi лазер
        const osc = oscillator(ctx);
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        gain.gain.setValueAtTime(0.15, now);
        osc.frequency.setValueAtTime(1100, now);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.3);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(now + 0.3);
        break;
      }

      default:
        playTone(500, 0.1);
        break;
    }
  }

  // ── Состояние Runtime ───────────────────────────────────────
  let workspace = null;
  let running = false;
  let paused = false;
  let stepMode = false;
  const stepQueue = [];
  let lastTiltDir = 'flat';
  function releaseSteps() {
    for (const resume of stepQueue.splice(0)) resume();
  }
  let executionId = 0; // для отмены предыдущих запусков
  const pressedKeys = new Set();
  const activeHats = new Set();      // события, обработчик которых сейчас выполняется
  const distBelow = {};              // для «Когда расстояние меньше»: было ли уже меньше порога
  let threads = 0;

  // Запуск цепочки блоков под шапкой события как отдельного потока.
  // Пока поток события работает, повторно то же событие не запускается.
  function runThread(hat, first, execId) {
    if (!first || activeHats.has(hat.id)) return;
    activeHats.add(hat.id);
    threads++;
    executeBlock(first, execId)
      .catch(error => {
        if (execId !== executionId) return;
        Runtime.stop();
        console.error('Ошибка выполнения блока', error);
        const output = document.getElementById('readerBody');
        if (output) output.textContent = 'Программа остановлена. Ошибка: ' + error.message;
      })
      .finally(() => {
        if (execId !== executionId) return; // поток от прошлого запуска — счётчики уже сброшены
        activeHats.delete(hat.id);
        threads--;
        {
          try { workspace && workspace.highlightBlock(null); } catch (e) {}
          // Программа без событий закончилась сама — снимаем «выполняется»
          if (threads === 0 && !hasEventHats()) {
            running = false; paused = false; stepMode = false;
            Runtime._emitChange();
          }
        }
      });
  }

  function hasEventHats() {
    return !!workspace && workspace.getTopBlocks(false).some(b => b.type.startsWith('event_') && b.type !== 'event_start');
  }

  // Отслеживание нажатий клавиш для событий
  window.addEventListener('keydown', e => {
    if (e.target?.matches?.('textarea,input,[contenteditable=true]')) return;
    if (e.code === 'Escape') {
      Runtime.stop();
      return;
    }
    if (running && (e.code.startsWith('Arrow') || e.code === 'Space') &&
        workspace.getAllBlocks(false).some(b => b.getFieldValue('KEY') === e.code)) e.preventDefault();
    pressedKeys.add(e.code);
    // Автоповтор зажатой клавиши не должен запускать событие снова и снова
    if (e.repeat) return;
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea') return;
    if (running && !paused) {
      Runtime.triggerEvent('key', e.code);
    }
  });
  window.addEventListener('keyup', e => {
    pressedKeys.delete(e.code);
  });

  window.addEventListener('blur', () => pressedKeys.clear());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && running) Runtime.stop();
  });

  // Отслеживание датчиков для событий
  if (typeof WeDo !== 'undefined') {


    WeDo.onSensor(data => {
      if (!running || paused) return;

      if (data.type === 'tilt') {
        if (data.direction !== lastTiltDir) {
          lastTiltDir = data.direction;
          Runtime.triggerEvent('tilt', data.direction);
        }
      } else if (data.type === 'distance') {
        Runtime.triggerEvent('distance', data.value);
      }
    });

  }

  // ── Исполнитель шагов блоков ────────────────────────────────
  async function beforeBlock(block, execId) {
    if (execId !== executionId) throw new Error('Canceled');

    // Подсветка блока
    if (workspace && block && block.id) {
      try {
        workspace.highlightBlock(block.id);
      } catch (e) {}
    }

    if (!stepMode) await sleepWithCancel(80, execId);
    if (execId !== executionId) throw new Error('Canceled');
    if (stepMode) await new Promise(resolve => stepQueue.push(resolve));
    if (execId !== executionId) throw new Error('Canceled');
  }

  // Рекурсивное выполнение блока и его цепочки
  async function executeBlock(block, execId) {
    if (!block || execId !== executionId || !running) return;

    await beforeBlock(block, execId);

    const type = block.type;

    switch (type) {
      // ── Моторы ──
      case 'motor_on': {
        const port = block.getFieldValue('PORT');
        const dir = block.getFieldValue('DIR');
        const pwr = Number(block.getFieldValue('POWER')) || 5;
        const signed = (dir === 'left' ? -pwr : pwr);
        if (window.WeDo) window.WeDo.setMotorPower(port, signed);
        break;
      }
      case 'motor_on_for': {
        const port = block.getFieldValue('PORT');
        const dir = block.getFieldValue('DIR');
        const pwr = Number(block.getFieldValue('POWER')) || 5;
        const sec = Number(block.getFieldValue('SECONDS')) || 2;
        const signed = (dir === 'left' ? -pwr : pwr);
        if (window.WeDo) window.WeDo.setMotorPower(port, signed);
        await sleepWithCancel(sec * 1000, execId, false);
        if (window.WeDo) window.WeDo.stopMotor(port);
        break;
      }
      case 'motor_stop': {
        const port = block.getFieldValue('PORT');
        if (window.WeDo) window.WeDo.stopMotor(port);
        break;
      }
      case 'motor_stop_all': {
        if (window.WeDo) window.WeDo.stopAllMotors();
        break;
      }

      // ── Ожидание ──
      case 'wait_seconds': {
        const sec = Number(block.getFieldValue('SECONDS')) || 1;
        await sleepWithCancel(sec * 1000, execId);
        break;
      }
      case 'wait_distance': {
        const target = Number(block.getFieldValue('DIST'));
        while (running && execId === executionId) {
          const current = (window.WeDo ? window.WeDo.getDistance() : 10);
          if (current < target) break;
          await sleepWithCancel(50, execId);
        }
        break;
      }
      case 'wait_tilt': {
        const target = block.getFieldValue('DIR');
        while (running && execId === executionId) {
          const t = (window.WeDo ? window.WeDo.getTilt() : { direction: 'flat' });
          if (t.direction === target) break;
          await sleepWithCancel(50, execId);
        }
        break;
      }

      // ── Повторы и условия ──
      case 'variables_set':
        variables.set(block.getFieldValue('VAR'), numeric(block.getInputTargetBlock('VALUE')));
        break;
      case 'math_change': {
        const id = block.getFieldValue('VAR');
        variables.set(id, (variables.get(id) ?? 0) + numeric(block.getInputTargetBlock('DELTA')));
        break;
      }
      case 'controls_repeat_ext':
      case 'repeat_times': {
        const times = block.type === 'repeat_times' ? Number(block.getFieldValue('TIMES'))
          : Math.min(100, Math.floor(numeric(block.getInputTargetBlock('TIMES'))));
        const doBlock = block.getInputTargetBlock('DO');
        for (let i = 0; i < times && running && execId === executionId; i++) {
          if (doBlock) {
            await executeBlock(doBlock, execId);
          }
          await sleepWithCancel(16, execId);
        }
        break;
      }
      case 'repeat_forever': {
        const doBlock = block.getInputTargetBlock('DO');
        while (running && execId === executionId) {
          if (doBlock) {
            await executeBlock(doBlock, execId);
          }
          await sleepWithCancel(20, execId); // предотвращение зависания
        }
        break;
      }
      case 'if_condition': {
        const condBlock = block.getInputTargetBlock('CONDITION');
        const condVal = evaluateCondition(condBlock);
        const branch = condVal ? block.getInputTargetBlock('DO') : block.getInputTargetBlock('ELSE');
        if (branch) {
          await executeBlock(branch, execId);
        }
        break;
      }

      // ── Свет и звук ──
      case 'hub_set_led': {
        const color = Number(block.getFieldValue('COLOR')) || 0;
        if (window.WeDo) window.WeDo.setLed(color);
        break;
      }
      case 'play_sound': {
        const snd = block.getFieldValue('SOUND');
        playSoundEffect(snd);
        break;
      }
    }

    // Переход к следующему блоку в последовательности
    const next = block.getNextBlock();
    if (next && running && execId === executionId) {
      await executeBlock(next, execId);
    }
  }

  const variables = new Map();
  function numeric(block) {
    if (!block) return 0;
    const input = name => numeric(block.getInputTargetBlock(name));
    switch (block.type) {
      case 'math_number': return Number(block.getFieldValue('NUM'));
      case 'variables_get': return variables.get(block.getFieldValue('VAR')) ?? 0;
      case 'math_random_int': {
        const a = Math.round(input('FROM')), b = Math.round(input('TO'));
        return Math.min(a,b) + Math.floor(Math.random() * (Math.abs(a-b)+1));
      }
      case 'math_arithmetic': {
        const a = input('A'), b = input('B');
        const value = {ADD:a+b, MINUS:a-b, MULTIPLY:a*b, DIVIDE:a/b, POWER:a**b}[block.getFieldValue('OP')];
        return Number.isFinite(value) ? value : 0;
      }
      default: return 0;
    }
  }

  function evaluateCondition(condBlock) {
    if (!condBlock) return false;
    const type = condBlock.type;
    if (type === 'condition_tilt') {
      const target = condBlock.getFieldValue('DIR');
      const cur = window.WeDo ? window.WeDo.getTilt() : { direction: 'flat' };
      return cur.direction === target;
    }
    if (type === 'condition_distance') {
      const target = Number(condBlock.getFieldValue('DIST'));
      const cur = window.WeDo ? window.WeDo.getDistance() : 10;
      return cur < target;
    }
    if (type === 'condition_key') {
      const key = condBlock.getFieldValue('KEY');
      return pressedKeys.has(key);
    }
    return false;
  }

  // Пауза замораживает ожидания, но не продлевает импульс мотора.
  async function sleepWithCancel(ms, execId, pauseable = true) {
    let left = ms;
    while (left > 0 || (pauseable && paused)) {
      if (execId !== executionId || !running) throw new Error('Canceled');
      const waiting = pauseable && paused;
      const start = performance.now();
      await new Promise(resolve => setTimeout(resolve, waiting ? 25 : Math.min(25, left)));
      if (!waiting) left -= performance.now() - start;
    }
    if (execId !== executionId) throw new Error('Canceled');
  }

  // ── Публичный интерфейс Runtime ──────────────────────────────
  const Runtime = {
    init(ws) {
      workspace = ws;
    },

    setWorkspace(ws) {
      workspace = ws;
    },

    isRunning() {
      return running;
    },

    isPaused() {
      return paused;
    },

    isStepMode() {
      return stepMode;
    },

    // Запуск программы
    start(byStep = false) {
      if (!workspace) return;
      if (running) this.stop();
      lastTiltDir = WeDo.getTilt().direction;
      if (workspace.getBlocksByType('play_sound', false).length) getAudioContext();
      executionId++;
      variables.clear();
      running = true;
      paused = false;
      stepMode = byStep;
      const currentExec = executionId;

      this._emitChange();

      const topBlocks = workspace.getTopBlocks(true);

      // Запускаем все блоки 'event_start' или обычные блоки, лежащие без событий
      activeHats.clear();
      threads = 0;
      Object.keys(distBelow).forEach(k => delete distBelow[k]);
      topBlocks.forEach(b => {
        if (b.type === 'event_start') {
          runThread(b, b.getNextBlock(), currentExec);
        } else if (!b.type.startsWith('event_') && !b.outputConnection) {
          // Если блок не шапка события — запускаем сразу
          runThread(b, b, currentExec);
        }
      });
      // Пустая программа без событий — сразу «готово»
      if (threads === 0 && !hasEventHats()) {
        running = false;
        this._emitChange();
      }
    },

    // Пауза / Возобновление
    togglePause() {
      if (!running) return;
      paused = !paused;
      if (paused) WeDo.stopAllMotors();
      else {
        stepMode = false;
        releaseSteps();
      }
      this._emitChange();
    },

    // Шаг по программе
    step() {
      if (!running) this.start(true);
      if (!running) return;
      stepMode = true;
      paused = false;
      stepQueue.shift()?.();
      this._emitChange();
    },

    stop() {
      for (const voice of voices) voice.stop();
      voices.clear();
      executionId++;
      running = false;
      paused = false;
      stepMode = false;
      releaseSteps();
      if (workspace) {
        try {
          workspace.highlightBlock(null);
        } catch (e) {}
      }
      if (window.WeDo) {
        window.WeDo.stopAllMotors();
      }
      this._emitChange();
    },

    // Срабатывание событий (клавиша, наклон, расстояние)
    triggerEvent(eventType, value) {
      if (!running || !workspace) return;
      const currentExec = executionId;
      const topBlocks = workspace.getTopBlocks(true);

      topBlocks.forEach(b => {
        if (eventType === 'key' && b.type === 'event_key') {
          if (b.getFieldValue('KEY') === value) runThread(b, b.getNextBlock(), currentExec);
        } else if (eventType === 'tilt' && b.type === 'event_tilt') {
          if (b.getFieldValue('DIR') === value) runThread(b, b.getNextBlock(), currentExec);
        } else if (eventType === 'distance' && b.type === 'event_distance') {
          // Срабатывает один раз, когда расстояние стало меньше порога
          // (а не на каждое измерение, пока рука рядом)
          const threshold = Number(b.getFieldValue('DIST')) || 5;
          const below = value < threshold;
          if (below && !distBelow[b.id]) runThread(b, b.getNextBlock(), currentExec);
          distBelow[b.id] = below;
        }
      });
    },

    // Звуки
    playSound(name) {
      playSoundEffect(name);
    },

    // Слушатели состояния Runtime
    _listeners: [],
    onStateChange(fn) {
      this._listeners.push(fn);
    },
    _emitChange() {
      const st = { running, paused, stepMode };
      this._listeners.forEach(fn => {
        try { fn(st); } catch (e) {}
      });
    }
  };

  window.WeDoRuntime = Runtime;
})();

/**
 * JarvisLiveClient: Direct browser WebSocket client for Gemini Live API
 * (BidiGenerateContent), 16kHz PCM mic capture via AudioWorklet, gapless 24kHz
 * PCM playback with interruption support, and real-time audio transcriptions.
 */
(function (global) {
  'use strict';

  const WS_BASE =
    'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return global.btoa(binary);
  }

  function base64ToUint8Array(base64) {
    const binary = global.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  function parseSampleRateFromMime(mimeType, fallbackRate) {
    if (typeof mimeType === 'string') {
      const match = mimeType.match(/rate=(\d+)/i);
      if (match) {
        const rate = parseInt(match[1], 10);
        if (rate >= 8000 && rate <= 96000) return rate;
      }
    }
    return fallbackRate;
  }

  class JarvisLiveClient {
    constructor(callbacks) {
      this.callbacks = callbacks || {};
      this.ws = null;
      this.setupReady = false;
      this.connected = false;
      this.muted = false;
      this.state = 'idle'; // idle | connecting | listening | speaking | error

      this.mediaStream = null;
      this.captureCtx = null;
      this.micSource = null;
      this.workletNode = null;

      this.playbackCtx = null;
      this.analyser = null;
      this.analyserData = null;
      this.nextPlayTime = 0;
      this.activeSources = new Set();
      this.rafId = null;

      this.micLevel = 0;
      this.aiLevel = 0;
      this._msgChain = Promise.resolve();
      this._disconnecting = false;

      // Per-turn audio duration tracking for fallback estimation if usageMetadata is omitted
      this._turnInputAudioSec = 0;
      this._turnOutputAudioSec = 0;
      this._turnHadUsage = false;
      this._fallbackTimer = null;
      this._pendingFallback = null;
    }

    _emitState(nextState) {
      this.state = nextState;
      if (typeof this.callbacks.onStateChange === 'function') {
        this.callbacks.onStateChange(nextState);
      }
    }

    _emitError(message) {
      this._emitState('error');
      if (typeof this.callbacks.onError === 'function') {
        this.callbacks.onError(message);
      }
    }

    _emitLevel(source, level) {
      if (typeof this.callbacks.onAudioLevel === 'function') {
        this.callbacks.onAudioLevel(source, level);
      }
    }

    async connect(options) {
      if (this.connected || this.state === 'connecting') {
        return;
      }

      const {
        apiKey,
        model = 'gemini-4-live',
        voice = 'Aoede',
        systemInstruction = '',
        sendInitialGreeting = true
      } = options || {};

      if (!apiKey) {
        throw new Error('Clé API Gemini manquante. / Gemini APIキーが必要です。');
      }
      if (!global.isSecureContext && global.location.protocol === 'file:') {
        throw new Error('AudioWorklet nécessite un serveur HTTP (localhost ou HTTPS / GitHub Pages).');
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Microphone non supporté par ce navigateur. / このブラウザはマイクに対応していません。');
      }

      this._disconnecting = false;
      this.setupReady = false;
      this._msgChain = Promise.resolve();
      this._emitState('connecting');

      try {
        // 1. Initialize playback AudioContext on user gesture
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        try {
          this.playbackCtx = new AudioCtx({ sampleRate: 24000 });
        } catch (_) {
          this.playbackCtx = new AudioCtx();
        }
        if (this.playbackCtx.state === 'suspended') {
          await this.playbackCtx.resume();
        }
        this.analyser = this.playbackCtx.createAnalyser();
        this.analyser.fftSize = 256;
        this.analyserData = new Uint8Array(this.analyser.frequencyBinCount);
        this.analyser.connect(this.playbackCtx.destination);
        this._startMeterLoop();

        // 2. Request microphone permission & prepare AudioWorklet capture
        this.mediaStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1
          }
        });

        try {
          this.captureCtx = new AudioCtx({ sampleRate: 16000 });
        } catch (_) {
          this.captureCtx = new AudioCtx();
        }
        if (this.captureCtx.state === 'suspended') {
          await this.captureCtx.resume();
        }

        await this.captureCtx.audioWorklet.addModule('./pcm-processor.js');
        this.micSource = this.captureCtx.createMediaStreamSource(this.mediaStream);
        this.workletNode = new AudioWorkletNode(this.captureCtx, 'pcm-capture-processor');
        this.workletNode.port.postMessage({ type: 'mute', value: this.muted });

        this.workletNode.port.onmessage = (event) => {
          const msg = event.data;
          if (!msg) return;
          if (msg.type === 'level') {
            this.micLevel = Math.min(1, msg.rms * 6);
            if (this.state === 'listening') {
              this._emitLevel('mic', this.micLevel);
            }
            return;
          }
          if (msg.type === 'audio') {
            this.micLevel = Math.min(1, msg.rms * 6);
            if (this.state === 'listening') {
              this._emitLevel('mic', this.micLevel);
            }
            if (this.setupReady && this.ws && this.ws.readyState === WebSocket.OPEN && !this.muted) {
              this._turnInputAudioSec += (msg.buffer.byteLength / 2) / 16000;
              const base64 = arrayBufferToBase64(msg.buffer);
              this._sendJson({
                realtimeInput: {
                  audio: {
                    mimeType: 'audio/pcm;rate=16000',
                    data: base64
                  }
                }
              });
            }
          }
        };

        // Note: Not connecting workletNode to captureCtx.destination avoids mic loopback echo
        this.micSource.connect(this.workletNode);

        // 3. Open Gemini Live WebSocket
        const url = `${WS_BASE}?key=${encodeURIComponent(apiKey)}`;
        await new Promise((resolve, reject) => {
          const ws = new WebSocket(url);
          this.ws = ws;
          let settled = false;

          ws.onopen = () => {
            const fullModel = model.startsWith('models/') ? model : `models/${model}`;
            const setupPayload = {
              setup: {
                model: fullModel,
                generationConfig: {
                  responseModalities: ['AUDIO'],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: {
                        voiceName: voice || 'Aoede'
                      }
                    }
                  }
                },
                systemInstruction: {
                  parts: [{ text: systemInstruction }]
                },
                inputAudioTranscription: {},
                outputAudioTranscription: {}
              }
            };
            ws.send(JSON.stringify(setupPayload));
          };

          ws.onmessage = (event) => {
            this._msgChain = this._msgChain
              .then(() => this._handleIncomingFrame(event.data, () => {
                if (!settled) {
                  settled = true;
                  this.connected = true;
                  this._emitState('listening');
                  if (sendInitialGreeting) {
                    this.sendTextTurn('Bonjour Jarvis ! Commençons la séance.');
                  }
                  resolve();
                }
              }))
              .catch((err) => {
                if (!settled) {
                  settled = true;
                  reject(err);
                } else {
                  this._emitError(err?.message || 'Erreur de traitement WebSocket');
                }
              });
          };

          ws.onerror = () => {
            const msg = 'Impossible de se connecter à Gemini Live API. Vérifiez votre clé API et le modèle.';
            if (!settled) {
              settled = true;
              reject(new Error(msg));
            } else if (!this._disconnecting) {
              this._emitError(msg);
            }
          };

          ws.onclose = (closeEvent) => {
            const reason = closeEvent?.reason ? ` (${closeEvent.reason})` : '';
            if (!settled) {
              settled = true;
              reject(new Error(`Connexion fermée avant initialisation${reason}`));
              return;
            }
            if (!this._disconnecting) {
              const wasUnexpected = closeEvent.code !== 1000;
              this.disconnect({ silent: true });
              if (wasUnexpected) {
                this._emitError(`Session interrompue (code ${closeEvent.code})${reason}`);
              } else {
                this._emitState('idle');
              }
            }
          };
        });
      } catch (err) {
        this.disconnect({ silent: true });
        this._emitError(err?.message || 'Erreur lors du démarrage de Jarvis Live.');
        throw err;
      }
    }

    async _handleIncomingFrame(rawData, onSetupComplete) {
      let textPayload;
      if (typeof rawData === 'string') {
        textPayload = rawData;
      } else if (rawData instanceof Blob) {
        textPayload = await rawData.text();
      } else if (rawData instanceof ArrayBuffer) {
        textPayload = new TextDecoder().decode(rawData);
      } else {
        return;
      }

      if (!textPayload) return;
      const msg = JSON.parse(textPayload);

      if (msg.error) {
        throw new Error(msg.error.message || 'Erreur retournée par Gemini Live API');
      }

      if (msg.setupComplete !== undefined) {
        this.setupReady = true;
        onSetupComplete();
        return;
      }

      const usage = msg.usageMetadata || (msg.serverContent && msg.serverContent.usageMetadata);
      if (usage) {
        this._cancelPendingFallback();
        this._turnHadUsage = true;
        this._turnInputAudioSec = 0;
        this._turnOutputAudioSec = 0;
        if (typeof this.callbacks.onUsageMetadata === 'function') {
          this.callbacks.onUsageMetadata(usage);
        }
      }

      const sc = msg.serverContent;
      if (!sc) return;

      if (sc.interrupted) {
        this._stopAllPlayback();
        if (this.connected) {
          this._emitState('listening');
        }
        this._scheduleFallbackIfNeeded();
        if (typeof this.callbacks.onInterrupted === 'function') {
          this.callbacks.onInterrupted();
        }
      }

      if (sc.inputTranscription && typeof sc.inputTranscription.text === 'string') {
        if (typeof this.callbacks.onUserTranscript === 'function') {
          this.callbacks.onUserTranscript(sc.inputTranscription.text, Boolean(sc.inputTranscription.finished));
        }
      }

      if (sc.outputTranscription && typeof sc.outputTranscription.text === 'string') {
        if (typeof this.callbacks.onModelTranscript === 'function') {
          this.callbacks.onModelTranscript(sc.outputTranscription.text, Boolean(sc.outputTranscription.finished));
        }
      }

      if (sc.modelTurn && Array.isArray(sc.modelTurn.parts)) {
        for (const part of sc.modelTurn.parts) {
          const inline = part && part.inlineData;
          if (inline && typeof inline.data === 'string' && typeof inline.mimeType === 'string' && inline.mimeType.startsWith('audio/pcm')) {
            const rate = parseSampleRateFromMime(inline.mimeType, 24000);
            this._schedulePcmPlayback(inline.data, rate);
          } else if (part && !part.thought && typeof part.text === 'string' && part.text.trim()) {
            // Fallback if text parts arrive alongside audio
            if (typeof this.callbacks.onModelTextPart === 'function') {
              this.callbacks.onModelTextPart(part.text);
            }
          }
        }
      }

      if (sc.turnComplete) {
        this._scheduleFallbackIfNeeded();
        if (typeof this.callbacks.onTurnComplete === 'function') {
          this.callbacks.onTurnComplete();
        }
      }
    }

    _cancelPendingFallback() {
      if (this._fallbackTimer) {
        global.clearTimeout(this._fallbackTimer);
        this._fallbackTimer = null;
      }
      this._pendingFallback = null;
    }

    _scheduleFallbackIfNeeded() {
      const inSec = this._turnInputAudioSec;
      const outSec = this._turnOutputAudioSec;
      const hadUsage = this._turnHadUsage;
      this._turnInputAudioSec = 0;
      this._turnOutputAudioSec = 0;
      this._turnHadUsage = false;

      if (hadUsage || (inSec <= 0 && outSec <= 0)) {
        return;
      }

      this._flushPendingFallback();
      this._pendingFallback = { inputAudioSeconds: inSec, outputAudioSeconds: outSec };
      this._fallbackTimer = global.setTimeout(() => {
        this._flushPendingFallback();
      }, 600);
    }

    _flushPendingFallback() {
      if (this._fallbackTimer) {
        global.clearTimeout(this._fallbackTimer);
        this._fallbackTimer = null;
      }
      if (this._pendingFallback && typeof this.callbacks.onUsageFallback === 'function') {
        const payload = this._pendingFallback;
        this._pendingFallback = null;
        this.callbacks.onUsageFallback(payload);
      } else {
        this._pendingFallback = null;
      }
    }

    _schedulePcmPlayback(base64Pcm, sampleRate) {
      if (!this.playbackCtx || !this.analyser) return;

      const bytes = base64ToUint8Array(base64Pcm);
      const sampleCount = Math.floor(bytes.byteLength / 2);
      if (sampleCount === 0) return;

      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const audioBuffer = this.playbackCtx.createBuffer(1, sampleCount, sampleRate);
      const channelData = audioBuffer.getChannelData(0);

      for (let i = 0; i < sampleCount; i += 1) {
        channelData[i] = view.getInt16(i * 2, true) / 32768;
      }

      const source = this.playbackCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.analyser);

      const now = this.playbackCtx.currentTime;
      if (this.nextPlayTime < now + 0.01) {
        this.nextPlayTime = now + 0.04;
      }

      const startAt = this.nextPlayTime;
      this.nextPlayTime = startAt + audioBuffer.duration;
      this._turnOutputAudioSec += audioBuffer.duration;

      this.activeSources.add(source);
      if (this.state !== 'speaking' && this.connected) {
        this._emitState('speaking');
      }

      source.onended = () => {
        this.activeSources.delete(source);
        if (this.activeSources.size === 0 && this.connected) {
          this._emitState('listening');
        }
      };

      source.start(startAt);
    }

    _stopAllPlayback() {
      for (const source of this.activeSources) {
        try {
          source.onended = null;
          source.stop();
          source.disconnect();
        } catch (_) {
          // source may already be stopped
        }
      }
      this.activeSources.clear();
      this.nextPlayTime = 0;
      this.aiLevel = 0;
    }

    _startMeterLoop() {
      if (this.rafId) return;
      const tick = () => {
        if (!this.playbackCtx) {
          this.rafId = null;
          return;
        }
        if (this.state === 'speaking' && this.analyser && this.analyserData) {
          this.analyser.getByteTimeDomainData(this.analyserData);
          let sumSq = 0;
          for (let i = 0; i < this.analyserData.length; i += 1) {
            const norm = (this.analyserData[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / this.analyserData.length);
          this.aiLevel = Math.min(1, rms * 3.5);
          this._emitLevel('ai', this.aiLevel);
        } else if (this.state !== 'listening') {
          this._emitLevel('idle', 0);
        }
        this.rafId = global.requestAnimationFrame(tick);
      };
      this.rafId = global.requestAnimationFrame(tick);
    }

    _sendJson(payload) {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(payload));
      }
    }

    sendTextTurn(text) {
      const clean = String(text || '').trim();
      if (!clean || !this.setupReady) return false;
      this._sendJson({
        clientContent: {
          turns: [{ role: 'user', parts: [{ text: clean }] }],
          turnComplete: true
        }
      });
      return true;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.workletNode) {
        this.workletNode.port.postMessage({ type: 'mute', value: this.muted });
      }
    }

    disconnect(options) {
      const silent = options && options.silent;
      this._disconnecting = true;
      this.connected = false;
      this.setupReady = false;

      this._flushPendingFallback();
      if (!this._turnHadUsage && (this._turnInputAudioSec > 0 || this._turnOutputAudioSec > 0)) {
        if (typeof this.callbacks.onUsageFallback === 'function') {
          this.callbacks.onUsageFallback({
            inputAudioSeconds: this._turnInputAudioSec,
            outputAudioSeconds: this._turnOutputAudioSec
          });
        }
      }
      this._turnInputAudioSec = 0;
      this._turnOutputAudioSec = 0;
      this._turnHadUsage = false;

      if (this.rafId) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }

      this._stopAllPlayback();

      if (this.workletNode) {
        try {
          this.workletNode.port.onmessage = null;
          this.workletNode.disconnect();
        } catch (_) {}
        this.workletNode = null;
      }

      if (this.micSource) {
        try {
          this.micSource.disconnect();
        } catch (_) {}
        this.micSource = null;
      }

      if (this.mediaStream) {
        for (const track of this.mediaStream.getTracks()) {
          try {
            track.stop();
          } catch (_) {}
        }
        this.mediaStream = null;
      }

      if (this.captureCtx) {
        try {
          this.captureCtx.close();
        } catch (_) {}
        this.captureCtx = null;
      }

      if (this.analyser) {
        try {
          this.analyser.disconnect();
        } catch (_) {}
        this.analyser = null;
      }

      if (this.playbackCtx) {
        try {
          this.playbackCtx.close();
        } catch (_) {}
        this.playbackCtx = null;
      }

      if (this.ws) {
        try {
          if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
            this.ws.close(1000, 'Session ended by user');
          }
        } catch (_) {}
        this.ws = null;
      }

      if (!silent) {
        this._emitState('idle');
      }
    }
  }

  global.JarvisLiveClient = JarvisLiveClient;
})(window);

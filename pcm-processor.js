/**
 * AudioWorkletProcessor capturing microphone audio and converting it to
 * 16-bit little-endian 16kHz mono PCM chunks with RMS level metering.
 */
class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.TARGET_RATE = 16000;
    this.CHUNK_SAMPLES = 1600; // 100 ms at 16 kHz

    this._muted = false;
    this._srcOffset = 0;
    this._prevSample = 0;
    this._hasPrev = false;

    this._buffer = new ArrayBuffer(this.CHUNK_SAMPLES * 2);
    this._view = new DataView(this._buffer);
    this._writeIndex = 0;

    this._rmsSum = 0;
    this._rmsCount = 0;
    this._blockCount = 0;

    this.port.onmessage = (event) => {
      const msg = event.data;
      if (msg && msg.type === 'mute') {
        this._muted = Boolean(msg.value);
      }
    };
  }

  _writePcmSample(floatSample) {
    const clamped = Math.max(-1, Math.min(1, floatSample));
    const int16 = clamped < 0
      ? Math.round(clamped * 0x8000)
      : Math.round(clamped * 0x7FFF);

    this._view.setInt16(this._writeIndex * 2, int16, true);
    this._writeIndex += 1;

    if (this._writeIndex >= this.CHUNK_SAMPLES) {
      const rms = this._rmsCount > 0 ? Math.sqrt(this._rmsSum / this._rmsCount) : 0;
      const outBuffer = this._buffer;

      this.port.postMessage(
        { type: 'audio', buffer: outBuffer, rms },
        [outBuffer]
      );

      this._buffer = new ArrayBuffer(this.CHUNK_SAMPLES * 2);
      this._view = new DataView(this._buffer);
      this._writeIndex = 0;
      this._rmsSum = 0;
      this._rmsCount = 0;
    }
  }

  process(inputs) {
    const inputChannel = inputs[0] && inputs[0][0];
    this._blockCount += 1;

    if (!inputChannel || inputChannel.length === 0 || this._muted) {
      if (this._blockCount % 4 === 0) {
        this.port.postMessage({ type: 'level', rms: 0 });
      }
      return true;
    }

    let blockSqSum = 0;
    for (let i = 0; i < inputChannel.length; i += 1) {
      const s = inputChannel[i];
      blockSqSum += s * s;
    }
    this._rmsSum += blockSqSum;
    this._rmsCount += inputChannel.length;

    if (this._blockCount % 4 === 0) {
      const instantRms = Math.sqrt(blockSqSum / inputChannel.length);
      this.port.postMessage({ type: 'level', rms: instantRms });
    }

    if (sampleRate === this.TARGET_RATE) {
      for (let i = 0; i < inputChannel.length; i += 1) {
        this._writePcmSample(inputChannel[i]);
      }
      return true;
    }

    // Linear interpolation resampling from native sampleRate to 16 kHz
    const step = sampleRate / this.TARGET_RATE;
    let pos = this._srcOffset;

    if (!this._hasPrev) {
      this._prevSample = inputChannel[0];
      this._hasPrev = true;
    }

    while (pos < inputChannel.length) {
      const idx = Math.floor(pos);
      const frac = pos - idx;
      let sample;

      if (idx < 0) {
        // Interpolate between last sample of previous block and sample 0 of current block
        const alpha = pos + 1;
        sample = this._prevSample + (inputChannel[0] - this._prevSample) * alpha;
      } else if (idx + 1 < inputChannel.length) {
        sample = inputChannel[idx] + (inputChannel[idx + 1] - inputChannel[idx]) * frac;
      } else {
        sample = inputChannel[inputChannel.length - 1];
      }

      this._writePcmSample(sample);
      pos += step;
    }

    this._prevSample = inputChannel[inputChannel.length - 1];
    this._srcOffset = pos - inputChannel.length;

    return true;
  }
}

registerProcessor('pcm-capture-processor', PcmCaptureProcessor);

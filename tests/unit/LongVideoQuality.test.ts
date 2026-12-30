import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/services/Logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), debug: vi.fn(), error: vi.fn() },
}));

const { VideoProcessor } = await import('../../src/services/VideoProcessor.js');

function strategyFor(duration: number, frames: number): { extraOptions: string[]; reason: string } {
  // Skip the constructor: it starts a worker pool and needs a built dist/.
  const vp: any = Object.create(VideoProcessor.prototype);
  return vp.determineEncodingStrategy({
    container: 'mp4', videoCodec: 'h264', audioCodec: 'aac', pixelFormat: 'yuv420p', colorSpace: 'bt709',
    bitDepth: 8, resolution: { width: 1920, height: 1080 }, framerate: 30, duration, bitrate: 6_000_000,
    extraStreams: [], rotationDegrees: 0,
    issues: frames > 50000 ? [{ severity: 'error', type: 'massive_frame_count', message: '', suggestion: '' }] : [],
  });
}

// The preset FFmpeg uses: the last one given wins.
const preset = (opts: string[]) => opts[opts.lastIndexOf('-preset') + 1];

describe('long videos stay watchable', () => {
  it.each([['a 28 minute stream', 1674, 50220], ['a 3 hour video', 10800, 324000]])('%s: veryfast, not ultrafast or fastdecode', (_name, duration, frames) => {
    const { extraOptions, reason } = strategyFor(duration, frames);
    expect(preset(extraOptions)).toBe('veryfast');
    expect(extraOptions).not.toContain('ultrafast');
    expect(extraOptions).not.toContain('-tune');
    // calculateAdaptiveTimeout looks for these words to allow 4x the time.
    expect(reason).toContain('massive frame count');
  });

  it('a short video keeps the normal preset', () => {
    expect(strategyFor(60, 1800).extraOptions).not.toContain('-preset');
  });
});

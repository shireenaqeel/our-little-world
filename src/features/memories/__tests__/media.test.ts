import { cleanTags } from '@/features/memories/api';
import { assetProblem, fitWithin, MAX_UPLOAD_BYTES, videoExtension } from '@/lib/media';

jest.mock('@/services/supabase/client', () => ({ supabase: {} }));

describe('fitWithin', () => {
  it('leaves small images alone', () => {
    expect(fitWithin(800, 600, 2048)).toBeNull();
    expect(fitWithin(2048, 1000, 2048)).toBeNull();
  });

  it('shrinks the longest side and keeps the shape', () => {
    expect(fitWithin(4032, 3024, 2048)).toEqual({ width: 2048, height: 1536 });
    expect(fitWithin(3024, 4032, 480)).toEqual({ width: 360, height: 480 });
  });

  it('ignores unknown sizes', () => {
    expect(fitWithin(0, 0, 480)).toBeNull();
  });
});

describe('upload checks', () => {
  const video = { uri: 'file:///v.mp4', type: 'video' as const, width: 1920, height: 1080 };

  it('accepts MP4 and MOV only', () => {
    expect(videoExtension('video/mp4')).toBe('mp4');
    expect(videoExtension('video/QuickTime')).toBe('mov');
    expect(videoExtension('video/webm')).toBeNull();
    expect(assetProblem({ ...video, mimeType: 'video/webm' })).toMatch(/MP4 and MOV/);
  });

  it('refuses videos that are too big or too long', () => {
    expect(
      assetProblem({ ...video, mimeType: 'video/mp4', fileSize: MAX_UPLOAD_BYTES + 1 }),
    ).toMatch(/50 MB/);
    expect(assetProblem({ ...video, mimeType: 'video/mp4', duration: 95_000 })).toMatch(/minute/);
    expect(assetProblem({ ...video, mimeType: 'video/mp4', duration: 59_000 })).toBeNull();
  });

  it('lets photos through (they are resized before upload)', () => {
    expect(
      assetProblem({ uri: 'file:///p.heic', type: 'image', width: 4000, height: 3000 }),
    ).toBeNull();
  });
});

describe('cleanTags', () => {
  it('trims, drops hashes and duplicates', () => {
    expect(cleanTags(' beach, #Summer ,, beach, BEACH ')).toEqual(['beach', 'Summer']);
  });

  it('caps the number and length of tags', () => {
    expect(cleanTags(Array.from({ length: 30 }, (_, i) => `t${i}`).join(','))).toHaveLength(20);
    expect(cleanTags('x'.repeat(60))[0]).toHaveLength(40);
  });
});

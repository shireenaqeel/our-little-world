import { AVATAR_ART } from '../avatar-art';

// A small in-memory stand-in for the phone's file system.
const mockFiles = new Map<string, number>();
const mockDirs = new Set<string>();
const mockDownload = jest.fn();

jest.mock('expo-file-system', () => {
  const join = (parts: unknown[]) =>
    parts.map((p) => (typeof p === 'string' ? p : (p as { uri: string }).uri)).join('/');
  class File {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = join(parts);
    }
    get name() {
      return this.uri.split('/').pop()!;
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    get size() {
      return mockFiles.get(this.uri) ?? 0;
    }
    delete() {
      mockFiles.delete(this.uri);
    }
    move(dest: File) {
      mockFiles.set(dest.uri, mockFiles.get(this.uri) ?? 0);
      mockFiles.delete(this.uri);
      this.uri = dest.uri;
    }
    static downloadFileAsync = (url: string, dest: File) => mockDownload(url, dest);
  }
  class Directory {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = join(parts);
    }
    get exists() {
      return mockDirs.has(this.uri);
    }
    create() {
      mockDirs.add(this.uri);
    }
    list() {
      return [...mockFiles.keys()]
        .filter((u) => u.startsWith(`${this.uri}/`))
        .map((u) => new File(u));
    }
  }
  return { File, Directory, Paths: { document: new Directory('file:///docs') } };
});

type Packs = typeof import('../packs');

/** Loads the module fresh, as a build with or without the site's address. */
function load(siteUrl?: string): Packs {
  if (siteUrl) process.env.EXPO_PUBLIC_SITE_URL = siteUrl;
  else delete process.env.EXPO_PUBLIC_SITE_URL;
  let mod!: Packs;
  jest.isolateModules(() => {
    mod = jest.requireActual<Packs>('../packs');
  });
  return mod;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  mockFiles.clear();
  mockDirs.clear();
  mockDownload.mockReset();
  mockDownload.mockImplementation(async (_url: string, dest: { uri: string }) => {
    mockFiles.set(dest.uri, 1234);
    return dest;
  });
});

describe('avatar packs on the phone', () => {
  it('shows the preview that ships with the app until the full sheet arrives', async () => {
    const { sheetSource, packState } = load('https://example.test');
    expect(sheetSource('hair-bob-round')).toEqual(AVATAR_ART['hair-bob-round']!.sheet.preview);
    expect(packState('hair-bob-round')).toBe('preview');
  });

  it('downloads a sheet once, from our site, and keeps it', async () => {
    const { wantPacks, sheetSource, packState } = load('https://example.test/');
    const file = AVATAR_ART['hair-bob-round']!.sheet.file;

    wantPacks(['hair-bob-round']);
    expect(packState('hair-bob-round')).toBe('loading');
    await flush();

    expect(mockDownload).toHaveBeenCalledTimes(1);
    expect(mockDownload.mock.calls[0][0]).toBe(`https://example.test/avatar-packs/${file}`);
    // Saved under its own name; the partial download is gone.
    expect([...mockFiles.keys()]).toEqual([`file:///docs/avatar-packs/${file}`]);
    expect(sheetSource('hair-bob-round')).toEqual({ uri: `file:///docs/avatar-packs/${file}` });

    wantPacks(['hair-bob-round']);
    await flush();
    expect(mockDownload).toHaveBeenCalledTimes(1);
  });

  it('uses a sheet downloaded on an earlier run without fetching it again', async () => {
    const file = AVATAR_ART.body!.sheet.file;
    mockFiles.set(`file:///docs/avatar-packs/${file}`, 500);
    const { wantPacks, packState } = load('https://example.test');
    wantPacks(['body']);
    await flush();
    expect(mockDownload).not.toHaveBeenCalled();
    expect(packState('body')).toBe('ready');
  });

  it('clears out sheets from older versions of the art', async () => {
    mockFiles.set('file:///docs/avatar-packs/body.000000000000.webp', 10);
    const { wantPacks } = load('https://example.test');
    wantPacks(['body']);
    await flush();
    expect(mockFiles.has('file:///docs/avatar-packs/body.000000000000.webp')).toBe(false);
  });

  it('keeps the preview when a download fails, and tries again later', async () => {
    mockDownload.mockRejectedValueOnce(new Error('offline'));
    const now = jest.spyOn(Date, 'now');
    now.mockReturnValue(1_000_000);
    const { wantPacks, packState } = load('https://example.test');
    wantPacks(['top-tee']);
    await flush();
    expect(packState('top-tee')).toBe('failed');

    wantPacks(['top-tee']);
    expect(mockDownload).toHaveBeenCalledTimes(1);

    now.mockReturnValue(1_000_000 + 61_000);
    wantPacks(['top-tee']);
    await flush();
    expect(mockDownload).toHaveBeenCalledTimes(2);
    expect(packState('top-tee')).toBe('ready');
    now.mockRestore();
  });

  it('turns down an empty download', async () => {
    mockDownload.mockImplementationOnce(async (_url: string, dest: { uri: string }) => {
      mockFiles.set(dest.uri, 0);
      return dest;
    });
    const { wantPacks, packState } = load('https://example.test');
    wantPacks(['top-tee']);
    await flush();
    expect(packState('top-tee')).toBe('failed');
    expect(mockFiles.size).toBe(0);
  });

  it('only shows previews in a build without the site address', async () => {
    const { wantPacks, packState, packBase } = load();
    expect(packBase()).toBeNull();
    wantPacks(['body']);
    await flush();
    expect(mockDownload).not.toHaveBeenCalled();
    expect(packState('body')).toBe('preview');
  });

  it('ignores items it has no art for', async () => {
    const { wantPacks } = load('https://example.test');
    wantPacks(['../../etc/passwd']);
    await flush();
    expect(mockDownload).not.toHaveBeenCalled();
  });
});

import { File } from 'expo-file-system';

import { readFileBytes } from '../read-file.native';

const mockArrayBuffer = jest.fn();
jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation((uri: string) => ({ uri, arrayBuffer: mockArrayBuffer })),
}));

describe('readFileBytes on phones', () => {
  it('reads the picked file from disk, not through fetch', async () => {
    const data = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).buffer;
    mockArrayBuffer.mockResolvedValueOnce(data);
    const fetchSpy = jest.spyOn(global, 'fetch');
    await expect(readFileBytes('file:///cache/photo.jpg')).resolves.toBe(data);
    expect(File).toHaveBeenCalledWith('file:///cache/photo.jpg');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('refuses an empty file instead of uploading nothing', async () => {
    mockArrayBuffer.mockResolvedValueOnce(new ArrayBuffer(0));
    await expect(readFileBytes('file:///cache/empty.jpg')).rejects.toThrow(/empty/);
  });
});

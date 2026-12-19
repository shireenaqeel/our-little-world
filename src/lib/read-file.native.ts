import { File } from 'expo-file-system';

/**
 * The bytes of a local file the user picked or the app wrote. React Native's
 * fetch() can't read file:// URIs reliably (it returned a 14-byte placeholder
 * on Android), so read them from disk instead.
 */
export async function readFileBytes(uri: string): Promise<ArrayBuffer> {
  const bytes = await new File(uri).arrayBuffer();
  if (!bytes.byteLength) throw new Error('That file looks empty. Please pick it again.');
  return bytes;
}

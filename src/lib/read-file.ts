/** The bytes of a local file the user picked. On the web the picker gives a blob: URL. */
export async function readFileBytes(uri: string): Promise<ArrayBuffer> {
  return (await fetch(uri)).arrayBuffer();
}

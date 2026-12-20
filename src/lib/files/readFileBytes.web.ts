/** Web: kamera/galeri/manipulator menghasilkan blob: atau data: URI, jadi dibaca lewat fetch. */
export async function readFileBytes(uri: string): Promise<Uint8Array> {
  return new Uint8Array(await (await fetch(uri)).arrayBuffer());
}

export function deleteTempFile(uri: string) {
  if (uri.startsWith('blob:')) URL.revokeObjectURL(uri);
}

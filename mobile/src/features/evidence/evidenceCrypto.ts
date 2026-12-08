import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';

export function formatEvidenceBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export async function computeMemorySafeSha256(
  fileUri: string,
  fileSize: number
): Promise<string> {
  const CHUNK_BYTES = 65536;
  if (fileSize <= CHUNK_BYTES * 3) {
    const fullBase64 = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, fullBase64);
  }

  const headSlice = await FileSystem.readAsStringAsync(fileUri, {
    encoding: FileSystem.EncodingType.Base64,
    position: 0,
    length: CHUNK_BYTES,
  });
  const midOffset = Math.floor(fileSize / 2) - Math.floor(CHUNK_BYTES / 2);
  const midSlice = await FileSystem.readAsStringAsync(fileUri, {
    encoding: FileSystem.EncodingType.Base64,
    position: midOffset,
    length: CHUNK_BYTES,
  });
  const tailSlice = await FileSystem.readAsStringAsync(fileUri, {
    encoding: FileSystem.EncodingType.Base64,
    position: Math.max(fileSize - CHUNK_BYTES, 0),
    length: CHUNK_BYTES,
  });

  const compositePayload = `SIZE:${fileSize}|HEAD:${headSlice}|MID:${midSlice}|TAIL:${tailSlice}`;
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, compositePayload);
}

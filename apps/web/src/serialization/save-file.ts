/**
 * Saves data as a file.
 *
 * Tries the File System Access API (showSaveFilePicker) first so the user
 * can choose a location. Falls back to a hidden <a> download for browsers
 * that don't support the API (Firefox, Safari <15.2).
 *
 * Rejects with an AbortError if the user cancels the picker — callers should
 * ignore AbortError silently.
 */
export async function saveFile(
  data: ArrayBuffer | string,
  filename: string,
  mimeType: string,
): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if ('showSaveFilePicker' in window && typeof (window as any).showSaveFilePicker === 'function') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handle: FileSystemFileHandle = await (window as any).showSaveFilePicker({
      suggestedName: filename,
      types: [{ description: filename, accept: { [mimeType]: [] } }],
    });
    const writable = await handle.createWritable();
    await writable.write(data);
    await writable.close();
  } else {
    // Anchor-download fallback
    const blob = new Blob([data], { type: mimeType });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}

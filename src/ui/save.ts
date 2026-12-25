/** Hands a patch to the system, so that the user can put it on the SD card. */

export const FILE_NAME = 'droid.ini';

const createFile = (text: string) => new File([text], FILE_NAME, { type: 'text/plain' });

/** Touch devices have no reliable download folder, but their share sheet can save to the card. */
export const canShare = (): boolean =>
  navigator.maxTouchPoints > 0 && !!navigator.canShare?.({ files: [createFile('')] });

export async function shareFile(text: string): Promise<void> {
  try {
    await navigator.share({ files: [createFile(text)] });
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'AbortError')) downloadFile(text);
  }
}

export function downloadFile(text: string): void {
  const url = URL.createObjectURL(createFile(text));
  const link = document.createElement('a');
  link.href = url;
  link.download = FILE_NAME;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

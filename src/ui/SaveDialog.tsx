import type { CheckResult } from '../core/check';
import { Dialog } from './Dialog';
import { FILE_NAME, canShare, downloadFile, shareFile } from './save';

export function SaveDialog({
  text,
  check,
  onClose,
}: {
  text: string;
  check: CheckResult;
  onClose: () => void;
}) {
  const share = canShare();
  return (
    <Dialog title="Put it on the SD card" onClose={onClose}>
      {!check.ok && (
        <p className="warning">
          This patch still has problems. The DROID would show an error instead of starting it.
        </p>
      )}
      <ol className="steps">
        <li>Put the card of your DROID into a card reader and connect it.</li>
        <li>
          {share ? (
            <>
              Tap “Save {FILE_NAME}”, choose <strong>Save to Files</strong> and pick the card.
              Replace the old file if you are asked. The name has to stay {FILE_NAME}.
            </>
          ) : (
            <>
              Save the file and copy it to the top folder of the card. The name has to stay{' '}
              {FILE_NAME}.
            </>
          )}
        </li>
        <li>Put the card back into the MASTER and press its button.</li>
      </ol>
      <div className="sheet-actions">
        <button
          className="primary"
          onClick={() => (share ? void shareFile(text) : downloadFile(text))}
        >
          Save {FILE_NAME}
        </button>
        {share && <button onClick={() => downloadFile(text)}>Download instead</button>}
      </div>
    </Dialog>
  );
}

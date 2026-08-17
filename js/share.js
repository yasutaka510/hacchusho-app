/* share.js
 * 生成した Excel ファイルを端末の共有機能で渡す。
 * 共有 API が使えない環境（主に PC ブラウザ）ではファイルダウンロードにフォールバックする。
 */

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function shareOrDownload(blob, fileName) {
  const file = new File([blob], fileName, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const canShareFile =
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function' &&
    navigator.canShare({ files: [file] });

  if (canShareFile) {
    try {
      await navigator.share({
        files: [file],
        title: fileName,
        text: '発注書のご送付（株式会社ナガサク）',
      });
      return { method: 'share' };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        // ユーザーが共有をキャンセルしただけなのでエラー扱いにしない
        return { method: 'cancelled' };
      }
      // 共有に失敗した場合はダウンロードにフォールバック
      downloadBlob(blob, fileName);
      return { method: 'download', fallbackFromError: true };
    }
  }

  downloadBlob(blob, fileName);
  return { method: 'download' };
}

window.ShareHelper = { shareOrDownload, downloadBlob };

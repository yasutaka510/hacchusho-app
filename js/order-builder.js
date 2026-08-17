/* order-builder.js
 * テンプレート .xlsx を ExcelJS で読み込み、お客様名・定期納品曜日・商品明細をセルに差し込んで
 * 発注書 Excel ファイル（Blob）を生成する。
 */

const TEMPLATE_URL = 'template/order-template.xlsx';

const FIRST_ITEM_ROW = 7; // A7〜F7 が明細1行目
const MIDDLE_STYLE_ROW = 29; // 明細中間行（複製元。A8〜A29 と同じ書式）
const LAST_TEMPLATE_ROW = 30; // 罫線が太い最終明細行（A30）
const TEMPLATE_ROW_COUNT = LAST_TEMPLATE_ROW - FIRST_ITEM_ROW + 1; // 24

// 列: A=メーカー名, B=商品名, C=納価, D=発注単位, E=発注数(空欄のまま), F=備考
const COLUMNS = { maker: 1, name: 2, price: 3, unit: 4, note: 6 };
const NUMERIC_FIELDS = new Set(['price', 'unit']);

/** 全角数字・全角記号を半角に変換して数値化する。数値化できなければ null */
function toNumberOrNull(raw) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw)
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[，,]/g, '')
    .trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** ファイル名に使えない文字を除去する */
function sanitizeFileName(name) {
  return name.replace(/[\\/:*?"<>|\s]+/g, '').trim();
}

let cachedTemplateBuffer = null;

async function loadTemplateArrayBuffer() {
  if (cachedTemplateBuffer) return cachedTemplateBuffer.slice(0);
  const res = await fetch(TEMPLATE_URL);
  if (!res.ok) {
    throw new Error(`テンプレートの読み込みに失敗しました (HTTP ${res.status})`);
  }
  const buf = await res.arrayBuffer();
  cachedTemplateBuffer = buf;
  return buf.slice(0);
}

/**
 * @param {{customerName: string, deliveryDay: string, items: Array<Object>}} data
 * @returns {Promise<{blob: Blob, fileName: string}>}
 */
async function buildOrderWorkbook({ customerName, deliveryDay, items }) {
  const arrayBuffer = await loadTemplateArrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);
  const worksheet = workbook.worksheets[0];

  const trimmedCustomer = (customerName || '').trim();
  worksheet.getCell('A1').value = trimmedCustomer;

  const trimmedDeliveryDay = (deliveryDay || '').trim();
  if (trimmedDeliveryDay) {
    worksheet.getCell('D1').value = `定期納品曜日：${trimmedDeliveryDay}`;
  }

  // 明細が24件を超える場合、中間行(29行目)を複製して太罫線の最終行(30行目)の手前に挿入する
  if (items.length > TEMPLATE_ROW_COUNT) {
    const extraCount = items.length - TEMPLATE_ROW_COUNT;
    worksheet.duplicateRow(MIDDLE_STYLE_ROW, extraCount, true);
  }

  items.forEach((item, index) => {
    const rowNumber = FIRST_ITEM_ROW + index;
    const row = worksheet.getRow(rowNumber);
    Object.keys(COLUMNS).forEach((key) => {
      const cell = row.getCell(COLUMNS[key]);
      const raw = item[key];
      if (raw === undefined || raw === null || raw === '') {
        cell.value = null;
        return;
      }
      if (NUMERIC_FIELDS.has(key)) {
        const num = toNumberOrNull(raw);
        cell.value = num === null ? String(raw) : num;
      } else {
        cell.value = String(raw);
      }
    });
    row.commit();
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const fileName = `${sanitizeFileName(trimmedCustomer)}発注書.xlsx`;

  return { blob, fileName };
}

window.OrderBuilder = { buildOrderWorkbook, toNumberOrNull, sanitizeFileName };

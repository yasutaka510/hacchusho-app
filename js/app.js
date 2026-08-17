/* app.js
 * 入力フォームの状態管理・バリデーション・画面描画を行う。
 */

(function () {
  const STORAGE_KEY = 'hacchusho-state-v1';

  const REQUIRED_FIELDS = ['maker', 'name', 'price', 'unit'];
  const ALL_FIELDS = REQUIRED_FIELDS.concat(['note']);
  const FIELD_LABELS = {
    maker: 'メーカー名',
    name: '商品名',
    price: '納価',
    unit: '発注単位',
  };

  function makeId() {
    return typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function createEmptyItem() {
    const item = { id: makeId() };
    ALL_FIELDS.forEach((f) => {
      item[f] = '';
    });
    return item;
  }

  function loadState() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('保存データの読み込みに失敗しました', err);
    }
    return { customerName: '', deliveryDay: '', items: [createEmptyItem()] };
  }

  const state = loadState();

  function saveState() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('保存に失敗しました', err);
    }
  }

  const customerNameInput = document.getElementById('customerName');
  const deliveryDayInput = document.getElementById('deliveryDay');
  const itemsContainer = document.getElementById('itemsContainer');
  const addItemBtn = document.getElementById('addItemBtn');
  const generateBtn = document.getElementById('generateBtn');
  const statusMessage = document.getElementById('statusMessage');

  customerNameInput.value = state.customerName || '';
  deliveryDayInput.value = state.deliveryDay || '';

  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  function textField(item, field, label, { required = false, numeric = false } = {}) {
    const attrs = [
      `data-field="${field}"`,
      `data-id="${item.id}"`,
      `value="${escapeHtml(item[field])}"`,
    ];
    if (numeric) attrs.push('inputmode="numeric"');
    return `
      <div class="field-group">
        <label>${label}${required ? '<span class="required">必須</span>' : ''}</label>
        <input type="text" ${attrs.join(' ')}>
      </div>
    `;
  }

  function itemCardHtml(item, index) {
    return `
      <div class="item-card" data-id="${item.id}">
        <div class="item-card-header">
          <span class="item-number">商品 ${index + 1}</span>
          <button type="button" class="btn-remove" data-action="remove" data-id="${item.id}" aria-label="この商品を削除">✕</button>
        </div>
        ${textField(item, 'maker', 'メーカー名', { required: true })}
        ${textField(item, 'name', '商品名', { required: true })}
        <div class="field-row">
          <div class="field-group half">
            <label>納価<span class="required">必須</span></label>
            <input type="text" inputmode="numeric" data-field="price" data-id="${item.id}" value="${escapeHtml(item.price)}">
          </div>
          <div class="field-group half">
            <label>発注単位<span class="required">必須</span></label>
            <input type="text" inputmode="numeric" data-field="unit" data-id="${item.id}" placeholder="例）10" value="${escapeHtml(item.unit)}">
          </div>
        </div>
        <p class="hint">発注単位×発注数＝発注個数（例：発注単位10・発注数2 → 20個）</p>
        <details class="optional-fields">
          <summary>＋ 任意項目（備考）</summary>
          ${textField(item, 'note', '備考')}
        </details>
      </div>
    `;
  }

  function render() {
    itemsContainer.innerHTML = state.items.map(itemCardHtml).join('');
  }

  function isItemEmpty(item) {
    return ALL_FIELDS.every((f) => !String(item[f] || '').trim());
  }

  addItemBtn.addEventListener('click', () => {
    state.items.push(createEmptyItem());
    render();
    saveState();
    const cards = itemsContainer.querySelectorAll('.item-card');
    const last = cards[cards.length - 1];
    if (last) last.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  itemsContainer.addEventListener('input', (e) => {
    const target = e.target;
    const field = target.dataset.field;
    const id = target.dataset.id;
    if (!field || !id) return;
    const item = state.items.find((it) => it.id === id);
    if (!item) return;
    item[field] = target.value;
    saveState();
  });

  itemsContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="remove"]');
    if (!btn) return;
    const id = btn.dataset.id;
    state.items = state.items.filter((it) => it.id !== id);
    if (state.items.length === 0) state.items.push(createEmptyItem());
    render();
    saveState();
  });

  customerNameInput.addEventListener('input', () => {
    state.customerName = customerNameInput.value;
    saveState();
  });

  deliveryDayInput.addEventListener('input', () => {
    state.deliveryDay = deliveryDayInput.value;
    saveState();
  });

  function setStatus(message, type) {
    statusMessage.textContent = message;
    statusMessage.className = 'status-message' + (type ? ` status-${type}` : '');
  }

  function validate() {
    const errors = [];
    if (!state.customerName || !state.customerName.trim()) {
      errors.push('お客様名を入力してください');
    }
    state.items.forEach((item, index) => {
      if (isItemEmpty(item)) return;
      REQUIRED_FIELDS.forEach((f) => {
        if (!String(item[f] || '').trim()) {
          errors.push(`商品${index + 1}: 「${FIELD_LABELS[f]}」が未入力です`);
        }
      });
    });
    return errors;
  }

  generateBtn.addEventListener('click', async () => {
    setStatus('', null);

    const errors = validate();
    if (errors.length > 0) {
      setStatus(errors.join('\n'), 'error');
      return;
    }

    const items = state.items.filter((item) => !isItemEmpty(item));
    if (items.length === 0) {
      setStatus('商品を1件以上入力してください', 'error');
      return;
    }

    generateBtn.disabled = true;
    const originalLabel = generateBtn.textContent;
    generateBtn.textContent = '作成中…';

    try {
      const { blob, fileName } = await window.OrderBuilder.buildOrderWorkbook({
        customerName: state.customerName,
        deliveryDay: state.deliveryDay,
        items,
      });
      const result = await window.ShareHelper.shareOrDownload(blob, fileName);
      if (result.method === 'cancelled') {
        setStatus('', null);
      } else if (result.method === 'share') {
        setStatus('発注書を共有しました', 'success');
      } else {
        setStatus('発注書をダウンロードしました', 'success');
      }
    } catch (err) {
      console.error(err);
      setStatus(`エラーが発生しました: ${err.message}`, 'error');
    } finally {
      generateBtn.disabled = false;
      generateBtn.textContent = originalLabel;
    }
  });

  render();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch((err) => {
        console.warn('Service Worker の登録に失敗しました', err);
      });
    });
  }
})();

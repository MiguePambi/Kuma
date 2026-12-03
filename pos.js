/**
 * Kuma • Dulce & Natural — Panel de Trabajadores (POS), Historial y Corte de Caja
 */
(() => {
  const { products, sweetBases, includedFruits, extraIngredients } = window.KUMA_DATA;
  const cloud = window.kumaCloud;

  const REWARD_PRODUCT = {
    id: 'premio-kuma-5',
    name: '🎁 Premio 5/5: Crepa o Waffle Sencillo',
    category: 'Premio Garritas',
    price: 0,
    image: 'assets/crepa helado.jpg',
    hasSweetBase: true,
    hasFruit: true,
    isReward: true,
    comboOptions: ['Crepa Sencilla', 'Waffle Sencillo']
  };

  function getUserGarritas(user) {
    if (!user) return 0;
    if (typeof user.garritas === 'number' && !Number.isNaN(user.garritas)) {
      return Math.min(5, Math.max(0, user.garritas));
    }
    return 2;
  }

  /* ------------------------------------------------------------------------
     Utilidades de Fecha, Hora Local y Formato
     ------------------------------------------------------------------------ */
  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function getLocalDateString(dateObj = new Date()) {
    return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
  }

  function getLocalTimeString(dateObj = new Date()) {
    const formatted = dateObj.toLocaleTimeString('es-MX', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    const parts = formatted.match(/(\d{1,2}):(\d{2}):(\d{2})/);
    if (!parts) {
      return `${pad2(dateObj.getHours())}:${pad2(dateObj.getMinutes())}:${pad2(dateObj.getSeconds())}`;
    }
    const hh = Number(parts[1]) % 24;
    return `${pad2(hh)}:${parts[2]}:${parts[3]}`;
  }

  function parseOrderHour(timeStr) {
    if (!timeStr) return 0;
    const str = String(timeStr).trim().toLowerCase();
    const match = str.match(/^(\d{1,2}):(\d{2})/);
    if (!match) return 0;
    let hour = Number(match[1]);
    const isPM = str.includes('p.m') || str.includes('pm');
    const isAM = str.includes('a.m') || str.includes('am');
    if (isPM && hour < 12) hour += 12;
    if (isAM && hour === 12) hour = 0;
    return Math.min(23, Math.max(0, hour % 24));
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMXN(amount) {
    return `$${amount} MXN`;
  }

  /* ------------------------------------------------------------------------
     Estado del POS, Sincronización Híbrida y Referencias DOM
     ------------------------------------------------------------------------ */
  const state = {
    orderFilter: 'Todos',
    selectedDate: getLocalDateString(),
    ticketItems: [],
    expressProduct: null,
    activeCutRecord: null,
    orders: [],
    users: [],
    cashCuts: [],
    selectedCustomerEmail: '',
    isSyncing: false
  };

  const dom = {
    clockTime: document.getElementById('pos-clock-time'),
    clockDate: document.getElementById('pos-clock-date'),
    pendingBadge: document.getElementById('pending-orders-badge'),

    // Catálogo izquierda
    productsGrid: document.getElementById('pos-products-grid'),

    // Ticket activo derecha
    itemsBadge: document.getElementById('pos-items-badge'),
    frequentSelect: document.getElementById('pos-frequent-select'),
    selectedUserLoyalty: document.getElementById('pos-selected-user-loyalty'),
    selectedUserBadge: document.getElementById('pos-selected-user-badge'),
    btnPosRedeem: document.getElementById('btn-pos-redeem'),
    customerName: document.getElementById('pos-customer-name'),
    btnClearTicket: document.getElementById('btn-clear-ticket'),
    ticketList: document.getElementById('pos-ticket-list'),
    generalNote: document.getElementById('pos-general-note'),
    subtotal: document.getElementById('pos-subtotal'),
    extrasTotal: document.getElementById('pos-extras-total'),
    grandTotal: document.getElementById('pos-grand-total'),
    payMethodRadios: document.querySelectorAll('input[name="posPayMethod"]'),
    cashHelper: document.getElementById('pos-cash-helper'),
    cashReceived: document.getElementById('pos-cash-received'),
    cashChange: document.getElementById('pos-cash-change'),
    btnCharge: document.getElementById('btn-charge-pos'),

    // Historial de pedidos y clientes
    btnPosRefresh: document.getElementById('btn-pos-refresh'),
    datePicker: document.getElementById('pos-date-picker'),
    orderFilterBtns: document.querySelectorAll('[data-order-filter]'),
    ordersTbody: document.getElementById('pos-orders-tbody'),
    usersTbody: document.getElementById('pos-users-tbody'),

    // Corte de caja
    btnGenerateCut: document.getElementById('btn-generate-cut'),
    kpiTotalDay: document.getElementById('kpi-total-day'),
    kpiTxCount: document.getElementById('kpi-tx-count'),
    kpiTotalCash: document.getElementById('kpi-total-cash'),
    kpiTotalCard: document.getElementById('kpi-total-card'),
    kpiHourlyAvg: document.getElementById('kpi-hourly-avg'),
    kpiActiveHours: document.getElementById('kpi-active-hours'),
    hourlyTbody: document.getElementById('pos-hourly-tbody'),
    savedCutsList: document.getElementById('pos-saved-cuts'),

    // Modales y overlay
    overlay: document.getElementById('pos-overlay'),
    expressModal: document.getElementById('pos-express-modal'),
    btnCloseExpress: document.getElementById('btn-close-express'),
    btnCancelExpress: document.getElementById('btn-cancel-express'),
    expressForm: document.getElementById('pos-express-form'),
    expressImg: document.getElementById('express-img'),
    expressCat: document.getElementById('express-cat'),
    expressTitle: document.getElementById('express-title'),
    expressBasePrice: document.getElementById('express-base-price'),
    expressComboGroup: document.getElementById('express-combo-group'),
    expressComboLabel: document.getElementById('express-combo-label'),
    expressComboOptions: document.getElementById('express-combo-options'),
    expressPairGroup: document.getElementById('express-pair-group'),
    expressSweetGroup: document.getElementById('express-sweet-group'),
    expressSweetOptions: document.getElementById('express-sweet-options'),
    expressFruitGroup: document.getElementById('express-fruit-group'),
    expressFruitOptions: document.getElementById('express-fruit-options'),
    expressExtrasGroup: document.getElementById('express-extras-group'),
    expressExtrasOptions: document.getElementById('express-extras-options'),
    expressNote: document.getElementById('express-note'),
    btnSubmitExpress: document.getElementById('btn-submit-express'),

    cashcutModal: document.getElementById('cashcut-modal'),
    btnCloseCashcut: document.getElementById('btn-close-cashcut'),
    cashcutFolio: document.getElementById('cashcut-folio'),
    cashcutTicketText: document.getElementById('cashcut-ticket-text'),
    btnDownloadCut: document.getElementById('btn-download-cut'),
    btnPrintCut: document.getElementById('btn-print-cut'),

    toastContainer: document.getElementById('toast-container')
  };

  function getSelectedFrequentUser() {
    if (!state.selectedCustomerEmail) return null;
    return (
      state.users.find(
        (u) => String(u.email || '').toLowerCase() === state.selectedCustomerEmail.toLowerCase()
      ) || null
    );
  }

  function populateFrequentCustomerSelect() {
    if (!dom.frequentSelect) return;
    const prevValue = state.selectedCustomerEmail;
    const options = ['<option value="">Mostrador / Sin cuenta de Garritas</option>'];

    state.users
      .slice()
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'es'))
      .forEach((user) => {
        const g = getUserGarritas(user);
        options.push(
          `<option value="${escapeHtml(user.email)}">${escapeHtml(user.name)} (${escapeHtml(
            user.email
          )}) — ${g}/5 Garritas</option>`
        );
      });

    dom.frequentSelect.innerHTML = options.join('');

    if (
      prevValue &&
      state.users.some((u) => String(u.email || '').toLowerCase() === prevValue.toLowerCase())
    ) {
      dom.frequentSelect.value = prevValue;
    } else {
      state.selectedCustomerEmail = '';
      dom.frequentSelect.value = '';
    }
  }

  function updateSelectedUserLoyaltyUI() {
    const user = getSelectedFrequentUser();
    if (!dom.selectedUserLoyalty) return;

    if (!user) {
      dom.selectedUserLoyalty.hidden = true;
      if (dom.btnPosRedeem) dom.btnPosRedeem.hidden = true;
      return;
    }

    const g = getUserGarritas(user);
    dom.selectedUserLoyalty.hidden = false;
    dom.selectedUserBadge.textContent =
      g >= 5 ? `🐾 ${g}/5 Garritas • ¡Premio listo!` : `🐾 ${g}/5 Garritas`;
    dom.selectedUserBadge.classList.toggle('is-ready', g >= 5);
    if (dom.btnPosRedeem) {
      dom.btnPosRedeem.hidden = g < 5;
    }
  }

  function renderUsersLoyaltyTable() {
    if (!dom.usersTbody) return;
    if (!state.users.length) {
      dom.usersTbody.innerHTML = `
        <tr>
          <td colspan="4" class="empty-table-cell">Aún no hay clientes registrados con Boleto de Garritas.</td>
        </tr>
      `;
      return;
    }

    const sorted = state.users
      .slice()
      .sort((a, b) => getUserGarritas(b) - getUserGarritas(a));

    dom.usersTbody.innerHTML = sorted
      .map((u) => {
        const g = getUserGarritas(u);
        const rewards = Number(u.recompensas_canjeadas) || 0;
        return `
          <tr>
            <td><strong>${escapeHtml(u.name || 'Cliente')}</strong></td>
            <td style="color:var(--color-cocoa-muted);">${escapeHtml(u.email || '')}</td>
            <td>
              <span class="pos-loyalty-chip ${g >= 5 ? 'is-ready' : ''}">
                🐾 ${g}/5 Garritas
              </span>
            </td>
            <td><strong>${rewards}</strong> ${rewards === 1 ? 'premio' : 'premios'}</td>
          </tr>
        `;
      })
      .join('');
  }

  async function syncPosData(showFeedback = false) {
    if (state.isSyncing) return;
    state.isSyncing = true;
    try {
      const [orders, users, cashCuts] = await Promise.all([
        cloud.dbGetOrders(),
        cloud.dbGetUsers(),
        cloud.dbGetCashCuts()
      ]);
      state.orders = Array.isArray(orders) ? orders : [];
      state.users = Array.isArray(users) ? users : [];
      state.cashCuts = Array.isArray(cashCuts) ? cashCuts : [];

      populateFrequentCustomerSelect();
      updateSelectedUserLoyaltyUI();
      refreshAdminPanels();
      renderUsersLoyaltyTable();

      if (showFeedback) {
        showToast('Pedidos y garritas actualizados');
      }
    } finally {
      state.isSyncing = false;
    }
  }

  function showToast(msg) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = msg;
    dom.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  function closeModals() {
    [dom.expressModal, dom.cashcutModal].forEach((m) => {
      m.classList.remove('is-open');
      m.setAttribute('aria-hidden', 'true');
    });
    dom.overlay.classList.remove('is-visible');
    document.body.style.overflow = '';
    state.expressProduct = null;
  }

  function openModal(modalEl) {
    closeModals();
    dom.overlay.classList.add('is-visible');
    modalEl.classList.add('is-open');
    modalEl.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  /* ------------------------------------------------------------------------
     Reloj Digital en Tiempo Real
     ------------------------------------------------------------------------ */
  function tickClock() {
    const now = new Date();
    dom.clockTime.textContent = getLocalTimeString(now);
    dom.clockDate.textContent = getLocalDateString(now);
  }

  /* ------------------------------------------------------------------------
     Columna Izquierda: Catálogo Venta Rápida (sin barra de filtros extra)
     ------------------------------------------------------------------------ */
  function productOpensModal(product) {
    return (
      product.category === 'Crepas' ||
      product.category === 'Waffles' ||
      product.category === 'Combos Kuma'
    );
  }

  function renderCatalog() {
    dom.productsGrid.innerHTML = products
      .map((product) => {
        const opensModal = productOpensModal(product);
        const hint = opensModal ? '⚙️ Elegir base / extras' : '⚡ + Agregar directo';
        return `
          <button type="button" class="pos-prod-tile" data-pos-product="${escapeHtml(product.id)}">
            <div class="pos-prod-tile__img">
              <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy" />
              <span class="pos-prod-tile__badge">${formatMXN(product.price)}</span>
            </div>
            <span class="pos-prod-tile__name">${escapeHtml(product.name)}</span>
            <span class="pos-prod-tile__hint">${hint}</span>
          </button>
        `;
      })
      .join('');
  }

  function handleProductTileClick(productId) {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    // Crepas, Waffles y Combos abren la ventana de personalización; Chocomio entra directo
    if (productOpensModal(product)) {
      openExpressModal(product);
      return;
    }

    upsertTicketLine({
      product,
      comboChoice: null,
      sweetBase: null,
      fruit: null,
      extras: [],
      note: ''
    });

    showToast(`+1 ${product.name} agregado`);
  }

  /* ------------------------------------------------------------------------
     Modal de Personalización POS (Crepas, Waffles y Combos)
     ------------------------------------------------------------------------ */
  function getPairLabels(comboChoice) {
    if (comboChoice === '2 Crepas sencillas') return ['Crepa sencilla', 'Crepa sencilla'];
    if (comboChoice === '2 Waffles sencillos') return ['Waffle sencillo', 'Waffle sencillo'];
    return ['Crepa sencilla', 'Waffle sencillo'];
  }

  function renderExpressExtrasHtml(inputName, flavorName) {
    const checkboxesHtml = extraIngredients
      .map(
        (extra) => `
        <label class="extra-check" data-extra-name="${escapeHtml(extra.name)}">
          <span class="extra-check__left">
            <input type="checkbox" name="${escapeHtml(inputName)}" value="${escapeHtml(extra.id)}" />
            <span>${escapeHtml(extra.name)}</span>
          </span>
          <span class="extra-check__price">+$${extra.price}</span>
        </label>
      `
      )
      .join('');

    const iceCreamExtra = extraIngredients.find((e) => Array.isArray(e.flavors) && e.flavors.length);
    const flavorRowHtml = iceCreamExtra
      ? `
        <div class="extra-flavor-row" data-flavor-for="${escapeHtml(iceCreamExtra.id)}" hidden>
          <span class="extra-flavor-row__label">🍨 Sabor del helado:</span>
          <div class="option-pills">
            ${iceCreamExtra.flavors
              .map(
                (fl, fIdx) => `
                <label class="option-pill">
                  <input type="radio" name="${escapeHtml(flavorName)}" value="${escapeHtml(fl)}" ${fIdx === 0 ? 'checked' : ''} />
                  <span>${escapeHtml(fl)}</span>
                </label>
              `
              )
              .join('')}
          </div>
        </div>
      `
      : '';

    return checkboxesHtml + flavorRowHtml;
  }

  function syncExpressFlavorRows(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll('.extras-grid').forEach((grid) => {
      const flavorRow = grid.querySelector('[data-flavor-for]');
      if (!flavorRow) return;
      const targetId = flavorRow.dataset.flavorFor;
      const checkbox = grid.querySelector(`input[type="checkbox"][value="${targetId}"]`);
      flavorRow.hidden = !(checkbox && checkbox.checked);
    });
  }

  function collectExpressExtrasFromGrid(grid) {
    if (!grid) return [];
    return Array.from(grid.querySelectorAll('input[type="checkbox"]:checked'))
      .map((inp) => {
        const found = extraIngredients.find((e) => e.id === inp.value);
        if (!found) return null;
        if (Array.isArray(found.flavors) && found.flavors.length) {
          const flavorRow = grid.querySelector(`[data-flavor-for="${found.id}"]`);
          const selectedFlavor = flavorRow
            ? flavorRow.querySelector('input[type="radio"]:checked')
            : null;
          const flavorName = selectedFlavor ? selectedFlavor.value : found.flavors[0];
          return { id: found.id, name: `${found.name} (${flavorName})`, price: found.price };
        }
        return { id: found.id, name: found.name, price: found.price };
      })
      .filter(Boolean);
  }

  function renderExpressPairBoxes(comboChoice) {
    const labels = getPairLabels(comboChoice);
    dom.expressPairGroup.innerHTML = [0, 1]
      .map(
        (idx) => `
        <div class="pair-item-box" data-pair-index="${idx}">
          <div class="pair-item-box__title" data-exp-pair-title="${idx}">
            Postre ${idx + 1}: ${escapeHtml(labels[idx])}
          </div>
          <div class="form-group">
            <label class="form-label">Base dulce</label>
            <div class="option-pills">
              ${sweetBases
                .map(
                  (base, bIdx) => `
                  <label class="option-pill">
                    <input type="radio" name="expPairSweet_${idx}" value="${escapeHtml(base)}" ${bIdx === 0 ? 'checked' : ''} />
                    <span>${escapeHtml(base)}</span>
                  </label>
                `
                )
                .join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">1 fruta incluida</label>
            <div class="option-pills">
              ${includedFruits
                .map(
                  (fruit, fIdx) => `
                  <label class="option-pill">
                    <input type="radio" name="expPairFruit_${idx}" value="${escapeHtml(fruit)}" ${fIdx === 0 ? 'checked' : ''} />
                    <span>${escapeHtml(fruit)}</span>
                  </label>
                `
                )
                .join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Ingredientes Extra <span class="label-hint">(+$10 MXN c/u)</span></label>
            <div class="extras-grid" data-exp-pair-extras="${idx}">
              ${renderExpressExtrasHtml(`expPairExtra_${idx}`, `expPairIceFlavor_${idx}`)}
            </div>
          </div>
        </div>
      `
      )
      .join('');
  }

  function syncExpressPairTitles() {
    const comboInp = dom.expressComboOptions.querySelector('input[name="expCombo"]:checked');
    const labels = getPairLabels(comboInp ? comboInp.value : '');
    [0, 1].forEach((idx) => {
      const el = dom.expressPairGroup.querySelector(`[data-exp-pair-title="${idx}"]`);
      if (el) el.textContent = `Postre ${idx + 1}: ${labels[idx]}`;
    });
  }

  function openExpressModal(product) {
    openModal(dom.expressModal);
    state.expressProduct = product;

    dom.expressImg.src = product.image;
    dom.expressImg.alt = product.name;
    dom.expressCat.textContent = product.category;
    dom.expressTitle.textContent = product.name;
    dom.expressBasePrice.textContent = formatMXN(product.price);
    dom.expressNote.value = '';

    // Opciones de combo o premio si aplica
    if (product.comboOptions && product.comboOptions.length) {
      dom.expressComboGroup.hidden = false;
      dom.expressComboLabel.textContent = product.isReward
        ? 'Elige tu postre gratis ($0 MXN base)'
        : product.isPairCombo
          ? 'Elige la combinación de los 2 postres'
          : 'Elige el postre del combo';
      dom.expressComboOptions.innerHTML = product.comboOptions
        .map(
          (opt, idx) => `
          <label class="option-pill">
            <input type="radio" name="expCombo" value="${escapeHtml(opt)}" ${idx === 0 ? 'checked' : ''} />
            <span>${escapeHtml(opt)}</span>
          </label>
        `
        )
        .join('');
    } else {
      dom.expressComboGroup.hidden = true;
      dom.expressComboOptions.innerHTML = '';
    }

    if (product.isPairCombo) {
      dom.expressSweetGroup.hidden = true;
      dom.expressFruitGroup.hidden = true;
      dom.expressExtrasGroup.hidden = true;
      dom.expressPairGroup.hidden = false;
      renderExpressPairBoxes(product.comboOptions[0]);
      syncExpressExtrasWithFruit();
      return;
    }

    dom.expressPairGroup.hidden = true;
    dom.expressPairGroup.innerHTML = '';
    dom.expressExtrasGroup.hidden = false;

    // Base dulce
    if (product.hasSweetBase) {
      dom.expressSweetGroup.hidden = false;
      dom.expressSweetOptions.innerHTML = sweetBases
        .map(
          (base, idx) => `
          <label class="option-pill">
            <input type="radio" name="expSweet" value="${escapeHtml(base)}" ${idx === 0 ? 'checked' : ''} />
            <span>${escapeHtml(base)}</span>
          </label>
        `
        )
        .join('');
    } else {
      dom.expressSweetGroup.hidden = true;
      dom.expressSweetOptions.innerHTML = '';
    }

    // Fruta incluida
    if (product.hasFruit) {
      dom.expressFruitGroup.hidden = false;
      dom.expressFruitOptions.innerHTML = includedFruits
        .map(
          (fruit, idx) => `
          <label class="option-pill">
            <input type="radio" name="expFruit" value="${escapeHtml(fruit)}" ${idx === 0 ? 'checked' : ''} />
            <span>${escapeHtml(fruit)}</span>
          </label>
        `
        )
        .join('');
    } else {
      dom.expressFruitGroup.hidden = true;
      dom.expressFruitOptions.innerHTML = '';
    }

    // Extras (+$10 MXN c/u)
    dom.expressExtrasOptions.innerHTML = renderExpressExtrasHtml('expExtra', 'expIceFlavor');

    syncExpressExtrasWithFruit();
  }

  function getExpressSelectedExtras() {
    if (state.expressProduct && state.expressProduct.isPairCombo) {
      return [0, 1].flatMap((idx) =>
        collectExpressExtrasFromGrid(dom.expressPairGroup.querySelector(`[data-exp-pair-extras="${idx}"]`))
      );
    }

    return collectExpressExtrasFromGrid(dom.expressExtrasOptions);
  }

  function hideDuplicateFruitInExtras(extrasContainer, selectedFruit) {
    if (!extrasContainer) return;
    extrasContainer.querySelectorAll('.extra-check').forEach((label) => {
      const cb = label.querySelector('input[type="checkbox"]');
      const isDuplicate = Boolean(selectedFruit && label.dataset.extraName === selectedFruit);
      label.hidden = isDuplicate;
      if (isDuplicate && cb && cb.checked) {
        cb.checked = false;
      }
    });
  }

  function syncExpressExtrasWithFruit() {
    if (state.expressProduct && state.expressProduct.isPairCombo) {
      [0, 1].forEach((idx) => {
        const fruitInp = dom.expressPairGroup.querySelector(`input[name="expPairFruit_${idx}"]:checked`);
        const extrasContainer = dom.expressPairGroup.querySelector(`[data-exp-pair-extras="${idx}"]`);
        hideDuplicateFruitInExtras(extrasContainer, fruitInp ? fruitInp.value : null);
      });
      updateExpressLivePrice();
      return;
    }

    const fruitInput = dom.expressFruitOptions.querySelector('input[name="expFruit"]:checked');
    hideDuplicateFruitInExtras(dom.expressExtrasOptions, fruitInput ? fruitInput.value : null);
    updateExpressLivePrice();
  }

  function updateExpressLivePrice() {
    if (!state.expressProduct) return;
    syncExpressFlavorRows(dom.expressModal);
    const extras = getExpressSelectedExtras();
    const extrasSum = extras.reduce((s, e) => s + e.price, 0);
    const unitPrice = state.expressProduct.price + extrasSum;
    dom.btnSubmitExpress.innerHTML = `Agregar a la orden • <span id="express-live-price">${formatMXN(unitPrice)}</span>`;
  }

  function handleExpressSubmit(e) {
    e.preventDefault();
    const product = state.expressProduct;
    if (!product) return;

    const comboInp = dom.expressComboOptions.querySelector('input[name="expCombo"]:checked');
    const comboChoice = comboInp ? comboInp.value : null;
    const note = dom.expressNote.value.trim();

    let sweetBase = null;
    let fruit = null;
    let pairDetails = null;
    let extras = [];

    if (product.isPairCombo) {
      const labels = getPairLabels(comboChoice);
      pairDetails = [0, 1].map((idx) => {
        const sInp = dom.expressPairGroup.querySelector(`input[name="expPairSweet_${idx}"]:checked`);
        const fInp = dom.expressPairGroup.querySelector(`input[name="expPairFruit_${idx}"]:checked`);
        const pExtras = collectExpressExtrasFromGrid(
          dom.expressPairGroup.querySelector(`[data-exp-pair-extras="${idx}"]`)
        );

        return {
          label: labels[idx],
          sweetBase: sInp ? sInp.value : sweetBases[0],
          fruit: fInp ? fInp.value : includedFruits[0],
          extras: pExtras
        };
      });
      extras = pairDetails.flatMap((d) => d.extras);
    } else {
      const sweetInp = dom.expressSweetOptions.querySelector('input[name="expSweet"]:checked');
      const fruitInp = dom.expressFruitOptions.querySelector('input[name="expFruit"]:checked');
      sweetBase = sweetInp ? sweetInp.value : null;
      fruit = fruitInp ? fruitInp.value : null;
      extras = collectExpressExtrasFromGrid(dom.expressExtrasOptions);
    }

    if (product.isReward && state.ticketItems.some((item) => item.isReward)) {
      closeModals();
      showToast('Solo se puede canjear 1 premio 5/5 por orden.');
      return;
    }

    const lineProduct = product.isReward
      ? {
          ...product,
          name: `🎁 Premio 5/5: ${comboChoice || 'Crepa Sencilla'}`
        }
      : product;

    upsertTicketLine({ product: lineProduct, comboChoice, sweetBase, fruit, pairDetails, extras, note });
    closeModals();
    showToast(`+1 ${lineProduct.name} agregado`);
  }

  /* ------------------------------------------------------------------------
     Columna Derecha: Ticket de Venta Activo y Cobro
     ------------------------------------------------------------------------ */
  function buildLineSignature(productId, comboChoice, sweetBase, fruit, pairDetails, extras, note) {
    return JSON.stringify({
      id: productId,
      comboChoice,
      sweetBase,
      fruit,
      pairDetails,
      extras: extras.map((x) => `${x.id}:${x.name}`).sort(),
      note
    });
  }

  function upsertTicketLine({ product, comboChoice, sweetBase, fruit, pairDetails = null, extras, note }) {
    if (product.isReward && state.ticketItems.some((item) => item.isReward)) {
      showToast('Solo se puede canjear 1 premio 5/5 por orden.');
      return;
    }

    const signature = buildLineSignature(product.id, comboChoice, sweetBase, fruit, pairDetails, extras, note);
    const existing = state.ticketItems.find((item) => item.signature === signature);

    if (existing && !product.isReward) {
      existing.quantity += 1;
    } else if (!existing) {
      const extrasUnitTotal = extras.reduce((sum, x) => sum + x.price, 0);
      state.ticketItems.push({
        uid: 'pos_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        signature,
        productId: product.id,
        name: product.name,
        category: product.category,
        isReward: Boolean(product.isReward),
        basePrice: product.price,
        extrasUnitTotal,
        unitPrice: product.price + extrasUnitTotal,
        comboChoice,
        sweetBase,
        fruit,
        pairDetails,
        extras,
        note,
        quantity: 1
      });
    }

    renderTicket();
  }

  function getTicketTotals() {
    let count = 0;
    let baseSubtotal = 0;
    let extrasSubtotal = 0;

    state.ticketItems.forEach((item) => {
      count += item.quantity;
      baseSubtotal += item.basePrice * item.quantity;
      extrasSubtotal += item.extrasUnitTotal * item.quantity;
    });

    return {
      count,
      baseSubtotal,
      extrasSubtotal,
      grandTotal: baseSubtotal + extrasSubtotal
    };
  }

  function formatItemSummary(item) {
    if (item.pairDetails && item.pairDetails.length) {
      const subItems = item.pairDetails.map((d, idx) => {
        const extrasTxt = d.extras && d.extras.length ? ` + ${d.extras.map((e) => e.name).join(', ')}` : '';
        return `${idx + 1}) ${d.label} (${d.sweetBase}, ${d.fruit}${extrasTxt})`;
      });
      return [item.comboChoice, ...subItems].filter(Boolean).join(' • ');
    }

    const parts = [];
    if (item.comboChoice) parts.push(item.comboChoice);
    if (item.sweetBase) parts.push(`Base: ${item.sweetBase}`);
    if (item.fruit) parts.push(`Fruta: ${item.fruit}`);
    if (item.extras && item.extras.length) {
      parts.push(`Extras: ${item.extras.map((e) => e.name).join(', ')}`);
    }
    return parts.join(' • ');
  }

  function renderTicket() {
    const { count, baseSubtotal, extrasSubtotal, grandTotal } = getTicketTotals();

    dom.itemsBadge.textContent = count === 1 ? '1 ítem' : `${count} ítems`;
    dom.subtotal.textContent = formatMXN(baseSubtotal);
    dom.extrasTotal.textContent = formatMXN(extrasSubtotal);
    dom.grandTotal.textContent = formatMXN(grandTotal);
    dom.btnCharge.disabled = state.ticketItems.length === 0;

    updateCashChangeDisplay();

    if (state.ticketItems.length === 0) {
      dom.ticketList.innerHTML = `
        <div class="pos-ticket-empty">
          Orden vacía • Selecciona productos a la izquierda para registrar una venta.
        </div>
      `;
      return;
    }

    dom.ticketList.innerHTML = state.ticketItems
      .map((item) => {
        const details = formatItemSummary(item);
        const lineTotal = item.unitPrice * item.quantity;
        return `
          <div class="pos-line">
            <div class="pos-line__top">
              <span class="pos-line__title">${escapeHtml(item.name)}</span>
              <span class="pos-line__subtotal">${formatMXN(lineTotal)}</span>
            </div>
            ${details ? `<p class="pos-line__details">${escapeHtml(details)}</p>` : ''}
            ${item.note ? `<p class="pos-line__details" style="color: var(--color-forest);">📝 "${escapeHtml(item.note)}"</p>` : ''}
            <div class="pos-line__controls">
              <div class="qty-control" style="padding: 3px 9px;">
                <button type="button" class="qty-btn" data-pos-dec="${escapeHtml(item.uid)}" aria-label="Restar">−</button>
                <span>${item.quantity}</span>
                ${
                  item.isReward
                    ? '<button type="button" class="qty-btn" disabled aria-label="Máximo 1 premio" style="opacity:0.35; cursor:not-allowed;">+</button>'
                    : `<button type="button" class="qty-btn" data-pos-inc="${escapeHtml(item.uid)}" aria-label="Sumar">+</button>`
                }
              </div>
              <button type="button" class="btn-line-del" data-pos-del="${escapeHtml(item.uid)}">Eliminar</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function updateCashChangeDisplay() {
    const { grandTotal } = getTicketTotals();
    const selectedMethod = document.querySelector('input[name="posPayMethod"]:checked').value;
    dom.cashHelper.hidden = selectedMethod !== 'Efectivo';

    const received = Number(dom.cashReceived.value);
    if (!received || grandTotal === 0) {
      dom.cashChange.textContent = '$0 MXN';
      dom.cashChange.style.color = 'var(--color-forest)';
      return;
    }

    const diff = received - grandTotal;
    if (diff >= 0) {
      dom.cashChange.textContent = formatMXN(diff);
      dom.cashChange.style.color = 'var(--color-forest)';
    } else {
      dom.cashChange.textContent = `Faltan $${Math.abs(diff)}`;
      dom.cashChange.style.color = '#b3362a';
    }
  }

  async function handleChargeSale() {
    if (state.ticketItems.length === 0) {
      showToast('Agrega al menos un producto antes de cobrar.');
      return;
    }

    const selectedUser = getSelectedFrequentUser();
    const hasRewardItem = state.ticketItems.some((item) => item.isReward || item.productId === REWARD_PRODUCT.id);

    if (hasRewardItem && (!selectedUser || getUserGarritas(selectedUser) < 5)) {
      showToast('El premio 5/5 requiere seleccionar un cliente con 5/5 garritas.');
      return;
    }

    const now = new Date();
    const date = getLocalDateString(now);
    const time = getLocalTimeString(now);

    const customer = dom.customerName.value.trim() || (selectedUser ? selectedUser.name : 'Mostrador');
    const generalNote = dom.generalNote.value.trim();
    const paymentMethod = document.querySelector('input[name="posPayMethod"]:checked').value;
    const { grandTotal } = getTicketTotals();

    let garritaNumero = null;
    let nextGarritas = null;
    let nextRewards = null;

    if (selectedUser) {
      const currentG = getUserGarritas(selectedUser);
      const currentRewards = Number(selectedUser.recompensas_canjeadas) || 0;
      if (hasRewardItem) {
        garritaNumero = 'Premio 5/5';
        nextGarritas = 0;
        nextRewards = currentRewards + 1;
      } else if (currentG < 5) {
        nextGarritas = currentG + 1;
        garritaNumero = `${nextGarritas}/5`;
        nextRewards = currentRewards;
      } else {
        nextGarritas = 5;
        garritaNumero = '5/5';
        nextRewards = currentRewards;
      }
    }

    const itemsPayload = state.ticketItems.map((item) => ({
      productId: item.productId,
      name: item.name,
      category: item.category,
      isReward: Boolean(item.isReward),
      comboChoice: item.comboChoice,
      sweetBase: item.sweetBase,
      fruit: item.fruit,
      pairDetails: item.pairDetails || null,
      extras: item.extras,
      note: item.note,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      subtotal: item.unitPrice * item.quantity
    }));

    dom.btnCharge.disabled = true;
    try {
      const savedOrder = await cloud.dbCreateOrder({
        customer,
        customerEmail: selectedUser ? selectedUser.email : null,
        date,
        time,
        paymentMethod,
        orderNote: generalNote || null,
        items: itemsPayload,
        total: grandTotal,
        origin: 'POS-Local',
        status: 'Entregado / Cobrado',
        garrita_numero: garritaNumero
      });

      if (selectedUser) {
        await cloud.dbUpdateUserGarritas(selectedUser.email, {
          garritas: nextGarritas,
          recompensas_canjeadas: nextRewards
        });
      }

      state.ticketItems = [];
      state.selectedCustomerEmail = '';
      if (dom.frequentSelect) dom.frequentSelect.value = '';
      dom.customerName.value = '';
      dom.generalNote.value = '';
      dom.cashReceived.value = '';

      state.selectedDate = date;
      dom.datePicker.value = date;

      renderTicket();
      await syncPosData(false);

      const loyaltyMsg = selectedUser
        ? ` • 🐾 ${hasRewardItem ? 'Premio canjeado (reinicio a 0/5)' : `Garritas: ${garritaNumero}`}`
        : '';
      showToast(`✅ Venta ${savedOrder.folio} (${formatMXN(grandTotal)}) registrada${loyaltyMsg}`);
    } finally {
      dom.btnCharge.disabled = state.ticketItems.length === 0;
    }
  }

  /* ------------------------------------------------------------------------
     Panel Inferior 1: Historial de Pedidos y Gestión de Estados
     ------------------------------------------------------------------------ */
  function isOrderDelivered(order) {
    const st = String(order.status || '').toLowerCase();
    return st.includes('entregado') || st.includes('cobrado');
  }

  function isWebOrder(order) {
    return String(order.origin || '').toLowerCase() === 'web';
  }

  function getOrdersForSelectedDate() {
    return state.orders.filter((o) => o.date === state.selectedDate);
  }

  function renderOrderHistory() {
    const dateOrders = getOrdersForSelectedDate();

    const pendingCount = dateOrders.filter((o) => !isOrderDelivered(o)).length;
    if (dom.pendingBadge) {
      dom.pendingBadge.textContent = String(pendingCount);
    }

    const filtered = dateOrders
      .filter((order) => {
        if (state.orderFilter === 'Pendientes') return !isOrderDelivered(order);
        if (state.orderFilter === 'Web') return isWebOrder(order);
        if (state.orderFilter === 'Local') return !isWebOrder(order);
        return true;
      })
      .slice()
      .reverse();

    if (filtered.length === 0) {
      dom.ordersTbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; padding: 28px; color: var(--color-cocoa-muted); font-weight: 600;">
            No hay pedidos registrados para este filtro en la fecha ${escapeHtml(state.selectedDate)}.
          </td>
        </tr>
      `;
      return;
    }

    dom.ordersTbody.innerHTML = filtered
      .map((order) => {
        const web = isWebOrder(order);
        const delivered = isOrderDelivered(order);

        const itemsHtml = (order.items || [])
          .map((it) => {
            const sub = formatItemSummary(it);
            const notePart = it.note ? ` <em>("${escapeHtml(it.note)}")</em>` : '';
            return `<div><strong>${it.quantity}x ${escapeHtml(it.name)}</strong>${sub ? ` <span style="color:var(--color-cocoa-muted);">(${escapeHtml(sub)})</span>` : ''}${notePart}</div>`;
          })
          .join('');

        const orderNoteHtml = order.orderNote
          ? `<div style="margin-top:3px; color:var(--color-forest); font-weight:700;">📝 "${escapeHtml(order.orderNote)}"</div>`
          : '';

        const garritaHtml = order.garrita_numero
          ? `<span class="garrita-col-badge">🐾 ${escapeHtml(order.garrita_numero)}</span>`
          : '<span style="color:var(--color-cocoa-muted); font-size:0.8rem;">—</span>';

        return `
          <tr>
            <td><strong style="font-family:var(--font-display); color:var(--color-forest);">${escapeHtml(order.folio)}</strong></td>
            <td style="white-space:nowrap; font-weight:700;">${escapeHtml(order.time)}</td>
            <td><strong>${escapeHtml(order.customer || 'Cliente')}</strong></td>
            <td>${itemsHtml}${orderNoteHtml}</td>
            <td style="white-space:nowrap; font-family:var(--font-display); font-weight:700;">${formatMXN(order.total || 0)}</td>
            <td>${escapeHtml(order.paymentMethod || '—')}</td>
            <td>
              <span class="origin-badge ${web ? 'origin-badge--web' : 'origin-badge--pos'}">
                ${web ? 'Web' : 'POS-Local'}
              </span>
            </td>
            <td>${garritaHtml}</td>
            <td>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <span class="status-badge ${delivered ? 'status-badge--done' : 'status-badge--pending'}">
                  ${delivered ? 'Entregado' : 'Pendiente'}
                </span>
                ${
                  !delivered
                    ? `<button type="button" class="btn-deliver" data-mark-delivered="${escapeHtml(order.folio)}">
                        ✓ Marcar entregado
                      </button>`
                    : ''
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  async function markOrderAsDelivered(folio) {
    await cloud.dbUpdateOrderStatus(folio, 'Entregado / Cobrado');
    await syncPosData(false);
    showToast(`Pedido ${folio} marcado como entregado`);
  }

  /* ------------------------------------------------------------------------
     Panel Inferior 2: Corte de Caja por Hora (Efectivo vs Tarjeta)
     ------------------------------------------------------------------------ */
  function classifyPaymentBucket(paymentMethod) {
    const m = String(paymentMethod || '').toLowerCase();
    return m.includes('efectivo') ? 'cash' : 'card';
  }

  function computeHourlyCashCut(dateStr) {
    const dateOrders = state.orders.filter((o) => o.date === dateStr);

    let totalDay = 0;
    let totalCash = 0;
    let totalCard = 0;

    const hourMap = new Map();

    dateOrders.forEach((order) => {
      const amount = Number(order.total) || 0;
      const bucket = classifyPaymentBucket(order.paymentMethod);
      const hour = parseOrderHour(order.time);

      totalDay += amount;
      if (bucket === 'cash') totalCash += amount;
      else totalCard += amount;

      if (!hourMap.has(hour)) {
        hourMap.set(hour, {
          hour,
          rangeLabel: `${pad2(hour)}:00 - ${pad2(hour)}:59`,
          txCount: 0,
          cash: 0,
          card: 0,
          total: 0
        });
      }

      const slot = hourMap.get(hour);
      slot.txCount += 1;
      slot.total += amount;
      slot[bucket] += amount;
    });

    const hourlyRows = Array.from(hourMap.values()).sort((a, b) => a.hour - b.hour);
    const activeHoursCount = hourlyRows.length;
    const hourlyAverage = activeHoursCount > 0 ? Math.round(totalDay / activeHoursCount) : 0;

    return {
      date: dateStr,
      txCount: dateOrders.length,
      totalDay,
      totalCash,
      totalCard,
      activeHoursCount,
      hourlyAverage,
      hourlyRows
    };
  }

  function renderCashCutSection() {
    const summary = computeHourlyCashCut(state.selectedDate);

    dom.kpiTotalDay.textContent = formatMXN(summary.totalDay);
    dom.kpiTxCount.textContent =
      summary.txCount === 1 ? '1 venta registrada' : `${summary.txCount} ventas registradas`;
    dom.kpiTotalCash.textContent = formatMXN(summary.totalCash);
    dom.kpiTotalCard.textContent = formatMXN(summary.totalCard);
    dom.kpiHourlyAvg.textContent = formatMXN(summary.hourlyAverage);
    dom.kpiActiveHours.textContent =
      summary.activeHoursCount === 1 ? '1 hora activa' : `${summary.activeHoursCount} horas activas`;

    if (summary.hourlyRows.length === 0) {
      dom.hourlyTbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center; padding: 26px; color: var(--color-cocoa-muted); font-weight: 600;">
            Sin ventas registradas aún en ${escapeHtml(state.selectedDate)} para desglosar por hora.
          </td>
        </tr>
      `;
    } else {
      dom.hourlyTbody.innerHTML = summary.hourlyRows
        .map(
          (row) => `
          <tr>
            <td><strong style="font-family:var(--font-display);">${escapeHtml(row.rangeLabel)}</strong></td>
            <td><strong>${row.txCount}</strong> ${row.txCount === 1 ? 'venta' : 'ventas'}</td>
            <td>${formatMXN(row.cash)}</td>
            <td>${formatMXN(row.card)}</td>
            <td><strong style="font-family:var(--font-display); color:var(--color-forest);">${formatMXN(row.total)}</strong></td>
          </tr>
        `
        )
        .join('');
    }

    renderSavedCutsChips();
  }

  function renderSavedCutsChips() {
    const cutsToday = state.cashCuts.filter((c) => c.date === state.selectedDate);
    if (cutsToday.length === 0) {
      dom.savedCutsList.innerHTML =
        '<span style="font-size: 0.85rem; color: var(--color-cocoa-muted);">Sin cortes generados en esta fecha.</span>';
      return;
    }

    dom.savedCutsList.innerHTML = cutsToday
      .slice()
      .reverse()
      .map(
        (cut) => `
        <button type="button" class="cut-chip" data-open-cut="${escapeHtml(cut.cutId)}" style="cursor:pointer;">
          ${escapeHtml(cut.cutId)} • ${escapeHtml(cut.generatedAt)} • ${formatMXN(cut.totalDay)}
        </button>
      `
      )
      .join('');
  }

  function buildCashCutTextTicket(cut) {
    const line = '============================================';
    const subline = '--------------------------------------------';
    const hourlyLines =
      cut.hourlyRows.length === 0
        ? '  (Sin transacciones registradas en el periodo)'
        : cut.hourlyRows
            .map(
              (r) =>
                `  ${r.rangeLabel} | ${String(r.txCount).padStart(2, ' ')} vta(s) | Efectivo: $${r.cash} | Tarjeta: $${r.card} | Total: $${r.total}`
            )
            .join('\n');

    return [
      line,
      '     PANEL DE TRABAJADORES KUMA (POS)',
      '       Universidad Anáhuac Oaxaca',
      '        TICKET DE CORTE DE CAJA',
      line,
      `Folio de Corte : ${cut.cutId}`,
      `Fecha Operativa: ${cut.date}`,
      `Hora de Cierre : ${cut.generatedAt}`,
      subline,
      'RESUMEN FINANCIERO DEL TURNO',
      `Ventas Totales      : ${cut.txCount}`,
      `Total en Efectivo   : ${formatMXN(cut.totalCash)}`,
      `Total con Tarjeta   : ${formatMXN(cut.totalCard)}`,
      `Promedio por Hora   : ${formatMXN(cut.hourlyAverage)}`,
      subline,
      `TOTAL GENERAL       : ${formatMXN(cut.totalDay)}`,
      subline,
      'DESGLOSE POR HORA (INTERVALOS 60 MIN):',
      hourlyLines,
      line,
      '     Fin del reporte de cierre de turno',
      line
    ].join('\n');
  }

  async function handleGenerateCashCut() {
    const summary = computeHourlyCashCut(state.selectedDate);
    const cutId = `#CORTE-${String(state.cashCuts.length + 1).padStart(3, '0')}`;
    const generatedAt = getLocalTimeString(new Date());

    const cutRecord = {
      cutId,
      generatedAt,
      ...summary
    };
    cutRecord.ticketText = buildCashCutTextTicket(cutRecord);

    await cloud.dbSaveCashCut(cutRecord);
    state.cashCuts = await cloud.dbGetCashCuts();
    renderSavedCutsChips();
    openCashCutModal(cutRecord);
    showToast(`Corte de caja ${cutId} guardado`);
  }

  function openCashCutModal(cutRecord) {
    state.activeCutRecord = cutRecord;
    dom.cashcutFolio.textContent = cutRecord.cutId;
    dom.cashcutTicketText.textContent = cutRecord.ticketText;
    openModal(dom.cashcutModal);
  }

  function downloadActiveCutTxt() {
    if (!state.activeCutRecord) return;
    const blob = new Blob([state.activeCutRecord.ticketText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `corte-caja-${state.activeCutRecord.cutId.replace('#', '')}-${state.activeCutRecord.date}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function refreshAdminPanels() {
    renderOrderHistory();
    renderCashCutSection();
  }

  /* ------------------------------------------------------------------------
     Eventos e Inicialización
     ------------------------------------------------------------------------ */
  function bindEvents() {
    dom.productsGrid.addEventListener('click', (e) => {
      const tile = e.target.closest('[data-pos-product]');
      if (tile) handleProductTileClick(tile.dataset.posProduct);
    });

    // Modal personalización POS
    dom.expressComboOptions.addEventListener('change', () => {
      if (state.expressProduct && state.expressProduct.isPairCombo) {
        syncExpressPairTitles();
      } else if (state.expressProduct && state.expressProduct.isReward) {
        const checked = dom.expressComboOptions.querySelector('input[name="expCombo"]:checked');
        const choice = checked ? checked.value : '';
        dom.expressImg.src = choice.toLowerCase().includes('waffle')
          ? 'assets/waffle helado.jpg'
          : 'assets/crepa helado.jpg';
      }
    });
    dom.expressFruitOptions.addEventListener('change', syncExpressExtrasWithFruit);
    dom.expressExtrasOptions.addEventListener('change', updateExpressLivePrice);
    dom.expressPairGroup.addEventListener('change', syncExpressExtrasWithFruit);
    dom.expressForm.addEventListener('submit', handleExpressSubmit);
    dom.btnCloseExpress.addEventListener('click', closeModals);
    dom.btnCancelExpress.addEventListener('click', closeModals);

    // Cliente frecuente y premio 5/5
    if (dom.frequentSelect) {
      dom.frequentSelect.addEventListener('change', () => {
        const prevUser = getSelectedFrequentUser();
        state.selectedCustomerEmail = dom.frequentSelect.value;
        const nextUser = getSelectedFrequentUser();

        const currentName = dom.customerName.value.trim();
        if (nextUser) {
          if (!currentName || (prevUser && currentName === prevUser.name)) {
            dom.customerName.value = nextUser.name;
          }
        } else if (prevUser && currentName === prevUser.name) {
          dom.customerName.value = '';
        }

        if (!nextUser || getUserGarritas(nextUser) < 5) {
          const hadReward = state.ticketItems.some((item) => item.isReward);
          if (hadReward) {
            state.ticketItems = state.ticketItems.filter((item) => !item.isReward);
            renderTicket();
          }
        }

        updateSelectedUserLoyaltyUI();
      });
    }

    if (dom.btnPosRedeem) {
      dom.btnPosRedeem.addEventListener('click', () => {
        const user = getSelectedFrequentUser();
        if (!user || getUserGarritas(user) < 5) {
          showToast('Este cliente aún no completa 5/5 garritas.');
          return;
        }
        if (state.ticketItems.some((item) => item.isReward)) {
          showToast('El premio 5/5 ya está agregado al ticket actual.');
          return;
        }
        openExpressModal(REWARD_PRODUCT);
      });
    }

    // Ticket activo
    dom.btnClearTicket.addEventListener('click', () => {
      if (state.ticketItems.length === 0) return;
      state.ticketItems = [];
      state.selectedCustomerEmail = '';
      if (dom.frequentSelect) dom.frequentSelect.value = '';
      dom.customerName.value = '';
      dom.generalNote.value = '';
      dom.cashReceived.value = '';
      updateSelectedUserLoyaltyUI();
      renderTicket();
      showToast('Ticket vaciado');
    });

    dom.ticketList.addEventListener('click', (e) => {
      const inc = e.target.closest('[data-pos-inc]');
      const dec = e.target.closest('[data-pos-dec]');
      const del = e.target.closest('[data-pos-del]');

      if (inc) {
        const line = state.ticketItems.find((i) => i.uid === inc.dataset.posInc);
        if (line && !line.isReward) line.quantity += 1;
        renderTicket();
      }
      if (dec) {
        const idx = state.ticketItems.findIndex((i) => i.uid === dec.dataset.posDec);
        if (idx !== -1) {
          state.ticketItems[idx].quantity -= 1;
          if (state.ticketItems[idx].quantity <= 0) state.ticketItems.splice(idx, 1);
          renderTicket();
        }
      }
      if (del) {
        state.ticketItems = state.ticketItems.filter((i) => i.uid !== del.dataset.posDel);
        renderTicket();
      }
    });

    dom.payMethodRadios.forEach((r) => r.addEventListener('change', updateCashChangeDisplay));
    dom.cashReceived.addEventListener('input', updateCashChangeDisplay);
    dom.btnCharge.addEventListener('click', handleChargeSale);

    // Historial de pedidos
    if (dom.btnPosRefresh) {
      dom.btnPosRefresh.addEventListener('click', () => syncPosData(true));
    }

    dom.datePicker.addEventListener('change', (e) => {
      if (e.target.value) {
        state.selectedDate = e.target.value;
        refreshAdminPanels();
      }
    });

    dom.orderFilterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.orderFilter = btn.dataset.orderFilter;
        dom.orderFilterBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        renderOrderHistory();
      });
    });

    dom.ordersTbody.addEventListener('click', (e) => {
      const deliverBtn = e.target.closest('[data-mark-delivered]');
      if (deliverBtn) {
        markOrderAsDelivered(deliverBtn.dataset.markDelivered);
      }
    });

    // Corte de caja
    dom.btnGenerateCut.addEventListener('click', handleGenerateCashCut);
    dom.savedCutsList.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-open-cut]');
      if (!chip) return;
      const found = state.cashCuts.find((c) => c.cutId === chip.dataset.openCut);
      if (found) openCashCutModal(found);
    });
    dom.btnCloseCashcut.addEventListener('click', closeModals);
    dom.btnDownloadCut.addEventListener('click', downloadActiveCutTxt);
    dom.btnPrintCut.addEventListener('click', () => window.print());

    dom.overlay.addEventListener('click', closeModals);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModals();
    });
    window.addEventListener('storage', (e) => {
      if (
        e.key === 'kuma_orders' ||
        e.key === 'kuma_cash_cuts' ||
        e.key === 'kuma_users' ||
        e.key === 'kuma_session_user'
      ) {
        syncPosData(false);
      }
    });
  }

  async function init() {
    dom.datePicker.value = state.selectedDate;
    tickClock();
    setInterval(tickClock, 1000);
    renderCatalog();
    renderTicket();
    bindEvents();
    await syncPosData(false);
    setInterval(() => syncPosData(false), 15000);
  }

  init();
})();

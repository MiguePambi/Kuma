/**
 * Kuma • Dulce & Natural — Lógica de aplicación, carrito, cuentas y checkout
 */
(() => {
  const {
    products,
    sweetBases,
    includedFruits,
    extraIngredients,
    emailVerification
  } = window.KUMA_DATA;

  /**
   * Capa de abstracción de datos (dbService)
   * Respaldada por localStorage en Fase 1, lista para conectar Supabase en Fase 2.
   */
  const dbService = {
    KEYS: {
      USERS: 'kuma_users',
      SESSION: 'kuma_session',
      ORDERS: 'kuma_orders',
      CART: 'kuma_cart'
    },

    _readJSON(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch {
        return fallback;
      }
    },

    _writeJSON(key, value) {
      localStorage.setItem(key, JSON.stringify(value));
    },

    getSession() {
      return this._readJSON(this.KEYS.SESSION, null);
    },

    emailExists(email) {
      const cleanEmail = email.trim().toLowerCase();
      const users = this._readJSON(this.KEYS.USERS, []);
      return users.some((u) => u.email === cleanEmail);
    },

    registerUser({ name, email, password }) {
      const cleanEmail = email.trim().toLowerCase();
      const cleanName = name.trim();
      const users = this._readJSON(this.KEYS.USERS, []);

      if (users.some((u) => u.email === cleanEmail)) {
        throw new Error('Ya existe una cuenta registrada con ese correo.');
      }

      const newUser = {
        id: 'usr_' + Date.now(),
        name: cleanName,
        email: cleanEmail,
        password
      };

      users.push(newUser);
      this._writeJSON(this.KEYS.USERS, users);

      const session = { id: newUser.id, name: newUser.name, email: newUser.email };
      this._writeJSON(this.KEYS.SESSION, session);
      return session;
    },

    loginUser({ email, password }) {
      const cleanEmail = email.trim().toLowerCase();
      const users = this._readJSON(this.KEYS.USERS, []);
      const found = users.find((u) => u.email === cleanEmail && u.password === password);

      if (!found) {
        throw new Error('Correo o contraseña incorrectos.');
      }

      const session = { id: found.id, name: found.name, email: found.email };
      this._writeJSON(this.KEYS.SESSION, session);
      return session;
    },

    logout() {
      localStorage.removeItem(this.KEYS.SESSION);
    },

    getCart() {
      return this._readJSON(this.KEYS.CART, []);
    },

    saveCart(cart) {
      this._writeJSON(this.KEYS.CART, cart);
    },

    getOrders() {
      return this._readJSON(this.KEYS.ORDERS, []);
    },

    createOrder({ customerName, customerEmail, paymentMethod, items, total }) {
      const orders = this.getOrders();
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');

      const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      const nextNum = orders.length + 1;
      const folio = `#KUMA-${String(nextNum).padStart(3, '0')}`;

      const order = {
        folio,
        customer: customerName,
        customerEmail: customerEmail || null,
        date,
        time,
        paymentMethod,
        items,
        total,
        origin: 'web',
        status: 'Recibido'
      };

      orders.push(order);
      this._writeJSON(this.KEYS.ORDERS, orders);
      return order;
    }
  };

  /* ------------------------------------------------------------------------
     Estado de la aplicación y referencias DOM
     ------------------------------------------------------------------------ */
  const state = {
    activeCategory: 'Todos',
    cart: dbService.getCart(),
    session: dbService.getSession(),
    customizingProduct: null,
    customQty: 1,
    pendingRegistration: null,
    redirectToCheckoutAfterAuth: false
  };

  const dom = {
    menuGrid: document.getElementById('menu-grid'),
    filterButtons: document.querySelectorAll('.filter-pill'),
    overlay: document.getElementById('overlay'),

    // Navbar y móvil
    btnMobileMenu: document.getElementById('btn-mobile-menu'),
    mobileNav: document.getElementById('mobile-nav'),
    btnAccount: document.getElementById('btn-account'),
    btnAccountMobile: document.getElementById('btn-account-mobile'),
    accountLabel: document.getElementById('account-label'),

    // Carrito
    btnOpenCart: document.getElementById('btn-open-cart'),
    btnCloseCart: document.getElementById('btn-close-cart'),
    cartDrawer: document.getElementById('cart-drawer'),
    cartCount: document.getElementById('cart-count'),
    cartDrawerSubtitle: document.getElementById('cart-drawer-subtitle'),
    cartItemsContainer: document.getElementById('cart-items-container'),
    cartTotal: document.getElementById('cart-total'),
    btnProceedCheckout: document.getElementById('btn-proceed-checkout'),

    // Modal personalización
    customizeModal: document.getElementById('customize-modal'),
    btnCloseCustomize: document.getElementById('btn-close-customize'),
    customizeForm: document.getElementById('customize-form'),
    customImg: document.getElementById('custom-img'),
    customCategory: document.getElementById('custom-category'),
    customTitle: document.getElementById('custom-title'),
    customDesc: document.getElementById('custom-desc'),
    customBasePrice: document.getElementById('custom-base-price'),
    comboBaseGroup: document.getElementById('combo-base-group'),
    comboBaseLabel: document.getElementById('combo-base-label'),
    comboBaseOptions: document.getElementById('combo-base-options'),
    pairCustomizeGroup: document.getElementById('pair-customize-group'),
    sweetBaseGroup: document.getElementById('sweet-base-group'),
    sweetBaseOptions: document.getElementById('sweet-base-options'),
    fruitGroup: document.getElementById('fruit-group'),
    fruitOptions: document.getElementById('fruit-options'),
    extrasGroup: document.getElementById('extras-group'),
    extrasOptions: document.getElementById('extras-options'),
    customNotes: document.getElementById('custom-notes'),
    customQtyMinus: document.getElementById('custom-qty-minus'),
    customQtyPlus: document.getElementById('custom-qty-plus'),
    customQtyValue: document.getElementById('custom-qty-value'),
    customLivePrice: document.getElementById('custom-live-price'),

    // Modal cuenta
    authModal: document.getElementById('auth-modal'),
    btnCloseAuth: document.getElementById('btn-close-auth'),
    authGuestView: document.getElementById('auth-guest-view'),
    authUserView: document.getElementById('auth-user-view'),
    authCheckoutNotice: document.getElementById('auth-checkout-notice'),
    tabLogin: document.getElementById('tab-login'),
    tabRegister: document.getElementById('tab-register'),
    loginForm: document.getElementById('login-form'),
    registerForm: document.getElementById('register-form'),
    verifyEmailForm: document.getElementById('verify-email-form'),
    verifyTargetEmail: document.getElementById('verify-target-email'),
    verifyDeliveryNotice: document.getElementById('verify-delivery-notice'),
    verifyCodeInput: document.getElementById('verify-code-input'),
    btnSendCode: document.getElementById('btn-send-code'),
    btnResendCode: document.getElementById('btn-resend-code'),
    btnBackRegister: document.getElementById('btn-back-register'),
    loginError: document.getElementById('login-error'),
    registerError: document.getElementById('register-error'),
    verifyError: document.getElementById('verify-error'),
    profileAvatar: document.getElementById('profile-avatar'),
    profileName: document.getElementById('profile-name'),
    profileEmail: document.getElementById('profile-email'),
    userRecentOrders: document.getElementById('user-recent-orders'),
    btnLogout: document.getElementById('btn-logout'),

    // Modal checkout
    checkoutModal: document.getElementById('checkout-modal'),
    btnCloseCheckout: document.getElementById('btn-close-checkout'),
    checkoutForm: document.getElementById('checkout-form'),
    checkoutCustomerName: document.getElementById('checkout-customer-name'),
    cardNumber: document.getElementById('card-number'),
    cardExpiry: document.getElementById('card-expiry'),
    cardCvv: document.getElementById('card-cvv'),
    checkoutError: document.getElementById('checkout-error'),
    checkoutItemsList: document.getElementById('checkout-items-list'),
    checkoutTotal: document.getElementById('checkout-total'),

    // Modal ticket
    receiptModal: document.getElementById('receipt-modal'),
    btnCloseReceipt: document.getElementById('btn-close-receipt'),
    btnPrintReceipt: document.getElementById('btn-print-receipt'),
    btnDoneReceipt: document.getElementById('btn-done-receipt'),
    receiptFolio: document.getElementById('receipt-folio'),
    receiptMeta: document.getElementById('receipt-meta'),
    receiptItems: document.getElementById('receipt-items'),
    receiptTotal: document.getElementById('receipt-total'),

    toastContainer: document.getElementById('toast-container')
  };

  /* ------------------------------------------------------------------------
     Utilidades
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMXN(amount) {
    return `$${amount} MXN`;
  }

  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3000);
  }

  function closeAllOverlays(options = {}) {
    const { preserveAuthRedirect = false } = options;

    dom.cartDrawer.classList.remove('is-open');
    dom.cartDrawer.setAttribute('aria-hidden', 'true');

    [dom.customizeModal, dom.authModal, dom.checkoutModal, dom.receiptModal].forEach((modal) => {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
    });

    dom.overlay.classList.remove('is-visible');
    document.body.style.overflow = '';

    if (!preserveAuthRedirect) {
      state.redirectToCheckoutAfterAuth = false;
      state.pendingRegistration = null;
      if (dom.authCheckoutNotice) {
        dom.authCheckoutNotice.hidden = true;
      }
    }
  }

  function openModal(modalEl, options = {}) {
    closeAllOverlays(options);
    dom.overlay.classList.add('is-visible');
    modalEl.classList.add('is-open');
    modalEl.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function openCartDrawer() {
    closeAllOverlays();
    dom.overlay.classList.add('is-visible');
    dom.cartDrawer.classList.add('is-open');
    dom.cartDrawer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  /* ------------------------------------------------------------------------
     Renderizado del catálogo y filtros
     ------------------------------------------------------------------------ */
  function renderMenu() {
    const mainMenuProducts = products.filter((p) => p.category !== 'Combos Kuma');
    const filtered =
      state.activeCategory === 'Todos'
        ? mainMenuProducts
        : mainMenuProducts.filter((p) => p.category === state.activeCategory);

    dom.menuGrid.innerHTML = filtered
      .map(
        (product) => `
        <article class="product-card">
          <div class="product-card__media">
            <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy" />
          </div>
          <div class="product-card__body">
            <span class="product-card__category">${escapeHtml(product.category)}</span>
            <h3 class="product-card__title">
              ${escapeHtml(product.name)} —
              <span class="product-card__price">${formatMXN(product.price)}</span>
            </h3>
            <p class="product-card__desc">${escapeHtml(product.description)}</p>
            <button
              type="button"
              class="btn btn--primary product-card__cta"
              data-open-custom="${escapeHtml(product.id)}"
            >
              Personalizar y Agregar
            </button>
          </div>
        </article>
      `
      )
      .join('');
  }

  /* ------------------------------------------------------------------------
     Modal de personalización de producto
     ------------------------------------------------------------------------ */
  function getPairLabels(comboChoice) {
    if (comboChoice === '2 Crepas sencillas') return ['Crepa sencilla', 'Crepa sencilla'];
    if (comboChoice === '2 Waffles sencillos') return ['Waffle sencillo', 'Waffle sencillo'];
    return ['Crepa sencilla', 'Waffle sencillo'];
  }

  function renderExtrasGridHtml(inputName, flavorName) {
    const checkboxesHtml = extraIngredients
      .map(
        (extra) => `
        <label class="extra-check" data-extra-name="${escapeHtml(extra.name)}">
          <span class="extra-check__left">
            <input type="checkbox" name="${escapeHtml(inputName)}" value="${escapeHtml(extra.id)}" data-price="${extra.price}" />
            <span>${escapeHtml(extra.name)}</span>
          </span>
          <span class="extra-check__price">+$${extra.price} MXN</span>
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

  function syncIceCreamFlavorRows(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll('.extras-grid').forEach((grid) => {
      const flavorRow = grid.querySelector('[data-flavor-for]');
      if (!flavorRow) return;
      const targetId = flavorRow.dataset.flavorFor;
      const checkbox = grid.querySelector(`input[type="checkbox"][value="${targetId}"]`);
      flavorRow.hidden = !(checkbox && checkbox.checked);
    });
  }

  function collectExtrasFromGrid(grid) {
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

  function renderPairCustomizeBoxes(comboChoice) {
    const labels = getPairLabels(comboChoice);
    dom.pairCustomizeGroup.innerHTML = [0, 1]
      .map(
        (idx) => `
        <div class="pair-item-box" data-pair-index="${idx}">
          <div class="pair-item-box__title" data-pair-title="${idx}">
            Postre ${idx + 1}: ${escapeHtml(labels[idx])}
          </div>
          <div class="form-group">
            <label class="form-label">Base dulce incluida</label>
            <div class="option-pills">
              ${sweetBases
                .map(
                  (base, bIdx) => `
                  <label class="option-pill">
                    <input type="radio" name="pairSweet_${idx}" value="${escapeHtml(base)}" ${bIdx === 0 ? 'checked' : ''} />
                    <span>${escapeHtml(base)}</span>
                  </label>
                `
                )
                .join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">1 fruta incluida</label>
            <div class="option-pills" data-pair-fruits="${idx}">
              ${includedFruits
                .map(
                  (fruit, fIdx) => `
                  <label class="option-pill">
                    <input type="radio" name="pairFruit_${idx}" value="${escapeHtml(fruit)}" ${fIdx === 0 ? 'checked' : ''} />
                    <span>${escapeHtml(fruit)}</span>
                  </label>
                `
                )
                .join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Ingredientes Extra <span class="label-hint">(+$10 MXN c/u)</span></label>
            <div class="extras-grid" data-pair-extras="${idx}">
              ${renderExtrasGridHtml(`pairExtra_${idx}`, `pairIceFlavor_${idx}`)}
            </div>
          </div>
        </div>
      `
      )
      .join('');
  }

  function syncPairBoxTitles() {
    const comboInput = dom.comboBaseOptions.querySelector('input[name="comboChoice"]:checked');
    const labels = getPairLabels(comboInput ? comboInput.value : '');
    [0, 1].forEach((idx) => {
      const titleEl = dom.pairCustomizeGroup.querySelector(`[data-pair-title="${idx}"]`);
      if (titleEl) titleEl.textContent = `Postre ${idx + 1}: ${labels[idx]}`;
    });
  }

  function openCustomizeModal(productId) {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    state.customizingProduct = product;
    state.customQty = 1;

    dom.customImg.src = product.image;
    dom.customImg.alt = product.name;
    dom.customCategory.textContent = product.category;
    dom.customTitle.textContent = product.name;
    dom.customDesc.textContent = product.description;
    dom.customBasePrice.textContent = formatMXN(product.price);
    dom.customNotes.value = '';
    dom.customQtyValue.textContent = '1';

    // Opciones de combo
    if (product.comboOptions && product.comboOptions.length) {
      dom.comboBaseGroup.hidden = false;
      dom.comboBaseLabel.textContent = product.isPairCombo
        ? 'Elige la combinación de tus 2 postres'
        : 'Elige tu postre del combo';
      dom.comboBaseOptions.innerHTML = product.comboOptions
        .map(
          (opt, idx) => `
          <label class="option-pill">
            <input type="radio" name="comboChoice" value="${escapeHtml(opt)}" ${idx === 0 ? 'checked' : ''} />
            <span>${escapeHtml(opt)}</span>
          </label>
        `
        )
        .join('');
    } else {
      dom.comboBaseGroup.hidden = true;
      dom.comboBaseOptions.innerHTML = '';
    }

    if (product.isPairCombo) {
      dom.sweetBaseGroup.hidden = true;
      dom.fruitGroup.hidden = true;
      dom.extrasGroup.hidden = true;
      dom.pairCustomizeGroup.hidden = false;
      renderPairCustomizeBoxes(product.comboOptions[0]);
      syncExtrasWithIncludedFruit();
      openModal(dom.customizeModal);
      return;
    }

    dom.pairCustomizeGroup.hidden = true;
    dom.pairCustomizeGroup.innerHTML = '';
    dom.extrasGroup.hidden = false;

    // Base dulce
    if (product.hasSweetBase) {
      dom.sweetBaseGroup.hidden = false;
      dom.sweetBaseOptions.innerHTML = sweetBases
        .map(
          (base, idx) => `
          <label class="option-pill">
            <input type="radio" name="sweetBase" value="${escapeHtml(base)}" ${idx === 0 ? 'checked' : ''} />
            <span>${escapeHtml(base)}</span>
          </label>
        `
        )
        .join('');
    } else {
      dom.sweetBaseGroup.hidden = true;
      dom.sweetBaseOptions.innerHTML = '';
    }

    // Fruta incluida
    if (product.hasFruit) {
      dom.fruitGroup.hidden = false;
      dom.fruitOptions.innerHTML = includedFruits
        .map(
          (fruit, idx) => `
          <label class="option-pill">
            <input type="radio" name="includedFruit" value="${escapeHtml(fruit)}" ${idx === 0 ? 'checked' : ''} />
            <span>${escapeHtml(fruit)}</span>
          </label>
        `
        )
        .join('');
    } else {
      dom.fruitGroup.hidden = true;
      dom.fruitOptions.innerHTML = '';
    }

    // Ingredientes extra (+$10 MXN c/u)
    dom.extrasOptions.innerHTML = renderExtrasGridHtml('extraIngredient', 'iceFlavor');

    syncExtrasWithIncludedFruit();
    openModal(dom.customizeModal);
  }

  function hideDuplicateFruitInExtras(extrasContainer, selectedFruit) {
    if (!extrasContainer) return;
    extrasContainer.querySelectorAll('.extra-check').forEach((label) => {
      const checkbox = label.querySelector('input[type="checkbox"]');
      const extraName = label.dataset.extraName;
      const isDuplicateFruit = Boolean(selectedFruit && extraName === selectedFruit);
      label.hidden = isDuplicateFruit;
      if (isDuplicateFruit && checkbox && checkbox.checked) {
        checkbox.checked = false;
      }
    });
  }

  function syncExtrasWithIncludedFruit() {
    if (state.customizingProduct && state.customizingProduct.isPairCombo) {
      [0, 1].forEach((idx) => {
        const fruitInp = dom.pairCustomizeGroup.querySelector(`input[name="pairFruit_${idx}"]:checked`);
        const extrasContainer = dom.pairCustomizeGroup.querySelector(`[data-pair-extras="${idx}"]`);
        hideDuplicateFruitInExtras(extrasContainer, fruitInp ? fruitInp.value : null);
      });
      updateCustomizeLivePrice();
      return;
    }

    const selectedFruitInput = dom.fruitOptions.querySelector('input[name="includedFruit"]:checked');
    hideDuplicateFruitInExtras(dom.extrasOptions, selectedFruitInput ? selectedFruitInput.value : null);
    updateCustomizeLivePrice();
  }

  function getSelectedExtras() {
    if (state.customizingProduct && state.customizingProduct.isPairCombo) {
      return [0, 1].flatMap((idx) =>
        collectExtrasFromGrid(dom.pairCustomizeGroup.querySelector(`[data-pair-extras="${idx}"]`))
      );
    }

    return collectExtrasFromGrid(dom.extrasOptions);
  }

  function updateCustomizeLivePrice() {
    if (!state.customizingProduct) return;
    syncIceCreamFlavorRows(dom.customizeModal);
    const extras = getSelectedExtras();
    const extrasSum = extras.reduce((sum, item) => sum + item.price, 0);
    const unitPrice = state.customizingProduct.price + extrasSum;
    const total = unitPrice * state.customQty;
    dom.customLivePrice.textContent = formatMXN(total);
  }

  function handleAddToCart(e) {
    e.preventDefault();
    const product = state.customizingProduct;
    if (!product) return;

    const comboChoiceInput = dom.comboBaseOptions.querySelector('input[name="comboChoice"]:checked');
    const comboChoice = comboChoiceInput ? comboChoiceInput.value : null;
    const note = dom.customNotes.value.trim();

    let sweetBase = null;
    let fruit = null;
    let pairDetails = null;
    let extras = [];

    if (product.isPairCombo) {
      const labels = getPairLabels(comboChoice);
      pairDetails = [0, 1].map((idx) => {
        const sInp = dom.pairCustomizeGroup.querySelector(`input[name="pairSweet_${idx}"]:checked`);
        const fInp = dom.pairCustomizeGroup.querySelector(`input[name="pairFruit_${idx}"]:checked`);
        const pExtras = collectExtrasFromGrid(
          dom.pairCustomizeGroup.querySelector(`[data-pair-extras="${idx}"]`)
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
      const sweetBaseInput = dom.sweetBaseOptions.querySelector('input[name="sweetBase"]:checked');
      const fruitInput = dom.fruitOptions.querySelector('input[name="includedFruit"]:checked');
      sweetBase = sweetBaseInput ? sweetBaseInput.value : null;
      fruit = fruitInput ? fruitInput.value : null;
      extras = collectExtrasFromGrid(dom.extrasOptions);
    }

    const extrasTotal = extras.reduce((sum, item) => sum + item.price, 0);
    const unitPrice = product.price + extrasTotal;

    const signature = JSON.stringify({
      id: product.id,
      comboChoice,
      sweetBase,
      fruit,
      pairDetails,
      extras: extras.map((x) => `${x.id}:${x.name}`).sort(),
      note
    });

    const existing = state.cart.find((item) => item.signature === signature);
    if (existing) {
      existing.quantity += state.customQty;
    } else {
      state.cart.push({
        uid: 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        signature,
        productId: product.id,
        name: product.name,
        category: product.category,
        comboChoice,
        sweetBase,
        fruit,
        pairDetails,
        extras,
        note,
        unitPrice,
        quantity: state.customQty
      });
    }

    dbService.saveCart(state.cart);
    renderCart();
    closeAllOverlays();
    showToast(`Se agregó ${product.name} al carrito 🐻`);
  }

  /* ------------------------------------------------------------------------
     Carrito lateral (Drawer)
     ------------------------------------------------------------------------ */
  function getCartStats() {
    const count = state.cart.reduce((sum, item) => sum + item.quantity, 0);
    const total = state.cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    return { count, total };
  }

  function buildItemDetailSummary(item) {
    if (item.pairDetails && item.pairDetails.length) {
      const subItems = item.pairDetails.map((d, idx) => {
        const extrasTxt = d.extras && d.extras.length ? ` + ${d.extras.map((e) => e.name).join(', ')}` : '';
        return `${idx + 1}) ${d.label} (${d.sweetBase}, ${d.fruit}${extrasTxt})`;
      });
      return [item.comboChoice, ...subItems].filter(Boolean).join(' • ');
    }

    const parts = [];
    if (item.comboChoice) parts.push(`Elección: ${item.comboChoice}`);
    if (item.sweetBase) parts.push(`Base: ${item.sweetBase}`);
    if (item.fruit) parts.push(`Fruta: ${item.fruit}`);
    if (item.extras && item.extras.length) {
      parts.push(`Extras: ${item.extras.map((e) => e.name).join(', ')}`);
    }
    return parts.join(' • ');
  }

  function renderCart() {
    const { count, total } = getCartStats();
    dom.cartCount.textContent = String(count);
    dom.cartDrawerSubtitle.textContent =
      count === 1 ? '1 producto seleccionado' : `${count} productos seleccionados`;
    dom.cartTotal.textContent = formatMXN(total);
    dom.btnProceedCheckout.disabled = state.cart.length === 0;

    if (state.cart.length === 0) {
      dom.cartItemsContainer.innerHTML = `
        <div class="cart-empty">
          <div class="cart-empty__emoji" aria-hidden="true">🍓</div>
          <h3>Tu carrito está vacío</h3>
          <p>Explora nuestras crepas, waffles, combos o el tradicional Chocomio frío.</p>
        </div>
      `;
      return;
    }

    dom.cartItemsContainer.innerHTML = state.cart
      .map((item) => {
        const meta = buildItemDetailSummary(item);
        const subtotal = item.unitPrice * item.quantity;
        return `
          <div class="cart-item">
            <div class="cart-item__top">
              <span class="cart-item__title">${escapeHtml(item.name)}</span>
              <span class="cart-item__price">${formatMXN(subtotal)}</span>
            </div>
            ${meta ? `<p class="cart-item__meta">${escapeHtml(meta)}</p>` : ''}
            ${item.note ? `<p class="cart-item__note">📝 "${escapeHtml(item.note)}"</p>` : ''}
            <div class="cart-item__actions">
              <div class="qty-control">
                <button type="button" class="qty-btn" data-cart-dec="${escapeHtml(item.uid)}" aria-label="Restar uno">−</button>
                <span>${item.quantity}</span>
                <button type="button" class="qty-btn" data-cart-inc="${escapeHtml(item.uid)}" aria-label="Sumar uno">+</button>
              </div>
              <button type="button" class="btn-remove-item" data-cart-remove="${escapeHtml(item.uid)}">Eliminar</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function updateCartItemQty(uid, delta) {
    const idx = state.cart.findIndex((i) => i.uid === uid);
    if (idx === -1) return;

    state.cart[idx].quantity += delta;
    if (state.cart[idx].quantity <= 0) {
      state.cart.splice(idx, 1);
    }
    dbService.saveCart(state.cart);
    renderCart();
  }

  function removeCartItem(uid) {
    state.cart = state.cart.filter((i) => i.uid !== uid);
    dbService.saveCart(state.cart);
    renderCart();
  }

  /* ------------------------------------------------------------------------
     Modal de Cuenta / Sesión
     ------------------------------------------------------------------------ */
  function updateAccountUI() {
    if (state.session) {
      const firstName = state.session.name.split(' ')[0];
      dom.accountLabel.textContent = firstName;
      dom.btnAccountMobile.textContent = `Cuenta (${firstName})`;
    } else {
      dom.accountLabel.textContent = 'Iniciar sesión';
      dom.btnAccountMobile.textContent = 'Iniciar sesión';
    }
  }

  function renderAuthModalState() {
    dom.loginError.textContent = '';
    dom.registerError.textContent = '';
    dom.verifyError.textContent = '';
    dom.authCheckoutNotice.hidden = !state.redirectToCheckoutAfterAuth;

    if (state.session) {
      dom.authGuestView.hidden = true;
      dom.authUserView.hidden = false;
      dom.profileAvatar.textContent = state.session.name.charAt(0).toUpperCase();
      dom.profileName.textContent = state.session.name;
      dom.profileEmail.textContent = state.session.email;

      const userOrders = dbService
        .getOrders()
        .filter((o) => o.customerEmail === state.session.email)
        .slice(-5)
        .reverse();

      if (userOrders.length === 0) {
        dom.userRecentOrders.innerHTML = '<p class="cart-item__meta">Aún no realizas pedidos con esta cuenta.</p>';
      } else {
        dom.userRecentOrders.innerHTML = userOrders
          .map(
            (o) => `
            <div class="recent-order-pill">
              <span>${escapeHtml(o.folio)} • ${escapeHtml(o.date)}</span>
              <span>${formatMXN(o.total)}</span>
            </div>
          `
          )
          .join('');
      }
    } else {
      dom.authGuestView.hidden = false;
      dom.authUserView.hidden = true;
      if (!state.pendingRegistration) {
        switchAuthTab('login');
      }
    }
  }

  function switchAuthTab(mode) {
    const isLogin = mode === 'login';
    const isVerify = mode === 'verify';
    dom.tabLogin.classList.toggle('is-active', isLogin);
    dom.tabRegister.classList.toggle('is-active', !isLogin);
    dom.tabLogin.setAttribute('aria-selected', String(isLogin));
    dom.tabRegister.setAttribute('aria-selected', String(!isLogin));

    dom.loginForm.hidden = !isLogin;
    dom.registerForm.hidden = isLogin || isVerify;
    dom.verifyEmailForm.hidden = !isVerify;

    dom.loginError.textContent = '';
    dom.registerError.textContent = '';
    dom.verifyError.textContent = '';
  }

  async function dispatchVerificationCode(pending) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    pending.code = code;

    dom.verifyTargetEmail.textContent = pending.email;
    dom.verifyCodeInput.value = '';
    dom.verifyError.textContent = '';

    const hasEmailJS =
      emailVerification &&
      emailVerification.emailjsPublicKey &&
      emailVerification.emailjsServiceId &&
      emailVerification.emailjsTemplateId;

    if (hasEmailJS) {
      dom.btnSendCode.disabled = true;
      dom.btnResendCode.disabled = true;
      try {
        const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            service_id: emailVerification.emailjsServiceId,
            template_id: emailVerification.emailjsTemplateId,
            user_id: emailVerification.emailjsPublicKey,
            template_params: {
              to_email: pending.email,
              to_name: pending.name,
              verification_code: code
            }
          })
        });
        if (!res.ok) {
          throw new Error('No se pudo enviar el correo de verificación.');
        }
        dom.verifyDeliveryNotice.textContent =
          'Enviamos un código de 6 dígitos a tu correo. Revísalo (también en spam) e ingrésalo aquí.';
        switchAuthTab('verify');
        showToast('Código enviado a tu correo');
      } finally {
        dom.btnSendCode.disabled = false;
        dom.btnResendCode.disabled = false;
      }
      return;
    }

    dom.verifyDeliveryNotice.innerHTML =
      `Modo demostración (sin servidor de correo conectado): tu código de verificación es <strong>${code}</strong>. Para enviarlo por correo real desde GitHub Pages configura EmailJS en <code>data.js</code>.`;
    switchAuthTab('verify');
    showToast('Código de verificación generado');
  }

  /* ------------------------------------------------------------------------
     Modal de Pago en Línea y Ticket Digital
     ------------------------------------------------------------------------ */
  function openCheckoutModal() {
    if (state.cart.length === 0) return;

    if (!state.session) {
      state.redirectToCheckoutAfterAuth = true;
      state.pendingRegistration = null;
      renderAuthModalState();
      openModal(dom.authModal, { preserveAuthRedirect: true });
      showToast('Inicia sesión o crea una cuenta para continuar con tu pago 🐻');
      return;
    }

    const { total } = getCartStats();
    dom.checkoutError.textContent = '';
    dom.checkoutTotal.textContent = formatMXN(total);

    if (state.session) {
      dom.checkoutCustomerName.value = state.session.name;
    }

    dom.checkoutItemsList.innerHTML = state.cart
      .map((item) => {
        const meta = buildItemDetailSummary(item);
        return `
          <div class="checkout-summary__item">
            <div>
              <strong>${item.quantity}x ${escapeHtml(item.name)}</strong>
              ${meta ? `<small>${escapeHtml(meta)}</small>` : ''}
              ${item.note ? `<small>Nota: "${escapeHtml(item.note)}"</small>` : ''}
            </div>
            <strong>${formatMXN(item.unitPrice * item.quantity)}</strong>
          </div>
        `;
      })
      .join('');

    openModal(dom.checkoutModal);
  }

  function validateCardFields() {
    const digits = dom.cardNumber.value.replace(/\D/g, '');
    if (digits.length !== 16) {
      return 'Ingresa los 16 dígitos válidos de tu tarjeta.';
    }

    const expiryMatch = dom.cardExpiry.value.trim().match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
    if (!expiryMatch) {
      return 'Ingresa la fecha de vencimiento en formato MM/AA.';
    }

    const expMonth = Number(expiryMatch[1]);
    const expYear = 2000 + Number(expiryMatch[2]);
    const now = new Date();
    if (expYear < now.getFullYear() || (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)) {
      return 'La tarjeta ingresada está vencida.';
    }

    const cvv = dom.cardCvv.value.replace(/\D/g, '');
    if (cvv.length < 3 || cvv.length > 4) {
      return 'Ingresa un código CVV válido de 3 o 4 dígitos.';
    }

    return null;
  }

  function handleCheckoutSubmit(e) {
    e.preventDefault();
    dom.checkoutError.textContent = '';

    const customerName = dom.checkoutCustomerName.value.trim();
    if (!customerName) {
      dom.checkoutError.textContent = 'Por favor escribe el nombre para identificar tu orden.';
      dom.checkoutCustomerName.focus();
      return;
    }

    const paymentMethod = 'Tarjeta de Débito/Crédito';
    const cardErr = validateCardFields();
    if (cardErr) {
      dom.checkoutError.textContent = cardErr;
      return;
    }

    const { total } = getCartStats();
    const orderItems = state.cart.map((item) => ({
      productId: item.productId,
      name: item.name,
      category: item.category,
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

    const createdOrder = dbService.createOrder({
      customerName,
      customerEmail: state.session ? state.session.email : null,
      paymentMethod,
      items: orderItems,
      total
    });

    // Vaciar carrito y limpiar campos sensibles de tarjeta
    state.cart = [];
    dbService.saveCart(state.cart);
    dom.cardNumber.value = '';
    dom.cardExpiry.value = '';
    dom.cardCvv.value = '';
    renderCart();

    showDigitalReceipt(createdOrder);
    showToast(`Pago aprobado • Pedido ${createdOrder.folio} registrado`);
  }

  function showDigitalReceipt(order) {
    dom.receiptFolio.textContent = order.folio;
    dom.receiptTotal.textContent = formatMXN(order.total);

    dom.receiptMeta.innerHTML = `
      <div class="receipt-meta__row"><span>Cliente:</span><strong>${escapeHtml(order.customer)}</strong></div>
      <div class="receipt-meta__row"><span>Fecha:</span><strong>${escapeHtml(order.date)}</strong></div>
      <div class="receipt-meta__row"><span>Hora:</span><strong>${escapeHtml(order.time)}</strong></div>
      <div class="receipt-meta__row"><span>Método de pago:</span><strong>${escapeHtml(order.paymentMethod)}</strong></div>
      <div class="receipt-meta__row"><span>Origen:</span><strong>${escapeHtml(order.origin.toUpperCase())}</strong></div>
    `;

    dom.receiptItems.innerHTML = order.items
      .map((item) => {
        const meta = buildItemDetailSummary(item);
        return `
          <div class="receipt-item">
            <div class="receipt-item__head">
              <span>${item.quantity}x ${escapeHtml(item.name)}</span>
              <span>${formatMXN(item.subtotal)}</span>
            </div>
            ${meta ? `<p class="receipt-item__sub">${escapeHtml(meta)}</p>` : ''}
            ${item.note ? `<p class="receipt-item__sub">Nota: "${escapeHtml(item.note)}"</p>` : ''}
          </div>
        `;
      })
      .join('');

    openModal(dom.receiptModal);
  }

  /* ------------------------------------------------------------------------
     Eventos y Listeners
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // Filtros de menú
    dom.filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.category === 'Combos Kuma') {
          const combosSection = document.getElementById('combos');
          if (combosSection) {
            combosSection.scrollIntoView({ behavior: 'smooth' });
          }
          return;
        }
        state.activeCategory = btn.dataset.category;
        dom.filterButtons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        renderMenu();
      });
    });

    // Abrir modal personalización desde tarjetas del menú o sección combos
    document.addEventListener('click', (e) => {
      const openBtn = e.target.closest('[data-open-custom], .btn-order-combo');
      if (openBtn) {
        const productId = openBtn.dataset.openCustom || openBtn.dataset.productId;
        openCustomizeModal(productId);
      }
    });

    // Menú móvil
    dom.btnMobileMenu.addEventListener('click', () => {
      const open = dom.mobileNav.classList.toggle('is-open');
      dom.btnMobileMenu.setAttribute('aria-expanded', String(open));
      dom.mobileNav.setAttribute('aria-hidden', String(!open));
    });

    dom.mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        dom.mobileNav.classList.remove('is-open');
        dom.btnMobileMenu.setAttribute('aria-expanded', 'false');
      });
    });

    // Personalización
    dom.comboBaseOptions.addEventListener('change', () => {
      if (state.customizingProduct && state.customizingProduct.isPairCombo) {
        syncPairBoxTitles();
      }
    });
    dom.fruitOptions.addEventListener('change', syncExtrasWithIncludedFruit);
    dom.extrasOptions.addEventListener('change', updateCustomizeLivePrice);
    dom.pairCustomizeGroup.addEventListener('change', syncExtrasWithIncludedFruit);
    dom.customQtyMinus.addEventListener('click', () => {
      if (state.customQty > 1) {
        state.customQty -= 1;
        dom.customQtyValue.textContent = String(state.customQty);
        updateCustomizeLivePrice();
      }
    });
    dom.customQtyPlus.addEventListener('click', () => {
      state.customQty += 1;
      dom.customQtyValue.textContent = String(state.customQty);
      updateCustomizeLivePrice();
    });
    dom.customizeForm.addEventListener('submit', handleAddToCart);
    dom.btnCloseCustomize.addEventListener('click', closeAllOverlays);

    // Carrito
    dom.btnOpenCart.addEventListener('click', openCartDrawer);
    dom.btnCloseCart.addEventListener('click', closeAllOverlays);
    dom.cartItemsContainer.addEventListener('click', (e) => {
      const incBtn = e.target.closest('[data-cart-inc]');
      const decBtn = e.target.closest('[data-cart-dec]');
      const remBtn = e.target.closest('[data-cart-remove]');
      if (incBtn) updateCartItemQty(incBtn.dataset.cartInc, 1);
      if (decBtn) updateCartItemQty(decBtn.dataset.cartDec, -1);
      if (remBtn) removeCartItem(remBtn.dataset.cartRemove);
    });
    dom.btnProceedCheckout.addEventListener('click', openCheckoutModal);

    // Cuenta / Auth
    const handleOpenAuth = () => {
      dom.mobileNav.classList.remove('is-open');
      state.redirectToCheckoutAfterAuth = false;
      state.pendingRegistration = null;
      renderAuthModalState();
      openModal(dom.authModal);
    };
    dom.btnAccount.addEventListener('click', handleOpenAuth);
    dom.btnAccountMobile.addEventListener('click', handleOpenAuth);
    dom.btnCloseAuth.addEventListener('click', closeAllOverlays);
    dom.tabLogin.addEventListener('click', () => {
      state.pendingRegistration = null;
      switchAuthTab('login');
    });
    dom.tabRegister.addEventListener('click', () => {
      state.pendingRegistration = null;
      switchAuthTab('register');
    });

    function completeAuthFlow(toastMessage) {
      const shouldGoToCheckout = state.redirectToCheckoutAfterAuth && state.cart.length > 0;
      state.pendingRegistration = null;
      state.redirectToCheckoutAfterAuth = false;
      updateAccountUI();
      showToast(toastMessage);

      if (shouldGoToCheckout) {
        openCheckoutModal();
      } else {
        closeAllOverlays();
      }
    }

    dom.loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      dom.loginError.textContent = '';
      try {
        state.session = dbService.loginUser({
          email: document.getElementById('login-email').value,
          password: document.getElementById('login-password').value
        });
        completeAuthFlow(`¡Bienvenid@, ${state.session.name.split(' ')[0]}!`);
      } catch (err) {
        dom.loginError.textContent = err.message;
      }
    });

    dom.registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      dom.registerError.textContent = '';

      const name = document.getElementById('reg-name').value.trim();
      const email = document.getElementById('reg-email').value.trim().toLowerCase();
      const password = document.getElementById('reg-password').value;

      if (name.length < 2) {
        dom.registerError.textContent = 'Ingresa tu nombre completo.';
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        dom.registerError.textContent = 'Ingresa un correo electrónico válido.';
        return;
      }
      if (dbService.emailExists(email)) {
        dom.registerError.textContent = 'Ya existe una cuenta registrada con ese correo.';
        return;
      }

      state.pendingRegistration = { name, email, password, code: '' };
      try {
        await dispatchVerificationCode(state.pendingRegistration);
      } catch (err) {
        state.pendingRegistration = null;
        dom.registerError.textContent = err.message || 'No se pudo enviar el código de verificación.';
      }
    });

    dom.verifyCodeInput.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6);
    });

    dom.verifyEmailForm.addEventListener('submit', (e) => {
      e.preventDefault();
      dom.verifyError.textContent = '';

      if (!state.pendingRegistration) {
        switchAuthTab('register');
        return;
      }

      const typedCode = dom.verifyCodeInput.value.trim();
      if (typedCode !== state.pendingRegistration.code) {
        dom.verifyError.textContent = 'Código incorrecto. Revisa los 6 dígitos e inténtalo de nuevo.';
        return;
      }

      try {
        state.session = dbService.registerUser(state.pendingRegistration);
        completeAuthFlow(`Cuenta verificada y creada para ${state.session.name.split(' ')[0]} 🌿`);
      } catch (err) {
        dom.verifyError.textContent = err.message;
      }
    });

    dom.btnResendCode.addEventListener('click', async () => {
      if (!state.pendingRegistration) return;
      dom.verifyError.textContent = '';
      try {
        await dispatchVerificationCode(state.pendingRegistration);
      } catch (err) {
        dom.verifyError.textContent = err.message || 'No se pudo reenviar el código.';
      }
    });

    dom.btnBackRegister.addEventListener('click', () => {
      state.pendingRegistration = null;
      switchAuthTab('register');
    });

    dom.btnLogout.addEventListener('click', () => {
      dbService.logout();
      state.session = null;
      updateAccountUI();
      closeAllOverlays();
      showToast('Sesión cerrada correctamente');
    });

    // Checkout y pago
    dom.btnCloseCheckout.addEventListener('click', closeAllOverlays);

    // Formato automático de tarjeta (grupos de 4 dígitos) y fecha MM/AA
    dom.cardNumber.addEventListener('input', (e) => {
      const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
      e.target.value = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
    });
    dom.cardExpiry.addEventListener('input', (e) => {
      const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
      e.target.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    });
    dom.cardCvv.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4);
    });

    dom.checkoutForm.addEventListener('submit', handleCheckoutSubmit);

    // Ticket digital
    dom.btnCloseReceipt.addEventListener('click', closeAllOverlays);
    dom.btnDoneReceipt.addEventListener('click', closeAllOverlays);
    dom.btnPrintReceipt.addEventListener('click', () => window.print());

    // Overlay y Escape
    dom.overlay.addEventListener('click', closeAllOverlays);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAllOverlays();
    });
  }

  /* ------------------------------------------------------------------------
     Inicialización
     ------------------------------------------------------------------------ */
  function init() {
    renderMenu();
    renderCart();
    updateAccountUI();
    bindEvents();
  }

  init();
})();

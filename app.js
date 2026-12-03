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

  const cloud = window.kumaCloud;

  /**
   * Capa de abstracción local del carrito + puente hacia Supabase / localStorage (kumaCloud)
   */
  const dbService = {
    CART_KEY: 'kuma_cart',

    getCart() {
      try {
        const raw = localStorage.getItem(this.CART_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    },

    saveCart(cart) {
      localStorage.setItem(this.CART_KEY, JSON.stringify(cart));
    },

    getSession() {
      return cloud.getSession();
    },

    logout() {
      cloud.clearSession();
    }
  };

  const REWARD_PRODUCT = {
    id: 'premio-kuma-5',
    name: '🎁 Premio 5/5',
    category: 'Premio Boleto Kuma',
    price: 0,
    image: 'assets/crepa helado.jpg',
    description:
      'Crepa Sencilla o Waffle Sencillo gratis ($0 MXN base). Cada ingrediente extra suma +$10 MXN.',
    hasSweetBase: true,
    hasFruit: true,
    isPairCombo: false,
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
    btnGarritas: document.getElementById('btn-garritas'),
    navGarritasLabel: document.getElementById('nav-garritas-label'),
    btnGarritasMobile: document.getElementById('btn-garritas-mobile'),
    btnAccount: document.getElementById('btn-account'),
    btnAccountMobile: document.getElementById('btn-account-mobile'),
    accountLabel: document.getElementById('account-label'),

    // Franja invitados y barra de progreso en carrito
    guestLoyaltyBanner: document.getElementById('guest-loyalty-banner'),
    btnBannerRegister: document.getElementById('btn-banner-register'),
    cartLoyaltyText: document.getElementById('cart-loyalty-text'),

    // Carrito
    btnOpenCart: document.getElementById('btn-open-cart'),
    btnCloseCart: document.getElementById('btn-close-cart'),
    cartDrawer: document.getElementById('cart-drawer'),
    cartCount: document.getElementById('cart-count'),
    cartDrawerSubtitle: document.getElementById('cart-drawer-subtitle'),
    cartItemsContainer: document.getElementById('cart-items-container'),
    cartTotal: document.getElementById('cart-total'),
    btnProceedCheckout: document.getElementById('btn-proceed-checkout'),

    // Modal Boleto Kuma
    boletoModal: document.getElementById('boleto-modal'),
    btnCloseBoleto: document.getElementById('btn-close-boleto'),
    boletoUserName: document.getElementById('boleto-user-name'),
    boletoProgressPill: document.getElementById('boleto-progress-pill'),
    boletoRedeemedBadge: document.getElementById('boleto-redeemed-badge'),
    boletoPawsGrid: document.getElementById('boleto-paws-grid'),
    boletoStatusText: document.getElementById('boleto-status-text'),
    btnRedeemReward: document.getElementById('btn-redeem-reward'),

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
    customQtyControl: document.querySelector('#customize-form .qty-control'),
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
    checkoutMethodLabel: document.getElementById('checkout-method-label'),
    panelCard: document.getElementById('panel-card'),
    panelFreeReward: document.getElementById('panel-free-reward'),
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

    [dom.customizeModal, dom.authModal, dom.boletoModal, dom.checkoutModal, dom.receiptModal].forEach((modal) => {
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

  function openCustomizeModal(productOrId) {
    const product =
      typeof productOrId === 'string'
        ? products.find((p) => p.id === productOrId)
        : productOrId;
    if (!product) return;

    state.customizingProduct = product;
    state.customQty = 1;

    dom.customImg.src = product.image;
    dom.customImg.alt = product.name;
    dom.customCategory.textContent = product.category;
    dom.customTitle.textContent = product.name;
    dom.customDesc.textContent = product.description;
    dom.customBasePrice.textContent = product.isReward ? '$0 MXN (Premio 5/5)' : formatMXN(product.price);
    dom.customNotes.value = '';
    dom.customQtyValue.textContent = '1';
    if (dom.customQtyControl) {
      dom.customQtyControl.hidden = Boolean(product.isReward);
    }

    // Opciones de combo o premio
    if (product.comboOptions && product.comboOptions.length) {
      dom.comboBaseGroup.hidden = false;
      if (product.isReward) {
        dom.comboBaseLabel.textContent = 'Elige tu premio gratis';
      } else {
        dom.comboBaseLabel.textContent = product.isPairCombo
          ? 'Elige la combinación de tus 2 postres'
          : 'Elige tu postre del combo';
      }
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

    const itemName = product.isReward
      ? `🎁 Premio 5/5: ${comboChoice} ($0 base${extras.length ? ' + extras' : ''})`
      : product.name;

    if (product.isReward && state.cart.some((item) => item.isReward)) {
      showToast('Ya tienes tu Premio 5/5 agregado en el carrito');
      closeAllOverlays();
      return;
    }

    const signature = JSON.stringify({
      id: product.id,
      comboChoice,
      sweetBase,
      fruit,
      pairDetails,
      extras: extras.map((x) => `${x.id}:${x.name}`).sort(),
      note,
      isReward: Boolean(product.isReward)
    });

    const existing = state.cart.find((item) => item.signature === signature);
    if (existing && !product.isReward) {
      existing.quantity += state.customQty;
    } else {
      state.cart.push({
        uid: 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        signature,
        productId: product.id,
        name: itemName,
        category: product.category,
        comboChoice,
        sweetBase,
        fruit,
        pairDetails,
        extras,
        note,
        isReward: Boolean(product.isReward),
        unitPrice,
        quantity: product.isReward ? 1 : state.customQty
      });
    }

    dbService.saveCart(state.cart);
    renderCart();
    closeAllOverlays();
    showToast(
      product.isReward
        ? '🎁 Premio 5/5 agregado al carrito'
        : `Se agregó ${product.name} al carrito 🐻`
    );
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

  function renderCartLoyaltyBanner() {
    if (!dom.cartLoyaltyText) return;

    if (!state.session) {
      dom.cartLoyaltyText.innerHTML =
        '🐾 Inicia sesión o crea tu cuenta: recibe <strong>2 garritas de oso gratis</strong> al registrarte y cada <strong>5 garritas</strong> llévate Crepa o Waffle gratis';
      return;
    }

    const g = getUserGarritas(state.session);
    const hasRewardInCart = state.cart.some((i) => i.isReward);

    if (hasRewardInCart) {
      dom.cartLoyaltyText.innerHTML =
        '🎁 Estás canjeando tu <strong>Premio 5/5 ($0 base)</strong>. Al confirmar, tu boleto se reiniciará en <strong>0/5 garritas</strong>.';
      return;
    }

    if (g >= 5) {
      dom.cartLoyaltyText.innerHTML =
        '🎉 ¡Tienes <strong>5/5 garritas</strong>! Puedes canjear tu Crepa o Waffle Sencillo gratis desde tu Boleto Kuma';
      return;
    }

    const nextG = Math.min(5, g + 1);
    const faltan = 5 - nextG;
    if (faltan === 0) {
      dom.cartLoyaltyText.innerHTML =
        '🐾 Con esta compra avanzarás a la <strong>Garrita 5 de 5</strong> (¡desbloquearás tu Crepa o Waffle gratis!)';
    } else {
      dom.cartLoyaltyText.innerHTML =
        `🐾 Con esta compra avanzarás a la <strong>Garrita ${nextG} de 5</strong> (te ${faltan === 1 ? 'falta 1' : 'faltan ' + faltan} para tu Crepa o Waffle gratis)`;
    }
  }

  function renderCart() {
    const { count, total } = getCartStats();
    dom.cartCount.textContent = String(count);
    dom.cartDrawerSubtitle.textContent =
      count === 1 ? '1 producto seleccionado' : `${count} productos seleccionados`;
    dom.cartTotal.textContent = formatMXN(total);
    dom.btnProceedCheckout.disabled = state.cart.length === 0;
    renderCartLoyaltyBanner();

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
                <button type="button" class="qty-btn" data-cart-inc="${escapeHtml(item.uid)}" aria-label="Sumar uno" ${item.isReward ? 'disabled' : ''}>+</button>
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
    if (state.cart[idx].isReward && delta > 0) return;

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
     Modal de Cuenta / Sesión y Boleto Digital de Garritas
     ------------------------------------------------------------------------ */
  const CLAW_SVG = `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <polygon points="6.5,5.9 7.2,3.4 7.9,5.9"/>
      <polygon points="11.3,4.2 12,1.7 12.7,4.2"/>
      <polygon points="16.1,5.9 16.8,3.4 17.5,5.9"/>
      <polygon points="3.5,10 3.7,7.5 4.9,9.6"/>
      <circle cx="7.2" cy="8.8" r="1.9"/>
      <circle cx="12" cy="7.1" r="2"/>
      <circle cx="16.8" cy="8.8" r="1.9"/>
      <circle cx="4.5" cy="12.6" r="1.55"/>
      <path d="M12 11.4c-3.1 0-5.6 2.2-5.6 4.9 0 1.8 1.4 3 3.2 3 1 0 1.7-.3 2.4-.3s1.4.3 2.4.3c1.8 0 3.2-1.2 3.2-3 0-2.7-2.5-4.9-5.6-4.9z"/>
    </svg>
  `;

  function updateAccountUI() {
    if (state.session) {
      const firstName = state.session.name.split(' ')[0];
      const g = getUserGarritas(state.session);
      dom.accountLabel.textContent = firstName;
      dom.btnAccountMobile.textContent = `Cuenta (${firstName})`;

      if (dom.btnGarritas) {
        dom.btnGarritas.hidden = false;
        dom.navGarritasLabel.textContent = `${g}/5 Garritas`;
      }
      if (dom.btnGarritasMobile) {
        dom.btnGarritasMobile.hidden = false;
        dom.btnGarritasMobile.textContent = `🐾 Mi Boleto Kuma (${g}/5 Garritas)`;
      }
      if (dom.guestLoyaltyBanner) {
        dom.guestLoyaltyBanner.hidden = true;
      }
    } else {
      dom.accountLabel.textContent = 'Iniciar sesión';
      dom.btnAccountMobile.textContent = 'Iniciar sesión';

      if (dom.btnGarritas) dom.btnGarritas.hidden = true;
      if (dom.btnGarritasMobile) dom.btnGarritasMobile.hidden = true;
      if (dom.guestLoyaltyBanner) dom.guestLoyaltyBanner.hidden = false;
    }
    renderCartLoyaltyBanner();
  }

  function renderBoletoModal() {
    if (!state.session) return;
    const g = getUserGarritas(state.session);
    const redeemed = state.session.recompensas_canjeadas || 0;
    const rewardInCart = state.cart.some((i) => i.isReward);

    dom.boletoUserName.textContent = state.session.name;
    dom.boletoProgressPill.textContent = `${g}/5 garritas`;
    dom.boletoRedeemedBadge.textContent = `Premios canjeados: ${redeemed}`;

    dom.boletoPawsGrid.innerHTML = Array.from({ length: 5 }, (_, idx) => {
      const num = idx + 1;
      const isFilled = idx < g;
      const isGift = redeemed === 0 && idx < 2;
      return `
        <div class="paw-slot ${isFilled ? 'is-filled' : ''}">
          ${isGift ? '<span class="paw-slot__gift">Regalo</span>' : ''}
          ${CLAW_SVG}
          <span class="paw-slot__num">${num}/5</span>
        </div>
      `;
    }).join('');

    if (g >= 5) {
      dom.boletoStatusText.textContent =
        '🎉 ¡Felicidades, completaste 5/5 garritas! Canjea tu Crepa Sencilla o Waffle Sencillo gratis ($0 base, ingredientes extra +$10 c/u).';
    } else if (redeemed === 0 && g === 2) {
      dom.boletoStatusText.textContent =
        '¡Ya tienes 2 garritas de oso gratis por crear tu cuenta! Te faltan 3 compras para tu Crepa o Waffle Sencillo gratis (ingredientes extra +$10 c/u).';
    } else if (g === 0) {
      dom.boletoStatusText.textContent =
        'Tu boleto está en 0/5 garritas. Junta 5 compras para llevarte otra Crepa o Waffle Sencillo gratis (ingredientes extra +$10 c/u).';
    } else {
      const missing = 5 - g;
      dom.boletoStatusText.textContent =
        `¡Llevas ${g} de 5 garritas! Te ${missing === 1 ? 'falta 1 compra' : 'faltan ' + missing + ' compras'} para tu Crepa o Waffle Sencillo gratis (ingredientes extra +$10 c/u).`;
    }

    const canRedeem = g >= 5 && !rewardInCart;
    dom.btnRedeemReward.disabled = !canRedeem;
    dom.btnRedeemReward.classList.toggle('btn-redeem-ready', canRedeem);
    if (rewardInCart) {
      dom.btnRedeemReward.textContent = 'Premio ya agregado a tu carrito';
    } else if (g >= 5) {
      dom.btnRedeemReward.textContent = 'Canjear Crepa o Waffle Gratis';
    } else {
      dom.btnRedeemReward.textContent = `Canjear Crepa o Waffle Gratis (${g}/5)`;
    }
  }

  async function openBoletoModal() {
    if (!state.session) return;
    const freshUser = await cloud.dbGetUserByEmail(state.session.email);
    if (freshUser) {
      state.session = cloud.saveSession(freshUser);
      updateAccountUI();
    }
    renderBoletoModal();
    openModal(dom.boletoModal);
  }

  async function renderAuthModalState() {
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
      dom.userRecentOrders.innerHTML = '<p class="cart-item__meta">Cargando pedidos...</p>';

      const allOrders = await cloud.dbGetOrders();
      const userOrders = allOrders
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
              <span>${escapeHtml(o.folio)} • ${escapeHtml(o.date)} • ${escapeHtml(o.garrita_numero || '')}</span>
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
    dom.verifyTargetEmail.textContent = pending.email;
    dom.verifyCodeInput.value = '';
    dom.verifyError.textContent = '';
    dom.btnSendCode.disabled = true;
    dom.btnResendCode.disabled = true;

    try {
      const otpResult = await cloud.dbSendSignupOtp({
        name: pending.name,
        email: pending.email,
        password: pending.password
      });

      if (otpResult.mode === 'supabase') {
        pending.mode = 'supabase';
        dom.verifyDeliveryNotice.textContent =
          'Enviamos un código de verificación a tu correo mediante Supabase. Revísalo (también en spam) e ingrésalo aquí.';
        switchAuthTab('verify');
        showToast('Código enviado a tu correo');
        return;
      }

      const code = String(Math.floor(100000 + Math.random() * 900000));
      pending.mode = 'local';
      pending.code = code;

      const hasEmailJS =
        emailVerification &&
        emailVerification.emailjsPublicKey &&
        emailVerification.emailjsServiceId &&
        emailVerification.emailjsTemplateId;

      if (hasEmailJS) {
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
        return;
      }

      dom.verifyDeliveryNotice.innerHTML =
        `Modo demostración (Supabase aún con llaves de ejemplo): tu código de verificación es <strong>${code}</strong>. Al pegar tus credenciales en <code>supabase-config.js</code> el código se enviará a tu correo real.`;
      switchAuthTab('verify');
      showToast('Código de verificación generado');
    } finally {
      dom.btnSendCode.disabled = false;
      dom.btnResendCode.disabled = false;
    }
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
    const isFreeRewardOrder = total === 0 && state.cart.some((i) => i.isReward);

    dom.checkoutError.textContent = '';
    dom.checkoutTotal.textContent = formatMXN(total);

    if (dom.panelCard && dom.panelFreeReward && dom.checkoutMethodLabel) {
      dom.panelCard.hidden = isFreeRewardOrder;
      dom.panelFreeReward.hidden = !isFreeRewardOrder;
      dom.checkoutMethodLabel.textContent = isFreeRewardOrder
        ? '🎁 Canje Gratuito (Boleto 5/5 Garritas)'
        : '💳 Tarjeta de Débito / Crédito';
    }

    const checkoutTitleEl = document.getElementById('checkout-title');
    const confirmOrderBtn = document.getElementById('btn-confirm-order');
    if (checkoutTitleEl) {
      checkoutTitleEl.textContent = isFreeRewardOrder ? 'Canje de Premio 5/5' : 'Pago con Tarjeta';
    }
    if (confirmOrderBtn) {
      confirmOrderBtn.textContent = isFreeRewardOrder
        ? 'Confirmar Canje ($0 MXN)'
        : 'Confirmar y Pagar Pedido';
    }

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

  function getLocalDateAndTime() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    return { date, time };
  }

  async function handleCheckoutSubmit(e) {
    e.preventDefault();
    dom.checkoutError.textContent = '';

    const customerName = dom.checkoutCustomerName.value.trim();
    if (!customerName) {
      dom.checkoutError.textContent = 'Por favor escribe el nombre para identificar tu orden.';
      dom.checkoutCustomerName.focus();
      return;
    }

    const { total } = getCartStats();
    const hasReward = state.cart.some((i) => i.isReward);
    const isFreeRewardOrder = total === 0 && hasReward;
    const paymentMethod = isFreeRewardOrder
      ? 'Canje Gratis (5/5 Garritas)'
      : 'Tarjeta de Débito/Crédito';

    if (!isFreeRewardOrder) {
      const cardErr = validateCardFields();
      if (cardErr) {
        dom.checkoutError.textContent = cardErr;
        return;
      }
    }

    const confirmBtn = document.getElementById('btn-confirm-order');
    if (confirmBtn) confirmBtn.disabled = true;

    try {
      const freshUser = state.session ? await cloud.dbGetUserByEmail(state.session.email) : null;
      const currentUser = freshUser || state.session;
      const currentG = currentUser ? getUserGarritas(currentUser) : 0;
      const currentRedeemed = currentUser ? currentUser.recompensas_canjeadas || 0 : 0;

      let nextGarritas = currentG;
      let nextRedeemed = currentRedeemed;
      let garritaNumero = 'Sin cuenta (Invitado)';

      if (currentUser) {
        if (hasReward) {
          nextGarritas = 0;
          nextRedeemed = currentRedeemed + 1;
          garritaNumero = 'Premio 5/5';
        } else if (currentG < 5) {
          nextGarritas = currentG + 1;
          garritaNumero =
            nextGarritas === 5
              ? 'Garrita 5/5 (¡Premio desbloqueado!)'
              : `Garrita ${nextGarritas}/5`;
        } else {
          nextGarritas = 5;
          garritaNumero = 'Garrita 5/5 (¡Premio desbloqueado!)';
        }
      }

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
        isReward: Boolean(item.isReward),
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        subtotal: item.unitPrice * item.quantity
      }));

      const { date, time } = getLocalDateAndTime();
      const createdOrder = await cloud.dbCreateOrder({
        customerName,
        customerEmail: currentUser ? currentUser.email : null,
        date,
        time,
        paymentMethod,
        items: orderItems,
        total,
        origin: 'web',
        status: 'Recibido',
        garrita_numero: garritaNumero
      });

      if (currentUser) {
        const updated = await cloud.dbUpdateUserGarritas(currentUser.email, {
          garritas: nextGarritas,
          recompensas_canjeadas: nextRedeemed
        });
        if (updated) {
          state.session = updated;
          updateAccountUI();
        }
      }

      state.cart = [];
      dbService.saveCart(state.cart);
      dom.cardNumber.value = '';
      dom.cardExpiry.value = '';
      dom.cardCvv.value = '';
      renderCart();

      showDigitalReceipt(createdOrder);
      showToast(
        hasReward
          ? `🎁 Canje ${createdOrder.folio} confirmado • Nuevo boleto en 0/5 garritas`
          : `Pago aprobado • Pedido ${createdOrder.folio} (${garritaNumero})`
      );
    } catch (err) {
      dom.checkoutError.textContent = err.message || 'Ocurrió un error al registrar tu pedido.';
    } finally {
      if (confirmBtn) confirmBtn.disabled = false;
    }
  }

  function showDigitalReceipt(order) {
    dom.receiptFolio.textContent = order.folio;
    dom.receiptTotal.textContent = formatMXN(order.total);

    dom.receiptMeta.innerHTML = `
      <div class="receipt-meta__row"><span>Cliente:</span><strong>${escapeHtml(order.customer)}</strong></div>
      <div class="receipt-meta__row"><span>Fecha:</span><strong>${escapeHtml(order.date)}</strong></div>
      <div class="receipt-meta__row"><span>Hora:</span><strong>${escapeHtml(order.time)}</strong></div>
      <div class="receipt-meta__row"><span>Método de pago:</span><strong>${escapeHtml(order.paymentMethod)}</strong></div>
      <div class="receipt-meta__row"><span>Boleto Kuma:</span><strong>${escapeHtml(order.garrita_numero || '—')}</strong></div>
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
    dom.comboBaseOptions.addEventListener('change', (e) => {
      if (state.customizingProduct && state.customizingProduct.isPairCombo) {
        syncPairBoxTitles();
      }
      if (state.customizingProduct && state.customizingProduct.isReward && e.target.value) {
        dom.customImg.src =
          e.target.value === 'Waffle Sencillo'
            ? 'assets/waffle helado.jpg'
            : 'assets/crepa helado.jpg';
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

    // Cuenta / Auth y Boleto Kuma
    const handleOpenAuth = (defaultTab = 'login') => {
      dom.mobileNav.classList.remove('is-open');
      state.redirectToCheckoutAfterAuth = false;
      state.pendingRegistration = null;
      renderAuthModalState();
      if (!state.session && defaultTab === 'register') {
        switchAuthTab('register');
      }
      openModal(dom.authModal);
    };
    dom.btnAccount.addEventListener('click', () => handleOpenAuth('login'));
    dom.btnAccountMobile.addEventListener('click', () => handleOpenAuth('login'));
    if (dom.btnBannerRegister) {
      dom.btnBannerRegister.addEventListener('click', () => handleOpenAuth('register'));
    }
    if (dom.btnGarritas) {
      dom.btnGarritas.addEventListener('click', openBoletoModal);
    }
    if (dom.btnGarritasMobile) {
      dom.btnGarritasMobile.addEventListener('click', () => {
        dom.mobileNav.classList.remove('is-open');
        dom.btnMobileMenu.setAttribute('aria-expanded', 'false');
        openBoletoModal();
      });
    }
    if (dom.btnCloseBoleto) {
      dom.btnCloseBoleto.addEventListener('click', closeAllOverlays);
    }
    if (dom.btnRedeemReward) {
      dom.btnRedeemReward.addEventListener('click', () => {
        if (!state.session || getUserGarritas(state.session) < 5) return;
        openCustomizeModal(REWARD_PRODUCT);
      });
    }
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

    dom.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      dom.loginError.textContent = '';
      try {
        state.session = await cloud.dbLoginUser({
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

      state.pendingRegistration = { name, email, password, code: '', mode: 'local' };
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

    dom.verifyEmailForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      dom.verifyError.textContent = '';

      if (!state.pendingRegistration) {
        switchAuthTab('register');
        return;
      }

      const typedCode = dom.verifyCodeInput.value.trim();
      try {
        if (state.pendingRegistration.mode === 'supabase') {
          await cloud.dbVerifySignupOtp({
            email: state.pendingRegistration.email,
            token: typedCode
          });
        } else if (typedCode !== state.pendingRegistration.code) {
          dom.verifyError.textContent = 'Código incorrecto. Revisa los 6 dígitos e inténtalo de nuevo.';
          return;
        }

        state.session = await cloud.dbRegisterUser(state.pendingRegistration);
        completeAuthFlow(`¡Cuenta creada! Recibiste 2 garritas de oso gratis 🐾`);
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
  async function init() {
    renderMenu();
    renderCart();
    updateAccountUI();
    bindEvents();

    if (state.session && state.session.email) {
      const freshUser = await cloud.dbGetUserByEmail(state.session.email);
      if (freshUser) {
        state.session = cloud.saveSession(freshUser);
        updateAccountUI();
      }
    }
  }

  init();
})();

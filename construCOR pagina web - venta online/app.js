(function () {
  'use strict';

  const WHATSAPP_NUMBER = '5493856880222';
  const TIMEZONE = 'America/Argentina/Buenos_Aires';

  // DOM Elements
  const menuToggle = document.getElementById('menu-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const form = document.getElementById('whatsapp-order-form');
  const materialsInput = document.getElementById('materials-list');
  const materialsError = document.getElementById('materials-error');
  const addressGroup = document.getElementById('address-group');
  const addressInput = document.getElementById('delivery-address');
  const previewText = document.getElementById('message-preview-text');
  const clearMaterialsBtn = document.getElementById('clear-materials-btn');
  const copyMessageBtn = document.getElementById('copy-message-btn');
  const currentYearEl = document.getElementById('current-year');

  // Set current year in footer
  if (currentYearEl) {
    currentYearEl.textContent = String(new Date().getFullYear());
  }

  // =========================================================================
  // Mobile Navigation Drawer
  // =========================================================================
  function setMenuOpen(isOpen) {
    if (!menuToggle || !mobileDrawer) return;
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación');
    mobileDrawer.hidden = !isOpen;
  }

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      const isExpanded = menuToggle.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!isExpanded);
    });

    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });
  }

  // =========================================================================
  // Store Open/Closed Status (Santiago del Estero, UTC-3)
  // =========================================================================
  function getArgentinaTimeParts() {
    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: TIMEZONE,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
      const parts = formatter.formatToParts(new Date());
      const map = {};
      parts.forEach((p) => {
        map[p.type] = p.value;
      });
      const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      const hour = Number(map.hour) === 24 ? 0 : Number(map.hour);
      const minute = Number(map.minute);
      return {
        day: weekdayMap[map.weekday],
        minutesOfDay: hour * 60 + minute
      };
    } catch {
      const now = new Date();
      return {
        day: now.getDay(),
        minutesOfDay: now.getHours() * 60 + now.getMinutes()
      };
    }
  }

  function evaluateStoreStatus() {
    const { day, minutesOfDay } = getArgentinaTimeParts();

    // Domingo cerrado
    if (day === 0) {
      return { isOpen: false, label: 'Cerrado hoy · Abre lunes 8:00 hs' };
    }

    // Sábado: 8:30 (510) a 13:00 (780)
    if (day === 6) {
      if (minutesOfDay >= 510 && minutesOfDay < 780) {
        return { isOpen: true, label: 'Abierto ahora · Hasta las 13:00 hs' };
      }
      if (minutesOfDay < 510) {
        return { isOpen: false, label: 'Cerrado ahora · Abre hoy 8:30 hs' };
      }
      return { isOpen: false, label: 'Cerrado · Abre lunes 8:00 hs' };
    }

    // Lunes a Viernes: 8:00-12:00 (480-720) y 16:30-20:30 (990-1230)
    if (minutesOfDay >= 480 && minutesOfDay < 720) {
      return { isOpen: true, label: 'Abierto ahora · Hasta las 12:00 hs' };
    }
    if (minutesOfDay >= 990 && minutesOfDay < 1230) {
      return { isOpen: true, label: 'Abierto ahora · Hasta las 20:30 hs' };
    }
    if (minutesOfDay < 480) {
      return { isOpen: false, label: 'Cerrado ahora · Abre hoy 8:00 hs' };
    }
    if (minutesOfDay >= 720 && minutesOfDay < 990) {
      return { isOpen: false, label: 'Cerrado mediodía · Abre 16:30 hs' };
    }

    const nextDayLabel = day === 5 ? 'Abre sábado 8:30 hs' : 'Abre mañana 8:00 hs';
    return { isOpen: false, label: `Cerrado ahora · ${nextDayLabel}` };
  }

  function renderStoreStatus() {
    const status = evaluateStoreStatus();
    const topPill = document.getElementById('store-status-pill');
    const topText = document.getElementById('store-status-text');
    const locationBadge = document.getElementById('location-status-badge');

    if (topPill && topText) {
      topPill.classList.toggle('is-closed', !status.isOpen);
      topText.textContent = status.label;
    }

    if (locationBadge) {
      locationBadge.classList.toggle('is-open', status.isOpen);
      locationBadge.classList.toggle('is-closed', !status.isOpen);
      locationBadge.textContent = status.label;
    }
  }

  renderStoreStatus();
  setInterval(renderStoreStatus, 60000);

  // =========================================================================
  // WhatsApp Order / Quote Builder
  // =========================================================================
  function getSelectedRadioValue(name) {
    const checked = form ? form.querySelector(`input[name="${name}"]:checked`) : null;
    return checked ? checked.value : '';
  }

  function toggleAddressField() {
    if (!addressGroup) return;
    const mode = getSelectedRadioValue('deliveryMode');
    const isDelivery = mode === 'Entrega a domicilio u obra';
    addressGroup.hidden = !isDelivery;
  }

  function buildWhatsAppMessage() {
    const clientType = getSelectedRadioValue('clientType') || 'Particular';
    const deliveryMode = getSelectedRadioValue('deliveryMode') || 'Retiro por el local (Av. Aguirre Sur 2346)';
    const rawMaterials = materialsInput ? materialsInput.value.trim() : '';
    const address = addressInput ? addressInput.value.trim() : '';

    const materialsText = rawMaterials || '(Escribí aquí los materiales que necesitás)';
    const lines = [
      'Hola *ConstruCOR*, quiero consultar stock / pedir presupuesto:',
      '',
      `*Tipo de cliente:* ${clientType}`,
      `*Modalidad:* ${deliveryMode}`
    ];

    if (deliveryMode === 'Entrega a domicilio u obra' && address) {
      lines.push(`*Dirección de entrega:* ${address}`);
    }

    lines.push('', '*Detalle de materiales / consulta:*', materialsText);
    return lines.join('\n');
  }

  function updatePreview() {
    if (!previewText) return;
    previewText.textContent = buildWhatsAppMessage();
  }

  function clearValidationError() {
    if (materialsInput) materialsInput.classList.remove('is-invalid');
    if (materialsError) materialsError.hidden = true;
  }

  function appendToMaterials(snippet) {
    if (!materialsInput) return;
    const current = materialsInput.value.trim();
    if (!current) {
      materialsInput.value = `- ${snippet}`;
    } else if (!current.toLowerCase().includes(snippet.toLowerCase())) {
      materialsInput.value = `${current}\n- ${snippet}`;
    }
    clearValidationError();
    updatePreview();
  }

  if (form) {
    form.addEventListener('change', () => {
      toggleAddressField();
      updatePreview();
    });

    if (materialsInput) {
      materialsInput.addEventListener('input', () => {
        if (materialsInput.value.trim()) {
          clearValidationError();
        }
        updatePreview();
      });
    }

    if (addressInput) {
      addressInput.addEventListener('input', updatePreview);
    }

    if (clearMaterialsBtn && materialsInput) {
      clearMaterialsBtn.addEventListener('click', () => {
        materialsInput.value = '';
        clearValidationError();
        updatePreview();
        materialsInput.focus();
      });
    }

    if (copyMessageBtn) {
      copyMessageBtn.addEventListener('click', async () => {
        const text = buildWhatsAppMessage();
        try {
          await navigator.clipboard.writeText(text);
          const original = copyMessageBtn.textContent;
          copyMessageBtn.textContent = '¡Texto copiado!';
          setTimeout(() => {
            copyMessageBtn.textContent = original;
          }, 2000);
        } catch {
          // Clipboard fallback unavailable
        }
      });
    }

    // Quick-add item chips
    document.querySelectorAll('.chip-btn[data-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = btn.getAttribute('data-add');
        if (item) {
          appendToMaterials(item);
          if (materialsInput) {
            materialsInput.focus();
            materialsInput.setSelectionRange(materialsInput.value.length, materialsInput.value.length);
          }
        }
      });
    });

    // Rubro cards -> pre-fill builder & scroll when clicking anywhere on card or button
    document.querySelectorAll('.rubro-card[data-rubro]').forEach((card) => {
      card.addEventListener('click', () => {
        const rubro = card.getAttribute('data-rubro');
        if (rubro) {
          appendToMaterials(`Consulta sobre ${rubro}: `);
        }
        const section = document.getElementById('presupuesto');
        if (section) {
          section.scrollIntoView({ behavior: 'smooth' });
        }
        if (materialsInput) {
          setTimeout(() => {
            materialsInput.focus();
            materialsInput.setSelectionRange(materialsInput.value.length, materialsInput.value.length);
          }, 300);
        }
      });
    });

    // Submit -> open WhatsApp
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!materialsInput || !materialsInput.value.trim()) {
        if (materialsInput) {
          materialsInput.classList.add('is-invalid');
          materialsInput.focus();
        }
        if (materialsError) materialsError.hidden = false;
        return;
      }

      clearValidationError();
      const message = buildWhatsAppMessage();
      const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    });

    toggleAddressField();
    updatePreview();
  }

  // =========================================================================
  // Catálogo Online & Integración en Vivo con Google Sheets (CSV)
  // =========================================================================

  const GOOGLE_SHEET_CSV_URL =
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vRqP95pcV7Xt2-kopcMvQIfrSUh14Cq7NuXitVWnfxzUoGlmfQfFSjpGh35rcSXCibb9gIINZL3jS0F/pub?gid=0&single=true&output=csv';

  const CATEGORY_FALLBACK_IMAGES = {
    construccion: 'assets/img/rubro-construccion.jpg',
    herramientas: 'assets/img/rubro-herramientas.jpg',
    pintureria: 'assets/img/rubro-pintureria.jpg',
    sanitarios: 'assets/img/rubro-sanitarios.jpg'
  };

  const PRODUCTS_DATA = [
    {
      id: 'MAT-001',
      name: 'Cemento Portland x 50 kg',
      category: 'Construcción',
      description: 'Bolsa de 50 kg de alta resistencia para hormigones, cimientos, carpetas y mampostería.',
      price: 11500,
      inStock: true,
      stockLabel: 'En stock',
      image: 'assets/img/rubro-construccion.jpg'
    },
    {
      id: 'MAT-002',
      name: 'Cal Hidráulica Milagro x 25 kg',
      category: 'Construcción',
      description: 'Cal hidráulica en bolsa de 25 kg ideal para revoques gruesos, finos y asentamiento de ladrillos.',
      price: 6800,
      inStock: true,
      stockLabel: 'En stock',
      image: 'assets/img/rubro-construccion.jpg'
    },
    {
      id: 'HER-001',
      name: 'Taladro Percutor 13mm 750W',
      category: 'Herramientas',
      description: 'Mandril de 13 mm, velocidad variable y modo percutor para mampostería, metal y madera.',
      price: 89000,
      inStock: true,
      stockLabel: 'En stock',
      image: 'assets/img/rubro-herramientas.jpg'
    },
    {
      id: 'HER-002',
      name: 'Amoladora Angular 115mm 850W',
      category: 'Herramientas',
      description: 'Motor de 850W para discos de 115 mm (4 1/2"), ideal para corte y desbaste en obra o taller.',
      price: 74500,
      inStock: true,
      stockLabel: 'En stock',
      image: 'assets/img/rubro-herramientas.jpg'
    },
    {
      id: 'PIN-001',
      name: 'Látex Interior/Exterior Lavable 20L',
      category: 'Pinturería',
      description: 'Pintura acrílica de gran poder cubritivo, terminación mate lavable y alta resistencia climática.',
      price: 48900,
      inStock: true,
      stockLabel: 'En stock',
      image: 'assets/img/rubro-pintureria.jpg'
    },
    {
      id: 'PIN-002',
      name: 'Membrana Líquida Impermeabilizante 20kg',
      category: 'Pinturería',
      description: 'Impermeabilizante acrílico elastomérico transitable para techos, terrazas y losas.',
      price: 54000,
      inStock: true,
      stockLabel: 'En stock',
      image: 'assets/img/rubro-pintureria.jpg'
    },
    {
      id: 'SAN-001',
      name: 'Kit Termofusión Agua (Caños + Accesorios)',
      category: 'Sanitarios',
      description: 'Combo de cañerías y accesorios de polipropileno termofusión para instalaciones de agua fría/caliente.',
      price: 36000,
      inStock: true,
      stockLabel: 'En stock',
      image: 'assets/img/rubro-sanitarios.jpg'
    },
    {
      id: 'SAN-002',
      name: 'Bomba Presurizadora Automática 1/2 HP',
      category: 'Sanitarios',
      description: 'Aumenta la presión de agua en duchas y griferías con encendido automático por sensor de flujo.',
      price: 95000,
      inStock: true,
      stockLabel: 'En stock',
      image: 'assets/img/rubro-sanitarios.jpg'
    }
  ];

  const CART_STORAGE_KEY = 'construcor_cart_v1';

  const catalogGrid = document.getElementById('catalog-grid');
  const filterButtons = document.querySelectorAll('.filter-btn[data-category]');
  const headerCartBtn = document.getElementById('header-cart-btn');
  const catalogOpenCartBtn = document.getElementById('catalog-open-cart-btn');
  const floatingCartBtn = document.getElementById('floating-cart-btn');
  const headerCartCount = document.getElementById('header-cart-count');
  const catalogCartCount = document.getElementById('catalog-cart-count');
  const floatingCartCount = document.getElementById('floating-cart-count');

  const cartBackdrop = document.getElementById('cart-backdrop');
  const cartDrawer = document.getElementById('cart-drawer');
  const closeCartBtn = document.getElementById('close-cart-btn');
  const cartDrawerSubtitle = document.getElementById('cart-drawer-subtitle');
  const cartEmptyState = document.getElementById('cart-empty-state');
  const cartEmptyCta = document.getElementById('cart-empty-cta');
  const cartFilledContent = document.getElementById('cart-filled-content');
  const cartItemsList = document.getElementById('cart-items-list');
  const clearCartBtn = document.getElementById('clear-cart-btn');
  const cartCheckoutForm = document.getElementById('cart-checkout-form');
  const cartAddressGroup = document.getElementById('cart-address-group');
  const cartAddressInput = document.getElementById('cart-delivery-address');
  const cartPaymentSelect = document.getElementById('cart-payment-method');
  const cartCustomerNameInput = document.getElementById('cart-customer-name');
  const cartDrawerFooter = document.getElementById('cart-drawer-footer');
  const cartTotalAmount = document.getElementById('cart-total-amount');
  const confirmCartWaBtn = document.getElementById('confirm-cart-wa-btn');

  let catalogProducts = PRODUCTS_DATA.slice();
  let activeCategory = 'Todos';
  let cart = loadCartFromStorage();
  let lastCartTrigger = null;
  const buttonFeedbackTimers = new WeakMap();

  function formatPriceARS(value) {
    const num = Math.max(0, Math.round(Number(value) || 0));
    return `$${String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
  }

  function parseNumericPrice(rawPrice) {
    if (typeof rawPrice === 'number' && Number.isFinite(rawPrice)) {
      return Math.max(0, Math.round(rawPrice));
    }
    const str = String(rawPrice || '').trim();
    if (!str) return 0;
    // Soporta enteros o cadenas formateadas como "$11.500", "11500", "11500,00"
    const withoutDecimals = str.split(',')[0];
    const digits = withoutDecimals.replace(/[^\d]/g, '');
    return digits ? Number(digits) : 0;
  }

  function getCategoryFallbackImage(category) {
    const normalized = String(category || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
    return CATEGORY_FALLBACK_IMAGES[normalized] || 'assets/img/rubro-construccion.jpg';
  }

  function normalizeCatalogItem(raw, index) {
    if (!raw || typeof raw !== 'object') return null;

    // Regla de visibilidad: si publicar es "NO" (cualquier mayúscula/minúscula), se oculta
    const publishFlag = String(raw.publicar ?? 'SI').trim().toUpperCase();
    if (publishFlag === 'NO') return null;

    const name = String(raw.nombre || raw.name || raw.producto || '').trim();
    const category = String(raw.categoria || raw.category || 'Construcción').trim();
    const description = String(raw.descripcion || raw.description || '').trim();
    const price = parseNumericPrice(raw.precio ?? raw.price);
    const rawImage = String(raw.imagen || raw.image || '').trim();
    const image = rawImage || getCategoryFallbackImage(category);
    const id = String(raw.codigo || raw.id || `prod-${index + 1}`).trim();

    const rawStock = String(raw.stock ?? 'En stock').trim();
    const isOutOfStock = /^sin\s+stock$/i.test(rawStock);
    const stockLabel = isOutOfStock ? 'Sin stock' : (rawStock || 'En stock');

    if (!name || price <= 0) return null;
    return {
      id,
      name,
      category,
      description,
      price,
      inStock: !isOutOfStock,
      stockLabel,
      image
    };
  }

  function parseCsvTable(csvText) {
    const cleanText = String(csvText || '').replace(/^\uFEFF/, '');
    const rows = [];
    let currentRow = [];
    let currentField = '';
    let inQuotes = false;

    for (let i = 0; i < cleanText.length; i++) {
      const ch = cleanText[i];

      if (inQuotes) {
        if (ch === '"') {
          if (cleanText[i + 1] === '"') {
            currentField += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          currentField += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\r') {
        if (cleanText[i + 1] === '\n') i++;
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else if (ch === '\n') {
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }

    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);

    return rows;
  }

  function parseCsvCatalog(csvText) {
    const rows = parseCsvTable(csvText);
    if (rows.length < 2) return [];

    const headers = rows[0].map((h) => h.trim().toLowerCase());
    const items = [];

    for (let i = 1; i < rows.length; i++) {
      const values = rows[i];
      const rowObj = {};
      headers.forEach((header, idx) => {
        rowObj[header] = values[idx] !== undefined ? values[idx] : '';
      });
      const normalized = normalizeCatalogItem(rowObj, i - 1);
      if (normalized) items.push(normalized);
    }

    return items;
  }

  function syncCartWithLiveCatalog(liveItems) {
    if (!Array.isArray(liveItems) || cart.length === 0) return;
    const byId = new Map(liveItems.map((item) => [item.id, item]));
    let changed = false;

    cart.forEach((cartItem) => {
      const live = byId.get(cartItem.id);
      if (live) {
        if (cartItem.price !== live.price || cartItem.name !== live.name || cartItem.image !== live.image) {
          cartItem.price = live.price;
          cartItem.name = live.name;
          cartItem.image = live.image;
          changed = true;
        }
      }
    });

    if (changed) {
      saveCartToStorage();
      renderCartUI();
    }
  }

  async function loadCatalogFromSheets() {
    if (!GOOGLE_SHEET_CSV_URL) return;

    const separator = GOOGLE_SHEET_CSV_URL.includes('?') ? '&' : '?';
    const requestUrl = `${GOOGLE_SHEET_CSV_URL}${separator}t=${Date.now()}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);

    try {
      const response = await fetch(requestUrl, {
        signal: controller.signal,
        cache: 'no-store'
      });
      if (!response.ok) return;

      const text = await response.text();
      const rows = parseCsvTable(text);
      if (rows.length < 2) return;

      const parsedItems = parseCsvCatalog(text);
      // Reemplaza el catálogo incluso si todos quedaron ocultos con publicar=NO (en ese caso muestra vacío)
      catalogProducts = parsedItems;
      renderCatalog();
      syncCartWithLiveCatalog(parsedItems);
    } catch {
      // Fallback inmediato garantizado a PRODUCTS_DATA si la hoja no responde o falla la red
    } finally {
      clearTimeout(timeoutId);
    }
  }

  function createProductCard(product) {
    const card = document.createElement('article');
    card.className = 'product-card';

    const media = document.createElement('div');
    media.className = 'product-card__media';

    const img = document.createElement('img');
    img.className = 'product-card__img';
    img.src = product.image;
    img.alt = product.name;
    img.loading = 'lazy';
    img.onerror = function () {
      this.onerror = null;
      this.src = getCategoryFallbackImage(product.category);
    };

    const tag = document.createElement('span');
    tag.className = 'product-card__tag';
    tag.textContent = product.category;

    media.appendChild(img);
    media.appendChild(tag);

    const body = document.createElement('div');
    body.className = 'product-card__body';

    const title = document.createElement('h3');
    title.className = 'product-card__title';
    title.textContent = product.name;

    const desc = document.createElement('p');
    desc.className = 'product-card__desc';
    desc.textContent = product.description;

    const footer = document.createElement('div');
    footer.className = 'product-card__footer';

    const priceRow = document.createElement('div');
    priceRow.className = 'product-card__price-row';

    const priceEl = document.createElement('span');
    priceEl.className = 'product-card__price';
    priceEl.textContent = formatPriceARS(product.price);

    const stockEl = document.createElement('span');
    const isAvailable = product.inStock !== false;
    stockEl.className = isAvailable ? 'product-card__stock' : 'product-card__stock product-card__stock--out';
    stockEl.textContent = product.stockLabel || (isAvailable ? 'En stock' : 'Sin stock');

    priceRow.appendChild(priceEl);
    priceRow.appendChild(stockEl);

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'btn btn--primary btn--sm btn--block product-card__btn';
    addBtn.textContent = '+ Agregar al carrito';

    if (!isAvailable) {
      addBtn.disabled = true;
      addBtn.setAttribute('aria-disabled', 'true');
    } else {
      addBtn.addEventListener('click', () => {
        addToCart(product);
        showAddedFeedback(addBtn);
      });
    }

    footer.appendChild(priceRow);
    footer.appendChild(addBtn);

    body.appendChild(title);
    body.appendChild(desc);
    body.appendChild(footer);

    card.appendChild(media);
    card.appendChild(body);
    return card;
  }

  function showAddedFeedback(button) {
    const existingTimer = buttonFeedbackTimers.get(button);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    button.classList.add('is-added');
    button.textContent = '✓ ¡Agregado!';

    const timer = setTimeout(() => {
      button.classList.remove('is-added');
      button.textContent = '+ Agregar al carrito';
      buttonFeedbackTimers.delete(button);
    }, 1200);

    buttonFeedbackTimers.set(button, timer);
  }

  function renderCatalog() {
    if (!catalogGrid) return;
    catalogGrid.innerHTML = '';

    const filtered = activeCategory === 'Todos'
      ? catalogProducts
      : catalogProducts.filter((item) => item.category.toLowerCase() === activeCategory.toLowerCase());

    if (filtered.length === 0) {
      const emptyMsg = document.createElement('p');
      emptyMsg.textContent = 'No hay productos disponibles en esta categoría por el momento.';
      catalogGrid.appendChild(emptyMsg);
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((product) => {
      fragment.appendChild(createProductCard(product));
    });
    catalogGrid.appendChild(fragment);
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const selected = btn.getAttribute('data-category') || 'Todos';
      activeCategory = selected;

      filterButtons.forEach((otherBtn) => {
        const isCurrent = otherBtn === btn;
        otherBtn.classList.toggle('is-active', isCurrent);
        otherBtn.setAttribute('aria-pressed', String(isCurrent));
      });

      renderCatalog();
    });
  });

  // =========================================================================
  // Carrito de Compras Online (localStorage + Drawer + WhatsApp)
  // =========================================================================

  function loadCartFromStorage() {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string' && Number(item.price) > 0 && Number(item.qty) > 0)
        .map((item) => ({
          id: item.id,
          name: item.name,
          price: Math.round(Number(item.price)),
          image: item.image || 'assets/img/rubro-construccion.jpg',
          qty: Math.max(1, Math.round(Number(item.qty)))
        }));
    } catch {
      return [];
    }
  }

  function saveCartToStorage() {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Storage privado/lleno: continuar en memoria sin interrumpir
    }
  }

  function getCartTotals() {
    return cart.reduce(
      (acc, item) => {
        acc.count += item.qty;
        acc.total += item.price * item.qty;
        return acc;
      },
      { count: 0, total: 0 }
    );
  }

  function addToCart(product) {
    if (!product || product.inStock === false) return;
    const existing = cart.find((item) => item.id === product.id);
    if (existing) {
      existing.qty += 1;
      existing.price = product.price;
      existing.name = product.name;
      existing.image = product.image;
    } else {
      cart.push({
        id: product.id,
        name: product.name,
        price: product.price,
        image: product.image,
        qty: 1
      });
    }
    saveCartToStorage();
    renderCartUI();
  }

  function updateCartItemQty(productId, delta) {
    const index = cart.findIndex((item) => item.id === productId);
    if (index === -1) return;

    const nextQty = cart[index].qty + delta;
    if (nextQty <= 0) {
      cart.splice(index, 1);
    } else {
      cart[index].qty = nextQty;
    }
    saveCartToStorage();
    renderCartUI();
  }

  function removeCartItem(productId) {
    cart = cart.filter((item) => item.id !== productId);
    saveCartToStorage();
    renderCartUI();
  }

  function clearCart() {
    cart = [];
    saveCartToStorage();
    renderCartUI();
  }

  function createCartItemElement(item) {
    const li = document.createElement('li');
    li.className = 'cart-item';

    const img = document.createElement('img');
    img.className = 'cart-item__img';
    img.src = item.image;
    img.alt = item.name;

    const content = document.createElement('div');
    content.className = 'cart-item__content';

    const top = document.createElement('div');
    top.className = 'cart-item__top';

    const info = document.createElement('div');
    const nameEl = document.createElement('p');
    nameEl.className = 'cart-item__name';
    nameEl.textContent = item.name;

    const unitEl = document.createElement('span');
    unitEl.className = 'cart-item__unit';
    unitEl.textContent = `${formatPriceARS(item.price)} c/u`;

    info.appendChild(nameEl);
    info.appendChild(unitEl);

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'cart-item__remove';
    removeBtn.setAttribute('aria-label', `Eliminar ${item.name} del carrito`);
    removeBtn.innerHTML = '<svg class="icon icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
    removeBtn.addEventListener('click', () => removeCartItem(item.id));

    top.appendChild(info);
    top.appendChild(removeBtn);

    const bottom = document.createElement('div');
    bottom.className = 'cart-item__bottom';

    const stepper = document.createElement('div');
    stepper.className = 'qty-stepper';

    const minusBtn = document.createElement('button');
    minusBtn.type = 'button';
    minusBtn.className = 'qty-stepper__btn';
    minusBtn.setAttribute('aria-label', `Disminuir cantidad de ${item.name}`);
    minusBtn.textContent = '−';
    minusBtn.addEventListener('click', () => updateCartItemQty(item.id, -1));

    const qtyVal = document.createElement('span');
    qtyVal.className = 'qty-stepper__value';
    qtyVal.textContent = String(item.qty);

    const plusBtn = document.createElement('button');
    plusBtn.type = 'button';
    plusBtn.className = 'qty-stepper__btn';
    plusBtn.setAttribute('aria-label', `Aumentar cantidad de ${item.name}`);
    plusBtn.textContent = '+';
    plusBtn.addEventListener('click', () => updateCartItemQty(item.id, 1));

    stepper.appendChild(minusBtn);
    stepper.appendChild(qtyVal);
    stepper.appendChild(plusBtn);

    const subtotalEl = document.createElement('strong');
    subtotalEl.className = 'cart-item__subtotal';
    subtotalEl.textContent = formatPriceARS(item.price * item.qty);

    bottom.appendChild(stepper);
    bottom.appendChild(subtotalEl);

    content.appendChild(top);
    content.appendChild(bottom);

    li.appendChild(img);
    li.appendChild(content);
    return li;
  }

  function renderCartUI() {
    const { count, total } = getCartTotals();

    if (headerCartCount) {
      headerCartCount.textContent = String(count);
      headerCartCount.classList.toggle('is-has-items', count > 0);
    }

    if (catalogCartCount) {
      catalogCartCount.textContent = String(count);
      catalogCartCount.classList.toggle('is-has-items', count > 0);
    }

    if (floatingCartCount && floatingCartBtn) {
      floatingCartCount.textContent = String(count);
      floatingCartBtn.hidden = count === 0;
    }

    if (cartDrawerSubtitle) {
      cartDrawerSubtitle.textContent = count === 1 ? '1 producto' : `${count} productos`;
    }

    const hasItems = cart.length > 0;

    if (cartEmptyState) cartEmptyState.hidden = hasItems;
    if (cartFilledContent) cartFilledContent.hidden = !hasItems;
    if (cartDrawerFooter) cartDrawerFooter.hidden = !hasItems;

    if (cartItemsList) {
      cartItemsList.innerHTML = '';
      const fragment = document.createDocumentFragment();
      cart.forEach((item) => {
        fragment.appendChild(createCartItemElement(item));
      });
      cartItemsList.appendChild(fragment);
    }

    if (cartTotalAmount) {
      cartTotalAmount.textContent = formatPriceARS(total);
    }
  }

  function getCartDeliveryMode() {
    if (!cartCheckoutForm) return 'Retiro por el local (Av. Aguirre Sur 2346)';
    const checked = cartCheckoutForm.querySelector('input[name="cartDelivery"]:checked');
    return checked ? checked.value : 'Retiro por el local (Av. Aguirre Sur 2346)';
  }

  function toggleCartAddressField() {
    if (!cartAddressGroup) return;
    const isDelivery = getCartDeliveryMode() === 'Envío a domicilio / obra';
    cartAddressGroup.hidden = !isDelivery;
  }

  function setCartDrawerOpen(isOpen, triggerEl) {
    if (!cartDrawer || !cartBackdrop) return;

    if (isOpen) {
      lastCartTrigger = triggerEl || document.activeElement;
      cartBackdrop.hidden = false;
      cartDrawer.hidden = false;
      document.body.style.overflow = 'hidden';
      if (headerCartBtn) headerCartBtn.setAttribute('aria-expanded', 'true');
      if (floatingCartBtn) floatingCartBtn.setAttribute('aria-expanded', 'true');
      if (closeCartBtn) closeCartBtn.focus();
    } else {
      cartBackdrop.hidden = true;
      cartDrawer.hidden = true;
      document.body.style.overflow = '';
      if (headerCartBtn) headerCartBtn.setAttribute('aria-expanded', 'false');
      if (floatingCartBtn) floatingCartBtn.setAttribute('aria-expanded', 'false');
      if (lastCartTrigger && typeof lastCartTrigger.focus === 'function') {
        lastCartTrigger.focus();
      }
    }
  }

  function buildCartWhatsAppMessage() {
    const { total } = getCartTotals();
    const deliveryMode = getCartDeliveryMode();
    const address = cartAddressInput ? cartAddressInput.value.trim() : '';
    const paymentMethod = cartPaymentSelect ? cartPaymentSelect.value : 'Transferencia Bancaria';
    const customerName = cartCustomerNameInput ? cartCustomerNameInput.value.trim() : '';

    const lines = [
      'Hola *ConstruCOR*, quiero confirmar el siguiente pedido online:',
      ''
    ];

    if (customerName) {
      lines.push(`*Cliente / Empresa:* ${customerName}`);
    }

    lines.push('*Detalle del pedido:*');
    cart.forEach((item) => {
      const subtotal = item.price * item.qty;
      lines.push(`- ${item.qty}x ${item.name} (${formatPriceARS(item.price)} c/u) = *${formatPriceARS(subtotal)}*`);
    });

    lines.push('', `*Total estimado:* ${formatPriceARS(total)}`);
    lines.push(`*Modalidad de entrega:* ${deliveryMode}`);

    if (deliveryMode === 'Envío a domicilio / obra') {
      lines.push(`*Barrio / Dirección:* ${address || 'A coordinar'}`);
    }

    lines.push(`*Medio de pago preferido:* ${paymentMethod}`);
    return lines.join('\n');
  }

  if (headerCartBtn) {
    headerCartBtn.addEventListener('click', () => setCartDrawerOpen(true, headerCartBtn));
  }

  if (catalogOpenCartBtn) {
    catalogOpenCartBtn.addEventListener('click', () => setCartDrawerOpen(true, catalogOpenCartBtn));
  }

  if (floatingCartBtn) {
    floatingCartBtn.addEventListener('click', () => setCartDrawerOpen(true, floatingCartBtn));
  }

  if (closeCartBtn) {
    closeCartBtn.addEventListener('click', () => setCartDrawerOpen(false));
  }

  if (cartBackdrop) {
    cartBackdrop.addEventListener('click', () => setCartDrawerOpen(false));
  }

  if (cartEmptyCta) {
    cartEmptyCta.addEventListener('click', () => setCartDrawerOpen(false));
  }

  if (clearCartBtn) {
    clearCartBtn.addEventListener('click', clearCart);
  }

  if (cartCheckoutForm) {
    cartCheckoutForm.addEventListener('change', toggleCartAddressField);
  }

  if (confirmCartWaBtn) {
    confirmCartWaBtn.addEventListener('click', () => {
      if (cart.length === 0) return;
      const message = buildCartWhatsAppMessage();
      const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && cartDrawer && !cartDrawer.hidden) {
      setCartDrawerOpen(false);
    }
  });

  // Inicializar catálogo y carrito
  renderCatalog();
  renderCartUI();
  toggleCartAddressField();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadCatalogFromSheets);
  } else {
    loadCatalogFromSheets();
  }
})();

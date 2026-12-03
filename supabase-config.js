/**
 * Kuma • Dulce & Natural — Conexión Híbrida a Supabase + Respaldo Local (localStorage)
 *
 * INSTRUCCIONES:
 * 1. Crea tu proyecto gratuito en https://supabase.com
 * 2. Ejecuta el script SQL del archivo README.md en el SQL Editor de Supabase
 * 3. Pega debajo tu Project URL y tu Anon Public Key (Project Settings → API)
 *
 * Mientras mantengas los valores de ejemplo, la plataforma funciona automáticamente
 * con localStorage en modo híbrido seguro sin errores.
 */
(() => {
  // ========================================================================
  // CREDENCIALES DE SUPABASE (Reemplaza con las de tu proyecto cuando quieras)
  // ========================================================================
  const SUPABASE_URL = 'https://layurvarcbqsnldjnqun.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_vNMbaLxhFNdISwlgXwLLJQ_iAGRH2G9';

  const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  if (urlParams && urlParams.get('kuma_demo') === '1') {
    try {
      sessionStorage.setItem('kuma_demo_mode', '1');
    } catch {}
  } else if (urlParams && urlParams.get('kuma_demo') === '0') {
    try {
      sessionStorage.removeItem('kuma_demo_mode');
    } catch {}
  }

  const IS_DEMO_SANDBOX = (() => {
    try {
      return typeof window !== 'undefined' && sessionStorage.getItem('kuma_demo_mode') === '1';
    } catch {
      return false;
    }
  })();

  const STORAGE_KEYS = IS_DEMO_SANDBOX
    ? {
        USERS: 'kuma_demo_users',
        SESSION: 'kuma_demo_session',
        ORDERS: 'kuma_demo_orders',
        CASH_CUTS: 'kuma_demo_cash_cuts'
      }
    : {
        USERS: 'kuma_users',
        SESSION: 'kuma_session',
        ORDERS: 'kuma_orders',
        CASH_CUTS: 'kuma_cash_cuts'
      };

  if (urlParams && urlParams.get('kuma_demo_reset') === '1') {
    try {
      Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
      localStorage.removeItem('kuma_cart');
    } catch {}
  }

  function isSupabaseConfigured() {
    if (IS_DEMO_SANDBOX) return false;
    return (
      typeof SUPABASE_URL === 'string' &&
      SUPABASE_URL.startsWith('https://') &&
      !SUPABASE_URL.includes('TU-PROYECTO') &&
      typeof SUPABASE_ANON_KEY === 'string' &&
      !SUPABASE_ANON_KEY.includes('TU_SUPABASE_ANON_KEY') &&
      SUPABASE_ANON_KEY.length > 30 &&
      Boolean(window.supabase && typeof window.supabase.createClient === 'function')
    );
  }

  const kumaSupabaseClient = isSupabaseConfigured()
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

  /* ------------------------------------------------------------------------
     Utilidades locales y normalización de registros
     ------------------------------------------------------------------------ */
  function readLocal(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeLocal(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function parseGarritasCount(user) {
    if (!user) return 2;
    if (typeof user.garritas === 'number' && !Number.isNaN(user.garritas)) {
      return Math.min(5, Math.max(0, user.garritas));
    }
    if (typeof user.huellitas === 'number' && !Number.isNaN(user.huellitas)) {
      return Math.min(5, Math.max(0, user.huellitas));
    }
    return 2;
  }

  function normalizeUser(user, includePassword = false) {
    if (!user) return null;
    const garritasNum = parseGarritasCount(user);
    const redeemedNum =
      typeof user.recompensas_canjeadas === 'number' && !Number.isNaN(user.recompensas_canjeadas)
        ? Math.max(0, user.recompensas_canjeadas)
        : 0;

    const normalized = {
      id: user.id || 'usr_' + Date.now(),
      name: String(user.name || '').trim(),
      email: String(user.email || '').trim().toLowerCase(),
      garritas: garritasNum,
      recompensas_canjeadas: redeemedNum
    };

    if (includePassword && typeof user.password === 'string') {
      normalized.password = user.password;
    }
    return normalized;
  }

  function normalizeGarritaLabel(rawLabel) {
    if (!rawLabel) return 'Sin cuenta (Invitado)';
    return String(rawLabel)
      .replace(/Huellita/gi, 'Garrita')
      .replace(/\/8\b/g, '/5')
      .replace(/8\/8/g, '5/5');
  }

  function normalizeOrderFromRow(row) {
    if (!row) return null;
    const rawTag = row.garrita_numero || row.huellita_numero || 'Sin cuenta (Invitado)';
    return {
      folio: row.folio,
      customer: row.customer || 'Cliente',
      customerEmail: row.customer_email || row.customerEmail || null,
      date: row.date,
      time: row.time,
      paymentMethod: row.payment_method || row.paymentMethod || 'Tarjeta de Débito/Crédito',
      orderNote: row.order_note || row.orderNote || null,
      items: Array.isArray(row.items) ? row.items : [],
      total: Number(row.total) || 0,
      origin: row.origin || 'web',
      status: row.status || 'Recibido',
      garrita_numero: normalizeGarritaLabel(rawTag)
    };
  }

  function normalizeCashCutFromRow(row) {
    if (!row) return null;
    return {
      cutId: row.cut_id || row.cutId,
      date: row.date,
      generatedAt: row.generated_at || row.generatedAt,
      txCount: Number(row.tx_count ?? row.txCount) || 0,
      totalDay: Number(row.total_day ?? row.totalDay) || 0,
      totalCash: Number(row.total_cash ?? row.totalCash) || 0,
      totalCard: Number(row.total_card ?? row.totalCard) || 0,
      hourlyAverage: Number(row.hourly_average ?? row.hourlyAverage) || 0,
      hourlyRows: Array.isArray(row.hourly_rows || row.hourlyRows)
        ? row.hourly_rows || row.hourlyRows
        : [],
      ticketText: row.ticket_text || row.ticketText || ''
    };
  }

  // Migra usuarios o sesión previa en localStorage para que usen garritas inicializadas (0..5)
  function migrateLocalUsers() {
    const users = readLocal(STORAGE_KEYS.USERS, []);
    let changed = false;
    const migrated = users.map((u) => {
      if (
        typeof u.garritas !== 'number' ||
        typeof u.huellitas === 'number' ||
        typeof u.recompensas_canjeadas !== 'number'
      ) {
        changed = true;
      }
      return normalizeUser(u, true);
    });
    if (changed) {
      writeLocal(STORAGE_KEYS.USERS, migrated);
    }

    const session = readLocal(STORAGE_KEYS.SESSION, null);
    if (
      session &&
      (typeof session.garritas !== 'number' ||
        typeof session.huellitas === 'number' ||
        typeof session.recompensas_canjeadas !== 'number')
    ) {
      const matched = migrated.find((u) => u.email === String(session.email || '').toLowerCase());
      writeLocal(STORAGE_KEYS.SESSION, normalizeUser(matched || session, false));
    }
  }

  migrateLocalUsers();

  /* ------------------------------------------------------------------------
     Sesión local
     ------------------------------------------------------------------------ */
  function getSession() {
    const raw = readLocal(STORAGE_KEYS.SESSION, null);
    return raw ? normalizeUser(raw, false) : null;
  }

  function saveSession(user) {
    if (!user) {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      return null;
    }
    const clean = normalizeUser(user, false);
    writeLocal(STORAGE_KEYS.SESSION, clean);
    return clean;
  }

  function clearSession() {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
    if (kumaSupabaseClient) {
      kumaSupabaseClient.auth.signOut().catch(() => {});
    }
  }

  /* ------------------------------------------------------------------------
     Usuarios y Programa de Garritas (2 gratis al crear cuenta • premio cada 5/5)
     ------------------------------------------------------------------------ */
  async function dbGetUsers() {
    if (kumaSupabaseClient) {
      try {
        const { data, error } = await kumaSupabaseClient
          .from('kuma_users')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && Array.isArray(data)) {
          const normalized = data.map((u) => normalizeUser(u, false));
          // Sincroniza caché local conservando contraseñas locales si existieran
          const localUsers = readLocal(STORAGE_KEYS.USERS, []);
          const passMap = new Map(localUsers.map((lu) => [lu.email, lu.password]));
          writeLocal(
            STORAGE_KEYS.USERS,
            normalized.map((nu) => ({ ...nu, password: passMap.get(nu.email) || '' }))
          );
          return normalized;
        }
      } catch (err) {
        console.warn('[Kuma Cloud] Fallback local en dbGetUsers:', err.message);
      }
    }

    return readLocal(STORAGE_KEYS.USERS, []).map((u) => normalizeUser(u, false));
  }

  async function dbGetUserByEmail(email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return null;

    if (kumaSupabaseClient) {
      try {
        const { data, error } = await kumaSupabaseClient
          .from('kuma_users')
          .select('*')
          .eq('email', cleanEmail)
          .maybeSingle();

        if (!error && data) {
          return normalizeUser(data, false);
        }
      } catch (err) {
        console.warn('[Kuma Cloud] Fallback local en dbGetUserByEmail:', err.message);
      }
    }

    const users = readLocal(STORAGE_KEYS.USERS, []);
    const found = users.find((u) => String(u.email || '').toLowerCase() === cleanEmail);
    return found ? normalizeUser(found, false) : null;
  }

  async function dbSendSignupOtp({ name, email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || '').trim();

    const existing = await dbGetUserByEmail(cleanEmail);
    if (existing) {
      throw new Error('Ya existe una cuenta registrada con ese correo.');
    }

    if (kumaSupabaseClient) {
      const { error } = await kumaSupabaseClient.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { full_name: cleanName }
        }
      });

      if (error) {
        throw new Error(error.message || 'No se pudo enviar el código de verificación por correo.');
      }

      return { mode: 'supabase' };
    }

    return { mode: 'local' };
  }

  async function dbVerifySignupOtp({ email, token }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!kumaSupabaseClient) return true;

    const { error } = await kumaSupabaseClient.auth.verifyOtp({
      email: cleanEmail,
      token: String(token || '').trim(),
      type: 'signup'
    });

    if (error) {
      throw new Error('Código incorrecto o expirado. Verifica los 6 dígitos de tu correo.');
    }
    return true;
  }

  async function dbRegisterUser({ name, email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || '').trim();
    const users = readLocal(STORAGE_KEYS.USERS, []);

    if (kumaSupabaseClient) {
      try {
        const { data: existingCloud } = await kumaSupabaseClient
          .from('kuma_users')
          .select('*')
          .eq('email', cleanEmail)
          .maybeSingle();

        if (existingCloud) {
          throw new Error('Ya existe una cuenta registrada con ese correo.');
        }

        let { data: inserted, error } = await kumaSupabaseClient
          .from('kuma_users')
          .insert({
            name: cleanName,
            email: cleanEmail,
            password_hash: password,
            garritas: 2,
            recompensas_canjeadas: 0
          })
          .select('*')
          .single();

        if (error) {
          const retry = await kumaSupabaseClient
            .from('kuma_users')
            .insert({
              name: cleanName,
              email: cleanEmail,
              password_hash: password,
              huellitas: 2,
              recompensas_canjeadas: 0
            })
            .select('*')
            .single();
          inserted = retry.data;
          error = retry.error;
        }

        if (error) throw error;

        const sessionUser = normalizeUser(inserted, false);
        const filteredLocal = users.filter((u) => u.email !== cleanEmail);
        filteredLocal.push({ ...sessionUser, password });
        writeLocal(STORAGE_KEYS.USERS, filteredLocal);
        return saveSession(sessionUser);
      } catch (err) {
        if (String(err.message || '').includes('Ya existe')) throw err;
        console.warn('[Kuma Cloud] Respaldo local en dbRegisterUser:', err.message);
      }
    }

    if (users.some((u) => String(u.email || '').toLowerCase() === cleanEmail)) {
      throw new Error('Ya existe una cuenta registrada con ese correo.');
    }

    const newUser = normalizeUser(
      {
        id: 'usr_' + Date.now(),
        name: cleanName,
        email: cleanEmail,
        password,
        garritas: 2,
        recompensas_canjeadas: 0
      },
      true
    );

    users.push(newUser);
    writeLocal(STORAGE_KEYS.USERS, users);
    return saveSession(newUser);
  }

  async function dbLoginUser({ email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (kumaSupabaseClient) {
      try {
        // Autenticación vía Supabase Auth o tabla kuma_users
        const { error: authErr } = await kumaSupabaseClient.auth.signInWithPassword({
          email: cleanEmail,
          password
        });

        const { data: profile, error: profErr } = await kumaSupabaseClient
          .from('kuma_users')
          .select('*')
          .eq('email', cleanEmail)
          .maybeSingle();

        if (!profErr && profile) {
          if (authErr && profile.password_hash !== password) {
            throw new Error('Correo o contraseña incorrectos.');
          }
          const sessionUser = normalizeUser(profile, false);
          return saveSession(sessionUser);
        }

        if (authErr && !profErr && !profile) {
          // Usuario no existe en kuma_users; revisar caché local antes de fallar
          const localMatch = readLocal(STORAGE_KEYS.USERS, []).find(
            (u) => String(u.email || '').toLowerCase() === cleanEmail && u.password === password
          );
          if (!localMatch) {
            throw new Error('Correo o contraseña incorrectos.');
          }
          return saveSession(localMatch);
        }
      } catch (err) {
        if (String(err.message || '').includes('incorrectos')) throw err;
        console.warn('[Kuma Cloud] Fallback local en dbLoginUser:', err.message);
      }
    }

    const users = readLocal(STORAGE_KEYS.USERS, []);
    const found = users.find(
      (u) => String(u.email || '').toLowerCase() === cleanEmail && u.password === password
    );

    if (!found) {
      throw new Error('Correo o contraseña incorrectos.');
    }

    return saveSession(found);
  }

  async function dbUpdateUserGarritas(email, { garritas, recompensas_canjeadas }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const parsed = Number(garritas);
    const safeGarritas = Math.min(5, Math.max(0, Number.isFinite(parsed) ? parsed : 0));
    const safeRedeemed = Math.max(0, Number(recompensas_canjeadas) || 0);

    // Actualizar almacenamiento local
    const users = readLocal(STORAGE_KEYS.USERS, []);
    let updatedUser = null;
    const nextUsers = users.map((u) => {
      if (String(u.email || '').toLowerCase() === cleanEmail) {
        updatedUser = normalizeUser(
          { ...u, garritas: safeGarritas, recompensas_canjeadas: safeRedeemed },
          true
        );
        return updatedUser;
      }
      return u;
    });
    if (updatedUser) {
      writeLocal(STORAGE_KEYS.USERS, nextUsers);
    }

    if (kumaSupabaseClient) {
      try {
        let { data, error } = await kumaSupabaseClient
          .from('kuma_users')
          .update({
            garritas: safeGarritas,
            recompensas_canjeadas: safeRedeemed
          })
          .eq('email', cleanEmail)
          .select('*')
          .maybeSingle();

        if (error) {
          const retry = await kumaSupabaseClient
            .from('kuma_users')
            .update({
              huellitas: safeGarritas,
              recompensas_canjeadas: safeRedeemed
            })
            .eq('email', cleanEmail)
            .select('*')
            .maybeSingle();
          data = retry.data;
          error = retry.error;
        }

        if (!error && data) {
          updatedUser = normalizeUser(data, false);
        }
      } catch (err) {
        console.warn('[Kuma Cloud] Fallback local en dbUpdateUserGarritas:', err.message);
      }
    }

    const activeSession = getSession();
    if (activeSession && activeSession.email === cleanEmail) {
      const merged = normalizeUser(
        updatedUser || {
          ...activeSession,
          garritas: safeGarritas,
          recompensas_canjeadas: safeRedeemed
        },
        false
      );
      saveSession(merged);
      return merged;
    }

    return updatedUser ? normalizeUser(updatedUser, false) : null;
  }

  /* ------------------------------------------------------------------------
     Órdenes (Web + POS-Local) con garrita_numero obligatorio
     ------------------------------------------------------------------------ */
  async function dbGetOrders(dateFilter = null) {
    if (kumaSupabaseClient) {
      try {
        let query = kumaSupabaseClient
          .from('kuma_orders')
          .select('*')
          .order('id', { ascending: true });

        if (dateFilter) {
          query = query.eq('date', dateFilter);
        }

        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          const normalized = data.map(normalizeOrderFromRow);
          if (!dateFilter) {
            writeLocal(STORAGE_KEYS.ORDERS, normalized);
          }
          return normalized;
        }
      } catch (err) {
        console.warn('[Kuma Cloud] Fallback local en dbGetOrders:', err.message);
      }
    }

    const localOrders = readLocal(STORAGE_KEYS.ORDERS, []).map(normalizeOrderFromRow);
    return dateFilter ? localOrders.filter((o) => o.date === dateFilter) : localOrders;
  }

  async function dbCreateOrder(orderPayload) {
    const existingOrders = await dbGetOrders();
    const isPos = String(orderPayload.origin || '').toLowerCase() === 'pos-local';

    let folio = orderPayload.folio;
    if (!folio) {
      if (isPos) {
        const posCount =
          existingOrders.filter((o) => String(o.folio || '').startsWith('#KUMA-POS-')).length + 1;
        folio = `#KUMA-POS-${String(posCount).padStart(3, '0')}`;
      } else {
        const webCount =
          existingOrders.filter((o) => !String(o.folio || '').startsWith('#KUMA-POS-')).length + 1;
        folio = `#KUMA-${String(webCount).padStart(3, '0')}`;
      }
    }

    const orderRecord = {
      folio,
      customer: orderPayload.customer || orderPayload.customerName || 'Mostrador',
      customerEmail: orderPayload.customerEmail || null,
      date: orderPayload.date,
      time: orderPayload.time,
      paymentMethod: orderPayload.paymentMethod,
      orderNote: orderPayload.orderNote || null,
      items: Array.isArray(orderPayload.items) ? orderPayload.items : [],
      total: Number(orderPayload.total) || 0,
      origin: orderPayload.origin || 'web',
      status: orderPayload.status || 'Recibido',
      garrita_numero: normalizeGarritaLabel(orderPayload.garrita_numero || orderPayload.huellita_numero)
    };

    if (kumaSupabaseClient) {
      try {
        const baseInsert = {
          folio: orderRecord.folio,
          customer: orderRecord.customer,
          customer_email: orderRecord.customerEmail,
          date: orderRecord.date,
          time: orderRecord.time,
          payment_method: orderRecord.paymentMethod,
          order_note: orderRecord.orderNote,
          items: orderRecord.items,
          total: orderRecord.total,
          origin: orderRecord.origin,
          status: orderRecord.status
        };

        let { data, error } = await kumaSupabaseClient
          .from('kuma_orders')
          .insert({ ...baseInsert, garrita_numero: orderRecord.garrita_numero })
          .select('*')
          .single();

        if (error) {
          const retry = await kumaSupabaseClient
            .from('kuma_orders')
            .insert({ ...baseInsert, huellita_numero: orderRecord.garrita_numero })
            .select('*')
            .single();
          data = retry.data;
          error = retry.error;
        }

        if (!error && data) {
          const synced = normalizeOrderFromRow(data);
          const localOrders = readLocal(STORAGE_KEYS.ORDERS, []);
          localOrders.push(synced);
          writeLocal(STORAGE_KEYS.ORDERS, localOrders);
          return synced;
        }
      } catch (err) {
        console.warn('[Kuma Cloud] Respaldo local en dbCreateOrder:', err.message);
      }
    }

    const localOrders = readLocal(STORAGE_KEYS.ORDERS, []);
    localOrders.push(orderRecord);
    writeLocal(STORAGE_KEYS.ORDERS, localOrders);
    return orderRecord;
  }

  async function dbUpdateOrderStatus(folio, newStatus) {
    const localOrders = readLocal(STORAGE_KEYS.ORDERS, []);
    const updatedLocal = localOrders.map((o) =>
      o.folio === folio ? { ...o, status: newStatus } : o
    );
    writeLocal(STORAGE_KEYS.ORDERS, updatedLocal);

    if (kumaSupabaseClient) {
      try {
        await kumaSupabaseClient
          .from('kuma_orders')
          .update({ status: newStatus })
          .eq('folio', folio);
      } catch (err) {
        console.warn('[Kuma Cloud] Fallback local en dbUpdateOrderStatus:', err.message);
      }
    }

    return true;
  }

  /* ------------------------------------------------------------------------
     Cortes de Caja
     ------------------------------------------------------------------------ */
  async function dbGetCashCuts(dateFilter = null) {
    if (kumaSupabaseClient) {
      try {
        let query = kumaSupabaseClient
          .from('kuma_cash_cuts')
          .select('*')
          .order('id', { ascending: true });

        if (dateFilter) {
          query = query.eq('date', dateFilter);
        }

        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          const normalized = data.map(normalizeCashCutFromRow);
          if (!dateFilter) {
            writeLocal(STORAGE_KEYS.CASH_CUTS, normalized);
          }
          return normalized;
        }
      } catch (err) {
        console.warn('[Kuma Cloud] Fallback local en dbGetCashCuts:', err.message);
      }
    }

    const localCuts = readLocal(STORAGE_KEYS.CASH_CUTS, []).map(normalizeCashCutFromRow);
    return dateFilter ? localCuts.filter((c) => c.date === dateFilter) : localCuts;
  }

  async function dbSaveCashCut(cutRecord) {
    if (kumaSupabaseClient) {
      try {
        const { data, error } = await kumaSupabaseClient
          .from('kuma_cash_cuts')
          .insert({
            cut_id: cutRecord.cutId,
            date: cutRecord.date,
            generated_at: cutRecord.generatedAt,
            tx_count: cutRecord.txCount,
            total_day: cutRecord.totalDay,
            total_cash: cutRecord.totalCash,
            total_card: cutRecord.totalCard,
            hourly_average: cutRecord.hourlyAverage,
            hourly_rows: cutRecord.hourlyRows,
            ticket_text: cutRecord.ticketText
          })
          .select('*')
          .single();

        if (!error && data) {
          const synced = normalizeCashCutFromRow(data);
          const localCuts = readLocal(STORAGE_KEYS.CASH_CUTS, []);
          localCuts.push(synced);
          writeLocal(STORAGE_KEYS.CASH_CUTS, localCuts);
          return synced;
        }
      } catch (err) {
        console.warn('[Kuma Cloud] Respaldo local en dbSaveCashCut:', err.message);
      }
    }

    const localCuts = readLocal(STORAGE_KEYS.CASH_CUTS, []);
    localCuts.push(cutRecord);
    writeLocal(STORAGE_KEYS.CASH_CUTS, localCuts);
    return cutRecord;
  }

  const kumaCloud = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    isSupabaseConfigured,
    getSession,
    saveSession,
    clearSession,
    dbRegisterUser,
    dbSendSignupOtp,
    dbVerifySignupOtp,
    dbLoginUser,
    dbGetUsers,
    dbGetUserByEmail,
    dbUpdateUserGarritas,
    dbCreateOrder,
    dbGetOrders,
    dbUpdateOrderStatus,
    dbSaveCashCut,
    dbGetCashCuts
  };

  window.kumaCloud = kumaCloud;
  Object.assign(window, {
    dbRegisterUser,
    dbSendSignupOtp,
    dbVerifySignupOtp,
    dbLoginUser,
    dbGetUsers,
    dbGetUserByEmail,
    dbUpdateUserGarritas,
    dbCreateOrder,
    dbGetOrders,
    dbUpdateOrderStatus,
    dbSaveCashCut,
    dbGetCashCuts
  });
})();

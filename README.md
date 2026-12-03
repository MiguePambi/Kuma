# Kuma • Dulce & Natural — Plataforma Web, POS y Boleto de Garritas

Plataforma digital integral para **Kuma • Dulce & Natural**, emprendimiento universitario de postres artesanales y bebidas de cacao en la **Universidad Anáhuac Oaxaca**.

El proyecto reúne en una arquitectura ligera y sin dependencias de compilación:
1. **Tienda Web (`index.html`, `styles.css`, `app.js`):** Menú interactivo de crepas, waffles, chocomio y combos (`Combo Kuma Individual` y `Combo Kuma Pareja`), carrito deslizable, personalización con ingredientes extras y bolas de helado (Vainilla / Chocolate), autenticación de clientes con verificación por código de 6 dígitos y **Boleto Digital de Garritas Kuma**.
2. **Panel de Trabajadores / Punto de Venta (`pos.html`, `pos.js`):** Venta rápida en mostrador, cobro en efectivo o tarjeta, asociación opcional de ventas a clientes frecuentes, canje de premios en mostrador, historial unificado Web + Local con columna de Garritas, seguimiento de clientes registrados y corte de caja por hora.
3. **Capa Híbrida Cloud + Local (`supabase-config.js`):** Sincronización en la nube con **Supabase** y respaldo automático transparente en `localStorage` cuando aún no se configuran credenciales reales o cuando no hay conexión.

---

## Stack Tecnológico

- **Frontend:** HTML5 semántico, CSS3 moderno (variables de diseño, Grid, Flexbox, diseño responsivo) y JavaScript Vanilla ES6+.
- **Base de datos y Auth:** Supabase JS v2 vía CDN (`@supabase/supabase-js@2`).
- **Persistencia Híbrida:** `window.kumaCloud` (`supabase-config.js`) con sincronización automática a las tablas `kuma_users`, `kuma_orders` y `kuma_cash_cuts`, más fallback seguro a `localStorage`.
- **Tipografía:** Google Fonts (`Fredoka` y `Nunito`).

---

## Boleto Digital de Garritas Kuma

El programa de lealtad está diseñado con un impulso inicial al registrarse y premios frecuentes cada 5 compras:

- **5 espacios de garrita de oso** en el boleto digital (`5/5`).
- **2 Garritas gratis al crear cuenta (`2/5`):** Cada cuenta nueva arranca automáticamente con 2 garritas de oso de regalo marcadas en su primer boleto, por lo que únicamente necesita **3 compras reales** para completar su primer premio (`5/5`).
- **Avance por compra (`+1 garrita`):** Cada compra pagada desde la tienda web (con sesión iniciada) o asignada al cliente frecuente desde el POS suma `+1 garrita` hasta llegar a `5/5`.
- **Premio cada `5/5` garritas:** Al completar las 5 garritas, el cliente desbloquea **1 Crepa Sencilla o 1 Waffle Sencillo GRATIS (`$0 MXN` base)** con base dulce y 1 fruta incluida.
  - Si el cliente agrega ingredientes extra o toppings adicionales (helado, fruta extra, nuez, galleta Oreo, etc.), el sistema cobra únicamente **`$10 MXN` por cada ingrediente extra** seleccionado.
- **Reinicio a `0/5` tras el canje:** Al confirmar el pedido de premio `5/5`, el boleto reinicia en **`0/5`** para el siguiente ciclo (requiriendo 5 compras para el próximo premio) e incrementa el contador `recompensas_canjeadas` del cliente.

---

## Configuración de Supabase (Base de Datos Real)

Mientras `SUPABASE_URL` y `SUPABASE_ANON_KEY` conserven los valores de ejemplo en [`supabase-config.js`](supabase-config.js), toda la aplicación funciona localmente con `localStorage`. Para activar la sincronización en la nube entre dispositivos:

### 1. Crear proyecto y ejecutar el SQL en Supabase

En tu proyecto de [Supabase](https://supabase.com), abre **SQL Editor → New Query** y ejecuta el siguiente script completo:

```sql
-- ============================================================================
-- KUMA • DULCE & NATURAL — ESQUEMA DE BASE DE DATOS EN SUPABASE
-- ============================================================================

-- 1. Tabla de clientes y Boleto de Garritas (inicia con 2 garritas gratis al crear cuenta)
create table if not exists public.kuma_users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  password_hash text not null,
  garritas integer not null default 2 check (garritas >= 0 and garritas <= 5),
  recompensas_canjeadas integer not null default 0 check (recompensas_canjeadas >= 0),
  created_at timestamptz not null default now()
);

-- 2. Tabla unificada de pedidos (Tienda Web + POS Local)
create table if not exists public.kuma_orders (
  id uuid primary key default gen_random_uuid(),
  folio text not null unique,
  customer text not null,
  customer_email text references public.kuma_users(email) on update cascade on delete set null,
  date text not null,
  time text not null,
  payment_method text not null,
  order_note text,
  items jsonb not null default '[]'::jsonb,
  total numeric not null default 0,
  origin text not null default 'web',
  status text not null default 'Recibido',
  garrita_numero text default 'Sin cuenta (Invitado)',
  created_at timestamptz not null default now()
);

-- 3. Tabla de cortes de caja por turno / fecha
create table if not exists public.kuma_cash_cuts (
  id uuid primary key default gen_random_uuid(),
  cut_id text not null unique,
  date text not null,
  generated_at text not null,
  tx_count integer not null default 0,
  total_day numeric not null default 0,
  total_cash numeric not null default 0,
  total_card numeric not null default 0,
  hourly_average numeric not null default 0,
  hourly_rows jsonb not null default '[]'::jsonb,
  ticket_text text not null,
  created_at timestamptz not null default now()
);

-- Índices recomendados para consultas rápidas del POS
create index if not exists idx_kuma_orders_date on public.kuma_orders(date);
create index if not exists idx_kuma_orders_email on public.kuma_orders(customer_email);
create index if not exists idx_kuma_cash_cuts_date on public.kuma_cash_cuts(date);

-- Políticas RLS abiertas para prototipo académico/operación directa con anon key
alter table public.kuma_users enable row level security;
alter table public.kuma_orders enable row level security;
alter table public.kuma_cash_cuts enable row level security;

drop policy if exists "Kuma users full access" on public.kuma_users;
create policy "Kuma users full access"
  on public.kuma_users for all
  using (true)
  with check (true);

drop policy if exists "Kuma orders full access" on public.kuma_orders;
create policy "Kuma orders full access"
  on public.kuma_orders for all
  using (true)
  with check (true);

drop policy if exists "Kuma cash cuts full access" on public.kuma_cash_cuts;
create policy "Kuma cash cuts full access"
  on public.kuma_cash_cuts for all
  using (true)
  with check (true);
```

> **Si ya habías ejecutado el script SQL anterior en Supabase:** puedes actualizar tus tablas existentes ejecutando en el SQL Editor:
> ```sql
> alter table public.kuma_users rename column huellitas to garritas;
> update public.kuma_users set garritas = least(garritas, 5);
> alter table public.kuma_users drop constraint if exists kuma_users_huellitas_check;
> alter table public.kuma_users add constraint kuma_users_garritas_check check (garritas >= 0 and garritas <= 5);
> alter table public.kuma_orders rename column huellita_numero to garrita_numero;
> ```

### 2. Configurar el envío de código de 6 dígitos (OTP) por correo

Para que los correos de verificación envíen el código numérico de 6 dígitos desde Supabase:

1. En el panel de Supabase ve a **Authentication → Email Templates**.
2. Edita las plantillas **Confirm signup** y **Magic Link** para mostrar explícitamente el token `{{ .Token }}`, por ejemplo:

```html
<h2>Bienvenido a Kuma • Dulce & Natural 🐾</h2>
<p>Tu código de verificación de 6 dígitos para activar tu Boleto de Garritas (con 2 garritas de oso de regalo) es:</p>
<p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #2D5A3C;">
  {{ .Token }}
</p>
<p>Ingrésalo en la tienda web para completar tu registro.</p>
```

### 3. Pegar tus credenciales en `supabase-config.js`

Abre [`supabase-config.js`](supabase-config.js) y reemplaza las constantes en las líneas 16-17 con los datos de **Project Settings → API** de Supabase:

```js
const SUPABASE_URL = 'https://TU-PROYECTO.supabase.co';
const SUPABASE_ANON_KEY = 'TU_SUPABASE_ANON_KEY';
```

---

## Estructura de Archivos

```text
kuma_pagina/
├── index.html          # Tienda web pública + Mi Boleto Kuma + Checkout
├── styles.css          # Sistema visual completo (paleta Kuma y componentes)
├── data.js             # Catálogo oficial, precios, combos e ingredientes
├── supabase-config.js  # Cliente híbrido Supabase + localStorage fallback
├── app.js              # Lógica de la tienda, carrito, OTP y Boleto de Garritas
├── pos.html            # Panel de Trabajadores / Punto de Venta (POS)
├── pos.js              # Cobro rápido, historial Web/Local, clientes y corte de caja
├── assets/             # Logotipos transparentes y fotografías del menú
└── README.md           # Documentación técnica y script SQL
```

---

## Nota de Transparencia sobre Inteligencia Artificial

El diseño interactivo, la arquitectura híbrida con Supabase + `localStorage`, el sistema de fidelización **Boleto de Garritas Kuma** y la documentación de este repositorio fueron desarrollados con asistencia de inteligencia artificial como herramienta de ingeniería y diseño UI/UX, validando flujos de compra, personalización y operación de punto de venta de extremo a extremo.

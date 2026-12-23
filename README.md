# Familia Tombsworn — Asistencia raid

Web estática para confirmar asistencia a raids del grupo: varias convocatorias
a la vez (título propio, día y hora de inicio/fin), cada una con su recuento,
resumen por estado y roles, tarjetas con foto de los 7 participantes,
selector **voy / no voy / quizás / llego tarde**, rol (tanque/sanador/DPS),
nota, distintivo VOY y círculo de grupo confirmado.

Participantes: William (Guille, paladín no-muerto), Zekken (Roberto, pícaro
no-muerto), Jenara (Daniel Quesada, cazador orco), Tertuliana (Javier Jerez,
paladín no-muerto), Monolita (Manolito, druida Skyborne), Kanutova
(sacerdote no-muerto) y Js (cazador orco).

## Tecnología

- **HTML5** (`index.html`): estructura de la página y pantalla de acceso con
  contraseña del grupo.
- **CSS3** (`style.css`): diseño oscuro/dorado, tarjetas de personaje y
  círculo de grupo confirmado; responsive para móvil y escritorio.
- **JavaScript vanilla** (`script.js`, sin frameworks ni dependencias):
  lógica de convocatorias y respuestas, contraseña comprobada con hash
  SHA-256 (`crypto.subtle`), sesión en `sessionStorage` y datos en
  `localStorage` en modo local.
- **Supabase (PostgreSQL)** opcional: base de datos online gratuita para el
  estado compartido, consumida desde el navegador con su API REST (`fetch`)
  y refresco por polling.
- **GitHub Pages**: alojamiento estático de la página.

## Archivos

- `index.html`, `style.css`, `script.js` — la app (sin dependencias).
- `images/` — retratos de los 7 personajes.

## Modo local vs. modo compartido

Al principio de `script.js` hay un objeto `CONFIG`:

- **Sin configurar** (`supabaseUrl` y `supabaseAnonKey` vacíos): modo local,
  los datos se guardan en `localStorage` de cada navegador. Sirve para probar.
- **Configurado con Supabase**: estado compartido de verdad. Todos entran por
  el mismo enlace, marcan su asistencia y el resto lo ve reflejado (la página
  se refresca sola cada pocos segundos).

## Activar el estado compartido con Supabase (gratis)

1. Crea una cuenta y un proyecto en <https://supabase.com> (plan gratuito).
2. En el proyecto, abre **SQL Editor** y ejecuta este SQL:

```sql
create table if not exists public.convocatorias (
  id uuid primary key,
  titulo text not null,
  dia date,
  hora_inicio time,
  hora_fin time,
  archivada boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.respuestas (
  id bigint generated always as identity primary key,
  convocatoria_id uuid not null references public.convocatorias(id) on delete cascade,
  participante text not null,
  estado text not null default '',
  rol text not null default '',
  nota text not null default '',
  unique (convocatoria_id, participante)
);

alter table public.convocatorias enable row level security;
alter table public.respuestas enable row level security;

-- Políticas abiertas: cualquiera con el enlace puede leer y marcar.
-- Es un grupo de amigos; si algún día hace falta, se añade un código
-- personal por participante y se cierran estas políticas.
create policy "grupo lee convocatorias"   on public.convocatorias for select using (true);
create policy "grupo crea convocatorias"  on public.convocatorias for insert with check (true);
create policy "grupo edita convocatorias" on public.convocatorias for update using (true) with check (true);
create policy "grupo borra convocatorias" on public.convocatorias for delete using (true);

create policy "grupo lee respuestas"   on public.respuestas for select using (true);
create policy "grupo crea respuestas"  on public.respuestas for insert with check (true);
create policy "grupo edita respuestas" on public.respuestas for update using (true) with check (true);
create policy "grupo borra respuestas" on public.respuestas for delete using (true);
```

3. En **Project Settings → API** copia la **Project URL** y la clave
   **anon public**, y pégalas en `CONFIG` al principio de `script.js`:

```js
const CONFIG = {
  supabaseUrl: 'https://TU-PROYECTO.supabase.co',
  supabaseAnonKey: 'TU-CLAVE-ANON-PUBLIC',
  pollMs: 5000
};
```

La clave anon es pública por diseño: lo que protege los datos son las
políticas RLS de arriba (abiertas a propósito para el grupo).

## Publicar en GitHub Pages

1. Sube esta carpeta a un repositorio de GitHub (por ejemplo
   `familia-tombsworn`), con `index.html` en la raíz del repo o de la
   carpeta publicada.
2. En el repo: **Settings → Pages → Build and deployment → Deploy from a
   branch**, rama `main` y carpeta `/ (root)` (o la carpeta donde esté
   `index.html`).
3. GitHub dará una URL tipo
   `https://TU-USUARIO.github.io/familia-tombsworn/`. Ese es el enlace que
   se pasa al grupo de WhatsApp: cada uno entra, busca su personaje y marca
   si va; el resto lo ve reflejado en la misma página.

> Nota: GitHub Pages solo sirve la página; el estado compartido vive en
> Supabase. Sin Supabase configurado, cada visitante vería solo sus propios
> cambios (modo local).

## Probar en local

Abre `index.html` en el navegador, o sirve la carpeta:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

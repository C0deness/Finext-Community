# Conectar Finext Community a un servidor propio

Finext Community es un cliente (Electron/web) que habla por **WebSocket** con un **hub** compartido. El estado del espacio (canales, mensajes, tareas, firmas, fichajes, etc.) vive en ese hub. Varios PCs deben apuntar a la **misma URL**.

## Arquitectura rápida

| Pieza | Rol |
|-------|-----|
| App instalada / `electron .` | Cliente UI. Por defecto intenta `ws://127.0.0.1:47910`. |
| Hub (`electron/hub.cjs` o `server/`) | Servidor WebSocket + persistencia. |
| Preferencias → Servidor | Guarda la URL del hub en `localStorage` (`finext-community-hub-url`). |
| Variable `VITE_FINEEXT_HUB_URL` | Fija la URL en build (opcional). |

Puerto por defecto: **47910**.

---

## Opción A — Hub remoto en vuestro VPS (recomendado para el equipo)

### 1. Desplegar el hub

En el VPS (Node 20+):

```bash
cd /opt/finext-community   # o el path del repo
FINEEXT_HUB_HOST=0.0.0.0 \
FINEEXT_HUB_PORT=47910 \
FINEEXT_DATA_DIR=/var/lib/finext-community \
node server/index.cjs
```

Con Docker (desde la raíz del repo):

```bash
docker compose up -d --build
```

Comprobar salud:

```bash
curl http://TU_IP:47910/health
```

Abrir **47910/tcp** en el firewall del VPS (y en el proveedor cloud).

### 2. TLS (producción)

Delante del hub poned Nginx/Caddy con certificado y proxy WebSocket a `127.0.0.1:47910`. Los clientes usarán:

```text
wss://community.vudominio.com
```

Sin TLS en LAN interna podéis usar `ws://IP:47910` (menos seguro fuera de VPN).

### 3. Configurar cada cliente

1. Abrir Finext Community.
2. **Más → Preferencias**.
3. En **Servidor Finext Community** poner por ejemplo:
   - `ws://2.25.7.126:47910` (VPS actual documentado), o
   - `wss://community.vudominio.com`
4. Guardar / reconectar. El indicador de estado debe pasar a **Conectado**.

### 4. Cliente Electron sin hub local

Si todos apuntan al VPS, evitad levantar el hub embebido en cada PC:

```bash
set FINEEXT_REMOTE_HUB=1
# o FINEEXT_SKIP_LOCAL_HUB=1
Finext Community.exe
```

Así no pelean por el puerto 47910 en local.

### 5. Build con hub fijo

```bash
set VITE_FINEEXT_HUB_URL=wss://community.vudominio.com
npm run dist:win
```

---

## Opción B — Solo un PC (hub local)

Sin VPS: el primer PC que abre la app arranca el hub en `127.0.0.1:47910`. Otros PCs de la misma LAN pueden usar `ws://IP_DEL_PC:47910` **solo si** el hub escucha en `0.0.0.0`:

```bash
set FINEEXT_HUB_HOST=0.0.0.0
```

En instaladores normales el hub local suele quedar en loopback; para multi-PC de verdad usad **Opción A**.

---

## Checklist de puesta en marcha (equipo Finext)

1. [ ] Hub arriba en VPS (`/health` OK).
2. [ ] Firewall 47910 (o 443 si usáis `wss`).
3. [ ] Preferencias de cada usuario con la misma URL.
4. [ ] Login Finext (staff) funciona contra el mismo backend de identidad.
5. [ ] Probar mensaje en `#general` desde dos PCs.
6. [ ] Probar firmas / fichajes / panel diario con datos sincronizados.
7. [ ] Backup de `FINEEXT_DATA_DIR` (volcado periódico).

---

## VPS Finext (referencia actual)

- Hostinger KVM: `2.25.7.126` (`srv2160546.hstgr.cloud`)
- URL sugerida en la app: `ws://2.25.7.126:47910`

Más detalle operativo: `server/README.md`.

---

## Fallos habituales

| Síntoma | Qué mirar |
|---------|-----------|
| “Reconectando” eterno | Firewall, hub caído, URL mal escrita (`ws://` vs `wss://`). |
| Dos espacios distintos | Cada cliente apunta a un hub diferente (local vs VPS). |
| Puerto ocupado en PC | Otro proceso/hub local; usad `FINEEXT_REMOTE_HUB=1`. |
| Auth error al conectar | Credenciales Finext / sesión; el hub puede forzar re-login. |

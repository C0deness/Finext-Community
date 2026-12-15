# INSTRUCCIONES — Alojar Finext Community en un VPS Hostinger

Documento operativo para desplegar el **hub** de Finext Community en un VPS propio (Hostinger KVM), mantenerlo estable y conectar a todos los clientes del equipo a la misma instancia.

| Campo | Valor |
|-------|--------|
| Versión del documento | 1.0 · diciembre 2026 |
| App relacionada | Finext Community ≥ 1.20 |
| VPS de referencia | Hostinger KVM · `2.25.7.126` · `srv2160546.hstgr.cloud` |
| Puerto del hub | **47910** (TCP) |
| Entrada del servidor | `server/index.cjs` (usa `electron/hub.cjs`) |
| Persistencia | Directorio `FINEEXT_DATA_DIR` → archivo `workspace.json` |

---

## Índice

1. [Qué estamos alojando (y qué no)](#1-qué-estamos-alojando-y-qué-no)
2. [Glosario — conceptos necesarios](#2-glosario--conceptos-necesarios)
3. [Arquitectura del sistema](#3-arquitectura-del-sistema)
4. [Requisitos previos](#4-requisitos-previos)
5. [Acceso al VPS Hostinger](#5-acceso-al-vps-hostinger)
6. [Preparación del sistema (Ubuntu)](#6-preparación-del-sistema-ubuntu)
7. [Despliegue del hub — método A: Node + systemd (recomendado)](#7-despliegue-del-hub--método-a-node--systemd-recomendado)
8. [Despliegue del hub — método B: Docker Compose](#8-despliegue-del-hub--método-b-docker-compose)
9. [Firewall (Hostinger + ufw)](#9-firewall-hostinger--ufw)
10. [TLS / HTTPS con Nginx (producción)](#10-tls--https-con-nginx-producción)
11. [Configurar los clientes Finext Community](#11-configurar-los-clientes-finext-community)
12. [Verificación y checklist de puesta en marcha](#12-verificación-y-checklist-de-puesta-en-marcha)
13. [Copias de seguridad](#13-copias-de-seguridad)
14. [Actualizar el hub](#14-actualizar-el-hub)
15. [Operación diaria y monitorización](#15-operación-diaria-y-monitorización)
16. [Fallos habituales y diagnóstico](#16-fallos-habituales-y-diagnóstico)
17. [Referencia rápida de variables y URLs](#17-referencia-rápida-de-variables-y-urls)
18. [Anexo — seguridad mínima recomendada](#18-anexo--seguridad-mínima-recomendada)

---

## 1. Qué estamos alojando (y qué no)

Finext Community tiene **dos piezas**:

| Pieza | Dónde vive | Qué hace |
|-------|------------|----------|
| **Cliente** (app de escritorio Electron) | En cada PC del equipo | UI: chat, voz, anuncios, directorio, firmas, panel diario… |
| **Hub** (servidor WebSocket) | En el **VPS** | Guarda y sincroniza el estado del espacio entre todos los clientes |

En el VPS **solo se aloja el hub**. No se “instala” la interfaz gráfica de Electron en el servidor. Los usuarios siguen usando el instalador Windows/macOS; cada uno apunta Preferencias → Servidor a la URL del VPS.

### Por qué hace falta un VPS

- Sin hub compartido, cada PC tendría su propio espacio local (datos distintos).
- Con un hub en el VPS, **un solo `workspace.json`** es la fuente de verdad: canales, mensajes, anuncios, fichajes, firmas, KB, etc.
- El VPS está encendido 24/7; no depende de que un compañero deje su portátil abierto.

### Analogía sencilla

Pensad en WhatsApp Web / Discord:

- La **app** es la ventana que abrís en el PC.
- El **hub** es el “servidor de Discord”: ahí viven los canales y los mensajes.
- Si dos personas apuntan a **distintos** hubs, verán **dos comunidades distintas**.

---

## 2. Glosario — conceptos necesarios

### Infraestructura

| Término | Definición |
|---------|------------|
| **VPS** (*Virtual Private Server*) | Servidor virtual alquilado en la nube. Tenéis root/SSH como si fuera un PC Linux remoto. En Hostinger suele llamarse **KVM**. |
| **KVM** | Tecnología de virtualización. Un “VPS KVM” es una máquina virtual con recursos dedicados (CPU, RAM, disco). |
| **hPanel** | Panel web de Hostinger para gestionar el VPS: encendido, IP, contraseña root, firewall, DNS, etc. |
| **SSH** (*Secure Shell*) | Protocolo para entrar al VPS por terminal de forma cifrada. Ejemplo: `ssh root@2.25.7.126`. |
| **IP pública** | Dirección con la que Internet llega a vuestro VPS. Referencia Finext: `2.25.7.126`. |
| **Hostname** | Nombre de máquina. Referencia: `srv2160546.hstgr.cloud`. |
| **Puerto** | “Puerta” numérica de un servicio. El hub usa **47910/TCP**. SSH usa **22**. HTTPS usa **443**. |
| **Firewall** | Filtro de tráfico entrante/saliente. Si el puerto 47910 no está abierto, los clientes no conectan aunque el hub esté bien. |
| **DNS** | Traduce un dominio (`community.vudominio.com`) a una IP. Necesario si queréis `wss://…` con certificado. |

### Software y procesos

| Término | Definición |
|---------|------------|
| **Node.js** | Runtime de JavaScript en el servidor. El hub es un programa Node. Usad **Node 20 LTS** (mínimo 18). |
| **npm** | Gestor de paquetes de Node. Sirve para instalar la dependencia `ws`. |
| **Proceso** | Programa en ejecución. El hub es un proceso Node que debe quedar **siempre activo**. |
| **systemd** | Sistema de servicios de Linux. Permite que el hub arranque solo al reiniciar el VPS y se reinicie si cae. |
| **Docker** | Contenedores aislados. Alternativa a instalar Node a mano: `docker compose up -d`. |
| **Docker Compose** | Orquestación de un (o varios) contenedores desde un fichero `docker-compose.yml`. |
| **Volumen** | Disco persistente del contenedor. Sin volumen, al recrear el contenedor **perderíais** `workspace.json`. |

### Red y protocolos

| Término | Definición |
|---------|------------|
| **HTTP** | Protocolo web clásico. El hub expone `/health` por HTTP para comprobar que está vivo. |
| **WebSocket** | Conexión **persistente** bidireccional (no es “una petición y se acaba”). Los clientes mantienen un socket abierto con el hub. |
| **`ws://`** | WebSocket **sin** cifrado. Válido en pruebas o LAN/VPN. Ejemplo: `ws://2.25.7.126:47910`. |
| **`wss://`** | WebSocket **con** TLS (cifrado). Recomendado en Internet abierta. Ejemplo: `wss://community.vudominio.com`. |
| **TLS / SSL** | Capa de cifrado (certificados Let’s Encrypt, etc.). Imprescindible para `wss://`. |
| **Nginx** | Servidor / *reverse proxy*. Se pone delante del hub: escucha 443, termina TLS y reenvía el WebSocket a `127.0.0.1:47910`. |
| **Reverse proxy** | Programa que recibe el tráfico externo y lo reenvía a un servicio interno. El cliente habla con Nginx; Nginx habla con el hub. |
| **Loopback / localhost** | `127.0.0.1` — solo procesos de la **misma máquina**. Si el hub escucha solo ahí, **Internet no llega**. |
| **`0.0.0.0`** | Escuchar en **todas** las interfaces de red. En el VPS el hub debe usar `FINEEXT_HUB_HOST=0.0.0.0` (o quedar detrás de Nginx en localhost). |
| **Health check** | Endpoint de salud. Aquí: `GET /health` → JSON `{ ok: true, … }`. |

### Conceptos propios de Finext Community

| Término | Definición |
|---------|------------|
| **Hub** | Servidor de sincronización (`electron/hub.cjs` arrancado vía `server/index.cjs`). |
| **Cliente** | App Electron instalada en el PC. |
| **Workspace** | Espacio de trabajo (canales, mensajes, módulos). Persistido en `workspace.json`. |
| **Snapshot** | Foto completa del estado que el hub envía al cliente al conectar. |
| **URL del hub** | Dirección que cada cliente guarda en Preferencias (`localStorage` clave `finext-community-hub-url`). |
| **Hub local embebido** | Al abrir la app sin modo remoto, Electron puede levantar un hub en `127.0.0.1:47910`. Con VPS, conviene **desactivarlo** (`FINEEXT_REMOTE_HUB=1`). |
| **`FINEEXT_DATA_DIR`** | Carpeta donde el hub guarda datos. En VPS recomendamos `/var/lib/finext-community`. |
| **Staff / login Finext** | La identidad de usuarios se obtiene del ecosistema Finext (staff); el hub sincroniza miembros del equipo. |

---

## 3. Arquitectura del sistema

```text
┌─────────────────────┐         WebSocket          ┌──────────────────────────────┐
│  PC Néstor          │  ws:// o wss:// …:47910    │  VPS Hostinger               │
│  Finext Community   │ ─────────────────────────► │                              │
│  (cliente Electron) │                            │  ┌────────────────────────┐  │
└─────────────────────┘                            │  │ Nginx (opcional TLS)   │  │
                                                   │  │ :443 → proxy_pass      │  │
┌─────────────────────┐                            │  └───────────┬────────────┘  │
│  PC Roberto         │ ─────────────────────────► │              │                │
│  Finext Community   │                            │              ▼                │
└─────────────────────┘                            │  ┌────────────────────────┐  │
                                                   │  │ Hub Node               │  │
┌─────────────────────┐                            │  │ 0.0.0.0:47910          │  │
│  Otros PCs…         │ ─────────────────────────► │  │ /health + WebSocket    │  │
└─────────────────────┘                            │  └───────────┬────────────┘  │
                                                   │              │                │
                                                   │              ▼                │
                                                   │  /var/lib/finext-community/  │
                                                   │       workspace.json         │
                                                   └──────────────────────────────┘
```

### Flujo al abrir la app

1. El usuario inicia sesión (perfil Finext).
2. El cliente abre un WebSocket a la URL configurada.
3. Envía `{ type: "hello", user: … }`.
4. El hub responde con un **snapshot** del workspace.
5. Cualquier cambio (mensaje, anuncio, fichaje…) se aplica en el hub, se **guarda** en disco y se **repite** a los demás clientes conectados.

### Qué archivos importan en el repo

| Ruta | Rol |
|------|-----|
| `server/index.cjs` | Arranque cloud del hub. |
| `electron/hub.cjs` | Lógica del hub (WebSocket, estado, persistencia). |
| `server/Dockerfile` | Imagen Docker del hub. |
| `docker-compose.yml` | Orquestación Docker. |
| `docs/SERVIDOR.md` | Resumen corto (complementario a este documento). |

---

## 4. Requisitos previos

### En el VPS

- [ ] VPS Hostinger activo (Ubuntu 22.04 o 24.04 LTS recomendado).
- [ ] Acceso **SSH** (usuario `root` o sudo).
- [ ] Al menos **1 GB RAM** libre (2 GB+ más cómodo).
- [ ] Disco suficiente para `workspace.json` + backups (el JSON crece con mensajes/adjuntos en base64).
- [ ] IP pública conocida (referencia: `2.25.7.126`).

### En vuestro PC (para administrar)

- [ ] Cliente SSH: terminal de Windows 11, PowerShell, Windows Terminal, o PuTTY.
- [ ] Acceso al repo GitHub `Finext-Community` (o copia del código).
- [ ] (Opcional) Dominio apuntando a la IP del VPS si vais a usar `wss://`.

### En cada PC del equipo (clientes)

- [ ] Finext Community instalada (Setup reciente, idealmente ≥ 1.20).
- [ ] Misma URL de hub en Preferencias.
- [ ] Credenciales de login Finext válidas.

### Software que instalaremos en el VPS (método A)

- Node.js **20 LTS**
- npm
- (opcional) Nginx + Certbot para TLS
- git (para clonar/actualizar el repo)

---

## 5. Acceso al VPS Hostinger

### 5.1 Desde hPanel

1. Entrad en [hPanel](https://hpanel.hostinger.com) → **VPS**.
2. Seleccionad la máquina (`srv2160546.hstgr.cloud` / IP `2.25.7.126`).
3. Anotad:
   - IP pública
   - Estado (Running)
   - Sistema operativo
4. Si no tenéis SSH configurado: **SSH access** / contraseña root / claves SSH.
5. Revisad **Firewall** del VPS (reglas Hostinger). Más adelante debéis permitir **47910/TCP** (o solo **443** si usáis Nginx + `wss`).

### 5.2 Conectar por SSH

Desde PowerShell o terminal:

```bash
ssh root@2.25.7.126
```

La primera vez confirmaréis la huella del servidor (`yes`).

Si usáis usuario no-root:

```bash
ssh usuario@2.25.7.126
sudo -i
```

### 5.3 Comprobar que el VPS responde

```bash
uname -a
hostname
ip a
```

Deberíais ver Linux, el hostname Hostinger y la IP.

---

## 6. Preparación del sistema (Ubuntu)

Ejecutad como root (o con `sudo`).

### 6.1 Actualizar paquetes

```bash
apt update && apt upgrade -y
```

### 6.2 Instalar utilidades básicas

```bash
apt install -y curl ca-certificates gnupg git ufw
```

### 6.3 Instalar Node.js 20 (NodeSource)

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs
node -v   # debe mostrar v20.x
npm -v
```

### 6.4 Crear usuario de servicio (recomendado)

No hace falta, pero es buena práctica no correr el hub como root:

```bash
adduser --system --group --home /var/lib/finext-community finext
mkdir -p /var/lib/finext-community /opt/finext-community
chown -R finext:finext /var/lib/finext-community
```

---

## 7. Despliegue del hub — método A: Node + systemd (recomendado)

Este método es el más transparente para operar, logs y backups.

### 7.1 Obtener el código en el VPS

**Opción con Git (ideal):**

```bash
cd /opt
git clone https://github.com/C0deness/Finext-Community.git finext-community
# Si el repo tiene el código en subcarpeta:
# cd finext-community/finext-community
cd /opt/finext-community
```

> Ajustad la ruta real según dónde esté el `package.json` del proyecto (carpeta que contiene `server/` y `electron/`). En este monorepo suele ser la carpeta `finext-community/`.

**Opción sin Git:** subid por `scp`/`sftp` el directorio del proyecto (sin `node_modules`, sin `release/*.exe`).

```powershell
# Desde vuestro PC (PowerShell), ejemplo:
scp -r "C:\Users\nesto\Desktop\TODO FINEXT Y TUCOXE\Finext Community\finext-community" root@2.25.7.126:/opt/finext-community
```

### 7.2 Instalar dependencia del hub

El hub necesita el paquete `ws`:

```bash
cd /opt/finext-community
npm install --omit=dev ws@8.18.3
```

No hace falta instalar Electron ni Vite en el VPS: solo corre el hub.

### 7.3 Probar arranque manual

```bash
mkdir -p /var/lib/finext-community
FINEEXT_HUB_HOST=0.0.0.0 \
FINEEXT_HUB_PORT=47910 \
FINEEXT_DATA_DIR=/var/lib/finext-community \
node server/index.cjs
```

Deberíais ver algo como:

```text
[hub] listening on 0.0.0.0:47910
Finext Community Hub listo en ws://0.0.0.0:47910
```

En **otra** sesión SSH (dejad el hub corriendo):

```bash
curl -s http://127.0.0.1:47910/health
```

Respuesta esperada (JSON):

```json
{"ok":true,"service":"finext-community-hub","clients":0,...}
```

Parad la prueba con `Ctrl+C`.

### 7.4 Crear servicio systemd

Fichero `/etc/systemd/system/finext-community-hub.service`:

```ini
[Unit]
Description=Finext Community Hub
After=network.target
Wants=network-online.target

[Service]
Type=simple
User=finext
Group=finext
WorkingDirectory=/opt/finext-community
Environment=NODE_ENV=production
Environment=FINEEXT_HUB_HOST=0.0.0.0
Environment=FINEEXT_HUB_PORT=47910
Environment=FINEEXT_DATA_DIR=/var/lib/finext-community
ExecStart=/usr/bin/node server/index.cjs
Restart=always
RestartSec=3
# Límites razonables
LimitNOFILE=65535

# Seguridad básica
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

> Si el código está en `/opt/finext-community/finext-community`, cambiad `WorkingDirectory` en consecuencia.  
> Si preferís correr como `root`, cambiad `User=`/`Group=` y asegurado permisos del data dir.

Permisos y arranque:

```bash
chown -R finext:finext /opt/finext-community /var/lib/finext-community
systemctl daemon-reload
systemctl enable --now finext-community-hub
systemctl status finext-community-hub --no-pager
```

Logs en vivo:

```bash
journalctl -u finext-community-hub -f
```

### 7.5 Comprobar desde fuera del VPS

Desde vuestro PC (con el firewall ya abierto; ver sección 9):

```bash
curl -s http://2.25.7.126:47910/health
```

Si responde JSON con `"ok":true`, el hub es alcanzable en Internet.

---

## 8. Despliegue del hub — método B: Docker Compose

Útil si ya usáis Docker en el VPS o queréis aislamiento.

### 8.1 Instalar Docker (Ubuntu)

```bash
curl -fsSL https://get.docker.com | sh
systemctl enable --now docker
docker --version
docker compose version
```

### 8.2 Arrancar

En la raíz del proyecto (donde está `docker-compose.yml`):

```bash
cd /opt/finext-community
docker compose up -d --build
docker compose ps
docker compose logs -f finext-hub
```

El compose del repo:

- Expone `47910:47910`
- Monta el volumen `finext_hub_data` → `/data` dentro del contenedor
- Reinicia con `unless-stopped`

### 8.3 Health

```bash
curl -s http://127.0.0.1:47910/health
```

### 8.4 Comandos útiles Docker

```bash
docker compose restart
docker compose down          # para el contenedor (el volumen de datos se conserva)
docker compose up -d --build # tras actualizar código
docker volume ls | grep finext
```

---

## 9. Firewall (Hostinger + ufw)

Sin abrir el puerto, el hub puede estar perfecto **dentro** del VPS y fallar **desde** los PCs.

### 9.1 Firewall de Hostinger (hPanel)

1. VPS → **Firewall**.
2. Aseguraos de tener reglas **ACCEPT** para:
   - **22/TCP** (SSH) — no os quedéis fuera.
   - **47910/TCP** — hub Finext Community (si exponéis el puerto en bruto).
   - **80/TCP** y **443/TCP** — si usáis Nginx + Let’s Encrypt + `wss://`.
3. Si el firewall Hostinger funciona por defecto en “deny all inbound”, **hay que crear** esas reglas explícitas.
4. Tras editar reglas, sincronizad/activad el firewall en la VM.

### 9.2 ufw en el sistema (opcional pero recomendable)

```bash
ufw allow OpenSSH
ufw allow 47910/tcp comment 'Finext Community Hub'
# Si usáis Nginx:
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
ufw status verbose
```

### 9.3 Escenario solo `wss://` (más seguro)

Si Nginx escucha en 443 y el hub **solo** en `127.0.0.1:47910`:

1. Cambiad el servicio a `FINEEXT_HUB_HOST=127.0.0.1`.
2. **No** abráis 47910 al mundo.
3. Abríd solo 443 (y 80 para renovar certificados).
4. Los clientes usarán `wss://community.vudominio.com` (sin puerto).

---

## 10. TLS / HTTPS con Nginx (producción)

Usad esto cuando el hub sea accesible desde Internet sin VPN. Evita que el tráfico WebSocket viaje en claro.

### 10.1 DNS

Cread un registro **A**:

| Tipo | Nombre | Valor |
|------|--------|--------|
| A | `community` (o el subdominio que elijáis) | `2.25.7.126` |

Esperad propagación (`ping community.vudominio.com`).

### 10.2 Instalar Nginx y Certbot

```bash
apt install -y nginx certbot python3-certbot-nginx
```

### 10.3 Configuración Nginx (WebSocket)

Fichero `/etc/nginx/sites-available/finext-community`:

```nginx
server {
    listen 80;
    server_name community.vudominio.com;

    location / {
        proxy_pass http://127.0.0.1:47910;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
        proxy_send_timeout 86400;
    }
}
```

Activar:

```bash
ln -s /etc/nginx/sites-available/finext-community /etc/nginx/sites-enabled/
nginx -t
systemctl reload nginx
```

### 10.4 Certificado Let’s Encrypt

```bash
certbot --nginx -d community.vudominio.com
```

Tras el certificado, la URL de clientes será:

```text
wss://community.vudominio.com
```

Comprobación:

```bash
curl -s https://community.vudominio.com/health
```

### 10.5 Ajuste del hub detrás de Nginx

En el unit systemd:

```ini
Environment=FINEEXT_HUB_HOST=127.0.0.1
```

```bash
systemctl daemon-reload
systemctl restart finext-community-hub
```

Así el puerto 47910 **no** hace falta abrirlo públicamente.

---

## 11. Configurar los clientes Finext Community

### 11.1 URL a usar

| Escenario | URL en Preferencias |
|-----------|---------------------|
| Prueba rápida / IP directa | `ws://2.25.7.126:47910` |
| Producción con TLS | `wss://community.vudominio.com` |

Reglas:

- Debe empezar por `ws://` o `wss://`.
- Sin barra final.
- **Todos** los miembros del equipo la misma URL.

### 11.2 Pasos en la app

1. Abrir **Finext Community**.
2. Iniciar sesión con cuenta Finext.
3. Ir a **Más → Preferencias**.
4. En **Servidor Finext Community**, pegar la URL.
5. Guardar / reconectar.
6. El indicador debe pasar a **Conectado** (y mostrar la URL del hub).

La URL se guarda en `localStorage` bajo la clave `finext-community-hub-url`.

### 11.3 Evitar el hub local en cada PC (importante)

Si la app también arranca un hub embebido en `127.0.0.1:47910`, puede haber confusión (espacio local vs VPS).

En Windows, para forzar solo hub remoto:

```bat
set FINEEXT_REMOTE_HUB=1
" C:\ruta\Finext Community.exe"
```

Equivalente: `FINEEXT_SKIP_LOCAL_HUB=1`.

### 11.4 Build con hub fijo (opcional)

Si queréis que el instalador salga ya apuntando al VPS:

```bat
set VITE_FINEEXT_HUB_URL=wss://community.vudominio.com
npm run dist:win
```

Así no dependéis de que cada usuario configure Preferencias a mano (sigue siendo editable después).

---

## 12. Verificación y checklist de puesta en marcha

### 12.1 En el VPS

- [ ] `systemctl is-active finext-community-hub` → `active` *(o contenedor Docker Up)*
- [ ] `curl -s http://127.0.0.1:47910/health` → `"ok":true`
- [ ] Firewall Hostinger / ufw permiten el tráfico necesario
- [ ] Existe `/var/lib/finext-community/workspace.json` tras el primer uso *(ruta según `FINEEXT_DATA_DIR`)*

### 12.2 Desde Internet / PC

- [ ] `curl -s http://2.25.7.126:47910/health` *(o `https://dominio/health`)*
- [ ] Dos PCs con la **misma** URL de hub
- [ ] Mensaje de prueba en `#general` visible en ambos
- [ ] Anuncio / confirmación de lectura sincronizada
- [ ] Fichaje o firma aparece en el segundo PC
- [ ] Tras reiniciar el VPS, el servicio vuelve solo (`enable`) y los datos siguen ahí

### 12.3 Prueba de “mismo espacio”

1. PC A escribe “ping hub” en un canal.
2. PC B lo ve en segundos.
3. Reiniciáis el hub (`systemctl restart finext-community-hub`).
4. Ambos reconectan y el mensaje **sigue** (persistencia OK).

---

## 13. Copias de seguridad

El estado crítico es el directorio de datos (`FINEEXT_DATA_DIR`), especialmente `workspace.json`.

### 13.1 Backup manual

```bash
stamp=$(date +%Y%m%d-%H%M%S)
mkdir -p /var/backups/finext-community
cp -a /var/lib/finext-community "/var/backups/finext-community/data-$stamp"
ls -lah /var/backups/finext-community
```

### 13.2 Cron diario (ejemplo 03:15)

```bash
crontab -e
```

Añadir:

```cron
15 3 * * * tar -czf /var/backups/finext-community/hub-$(date +\%Y\%m\%d).tgz -C /var/lib finext-community && find /var/backups/finext-community -name 'hub-*.tgz' -mtime +14 -delete
```

### 13.3 Restaurar

1. Parar el hub: `systemctl stop finext-community-hub`
2. Restaurar la carpeta sobre `/var/lib/finext-community`
3. `chown -R finext:finext /var/lib/finext-community`
4. Arrancar: `systemctl start finext-community-hub`

### 13.4 Nota sobre adjuntos

Los archivos adjuntos pueden ir embebidos (data URLs) dentro del estado. El JSON puede **crecer mucho**. Monitorizad el tamaño:

```bash
du -sh /var/lib/finext-community
ls -lh /var/lib/finext-community/workspace.json
```

---

## 14. Actualizar el hub

### Método A (git + systemd)

```bash
cd /opt/finext-community
systemctl stop finext-community-hub
git pull
npm install --omit=dev ws@8.18.3
systemctl start finext-community-hub
systemctl status finext-community-hub --no-pager
curl -s http://127.0.0.1:47910/health
```

Los **clientes** se actualizan aparte con el Setup Windows/macOS. Un hub nuevo suele ser compatible con clientes recientes; tras cambios grandes, actualizad también los instaladores del equipo.

### Método B (Docker)

```bash
cd /opt/finext-community
git pull
docker compose up -d --build
```

El volumen de datos no se borra con `--build`.

---

## 15. Operación diaria y monitorización

### Comandos útiles

```bash
# Estado del servicio
systemctl status finext-community-hub --no-pager

# Últimos logs
journalctl -u finext-community-hub -n 100 --no-pager

# Seguimiento en vivo
journalctl -u finext-community-hub -f

# Salud
curl -s http://127.0.0.1:47910/health | jq .

# Clientes conectados (campo "clients" del health)
```

### Reinicio limpio

```bash
systemctl restart finext-community-hub
```

Los clientes reconectan solos (reintento ~1,2 s).

### Métricas Hostinger

En hPanel → VPS → métricas: CPU, RAM, disco, ancho de banda. Si la RAM se satura o el disco se llena por `workspace.json`, actuad (limpiar adjuntos antiguos, ampliar disco, backup+rotación).

---

## 16. Fallos habituales y diagnóstico

| Síntoma | Causas probables | Qué hacer |
|---------|------------------|-----------|
| App en “Reconectando…” eterno | Hub caído, firewall, URL mal escrita | `systemctl status`, `curl /health`, revisar `ws://` vs `wss://`, puerto |
| `/health` OK en el VPS pero no desde el PC | Firewall Hostinger/ufw | Abrir 47910 o 443; probar `curl` desde fuera |
| Dos espacios distintos (datos distintos) | Unos apuntan a local `127.0.0.1` y otros al VPS | Unificar URL; `FINEEXT_REMOTE_HUB=1` |
| `EADDRINUSE` / puerto ocupado | Otro proceso en 47910 | `ss -tlnp \| grep 47910`; parar el proceso viejo |
| `auth.error` al conectar | Sesión / perfil inválido | Re-login Finext en la app |
| Certificado / `wss` falla | DNS, Certbot, hora del sistema | `certbot certificates`, `timedatectl`, `nginx -t` |
| Tras reiniciar VPS, nadie conecta | Servicio no enabled | `systemctl enable --now finext-community-hub` |
| Datos “borrados” tras Docker recreate | Volumen no montado / otro data dir | Comprobar `docker volume` y `FINEEXT_DATA_DIR` |
| Voz / WebRTC inestable entre sedes | NAT/firewall corporativo | Normal en mesh P2P; revisar que al menos señalización (hub) llega |

### Diagnóstico en 60 segundos

```bash
systemctl is-active finext-community-hub
curl -s http://127.0.0.1:47910/health
ss -tlnp | grep 47910
ufw status
journalctl -u finext-community-hub -n 50 --no-pager
```

---

## 17. Referencia rápida de variables y URLs

### Variables de entorno del hub

| Variable | Default | Descripción |
|----------|---------|-------------|
| `FINEEXT_HUB_HOST` | `127.0.0.1` en hub embebido; `0.0.0.0` en `server/index.cjs` | Interfaz de escucha |
| `FINEEXT_HUB_PORT` / `PORT` | `47910` | Puerto TCP |
| `FINEEXT_DATA_DIR` | `./data` relativo a `server/` si no se define | Carpeta de persistencia |

### Variables del cliente

| Variable | Uso |
|----------|-----|
| `VITE_FINEEXT_HUB_URL` | URL fija en tiempo de **build** |
| `FINEEXT_REMOTE_HUB=1` | No arrancar hub local en Electron |
| `FINEEXT_SKIP_LOCAL_HUB=1` | Alias de lo anterior |

### URLs de referencia Finext

| Uso | URL |
|-----|-----|
| Health por IP | `http://2.25.7.126:47910/health` |
| Clientes por IP | `ws://2.25.7.126:47910` |
| Clientes con TLS (ejemplo) | `wss://community.vudominio.com` |
| Hostname VPS | `srv2160546.hstgr.cloud` |

### Endpoints del hub

| Ruta | Método | Descripción |
|------|--------|-------------|
| `/health` | GET | JSON de salud (`ok`, `clients`, `users`, `port`…) |
| `/` | GET | Texto plano “Finext Community Hub” |
| (upgrade WebSocket) | WS | Protocolo de la app (`hello`, `op`, `huddle.*`, `rtc`…) |

---

## 18. Anexo — seguridad mínima recomendada

1. **SSH por clave**, desactivar login por contraseña cuando las claves estén validadas.
2. Mantener **22** y **solo** los puertos de servicio abiertos en el firewall Hostinger.
3. Preferir **`wss://` + Nginx** frente a `ws://IP:47910` expuesto.
4. Usuario de sistema `finext` sin shell de login interactivo innecesario.
5. Backups cifrados o al menos fuera del VPS (otro disco / otro proveedor).
6. No subir a Git: `.env`, claves SSH, `workspace.json` de producción, ni instaladores `.exe` enormes.
7. Actualizar el SO periódicamente: `apt update && apt upgrade`.
8. Revisar logs tras el primer mes: errores de disco, OOM, reinicios inesperados.

---

## Resumen ejecutivo (para imprimir)

1. El VPS aloja **solo el hub** Node en el puerto **47910** (o detrás de Nginx en **443**).
2. Persistencia en **`FINEEXT_DATA_DIR`** (`workspace.json`).
3. Arranque con **systemd** (o Docker) y `Restart=always`.
4. Abrir firewall Hostinger.
5. Todos los PCs: Preferencias → misma URL `ws://…` o `wss://…`.
6. Probar `/health`, mensaje cruzado entre dos PCs y backup diario.

---

## Documentos relacionados

- `docs/SERVIDOR.md` — guía corta de conexión cliente ↔ hub.
- `server/README.md` — arranque rápido del paquete hub.
- `docker-compose.yml` / `server/Dockerfile` — despliegue contenedorizado.

---

*Finext Community · Instrucciones de alojamiento en VPS Hostinger. Mantened este documento alineado con la IP/hostname reales del VPS y con la versión desplegada del hub.*

# Finext Community Hub (cloud)

Servidor WebSocket multi-PC para el grupo empresarial.

## Arranque local / VPS

```bash
FINEEXT_HUB_HOST=0.0.0.0 FINEEXT_HUB_PORT=47910 FINEEXT_DATA_DIR=/var/lib/finext-community node server/index.cjs
```

Health: `http://IP:47910/health`  
Clientes: en Preferencias poner `ws://IP:47910` (o `wss://` detrás de TLS).

## Docker

Desde la raíz del repo:

```bash
docker compose up -d --build
```

Abre el puerto **47910/tcp** en el firewall del VPS.

## VPS Finext

- Hostinger KVM: `2.25.7.126` (`srv2160546.hstgr.cloud`)
- URL sugerida en la app: `ws://2.25.7.126:47910`

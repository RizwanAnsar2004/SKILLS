# Deploy (`deploy/`)

Contents: `deploy/<app>.service` and a short `deploy/README.md` with the install steps.

## `deploy/<app>.service`

Gunicorn with Uvicorn workers. Add it with `uv add gunicorn`; it isn't in the blueprint's base
dependencies.

```ini
[Unit]
Description=<App> API
After=network-online.target
Wants=network-online.target

[Service]
Type=notify
User=<app>
Group=<app>
WorkingDirectory=/var/www/<app>
ExecStart=/var/www/<app>/.venv/bin/gunicorn src.main:app -k uvicorn.workers.UvicornWorker -b 127.0.0.1:<port>
Environment=ENV=production
EnvironmentFile=/etc/<app>/<app>.env
Restart=always
RestartSec=10
KillSignal=SIGINT
SyslogIdentifier=<app>

NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true
ProtectSystem=full

[Install]
WantedBy=multi-user.target
```

For a single plain Uvicorn process, use `Type=simple` and
`ExecStart=/var/www/<app>/.venv/bin/uvicorn src.main:app --host 127.0.0.1 --port <port>`.

## Application user

The service runs as a dedicated non-login user, never root. Reuse the user if it already exists.

```bash
sudo useradd --system --no-create-home --shell /usr/sbin/nologin <app>
sudo chown -R <app>:<app> /var/www/<app>
sudo chmod -R 750 /var/www/<app>
```

## Secrets and network

- Never commit real secrets. Override them with `EnvironmentFile=` or `Environment=` (`DATABASE_URL`,
  `JWT_SECURITY_KEY`, `STORAGE_*`), read through pydantic-settings.
- The app binds to loopback. A reverse proxy (Nginx) terminates TLS.

The unit won't start if its `EnvironmentFile` is missing, so create it during install:

```bash
sudo install -d -m 750 -o root -g <app> /etc/<app>
sudo install -m 640 -o root -g <app> /dev/null /etc/<app>/<app>.env   # first install only: this empties an existing file
```

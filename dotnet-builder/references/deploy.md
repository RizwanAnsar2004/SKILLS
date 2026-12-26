# Deploy (`deploy/`)

Contents: `deploy/<app>.service` and a short `deploy/README.md` with the install steps.

## `deploy/<app>.service`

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
ExecStart=/usr/bin/dotnet /var/www/<app>/<App>.dll
Environment=ASPNETCORE_ENVIRONMENT=Production
Environment=ASPNETCORE_URLS=http://127.0.0.1:<port>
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

**`Type=notify` needs the app to report that it is ready.** Add the
`Microsoft.Extensions.Hosting.Systemd` package and call `builder.Host.UseSystemd()` in `Program.cs`.
Without it systemd waits for a signal that never comes, times out and restarts the service. If you
can't change the app, use `Type=exec`.

## Application user

The service runs as a dedicated non-login user, never root. Reuse the user if it already exists.

```bash
sudo useradd --system --no-create-home --shell /usr/sbin/nologin <app>
sudo chown -R <app>:<app> /var/www/<app>
sudo chmod -R 750 /var/www/<app>
```

## Secrets and network

- Never ship real secrets in `appsettings.json`. Override them with `EnvironmentFile=` or
  `Environment=`: `ConnectionStrings__DefaultConnection`, `JWTSettings__SecurityKey`, `Storage__*`.
- The app binds to loopback. A reverse proxy (Nginx) terminates TLS.

The unit won't start if its `EnvironmentFile` is missing, so create it during install:

```bash
sudo install -d -m 750 -o root -g <app> /etc/<app>
sudo install -m 640 -o root -g <app> /dev/null /etc/<app>/<app>.env   # first install only: this empties an existing file
```

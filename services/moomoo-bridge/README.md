# Foxymojo Moomoo research bridge

Private, read-only connection between Foxymojo Invest AI and Moomoo OpenD 10.9.6908.

## Endpoints

- `GET /healthz`
- `GET /v1/quotes?market=MY|US`
- `GET /v1/history?code=...&count=120`
- `GET /v1/research?market=MY|US`

Every endpoint requires `Authorization: Bearer <BRIDGE_API_TOKEN>`. The service does not import or expose account, balance, position, order, unlock or trading contexts.

## Approved universe

| Market | Instruments |
|---|---|
| Bursa Malaysia | `MY.5347`, `MY.1155`, `MY.0166`, `MY.5288` |
| United States | `US.MSFT`, `US.COST`, `US.NVDA`, `US.DIS` |

## Run

Use an authorised adult administrator on the secured OpenD host.

```bash
python -m venv .venv
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
uvicorn app.main:app --host 127.0.0.1 --port 8788
```

Provide the `.env.example` values through a protected service manager. Environment files are not loaded automatically by the application; this avoids accidentally relying on an unprotected file in production.

Expose only this bridge through protected HTTPS. Never expose OpenD port `11111` publicly.


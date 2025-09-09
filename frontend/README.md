# Frontend for Rapsody Payroll System

This is the React (Create React App) frontend scaffold. It includes:

- Routing: react-router-dom (Login, 2FA, Profile, Dashboard)
- Data: react-query@v3
- HTTP: axios with interceptors for Authorization and X-Tenant-ID
- Styling: simple CSS tokens and base styles

## Scripts

- `npm start` – start dev server
- `npm run build` – build for production

## Environment

Backend URL is read from `process.env.REACT_APP_API_URL`. In dev, CRA proxy is set to `http://localhost:3001` via `package.json`.

You can set a `.env` file (optional):

```
REACT_APP_API_URL=http://localhost:3001
```

## Auth persistence

- accessToken, refreshToken, tenantId are stored in localStorage
- 401 responses trigger refresh flow to `/auth/refresh`

## Next Steps

- Add role-based navigation and tenant-aware theming
- Implement Employees/Departments/Positions modules
- Integrate 2FA setup (QR) and disable flows in Profile


# Packers & Movers backend

Express and MongoDB backend for the Innomatrics user and admin frontends.

## Requirements

- Node.js 20 or newer
- MongoDB 7 or newer, or a MongoDB-compatible deployment

## Installation

```powershell
cd backend
npm install
```

Copy `.env.example` to `.env`, then set real values:

```dotenv
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/packers-movers
JWT_SECRET=replace_with_a_long_random_secret
REFRESH_TOKEN_SECRET=replace_with_a_different_long_random_secret
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=7d
NODE_ENV=development
CLIENT_URL=http://localhost:5173
ADMIN_URL=http://localhost:5174
COOKIE_SECURE=false
COOKIE_SAME_SITE=lax
ADMIN_NAME=Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PHONE=9999900000
ADMIN_PASSWORD=replace_with_a_strong_password
```

`JWT_SECRET` must be a long random value. Do not commit `.env`.
The backend validates both JWT secrets and token expiry settings before
connecting to the database; it will refuse to start if authentication
configuration is missing or malformed.

## Seed the initial administrator

The public API does not allow administrator registration. Configure the
`ADMIN_*` values, then run the seed explicitly:

```powershell
npm run seed:admin
```

The seed creates the configured administrator if none exists. It requires
`ADMIN_EMAIL`, `ADMIN_PHONE`, and `ADMIN_PASSWORD`; the password must be at
least 12 characters and is hashed with bcrypt before storage. If an unrelated
administrator already exists, the seed refuses to create another account.
When updating a matching administrator, it preserves the existing password by
default. Set `ADMIN_RESET_PASSWORD=true` only when intentionally rotating that
password, then unset it after seeding. To bootstrap production, run this once
from the Render shell with temporary `ADMIN_*` values and the production
`MONGODB_URI`; remove temporary seed credentials after the seed succeeds.

Customer login intentionally returns the same response for an unknown account
and an incorrect password to prevent account enumeration. The frontend invites
customers to sign up without disclosing whether a submitted email is registered.

## Run

```powershell
npm run dev
```

For production-style execution:

```powershell
npm start
```

The API is available at `http://localhost:5000/api`.

## Production environment

Set the customer Vercel project's `VITE_API_URL` to the deployed backend API
base URL, including `/api`. In the admin Vercel project, set `VITE_API_URL=/api`;
the admin production build enforces this same-origin API path, and its
`vercel.json` proxies API requests to the backend. This lets the browser retain
the HttpOnly refresh cookie without relying on third-party cookies. These URLs
are public configuration, not secrets. Never
set database credentials, admin passwords, or JWT secrets in either frontend
project.

On the backend host, set `CLIENT_URL` and `ADMIN_URL` to the exact HTTPS origins
of the two deployed frontends. For refresh cookies, use `COOKIE_SECURE=true`
and `COOKIE_SAME_SITE=none`; leave `COOKIE_DOMAIN` unset so the proxied admin
cookie remains host-only. Set independent, strong `JWT_SECRET` and
`REFRESH_TOKEN_SECRET` values. Point `MONGODB_URI` at the existing production
database and include its database name in the URI path. Do not copy local or
example credentials into production settings.

Administrator refresh cookies are browser-session cookies; customer refresh
cookies retain their configured expiry.

Required Vercel environment variables:

- Customer `VITE_API_URL`: deployed backend URL ending in `/api`
- Admin `VITE_API_URL`: `/api` (same-origin Vercel proxy)

Required backend-host environment variables:

- `MONGODB_URI`: production MongoDB connection string
- `JWT_SECRET` and `REFRESH_TOKEN_SECRET`: independent, strong random secrets
- `CLIENT_URL` and `ADMIN_URL`: exact deployed frontend origins
- `NODE_ENV=production`
- `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none`
- `JWT_EXPIRES_IN=15m` and `REFRESH_TOKEN_EXPIRES_IN=7d` (or approved values)

For initial administrator seeding, temporarily configure `ADMIN_NAME`,
`ADMIN_EMAIL`, `ADMIN_PHONE`, and `ADMIN_PASSWORD` on the backend host. The
seed script must be run manually; no public endpoint creates administrators.

## Test

```powershell
npm test
```

The integration suite starts a temporary MongoDB server, exercises authentication,
authorization, user management, content CRUD, enquiries, quotations, bookings,
shipments, GridFS media uploads, invoices, and logout revocation, then removes
the temporary database.

## One-time customer test-record cleanup

The admin API intentionally protects enquiries linked to bookings. To remove
known test enquiries and their linked bookings, shipments, invoices, contact
messages, and uploaded enquiry media, use the backend cleanup script from the
backend host. It never deletes users, administrators, or website settings and
requires an explicit confirmation for deletion.

Run a dry run first:

```powershell
npm run cleanup:customer-records -- --enquiry ENQ-... --contact 64f...
```

After confirming the selected records are test data and verifying the printed
counts, apply the cleanup from the backend host:

```powershell
$env:CONFIRM_CUSTOMER_RECORD_CLEANUP = "DELETE_SELECTED_CUSTOMER_RECORDS"
npm run cleanup:customer-records -- --apply --enquiry ENQ-... --contact 64f...
```

Pass one `--enquiry` per enquiry reference and one `--contact` per contact
message MongoDB ID. The script runs linked MongoDB deletions in a transaction;
it refuses records linked to registered customers. It must be deployed to the
backend host before it can clean production data. Do not run it against a
database until the dry-run record counts and identities have been checked.

## API groups

### Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/admin/login`
- `GET /api/auth/me`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `POST /api/auth/admin/refresh`
- `POST /api/auth/admin/logout`
- `POST /api/auth/user/refresh`
- `POST /api/auth/user/logout`
- `POST /api/admin/auth/login`
- `POST /api/admin/auth/refresh`
- `POST /api/admin/auth/logout`
- `GET /api/admin/auth/me`
- `PUT /api/admin/auth/change-password`

### Authenticated user

- `GET /api/user/me`
- `PUT /api/user/me`
- `GET /api/user/dashboard`
- `GET /api/user/enquiries`
- `GET /api/user/enquiries/:id`
- `PATCH /api/user/enquiries/:id/accept`
- `GET /api/user/bookings`
- `GET /api/user/shipments`
- `GET /api/user/shipments/:trackingId`
- `GET /api/user/invoices`
- `GET /api/user/invoices/:id`

### Public website content

- `GET /api/content`
- `GET /api/content/settings`
- `GET /api/content/catalog`
- `GET /api/content/services`
- `GET /api/content/services/:slug`
- `GET /api/content/faqs`
- `GET /api/content/enquiries/:reference`
- `GET /api/content/track/:trackingId`
- `POST /api/content/enquiries`
- `POST /api/content/contact`

Enquiry submissions may use JSON as before, or multipart form data with a JSON
`payload` field and up to 10 `files` fields. Supported image/video uploads are
streamed to the MongoDB `enquiry_media` GridFS bucket and limited to 20 MB each.

`GET /api/content/settings` returns `data: null` until website settings have
been configured. The user website uses its built-in defaults in that case.

### Administrator

- `GET /api/admin/dashboard`
- `GET /api/admin/profile`
- `PUT /api/admin/profile`
- `GET /api/admin/users`
- `GET /api/admin/users/:id`
- `PUT /api/admin/users/:id`
- `PATCH /api/admin/users/:id/status`
- `DELETE /api/admin/users/:id`
- `GET /api/admin/admins`
- `PATCH /api/admin/admins/:id/status`
- `GET /api/admin/enquiries`
- `GET /api/admin/enquiries/:id`
- `GET /api/admin/enquiries/:id/media/:fileId`
- `PATCH /api/admin/enquiries/:id`
- `PATCH /api/admin/enquiries/:id/status`
- `DELETE /api/admin/enquiries/:id` (requires `{ "confirm": true }`; booked
  enquiries are retained alongside their operational records)
- `PUT /api/admin/enquiries/:id/quotation`
- `POST /api/admin/enquiries/:id/approve`
- `GET /api/admin/bookings`
- `GET /api/admin/shipments`
- `POST /api/admin/bookings/:id/tracking`
- `POST /api/admin/bookings/:id/invoice`
- `POST /api/admin/bookings/:id/invoice/share`
- `PATCH /api/admin/shipments/:trackingId`
- `GET /api/admin/content/services`
- `POST /api/admin/content/services`
- `PUT /api/admin/content/services/:id`
- `DELETE /api/admin/content/services/:id`
- `GET /api/admin/content/faqs`
- `POST /api/admin/content/faqs`
- `PUT /api/admin/content/faqs/:id`
- `DELETE /api/admin/content/faqs/:id`
- `PUT /api/admin/content/settings`
- `GET /api/admin/content/contacts`
- `PATCH /api/admin/content/contacts/:id`

All `/api/admin` routes, including GridFS media downloads, require an
administrator JWT. User data is paginated
and searchable through the `page`, `limit`, `search`, and `status` query
parameters. Enquiry statuses are `New`, `Contacted`, `Quotation Sent`,
`Confirmed`, `In Progress`, `Completed`, and `Cancelled`. Legacy `Quoted` and
`Booked` records remain readable.

`PUT /api/admin/content/settings` also stores the inventory catalogue,
route-specific distance pricing, the default per-kilometre rate, and the
quotation tax rate (0% by default). Changes are admin-only; the public
catalogue exposes active, priced items only. Enquiry submissions keep their
original item/route snapshots. When an administrator saves a quotation, item
prices and transportation are recalculated from the current settings;
pending quotations can be reopened and saved to refresh their snapshots.
Approved quotations and generated invoices retain their saved amounts. For an
unconfigured route, the quotation editor requires an administrator-entered
verified distance before applying the default rate. An existing Settings
document is not backfilled automatically; run the catalog migration after
reviewing the starter prices.

`POST /api/admin/bookings/:id/invoice/share` shares a generated invoice with
the account linked by the booking/enquiry relationship. The customer receives
it only from the authenticated `/api/user/invoices` endpoints; name matching
is not used. Users can print or download a PDF from the protected dashboard.

## Pricing catalogue migration

After company settings are configured, run `npm run migrate:catalog` from
`backend/` to add any missing household inventory items and initialize missing
prices. The migration preserves existing positive item prices and configured
route rates. Its starter item amounts (INR 400 for appliances and INR 150 for
other inventory) and default rate (INR 15/km) come from the supplied prototype
and should be reviewed in Admin → Settings; the prototype labels its estimate
amounts as non-market sample figures. The migration is idempotent and does not
change saved enquiry, quotation, or invoice snapshots. New Mongoose fields use
schema defaults and do not require destructive database migrations.

## Data model

- `User`: user/admin identity, bcrypt password, role, status
- `TokenBlacklist`: revoked JWT identifiers with automatic expiry
- `Enquiry`: quote request, item/route price snapshots, GridFS references, quotation, history
- `Booking`: approved enquiry and operational identifiers
- `Invoice`: immutable generated invoice snapshot and authenticated sharing link
- `Shipment`: tracking status and history
- `Settings`: company details, house rates, inventory catalogue, distance pricing, default route rate, and quotation tax rate
- `Service`: publishable service content
- `Faq`: publishable FAQ content
- `ContactMessage`: public contact-form submissions

## Security

- bcrypt password hashing
- short-lived access JWTs and rotated refresh JWTs
- refresh tokens stored as HttpOnly, Secure cookies in production
- logout revocation through access-token and refresh-session revocation
- separate user and administrator login
- administrator role middleware
- request validation and Mongoose validation
- CORS restricted to `CLIENT_URL` and `ADMIN_URL`
- Helmet security headers
- login and administrator route rate limiting
- 100 KB JSON request limit
- password and JWT values excluded from API responses

## Deployment notes

Set `NODE_ENV=production`, configure a production MongoDB URI, and use
cryptographically random `JWT_SECRET` and `REFRESH_TOKEN_SECRET` values.
Configure CORS origins to the exact deployed frontend URLs. Set
`COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none`; leave `COOKIE_DOMAIN` unset.
The admin app uses its same-origin Vercel proxy; the customer app makes direct
Vercel-to-Render requests. Run `npm run seed:admin` once with secure
environment values, then remove or protect the seed credentials in deployment.

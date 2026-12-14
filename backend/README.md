# Packers & Movers backend

Independent Express and MongoDB backend for the Innomatrics user and admin
frontends. It does not modify either frontend.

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
NODE_ENV=development
CLIENT_URL=http://localhost:5173
ADMIN_URL=http://localhost:5174
ADMIN_NAME=Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PHONE=9999900000
ADMIN_PASSWORD=replace_with_a_strong_password
```

`JWT_SECRET` must be a long random value. Do not commit `.env`.

## Seed the initial administrator

The public API does not allow administrator registration. Configure the
`ADMIN_*` values, then run the seed explicitly:

```powershell
npm run seed:admin
```

The seed creates or updates the configured administrator. It requires an
administrator password of at least 12 characters. The password is hashed with
bcrypt before it is stored.

## Run

```powershell
npm run dev
```

For production-style execution:

```powershell
npm start
```

The API is available at `http://localhost:5000/api`.

## Test

```powershell
npm test
```

The integration suite starts a temporary MongoDB server, exercises authentication,
authorization, user management, content CRUD, enquiries, quotations, bookings,
shipments, invoices, and logout revocation, then removes the temporary database.

## API groups

### Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/admin/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`

### Authenticated user

- `GET /api/user/me`
- `PUT /api/user/me`
- `GET /api/user/dashboard`
- `GET /api/user/enquiries`
- `GET /api/user/enquiries/:id`
- `PATCH /api/user/enquiries/:id/accept`
- `GET /api/user/bookings`
- `GET /api/user/shipments/:trackingId`

### Public website content

- `GET /api/content`
- `GET /api/content/settings`
- `GET /api/content/services`
- `GET /api/content/services/:slug`
- `GET /api/content/faqs`
- `GET /api/content/track/:trackingId`
- `POST /api/content/enquiries`
- `POST /api/content/contact`

### Administrator

- `GET /api/admin/dashboard`
- `GET /api/admin/users`
- `GET /api/admin/users/:id`
- `PUT /api/admin/users/:id`
- `PATCH /api/admin/users/:id/status`
- `DELETE /api/admin/users/:id`
- `GET /api/admin/admins`
- `PATCH /api/admin/admins/:id/status`
- `GET /api/admin/enquiries`
- `GET /api/admin/enquiries/:id`
- `PUT /api/admin/enquiries/:id/quotation`
- `POST /api/admin/enquiries/:id/approve`
- `GET /api/admin/bookings`
- `POST /api/admin/bookings/:id/tracking`
- `POST /api/admin/bookings/:id/invoice`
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

All `/api/admin` routes require an administrator JWT. User data is paginated
and searchable through the `page`, `limit`, `search`, and `status` query
parameters.

## Data model

- `User`: user/admin identity, bcrypt password, role, status
- `TokenBlacklist`: revoked JWT identifiers with automatic expiry
- `Enquiry`: quote request, inventory, quotation, history
- `Booking`: approved enquiry and operational identifiers
- `Shipment`: tracking status and history
- `Settings`: singleton website brand, phone, email, and house rates
- `Service`: publishable service content
- `Faq`: publishable FAQ content
- `ContactMessage`: public contact-form submissions

## Security

- bcrypt password hashing
- signed JWTs with issuer, subject, expiry, and unique JWT ID
- logout revocation through a token blacklist
- separate user and administrator login
- administrator role middleware
- request validation and Mongoose validation
- CORS restricted to `CLIENT_URL` and `ADMIN_URL`
- Helmet security headers
- login and administrator route rate limiting
- 100 KB JSON request limit
- password and JWT values excluded from API responses

## Deployment notes

Set `NODE_ENV=production`, configure a production MongoDB URI, and use a
cryptographically random `JWT_SECRET`. Configure CORS origins to the deployed
frontend URLs. Run `npm run seed:admin` once with secure environment values,
then remove or protect the seed credentials in deployment.

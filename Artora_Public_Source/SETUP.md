# Local setup

1. Install Node.js and run `npm ci`.
2. Copy `.env.example` to `.env` and enter your own Supabase project URL and publishable key.
3. Run `npm run dev`. To produce a production build, run `npm run build`.

This repository contains the website frontend. Its Supabase database schema, storage buckets, access policies and RPC functions (checkout_artworks, book_workshop and cancel_workshop_booking) must be configured separately. This source-only distribution does not include the deployed project's data or backend configuration. Payment/checkout is a demonstration.

Do not commit local .env files or privileged credentials. Third-party artwork remains subject to the rights and licenses of its respective owners.

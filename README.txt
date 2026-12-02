M&P PARCEL RECORD — ANDROID + WEB
=================================

This is a working PWA source project. It supports:
- Office staff sign-in (shared office records)
- Parcel booking and editing
- Tracking number, sender/receiver, destination, weight, charges, COD
- Status and delivered date/time
- Status history
- Daily booked parcel count
- Today's booking COD and delivered COD
- Date-wise COD report
- Search, filters, CSV export
- Installable on Android and usable in a browser

Excluded as requested:
- RTO module
- Staff-wise report
- Daily closing
- Pending parcel report/widget

IMPORTANT: The app is not deployed and is not connected to an M&P internal API.
It needs a Supabase project to synchronize records between staff/mobile/web.
No real M&P account credentials or API keys are included.

SETUP
-----
1. Create a Supabase project at https://supabase.com/
2. Open SQL Editor in the project and run the complete schema.sql.
3. In Supabase, open Project Settings > API. Copy the Project URL and anon/public key.
4. Put them in config.js:
   SUPABASE_URL: "https://YOURPROJECT.supabase.co"
   SUPABASE_ANON_KEY: "your anon/public key"
   Do NOT use the service_role key in the app.
5. In Supabase Authentication, enable Email/Password.
6. Create staff accounts from Authentication > Users (invite or add users).
   Share the website URL with office staff; each staff member signs in with their own account.
7. Host this folder on HTTPS static hosting (e.g. Netlify, Vercel, or your own hosting).
   PWA installation and service worker require HTTPS (localhost is also accepted for testing).
8. Open the hosted URL on Android Chrome > menu > Add to Home screen / Install app.

TESTING
-------
You can run locally with a static server (not by opening index.html as file):
  python -m http.server 8080
Then open http://localhost:8080 in a browser. Supabase configuration is still required.

COD REPORT LOGIC
----------------
- Booking COD = sum of COD on parcels whose booking timestamp falls on the selected date.
- Delivered COD = sum of COD on parcels whose status is Delivered and delivered timestamp falls on the selected date.
These are different date bases, intentionally.

SECURITY NOTES
--------------
The included RLS policies treat every authenticated account in this Supabase project
as a member of the same office. Only create accounts for your office staff.
For a production deployment, consider adding office-specific membership tables,
audit controls, database backups, and stricter user permissions.

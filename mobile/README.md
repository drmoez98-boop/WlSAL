# WISAL mobile app (Android + iOS)

This folder is reserved for the customer-facing WISAL app built with React Native and Expo.

## Product scope
- Arabic and English, with RTL/LTR support.
- Browse categories and WISAL-published products.
- Product details, cart, customer account and addresses.
- Checkout and order history/status.
- Customer support and refund status.
- No supplier portal in the customer app.

## Architecture
- One Expo application targeting Android and iOS.
- Shared Supabase project with the web storefront.
- Public product reads must expose only customer-safe fields.
- Checkout, price calculation, payment confirmation, supplier purchasing and refunds must be server-side operations.
- Never embed Supabase service-role credentials or payment secrets in the app.
- Do not create supplier purchase orders from the client app.

## Bootstrap
Initialize the project here with the current stable Expo SDK when implementation begins. Keep the Expo SDK, React Native and Expo Router versions aligned using the official Expo installer; do not guess versions or copy web-only Next.js dependencies into this app.

## Release requirements
- App icon, splash screen, privacy policy and support contact.
- Android package identifier and Apple bundle identifier.
- Separate development/staging and production configuration.
- Physical-device testing, accessibility checks, store screenshots and store listing content.
- Google Play and Apple Developer accounts and required enrollment fees.

This README records the approved scope; it is not a claim that an installable app or store submission has been produced.
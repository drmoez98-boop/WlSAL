# Restaurant menu foundation — implementation boundary

Status: schema foundation authored on an isolated feature branch; not deployed.

## Data model
- `restaurant_menu_sections`: restaurant-owned sections and display order.
- `restaurant_menu_items`: meal name, description, base price, optional HTTPS image, preparation estimate, availability and moderation publication flag.
- `restaurant_menu_option_groups`: required/optional choice groups and selection limits.
- `restaurant_menu_option_choices`: selectable choices with non-negative price additions.

## Security
- Draft tables have RLS and no browser-role access for anonymous visitors.
- Authenticated restaurant owners must own a currently approved `restaurant` supplier record.
- Administrators retain moderation access.
- Public views return only active sections and published, available items/options belonging to currently approved restaurants.
- Public views omit supplier IDs and internal marketplace pricing fields.
- Revoking restaurant approval removes the restaurant's menu from the public views and removes owner draft access.

## Not included
This migration does not implement partner CRUD APIs, admin moderation UI, restaurant dashboard UI, customer menu pages, order intake, checkout, payment, refunds, payouts or courier dispatch. No production database has been changed.

## Required before merge/deployment
1. Add server-side CRUD APIs with strict input limits and owner checks.
2. Add admin moderation API and explicit publish/unpublish audit.
3. Add customer-safe menu browsing UI.
4. Run clean migration replay and database role/RLS integration tests.
5. Complete hosted customer/restaurant/admin acceptance on preview.
6. Review this migration and approve production DDL separately.

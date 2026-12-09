# API Endpoint Coverage (SmartHub `main`, 2026-12-02)

Generated from the ECommerce controllers (134 endpoints) against API calls found in SmartHub `main` (`src/app/**`, non-spec files). Status: **Wired** = an HTTP call exists in main; **Missing** = no call in main. Whether a UI exists was not graded here.

The work on branch `feat/product-badges-variants-options` (not pushed when this was written) is not included: it was not readable from this workspace.

Totals: 25 wired, 109 missing, 134 total.

| Status | Method | Route | Access |
|---|---|---|---|
| Missing | GET | `/addresses` | Role: Customer |
| Missing | GET | `/addresses/{id}` | Role: Customer |
| Wired | POST | `/addresses` | Role: Customer |
| Missing | PUT | `/addresses/{id}` | Role: Customer |
| Missing | DELETE | `/addresses/{id}` | Role: Customer |
| Missing | POST | `/admin/brands` | Role: Admin |
| Missing | PUT | `/admin/brands/{id}` | Role: Admin |
| Missing | DELETE | `/admin/brands/{id}` | Role: Admin |
| Missing | POST | `/admin/brands/{brandId}/logos` | Role: Admin |
| Missing | DELETE | `/admin/brands/{brandId}/logos/{id}` | Role: Admin |
| Missing | DELETE | `/admin/brands/{brandId}/logos` | Role: Admin |
| Missing | POST | `/admin/categories` | Role: Admin |
| Missing | POST | `/admin/categories/{categoryId}/images` | Role: Admin |
| Missing | PUT | `/admin/categories/{id}` | Role: Admin |
| Missing | DELETE | `/admin/categories/{id}` | Role: Admin |
| Missing | DELETE | `/admin/categories/{categoryId}/images/{photoId}` | Role: Admin |
| Missing | DELETE | `/admin/categories/{categoryId}/images` | Role: Admin |
| Missing | GET | `/admin/coupons` | Role: Admin |
| Missing | GET | `/admin/coupons/{id}` | Role: Admin |
| Missing | GET | `/admin/coupons/{code}` | Role: Admin |
| Missing | POST | `/admin/coupons` | Role: Admin |
| Missing | PUT | `/admin/coupons/{id}` | Role: Admin |
| Missing | DELETE | `/admin/coupons/{id}` | Role: Admin |
| Missing | GET | `/admin/orders` | Role: Admin |
| Missing | GET | `/admin/orders/{id}` | Role: Admin |
| Missing | PUT | `/admin/orders/{id}/status` | Role: Admin |
| Missing | POST | `/admin/product-options` | Role: Admin |
| Missing | PUT | `/admin/product-options/{id}` | Role: Admin |
| Missing | DELETE | `/admin/product-options/{id}` | Role: Admin |
| Missing | POST | `/admin/product-options/{optionId}/values` | Role: Admin |
| Missing | DELETE | `/admin/product-options/{optionId}/values/{valueId}` | Role: Admin |
| Missing | POST | `/admin/product-variants` | Role: Admin |
| Missing | PUT | `/admin/product-variants/{id}` | Role: Admin |
| Missing | DELETE | `/admin/product-variants/{id}` | Role: Admin |
| Missing | POST | `/admin/products` | Role: Admin |
| Missing | POST | `/admin/products/{productId}/images` | Role: Admin |
| Missing | PUT | `/admin/products/{id}` | Role: Admin |
| Missing | DELETE | `/admin/products/{id}` | Role: Admin |
| Missing | DELETE | `/admin/products/{productId}/images/{imageId}` | Role: Admin |
| Missing | DELETE | `/admin/products/{productId}/images` | Role: Admin |
| Missing | PUT | `/admin/return-items/{returnItemId}/approve` | Role: Admin |
| Missing | PUT | `/admin/return-items/{returnItemId}/reject` | Role: Admin |
| Missing | PUT | `/admin/return-items/{returnItemId}/received` | Role: Admin |
| Missing | PUT | `/admin/return-items/{returnItemId}/inspect` | Role: Admin |
| Missing | PUT | `/admin/return-items/{returnItemId}/refund` | Role: Admin |
| Missing | GET | `/admin/returns` | Role: Admin |
| Missing | GET | `/admin/returns/{returnId}` | Role: Admin |
| Missing | PUT | `/admin/returns/{returnId}/approve` | Role: Admin |
| Missing | PUT | `/admin/returns/{returnId}/reject` | Role: Admin |
| Missing | PUT | `/admin/returns/{returnId}/in-transit` | Role: Admin |
| Missing | PUT | `/admin/returns/{returnId}/received` | Role: Admin |
| Missing | PUT | `/admin/returns/{returnId}/processing` | Role: Admin |
| Missing | PUT | `/admin/returns/{returnId}/refund` | Role: Admin |
| Missing | PUT | `/admin/returns/{returnId}/complete` | Role: Admin |
| Missing | GET | `/admin/shipping` | Role: Admin |
| Missing | GET | `/admin/shipping/{id}` | Role: Admin |
| Missing | GET | `/admin/shipping/order/{orderId}` | Role: Admin |
| Missing | POST | `/admin/shipping` | Role: Admin |
| Missing | PUT | `/admin/shipping/{id}` | Role: Admin |
| Missing | GET | `/admin/inventory/{productId}/history` | Role: Admin |
| Missing | POST | `/admin/inventory/{productId}/history` | Role: Admin |
| Missing | GET | `/admin/notification-preferences` | Role: Admin |
| Missing | POST | `/admin/notification-preferences` | Role: Admin |
| Missing | PUT | `/admin/notification-preferences/{id}` | Role: Admin |
| Missing | DELETE | `/admin/notification-preferences/{id}` | Role: Admin |
| Wired | POST | `/auth/register` | Public |
| Wired | GET | `/auth/confirm-email` | Public |
| Wired | POST | `/auth/login` | Public |
| Missing | POST | `/auth/forgot-password` | Public |
| Missing | POST | `/auth/reset-password` | Public |
| Wired | POST | `/auth/resend-confirmation-email` | Public |
| Wired | POST | `/auth/refresh` | Public |
| Wired | POST | `/auth/logout` | Any authenticated user |
| Missing | POST | `/auth/logout-all` | Any authenticated user |
| Wired | GET | `/brands` | Public |
| Missing | GET | `/brands/{id}` | Public |
| Wired | POST | `/cart/session` | Public |
| Wired | POST | `/cart/{id}/claim` | Any authenticated user |
| Missing | GET | `/cart` | Public |
| Wired | POST | `/cart` | Public |
| Wired | PUT | `/cart/{id}` | Public |
| Wired | DELETE | `/cart/{cartId}/items/{cartItemId}` | Public |
| Missing | DELETE | `/cart/{id}` | Public |
| Wired | GET | `/categories` | Public |
| Missing | GET | `/categories/{id}` | Public |
| Missing | POST | `/coupons/validate` | Role: Customer |
| Missing | POST | `/coupons/apply` | Role: Customer |
| Wired | GET | `/homepage` | Public |
| Missing | GET | `/notifications` | Role: Admin, Customer |
| Missing | GET | `/notifications/unread` | Role: Admin, Customer |
| Missing | GET | `/notifications/unread-count` | Role: Admin, Customer |
| Missing | POST | `/notifications/{notificationId}/read` | Role: Admin, Customer |
| Missing | POST | `/notifications/read-all` | Role: Admin, Customer |
| Missing | GET | `/notifications/preferences` | Role: Admin, Customer |
| Missing | PATCH | `/notifications/preferences/{preferenceId}` | Role: Admin, Customer |
| Missing | POST | `/notifications/preferences/turn-off-all` | Role: Admin, Customer |
| Wired | GET | `/orders` | Any authenticated user |
| Wired | GET | `/orders/{id}` | Any authenticated user |
| Wired | POST | `/orders` | Any authenticated user |
| Missing | DELETE | `/orders/{id}` | Any authenticated user |
| Missing | POST | `/payments/checkout-session` | Any authenticated user |
| Missing | GET | `/payments/order/{orderId}` | Any authenticated user |
| Missing | GET | `/payments/{id}` | Any authenticated user |
| Missing | POST | `/payments/webhook` | Public |
| Missing | GET | `/product-options/product/{productId}` | Public |
| Missing | GET | `/product-options/{id}` | Public |
| Missing | GET | `/product-variants/product/{productId}` | Public |
| Missing | GET | `/product-variants/{id}` | Public |
| Missing | GET | `/product-variants/product/{productId}/sku/{sku}` | Public |
| Wired | GET | `/products` | Public |
| Wired | GET | `/products/{id}` | Public |
| Wired | GET | `/products/{productId}/similar` | Public |
| Missing | GET | `/products/{productId}/images` | Public |
| Missing | POST | `/products/{productId}/subscribe-stock-alert` | Role: Customer |
| Missing | DELETE | `/products/{productId}/unsubscribe-stock-alert` | Role: Customer |
| Missing | GET | `/returns` | Role: Customer |
| Missing | GET | `/returns/{returnId}` | Role: Customer |
| Missing | POST | `/returns` | Role: Customer |
| Missing | PUT | `/returns/{returnId}/cancel` | Role: Customer |
| Wired | GET | `/reviews/product/{productId}` | Public |
| Missing | GET | `/reviews/{id}` | Public |
| Missing | POST | `/reviews` | Role: Customer |
| Missing | DELETE | `/reviews/{id}` | Role: Customer |
| Missing | GET | `/shipping` | Role: Customer |
| Missing | GET | `/shipping/{id}` | Role: Customer |
| Missing | GET | `/shipping/order/{orderId}` | Role: Customer |
| Missing | GET | `/user-sessions/active` | Any authenticated user |
| Missing | GET | `/user-sessions/all` | Any authenticated user |
| Missing | GET | `/user-sessions/user/{userId}` | Role: Admin |
| Missing | DELETE | `/user-sessions/{sessionId}` | Any authenticated user |
| Missing | DELETE | `/user-sessions/revoke-all` | Any authenticated user |
| Wired | GET | `/wishlist` | Role: Customer |
| Wired | POST | `/wishlist` | Role: Customer |
| Wired | DELETE | `/wishlist/{id}` | Role: Customer |

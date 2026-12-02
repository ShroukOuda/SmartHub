# Backend Integration Analysis

Milestone 0 of the SmartHub frontend work. This file describes the ECommerce ASP.NET Core 9 API as implemented in source (`ShroukOuda/ECommerce`, `main`), not as the Markdown docs describe it. Where they differ, source wins and the difference is listed in section 8. No endpoint or DTO property here is invented: the endpoint table (section 5), DTO list (section 9) and enum list (section 10) were extracted from the code by script.

Source-of-truth order used: controller routes and verbs, then DTOs, then application service behavior, then Program.cs and middleware, then `docs/`.

Frontend target: the existing SmartHub Angular app (`ShroukOuda/SmartHub`), not a React rebuild.

## 1. Architecture overview

- Solution layers: `ECommerce.API` (controllers, middleware, filters, Swagger), `ECommerce.Application` (services, DTOs, FluentValidation validators, AutoMapper), `ECommerce.Domain` (entities, enums, exceptions), `ECommerce.Infrastructure` (EF Core, repositories/unit of work, Identity, JWT, Stripe, seeding).
- Base route: `/api/v1/...`. Health check: `GET /api/v1/health` (anonymous, returns `{status:"Healthy"}`).
- Auth: ASP.NET Identity plus JWT bearer. Roles in use: `Admin`, `Customer`. Issuer, audience and lifetime are validated, `ClockSkew` is zero, so an expired access token is rejected immediately.
- Request pipeline order: CORS policy `AllowFrontendApps` (origins from config `Cors:AllowedOrigins`, any method, any header), exception middleware (also does rate limiting), HTTPS redirect, static files, authentication, authorization, controllers.
- Every controller action goes through `ValidateRequestFilter`, which runs the registered FluentValidation validator for each action argument and throws `ValidationException` on failure.
- Enums are serialized as strings (`JsonStringEnumConverter`).
- Payments use Stripe Checkout. The frontend never touches Stripe secrets; it redirects to `CheckoutSessionUrl`. The webhook is server to server only.
- Swagger is only exposed in Development or when `EnableSwagger` is true. It defines Bearer auth and a `GuestCartToken` API key (`X-Cart-Token`).
- Files: uploaded images are stored under the API's static files (`wwwroot`) and returned as `ImageUrl`.

## 2. Authentication and authorization

- Login body: `LoginDTO {Email, Password}`. Result: `AuthResultDTO {UserId, FullName, PhoneNumber, Email, AccessToken, AccessTokenExpiresAt, RefreshToken, RefreshTokenExpiresAt, Roles[]}`.
- Refresh: `POST /auth/refresh`, body is a bare JSON string (the refresh token), `[FromBody] string`. The request must be sent with `Content-Type: application/json`, otherwise ASP.NET returns 415. Same for `forgot-password`, `resend-confirmation-email` and `logout`, which also take a bare string body.
- The code sets `AccessTokenExpiresAt` to 60 minutes and `RefreshTokenExpiresAt` to 7 days (`AuthenticationService.cs`), while `appsettings.json` has `JwtOptions.DurationInDays = 1`. Treat the returned `*ExpiresAt` fields as the truth and do not hard-code lifetimes.
- Sessions: login creates a user session; `GET /user-sessions/active|all`, `DELETE /user-sessions/{id}`, `DELETE /user-sessions/revoke-all`, `POST /auth/logout`, `POST /auth/logout-all`. Admin can read another user's sessions with `GET /user-sessions/user/{userId}`.
- Authorization by controller: customer areas use `[Authorize(Roles="Customer")]` (addresses, coupons, returns, shipping, wishlist, review create/delete, stock alerts). Orders, payments, sessions are any authenticated user (ownership checked in the service). Notifications allow `Admin, Customer`. All `/admin/*` controllers require `Admin`.
- An authenticated user with the wrong role gets 403. A missing or expired token gets 401.
- Important: `UnauthorizedAccessException` thrown inside services is mapped to **403**, not 401 (see section 7). A guest calling `GET /cart` with no `cartId` therefore gets 403, not 401.
- Registration: `RegisterDTO {FirstName, LastName, UserName, Email, Password, ConfirmPassword}`; users get the `Customer` role. Email confirmation: `GET /auth/confirm-email?email=&token=` (two query strings, `UserId` is not used by this endpoint even though `ConfirmEmailDTO` has it). Reset: `ResetPasswordDTO {Email, Token, NewPassword, ConfirmPassword}`.
- Token storage: the API returns both tokens in the JSON body. There is no cookie or BFF mode, so a browser app must hold them itself. See `docs/backend-cookie-auth-proposal.md` in SmartHub for the HttpOnly cookie proposal (needs backend work, out of scope for this milestone).

## 3. Response shapes

The backend does not use one shape everywhere.

1. Wrapped success: `ApiResponse<T> {Success, Message, Data, Errors?}` through `BaseController` (`Success`, `Created`, `SuccessMessage`, `CreatedMessage`). Wire casing is camelCase by default.
2. No Content: `DELETE /cart/{id}` and `DELETE /cart/{cartId}/items/{itemId}` return 204 (24 actions in total use `NoContent()`). Do not parse a body.
3. Unwrapped: `GET /payments/order/{orderId}` returns the raw array via `Ok(...)`; `POST /payments/webhook` returns `{success:true}` (server to server).
4. Errors from the middleware: `ApiExceptions {StatusCode, Message, Details}` serialized with `System.Text.Json` defaults, so these keys are **PascalCase** while wrapped successes are camelCase. `Details` carries a stack trace only in Development.
5. Validation failures: FluentValidation errors are thrown and handled by the middleware as 400 with only `Message` (the exception text). They are not returned as the `Errors[]` array, so per-field errors are not machine readable (see limitations).
6. Pagination: `PaginatedResult<T> {Items, TotalCount, PageNumber, PageSize}` is used only by `GET /products`, `GET /products/{id}/similar`, `GET /notifications`, `GET /notifications/unread`. `PaginationParams`: `PageNumber` default 1, `PageSize` default 10, **capped silently at 20**. Every other list endpoint returns a plain array with no paging.
7. `GET /products` query (`ProductSpecParams`): `Search` (trimmed, lowercased), `CategoryId`, `BrandId`, `MinPrice`, `MaxPrice` (400 if min > max), `IsFeatured`, `IsBestSeller`, `IsHotDeal`, `IsNewArrival`, `IsTopRated`, `SortBy` (enum string, default `Newest`), `PageNumber`, `PageSize`.

## 4. Status codes

- 200/201 success (201 for creates). 204 for the two cart deletes.
- 400: `BusinessRuleException`, `ArgumentException`, `ValidationException`, `BadRequestException`.
- 401: missing, invalid or expired JWT (framework challenge, empty body).
- 403: wrong role, and any `UnauthorizedAccessException` thrown by a service (ownership failures, guest cart without token).
- 404: `NotFoundException`, `KeyNotFoundException`.
- 409: `ConflictException` (payments in flight, shipment exists, etc.).
- 415: string bodies sent as `text/plain`.
- 429: per-IP limit, default `RateLimiting:MaxRequests = 100` per 30 second window, in memory. The body is `ApiExceptions`. There is **no `Retry-After` header**. The webhook is exempt. The IP is taken from the right-most `X-Forwarded-For` entry.
- 499: client aborted request (no body).
- 500: any other exception; message is generic outside Development.


## 5. Endpoint inventory (134 endpoints, extracted from controller source)

Columns: method, route, action, access, parameters as declared on the action (`[FromBody]`, `[FromForm]`, `[FromQuery]`, route values). Route constraints such as `:guid` are omitted. Source: `src/ECommerce.API/Controllers/**`.


### addresses

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/addresses` | GetMyAddresses | Role: Customer | - |
| GET | `/api/v1/addresses/{id}` | GetById | Role: Customer | Guid id |
| POST | `/api/v1/addresses` | Add | Role: Customer | AddAddressDTO dto |
| PUT | `/api/v1/addresses/{id}` | Update | Role: Customer | Guid id; UpdateAddressDTO dto |
| DELETE | `/api/v1/addresses/{id}` | Delete | Role: Customer | Guid id |

### admin/brands

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| POST | `/api/v1/admin/brands` | Add | Role: Admin | AddBrandDTO dto |
| PUT | `/api/v1/admin/brands/{id}` | Update | Role: Admin | Guid id; UpdateBrandDTO dto |
| DELETE | `/api/v1/admin/brands/{id}` | Delete | Role: Admin | Guid id |
| POST | `/api/v1/admin/brands/{brandId}/logos` | UploadLogo | Role: Admin | Guid brandId; UploadBrandLogoDTO dto |
| DELETE | `/api/v1/admin/brands/{brandId}/logos/{id}` | DeleteBrandLogo | Role: Admin | Guid brandId; Guid logoId |
| DELETE | `/api/v1/admin/brands/{brandId}/logos` | DeleteBrandLogos | Role: Admin | Guid brandId |

### admin/categories

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| POST | `/api/v1/admin/categories` | Add | Role: Admin | AddCategoryDTO categoryDto |
| POST | `/api/v1/admin/categories/{categoryId}/images` | UploadImage | Role: Admin | Guid categoryId; [FromForm] UploadCategoryImageDTO dto |
| PUT | `/api/v1/admin/categories/{id}` | Update | Role: Admin | Guid id; [FromBody] UpdateCategoryDTO categoryDto |
| DELETE | `/api/v1/admin/categories/{id}` | Delete | Role: Admin | Guid id |
| DELETE | `/api/v1/admin/categories/{categoryId}/images/{photoId}` | DeleteImage | Role: Admin | Guid photoId; Guid categoryId |
| DELETE | `/api/v1/admin/categories/{categoryId}/images` | DeleteImages | Role: Admin | Guid categoryId |

### admin/coupons

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/admin/coupons` | GetAll | Role: Admin | - |
| GET | `/api/v1/admin/coupons/{id}` | GetById | Role: Admin | Guid id |
| GET | `/api/v1/admin/coupons/{code}` | GetByCode | Role: Admin | string code |
| POST | `/api/v1/admin/coupons` | Add | Role: Admin | AddCouponDTO dto |
| PUT | `/api/v1/admin/coupons/{id}` | Update | Role: Admin | Guid id; [FromBody] UpdateCouponDTO dto |
| DELETE | `/api/v1/admin/coupons/{id}` | Delete | Role: Admin | Guid id |

### admin/orders

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/admin/orders` | GetAll | Role: Admin | - |
| GET | `/api/v1/admin/orders/{id}` | GetById | Role: Admin | Guid id |
| PUT | `/api/v1/admin/orders/{id}/status` | UpdateStatus | Role: Admin | Guid id; UpdateOrderStatusDTO dto |

### admin/product-options

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| POST | `/api/v1/admin/product-options` | Add | Role: Admin | AddProductOptionDTO dto |
| PUT | `/api/v1/admin/product-options/{id}` | Update | Role: Admin | Guid id; UpdateProductOptionDTO dto |
| DELETE | `/api/v1/admin/product-options/{id}` | Delete | Role: Admin | Guid id |
| POST | `/api/v1/admin/product-options/{optionId}/values` | AddValue | Role: Admin | Guid optionId; AddProductOptionValueDTO dto |
| DELETE | `/api/v1/admin/product-options/{optionId}/values/{valueId}` | DeleteValue | Role: Admin | Guid optionId; Guid valueId |

### admin/product-variants

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| POST | `/api/v1/admin/product-variants` | Add | Role: Admin | AddProductVariantDTO dto |
| PUT | `/api/v1/admin/product-variants/{id}` | Update | Role: Admin | Guid id; UpdateProductVariantDTO dto |
| DELETE | `/api/v1/admin/product-variants/{id}` | Delete | Role: Admin | Guid id |

### admin/products

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| POST | `/api/v1/admin/products` | Add | Role: Admin | AddProductDTO productDto |
| POST | `/api/v1/admin/products/{productId}/images` | AddImage | Role: Admin | Guid productId; [FromForm] UploadProductImageDTO dto |
| PUT | `/api/v1/admin/products/{id}` | Update | Role: Admin | Guid id; [FromBody] UpdateProductDTO productDTO |
| DELETE | `/api/v1/admin/products/{id}` | Delete | Role: Admin | Guid id |
| DELETE | `/api/v1/admin/products/{productId}/images/{imageId}` | DeleteImage | Role: Admin | Guid productId; Guid imageId |
| DELETE | `/api/v1/admin/products/{productId}/images` | DeleteImages | Role: Admin | Guid productId |

### admin/return-items

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| PUT | `/api/v1/admin/return-items/{returnItemId}/approve` | ApproveItem | Role: Admin | Guid returnItemId |
| PUT | `/api/v1/admin/return-items/{returnItemId}/reject` | RejectItem | Role: Admin | Guid returnItemId |
| PUT | `/api/v1/admin/return-items/{returnItemId}/received` | MarkItemAsReceived | Role: Admin | Guid returnItemId |
| PUT | `/api/v1/admin/return-items/{returnItemId}/inspect` | InspectItem | Role: Admin | Guid returnItemId |
| PUT | `/api/v1/admin/return-items/{returnItemId}/refund` | RefundItem | Role: Admin | Guid returnItemId |

### admin/returns

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/admin/returns` | GetAllReturns | Role: Admin | - |
| GET | `/api/v1/admin/returns/{returnId}` | GetReturnById | Role: Admin | Guid returnId |
| PUT | `/api/v1/admin/returns/{returnId}/approve` | ApproveReturn | Role: Admin | Guid returnId |
| PUT | `/api/v1/admin/returns/{returnId}/reject` | RejectReturn | Role: Admin | Guid returnId; [FromBody] RejectReturnRequestDTO dto |
| PUT | `/api/v1/admin/returns/{returnId}/in-transit` | MarkAsInTransit | Role: Admin | Guid returnId |
| PUT | `/api/v1/admin/returns/{returnId}/received` | MarkAsReceived | Role: Admin | Guid returnId |
| PUT | `/api/v1/admin/returns/{returnId}/processing` | StartProcessing | Role: Admin | Guid returnId |
| PUT | `/api/v1/admin/returns/{returnId}/refund` | ProcessRefund | Role: Admin | Guid returnId; [FromBody] ProcessRefundRequestDTO dto |
| PUT | `/api/v1/admin/returns/{returnId}/complete` | CompleteReturn | Role: Admin | Guid returnId |

### admin/shipping

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/admin/shipping` | GetAll | Role: Admin | - |
| GET | `/api/v1/admin/shipping/{id}` | GetById | Role: Admin | Guid id |
| GET | `/api/v1/admin/shipping/order/{orderId}` | GetByOrder | Role: Admin | Guid orderId |
| POST | `/api/v1/admin/shipping` | Create | Role: Admin | CreateShippingDTO dto |
| PUT | `/api/v1/admin/shipping/{id}` | Update | Role: Admin | Guid id; UpdateShippingDTO dto |

### admin/inventory

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/admin/inventory/{productId}/history` | GetHistory | Role: Admin | Guid productId |
| POST | `/api/v1/admin/inventory/{productId}/history` | AddHistory | Role: Admin | Guid productId; CreateInventoryHistoryDTO dto |

### admin/notification-preferences

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/admin/notification-preferences` | GetAll | Role: Admin | - |
| POST | `/api/v1/admin/notification-preferences` | Create | Role: Admin | [FromBody] CreateNotificationPreferenceDTO dto |
| PUT | `/api/v1/admin/notification-preferences/{id}` | Update | Role: Admin | Guid id; [FromBody] UpdateNotificationPreferenceDTO dto |
| DELETE | `/api/v1/admin/notification-preferences/{id}` | Delete | Role: Admin | Guid id |

### auth

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| POST | `/api/v1/auth/register` | Register | Public | [FromBody] RegisterDTO dto |
| GET | `/api/v1/auth/confirm-email` | ConfirmEmail | Public | [FromQuery] string email; [FromQuery] string token |
| POST | `/api/v1/auth/login` | Login | Public | [FromBody] LoginDTO dto |
| POST | `/api/v1/auth/forgot-password` | ForgotPassword | Public | [FromBody] string email |
| POST | `/api/v1/auth/reset-password` | ResetPassword | Public | [FromBody] ResetPasswordDTO dto |
| POST | `/api/v1/auth/resend-confirmation-email` | ResendConfirmationEmail | Public | [FromBody] string email |
| POST | `/api/v1/auth/refresh` | Refresh | Public | [FromBody] string refreshToken |
| POST | `/api/v1/auth/logout` | Logout | Any authenticated user | [FromBody] string refreshToken |
| POST | `/api/v1/auth/logout-all` | LogoutAll | Any authenticated user | - |

### brands

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/brands` | GetAll | Public | - |
| GET | `/api/v1/brands/{id}` | GetById | Public | Guid id |

### cart

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| POST | `/api/v1/cart/session` | CreateCart | Public | - |
| POST | `/api/v1/cart/{id}/claim` | Claim | Any authenticated user | Guid id |
| GET | `/api/v1/cart` | GetMyCart | Public | [FromQuery] Guid? cartId = null |
| POST | `/api/v1/cart` | AddItem | Public | AddCartItemDTO dto |
| PUT | `/api/v1/cart/{id}` | UpdateItem | Public | Guid id; UpdateCartItemDTO dto |
| DELETE | `/api/v1/cart/{cartId}/items/{cartItemId}` | RemoveItem | Public | Guid cartId; Guid cartItemId |
| DELETE | `/api/v1/cart/{id}` | ClearCart | Public | Guid id |

### categories

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/categories` | GetAll | Public | - |
| GET | `/api/v1/categories/{id}` | GetById | Public | Guid id |

### coupons

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| POST | `/api/v1/coupons/validate` | Validate | Role: Customer | [FromBody] ValidateCouponDTO dto |
| POST | `/api/v1/coupons/apply` | Apply | Role: Customer | [FromBody] ApplyCouponDTO dto |

### homepage

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/homepage` | GetHomePageData | Public | - |

### notifications

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/notifications` | GetMyNotifications | Role: Admin, Customer | [FromQuery] PaginationParams pagination |
| GET | `/api/v1/notifications/unread` | GetUnread | Role: Admin, Customer | [FromQuery] PaginationParams pagination |
| GET | `/api/v1/notifications/unread-count` | GetUnreadCount | Role: Admin, Customer | - |
| POST | `/api/v1/notifications/{notificationId}/read` | MarkAsRead | Role: Admin, Customer | Guid notificationId |
| POST | `/api/v1/notifications/read-all` | MarkAllAsRead | Role: Admin, Customer | - |
| GET | `/api/v1/notifications/preferences` | GetPreferences | Role: Admin, Customer | - |
| PATCH | `/api/v1/notifications/preferences/{preferenceId}` | UpdatePreference | Role: Admin, Customer | Guid preferenceId; [FromBody] UpdateUserNotificationPreferenceDTO dto |
| POST | `/api/v1/notifications/preferences/turn-off-all` | TurnOffAll | Role: Admin, Customer | - |

### orders

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/orders` | GetMyOrders | Any authenticated user | - |
| GET | `/api/v1/orders/{id}` | GetById | Any authenticated user | Guid id |
| POST | `/api/v1/orders` | Create | Any authenticated user | CreateOrderDTO dto |
| DELETE | `/api/v1/orders/{id}` | Cancel | Any authenticated user | Guid id |

### payments

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| POST | `/api/v1/payments/checkout-session` | CreateCheckoutSession | Any authenticated user | [FromBody] CreateCheckoutSessionDTO dto |
| GET | `/api/v1/payments/order/{orderId}` | GetByOrder | Any authenticated user | Guid orderId |
| GET | `/api/v1/payments/{id}` | GetById | Any authenticated user | Guid id |
| POST | `/api/v1/payments/webhook` | Webhook | Public | - |

### product-options

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/product-options/product/{productId}` | GetByProduct | Public | Guid productId |
| GET | `/api/v1/product-options/{id}` | GetById | Public | Guid id |

### product-variants

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/product-variants/product/{productId}` | GetByProduct | Public | Guid productId |
| GET | `/api/v1/product-variants/{id}` | GetById | Public | Guid id |
| GET | `/api/v1/product-variants/product/{productId}/sku/{sku}` | GetBySku | Public | Guid productId; string sku |

### products

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/products` | GetAll | Public | [FromQuery] ProductSpecParams productParams |
| GET | `/api/v1/products/{id}` | GetById | Public | Guid id |
| GET | `/api/v1/products/{productId}/similar` | GetSimilarProducts | Public | Guid productId; [FromQuery] PaginationParams paginationParams |
| GET | `/api/v1/products/{productId}/images` | GetProductImages | Public | Guid productId |
| POST | `/api/v1/products/{productId}/subscribe-stock-alert` | SubscribeToStockAlert | Role: Customer | Guid productId |
| DELETE | `/api/v1/products/{productId}/unsubscribe-stock-alert` | UnsubscribeFromStockAlert | Role: Customer | Guid productId |

### returns

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/returns` | GetMyReturns | Role: Customer | - |
| GET | `/api/v1/returns/{returnId}` | GetMyReturnById | Role: Customer | Guid returnId |
| POST | `/api/v1/returns` | CreateReturn | Role: Customer | [FromBody] CreateReturnRequestDTO dto |
| PUT | `/api/v1/returns/{returnId}/cancel` | CancelReturn | Role: Customer | Guid returnId |

### reviews

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/reviews/product/{productId}` | GetByProduct | Public | Guid productId |
| GET | `/api/v1/reviews/{id}` | GetById | Public | Guid id |
| POST | `/api/v1/reviews` | Add | Role: Customer | AddReviewDTO dto |
| DELETE | `/api/v1/reviews/{id}` | Delete | Role: Customer | Guid id |

### shipping

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/shipping` | GetMyShippings | Role: Customer | - |
| GET | `/api/v1/shipping/{id}` | GetById | Role: Customer | Guid id |
| GET | `/api/v1/shipping/order/{orderId}` | GetByOrder | Role: Customer | Guid orderId |

### user-sessions

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/user-sessions/active` | GetActiveSessions | Any authenticated user | - |
| GET | `/api/v1/user-sessions/all` | GetAllSessions | Any authenticated user | - |
| GET | `/api/v1/user-sessions/user/{userId}` | GetSessionsForUser | Role: Admin | string userId |
| DELETE | `/api/v1/user-sessions/{sessionId}` | RevokeSession | Any authenticated user | Guid sessionId |
| DELETE | `/api/v1/user-sessions/revoke-all` | RevokeAll | Any authenticated user | - |

### wishlist

| Method | Route | Action | Access | Parameters |
|---|---|---|---|---|
| GET | `/api/v1/wishlist` | GetMyWishlist | Role: Customer | - |
| POST | `/api/v1/wishlist` | Add | Role: Customer | AddWishlistDTO dto |
| DELETE | `/api/v1/wishlist/{id}` | Remove | Role: Customer | Guid id |

## 6. Business workflows and dependencies

**Guest cart (security sensitive).**
1. `POST /cart/session` (no auth needed). Returns `CartSessionDTO {CartId, GuestToken, ExpiresAt}`. For a logged-in user the token is empty and the cart is bound to the account. Carts last 7 days.
2. Guest requests send `X-Cart-Token: <GuestToken>` (header only, never query string). The server stores only a hash and compares in constant time.
3. `GET /cart?cartId=` reads a specific cart (guest token or owner). `GET /cart` with no `cartId` returns the signed-in user's active cart or null.
4. `POST /cart` body `AddCartItemDTO {CartId, ProductId, VariantId?, Quantity}`. There is **no options field**. Variant is mandatory when the product has variants (400 otherwise).
5. `PUT /cart/{id}` updates a quantity, where `{id}` is the **cart item id**, not the cart id. Body `UpdateCartItemDTO` (Quantity > 0).
6. `DELETE /cart/{cartId}/items/{cartItemId}` and `DELETE /cart/{id}` (clear) return 204.
7. Login then `POST /cart/{id}/claim` with the JWT and `X-Cart-Token`. It assigns the guest cart to the user and blanks the token. It does **not merge** with any existing user cart and does not check for one, so a user can end up with two active carts. `GET /cart` returns the first active cart found.
8. Coupon discount is stored on the cart (`GetCartDTO.DiscountAmount`) and refreshed on every cart change. The frontend must show backend totals.

**Checkout.**
1. Address: `GET/POST /addresses` (Customer).
2. `POST /orders` body `CreateOrderDTO {CartId, ShippingAddressId?, BillingAddressId?}`. Prices, items, currency and totals come from the server cart. The cart must be active and not expired (400). Stock is checked and reserved (400 "Insufficient stock..."). The cart must be owned by the caller.
3. `POST /payments/checkout-session` body `{OrderId}` returns `CreateCheckoutSessionResponseDTO` with `CheckoutSessionUrl`. Redirect the browser there. Only pending orders can be paid; repeat calls may return 409 while Stripe is still processing.
4. Stripe calls `POST /payments/webhook`; the order/payment status changes only through it. After the redirect back, poll `GET /orders/{id}` and `GET /payments/order/{orderId}` for the real status. No success/cancel URL is set by the client (not in the DTO).
5. `DELETE /orders/{id}` cancels as the customer.

**Order status (admin, `PUT /admin/orders/{id}/status`).** Allowed transitions in `OrderService`: Pending to Confirmed/Cancelled/OnHold; Confirmed to Processing/OnHold/Cancelled; Processing to OnHold/Cancelled; ReadyForShipping/PartiallyShipped/Shipped/OutForDelivery to Delivered only when the order has no Shipping rows; OnHold to Pending/Cancelled, or Processing when paid. Confirmed needs a paid payment (400). Cancelling or holding with a live shipment is 409. Cancelling a paid order is 409 (manual review, no refund performed).

**Returns.** Customer: `POST /returns` (`CreateReturnRequestDTO`), list, get, `PUT /returns/{id}/cancel`. Admin runs the state machine: approve/reject (body `RejectReturnRequestDTO`), in-transit, received, processing, refund (body `ProcessRefundRequestDTO`), complete, plus per-item approve/reject/received/inspect/refund under `/admin/return-items/{id}/...`.

**Shipping.** Admin creates a shipment for an order (`POST /admin/shipping`) and updates it; customers read their own shipments (`/shipping`, `/shipping/{id}`, `/shipping/order/{orderId}`).

**Catalog.** Public: products (list, detail, similar, images), categories, brands, homepage, product options, product variants (by product, id, SKU). Variants carry price adjustment, stock and SKU. Option groups and values are readable via `/product-options`. Order items can carry options (`GetOrderItemOptionDTO`) but the cart cannot, so option choices cannot be persisted through the cart.

**Reviews and wishlist.** `POST /reviews`, `DELETE /reviews/{id}` (Customer), `GET /reviews/product/{productId}` and `GET /reviews/{id}` are public. Wishlist is Customer only: `GET`, `POST` (`AddWishlistDTO`), `DELETE /wishlist/{id}` where `{id}` is the **wishlist item id**.

**Stock alerts.** `POST /products/{id}/subscribe-stock-alert`, `DELETE /products/{id}/unsubscribe-stock-alert` (Customer).

**Notifications.** `/notifications` (paginated), `/unread`, `/unread-count`, `POST /{id}/read`, `POST /read-all`, `GET /preferences`, `PATCH /preferences/{id}`, `POST /preferences/turn-off-all`. Admin notification preference rules: `/admin/notification-preferences` CRUD.

**Inventory.** Admin history per product: `GET|POST /admin/inventory/{productId}/history`.

## 7. File uploads and error handling requirements

- Upload endpoints use `multipart/form-data` (`[FromForm]`): `POST /admin/products/{productId}/images`, `POST /admin/categories/{categoryId}/images`, `POST /admin/brands/{brandId}/logos`. The DTO has `File` and optional `AltText` (`UploadImageDTO`; brand logos and category/product images have their own upload DTOs, see section 9).
- Limits from `appsettings.json` `FileValidation`: 5 MB, `.jpg .jpeg .png`; icons `.png .svg .webp` up to 512 KB; product images max 10 total with 1 main; category images max 3; brand logos max 3. These are defaults and can change per deployment.
- The frontend must show the backend `Message` for 400/409, a generic message for 5xx, and handle 429 without a `Retry-After` header (use a fixed backoff such as 30 seconds, the server window).
- 401 vs 403: refresh once on 401, never on 403.
- Do not log `AccessToken`, `RefreshToken`, or `X-Cart-Token`.

## 8. Limitations and inconsistencies found

1. Mixed casing: success bodies camelCase, middleware error bodies PascalCase.
2. Validation errors lose their field structure (400 with one message string). Per-field form errors cannot be shown without backend changes.
3. `UnauthorizedAccessException` returns 403. Ownership failures and a missing guest token look like permission errors, and guests calling `GET /cart` with no `cartId` get 403.
4. `GET /payments/order/{orderId}` returns a bare array, not `ApiResponse`.
5. Several actions take a bare JSON string body (`refresh`, `logout`, `forgot-password`, `resend-confirmation-email`).
6. Cart items have no options field, so option selection only affects the client-side price and name.
7. `POST /cart/{id}/claim` does not merge carts or reject when the user already has one.
8. 429 has no `Retry-After`; limit is per IP, in memory, so it does not work across several instances and can hit NAT users together.
9. `PageSize` is silently capped at 20.
10. Access-token lifetime: code says 60 minutes, config says `DurationInDays = 1`. Trust the `*ExpiresAt` fields.
11. Docs vs code: `docs/api` still lists `PUT /orders/{id}` (admin status is `PUT /admin/orders/{id}/status`) and unprefixed `POST /products`, `POST /product-variants` (the real routes are `/admin/products` and `/admin/product-variants`). The user's phases prompt lists `/auth/forgot-password`, `/coupons/*`, etc., all of which exist in code.
12. Seed data has no `ProductOptions`, and every product has `TotalSales`, `ReviewCount`, `TotalRating` at 0, so `IsBestSeller` and `IsTopRated` are always false after a fresh seed. (Seen in the SmartHub badge investigation, `Products.json`.)
13. No cookie or BFF auth path exists. Tokens must live in browser JavaScript, with the XSS and persistence risk that carries.
14. Pagination is missing on orders, returns, shipping, reviews, coupons and admin lists. Large lists load whole.


## 9. Request and response DTOs (extracted from `ECommerce.Application/DTO`)

Property names below are C# PascalCase. ASP.NET Core serializes to camelCase by default, and error bodies built by `System.Text.Json` in the exception middleware are PascalCase (see section 7).


### Address

- **AddAddressDTO** : AddressBaseDTO: (no properties)
- **AddressBaseDTO**: `string AddressLine1`, `string? AddressLine2`, `string City`, `string State`, `string PostalCode`, `string Country`, `bool IsDefault`, `string Type`
- **GetAddressDTO** : AddressBaseDTO: `Guid Id`, `string UserId`, `string Status`
- **UpdateAddressDTO** : AddressBaseDTO: (no properties)

### Auth

- **AuthResultDTO**: `string UserId`, `string FullName`, `string PhoneNumber`, `string Email`, `string AccessToken`, `DateTime AccessTokenExpiresAt`, `string RefreshToken`, `DateTime RefreshTokenExpiresAt`, `IReadOnlyList<string> Roles`
- **ConfirmEmailDTO**: `string UserId`, `string Token`
- **LoginDTO**: `string Email`, `string Password`
- **RegisterDTO**: `string FirstName`, `string LastName`, `string UserName`, `string Email`, `string Password`, `string ConfirmPassword`
- **RegisterResultDTO**: `string Message`
- **ResetPasswordDTO**: `string Email`, `string Token`, `string NewPassword`, `string ConfirmPassword`
- **UpdateUserProfileDTO**: `string? FirstName`, `string? LastName`, `DateTime? DateOfBirth`, `string? CountryCode`, `string? PhoneNumber`, `Gender? Gender`, `IFormFile? ProfilePictureUrl`

### Brand

- **AddBrandDTO** : BrandBaseDTO: (no properties)
- **BrandBaseDTO**: `string Name`
- **GetBrandDTO** : BrandBaseDTO: `Guid Id`, `string Slug`, `string Status`
- **UpdateBrandDTO** : BrandBaseDTO: (no properties)

### BrandLogos

- **BrandLogoDTO** : BaseImageDTO: `ImageSubType SubType`, `Guid BrandId`, `string BrandName`
- **UploadBrandLogoDTO** : UploadImageDTO: `ImageSubType SubType`

### Cart

- **AddCartItemDTO**: `Guid CartId`, `Guid ProductId`, `Guid? VariantId`, `int Quantity`
- **CartSessionDTO**: `Guid CartId`, `string? GuestToken`, `DateTime ExpiresAt`
- **GetCartDTO**: `Guid Id`, `string? UserId`, `string Status`, `decimal DiscountAmount`, `DateTime ExpiresAt`, `List<GetCartItemDTO> Items`
- **GetCartItemDTO**: `Guid Id`, `Guid ProductId`, `string ProductName`, `Guid? VariantId`, `int Quantity`, `decimal Price`
- **UpdateCartItemDTO**: `int Quantity`

### Category

- **AddCategoryDTO** : CategoryBaseDTO: (no properties)
- **CategoryBaseDTO**: `string Name`, `string Description`
- **GetCategoryDTO** : CategoryBaseDTO: `Guid Id`, `string Slug`, `List<string> CategoryImage`
- **GetCategoryDetailDTO** : CategoryBaseDTO: `Guid Id`, `string Slug`, `Guid? ParentCategoryId`, `GetCategoryDTO? ParentCategory`, `List<GetCategoryDTO> SubCategories`, `List<string> CategoryImages`
- **UpdateCategoryDTO** : CategoryBaseDTO: (no properties)

### CategoryImages

- **CategoryImageDTO** : BaseImageDTO: `ImageSubType SubType`, `Guid CategoryId`, `string CategoryName`
- **UploadCategoryImageDTO** : UploadImageDTO: `ImageSubType SubType`

### Common

- **ApiError**: `string Code`, `string? Field`, `string Message`
- **ApiResponse** : ApiResponse: `T? Data`
- **BaseImageDTO**: `Guid Id`, `string ImageUrl`, `string AltText`, `DateTime UploadedAt`
- **UploadImageDTO**: `IFormFile File`, `string? AltText`

### Coupon

- **AddCouponDTO** : CouponBaseDTO: (no properties)
- **ApplyCouponDTO**: `Guid CartId`, `string Code`
- **CouponBaseDTO**: `string Code`, `string Description`, `DiscountType DiscountType`, `decimal DiscountValue`, `decimal MinPurchaseAmount`, `decimal MaxDiscountAmount`, `int UsageLimit`, `int PerUserLimit`, `DateTime ValidFrom`, `DateTime ValidUntil`
- **CouponResultDTO**: `string Code`, `decimal Subtotal`, `decimal DiscountAmount`, `decimal TotalAfterDiscount`
- **GetCouponDTO** : CouponBaseDTO: `Guid Id`, `int UsedCount`, `string Status`
- **GetCouponDetailsDTO** : CouponBaseDTO: `Guid Id`, `int UsedCount`, `CouponStatus Status`
- **UpdateCouponDTO** : CouponBaseDTO: (no properties)
- **ValidateCouponDTO**: `Guid CartId`, `string Code`

### Homepage

- **HomepageResponseDTO**: `IReadOnlyList<GetProductsDTO> FeaturedProducts`, `IReadOnlyList<GetProductsDTO> NewArrivals`, `IReadOnlyList<GetProductsDTO> BestSellers`, `IReadOnlyList<GetProductsDTO> HotDeals`

### Inventory

- **CreateInventoryHistoryDTO**: `Guid? ProductVariantId`, `int QuantityChange`, `InventoryChangeType ChangeType`, `string? Notes`
- **GetInventoryHistoryDTO**: `Guid Id`, `Guid? ProductVariantId`, `int QuantityChange`, `int NewQuantity`, `InventoryChangeType ChangeType`, `string? Notes`, `string UserId`, `string UserName`, `DateTime CreatedAt`

### Notification

- **CreateNotificationDTO**: `string UserId`, `NotificationType Type`, `string Title`, `string Message`, `string? Link`
- **CreateNotificationPreferenceDTO**: `NotificationType Type`, `NotificationChannel Channel`, `string Title`, `string Description`, `bool DefaultEnabled`
- **NotificationDTO**: `Guid Id`, `NotificationType Type`, `string Title`, `string Message`, `string? Link`, `bool IsRead`, `DateTime CreatedAt`
- **NotificationPreferenceDTO**: `Guid Id`, `NotificationType Type`, `NotificationChannel Channel`, `string Title`, `string Description`, `bool DefaultEnabled`, `bool IsActive`, `DateTime CreatedAt`, `DateTime? UpdatedAt`
- **UpdateNotificationPreferenceDTO**: `NotificationType Type`, `NotificationChannel Channel`, `string Title`, `string Description`, `bool DefaultEnabled`, `bool IsActive`
- **UpdateUserNotificationPreferenceDTO**: `bool IsEnabled`
- **UserNotificationPreferenceDTO**: `Guid Id`, `NotificationType Type`, `NotificationChannel Channel`, `string Title`, `string Description`, `bool IsEnabled`

### Order

- **CreateOrderDTO**: `Guid CartId`, `Guid? ShippingAddressId`, `Guid? BillingAddressId`
- **GetAdminOrderDTO**: `Guid Id`, `string UserId`, `OrderType OrderType`, `string OrderNumber`, `OrderStatus OrderStatus`, `string Currency`, `decimal SubTotal`, `decimal TaxAmount`, `decimal ShippingCost`, `decimal TotalAmount`, `decimal DiscountAmount`, `string? CouponCode`, `string? ShippingStatus`, `string? PaymentStatus`, `Guid? ShippingAddressId`, `Guid? BillingAddressId`, `DateTime CreatedAt`, `ICollection<GetOrderItemDTO> OrderItems`, `ICollection<GetOrderStatusHistoryDTO> StatusHistory`
- **GetOrderDTO**: `Guid Id`, `string OrderNumber`, `string OrderType`, `string OrderStatus`, `decimal SubTotal`, `decimal TaxAmount`, `decimal ShippingCost`, `decimal TotalAmount`, `decimal DiscountAmount`, `string? CouponCode`, `string? ShippingStatus`, `string? PaymentStatus`, `string Currency`, `Guid? ShippingAddressId`, `Guid? BillingAddressId`, `DateTime CreatedAt`, `List<GetOrderItemDTO> Items`, `List<GetOrderStatusHistoryDTO> StatusHistory`
- **GetOrderItemDTO**: `Guid Id`, `string ProductName`, `string VariantName`, `Dictionary<string, string> VariantAttributes`, `int Quantity`, `decimal UnitPrice`, `decimal TotalPrice`, `Guid ProductId`, `Guid? ProductVariantId`, `List<GetOrderItemOptionDTO> Options`
- **GetOrderItemOptionDTO**: `Guid Id`, `string OptionName`, `string OptionValue`, `decimal PriceAdjustment`
- **GetOrderStatusHistoryDTO**: `Guid Id`, `OrderStatus OrderStatus`, `string Source`, `string? Reason`, `string? ChangedBy`, `DateTime CreatedAt`
- **UpdateOrderStatusDTO**: `string OrderStatus`, `string? Reason`

### Pagination

- **PaginationParams**: `int PageNumber`

### Payment

- **CreateCheckoutSessionDTO**: `Guid OrderId`
- **CreateCheckoutSessionResponseDTO**: `Guid PaymentId`, `Guid OrderId`, `string TransactionId`, `string CheckoutSessionId`, `string? CheckoutSessionUrl`, `string? PaymentIntentId`, `decimal Amount`, `long AmountInMinorUnits`, `string Currency`, `string Status`, `string? CheckoutSessionStatus`
- **CreatePaymentDTO**: `Guid OrderId`, `string UserId`, `decimal Amount`, `string Method`, `string Currency`
- **GetPaymentDTO**: `Guid Id`, `string TransactionId`, `decimal Amount`, `long AmountInMinorUnits`, `string Currency`, `string Status`, `string Method`, `string? PaymentGateway`, `string? StripeCheckoutSessionId`, `string? StripeCheckoutSessionStatus`, `string? StripeCheckoutSessionUrl`, `string? StripePaymentIntentId`, `Guid OrderId`, `string UserId`, `DateTime? PaidAt`, `DateTime CreatedAt`, `DateTime UpdatedAt`, `List<GetPaymentStatusHistoryDTO> StatusHistory`
- **GetPaymentStatusHistoryDTO**: `Guid Id`, `string PaymentStatus`, `string Source`, `string? Reason`, `string? ChangedBy`, `DateTime CreatedAt`
- **StripeWebhookEventDTO**: `string EventId`, `string EventType`, `string? CheckoutSessionId`, `string? PaymentIntentId`, `string? PaymentStatus`, `string? CheckoutSessionStatus`, `string? PaymentId`, `string? OrderId`, `string? ClientReferenceId`, `long? AmountTotal`, `string? Currency`, `string? PayloadSummary`

### Product

- **AddProductDTO** : ProductBaseDTO: `Guid CategoryId`, `Guid BrandId`
- **GetProductDetailsDTO** : ProductBaseDTO: `Guid Id`, `string CategoryName`, `string BrandName`, `bool IsOnSale`, `decimal DiscountPercentage`, `bool IsFeatured`, `bool IsNewArrival`, `bool IsHotDeal`, `bool IsTopRated`, `bool IsBestSeller`, `decimal AverageRating`, `List<string> ImageUrls`, `StockStatus StockStatus`
- **GetProductsDTO** : ProductBaseDTO: `Guid Id`, `string CategoryName`, `string BrandName`, `bool IsOnSale`, `decimal DiscountPercentage`, `bool IsFeatured`, `bool IsNewArrival`, `bool IsHotDeal`, `bool IsTopRated`, `bool IsBestSeller`, `decimal AverageRating`, `string ProductMainImageUrl`
- **ProductBaseDTO**: `string Name`, `string? Description`, `decimal BasePrice`, `decimal SalePrice`, `int StockQuantity`, `string SKU`
- **ProductSpecParams** : PaginationParams: `Guid? CategoryId`, `Guid? BrandId`, `decimal? MaxPrice`, `decimal? MinPrice`, `bool? IsFeatured`, `bool? IsBestSeller`, `bool? IsHotDeal`, `bool? IsNewArrival`, `bool? IsTopRated`, `ProductSortBy SortBy`
- **UpdateProductDTO** : ProductBaseDTO: `Guid CategoryId`, `Guid BrandId`

### ProductImages

- **ProductImageDTO** : BaseImageDTO: `bool IsMain`, `Guid ProductId`, `string ProductName`
- **UploadProductImageDTO** : UploadImageDTO: `bool IsMain`

### ProductOption

- **AddProductOptionDTO**: `string Name`, `string DisplayType`, `string Type`, `string AttributeKey`, `bool IsRequired`, `decimal PriceValue`, `int SortOrder`, `Guid ProductId`
- **AddProductOptionValueDTO**: `string Value`, `string Label`, `decimal PriceValue`, `bool IsDefault`, `int SortOrder`, `string ImageUrl`
- **GetProductOptionDTO**: `Guid Id`, `string Name`, `string DisplayType`, `string Type`, `string AttributeKey`, `bool IsRequired`, `decimal PriceValue`, `int SortOrder`, `Guid ProductId`, `List<GetProductOptionValueDTO> Values`
- **GetProductOptionValueDTO**: `Guid Id`, `string Value`, `string Label`, `decimal PriceValue`, `bool IsDefault`, `int SortOrder`, `string ImageUrl`, `Guid OptionId`
- **UpdateProductOptionDTO**: `string Name`, `string DisplayType`, `string Type`, `string AttributeKey`, `bool IsRequired`, `decimal PriceValue`, `int SortOrder`

### ProductVariant

- **AddProductVariantDTO**: `string Sku`, `string VariantName`, `string? Size`, `string? Color`, `string? Material`, `decimal PriceAdjustment`, `int StockQuantity`, `Guid ProductId`, `List<Guid> OptionValueIds`
- **GetProductVariantDTO**: `Guid Id`, `string Sku`, `string VariantName`, `string? Size`, `string? Color`, `string? Material`, `decimal PriceAdjustment`, `int StockQuantity`, `string StockStatus`, `string Status`, `Guid ProductId`
- **UpdateProductVariantDTO**: `string Sku`, `string VariantName`, `string? Size`, `string? Color`, `string? Material`, `decimal PriceAdjustment`, `int StockQuantity`, `string Status`

### Record

- **PaginatedResult**: `IReadOnlyList<T> Items`, `int TotalCount`, `int PageNumber`, `int PageSize`

### Return

- **AdminReturnDetailsResponseDTO** : ReturnDetailsResponseDTO: `string UserId`, `string UserName`, `string UserEmail`
- **AdminReturnHistoryResponseDTO** : ReturnHistoryResponseDTO: `string PerformedById`, `string PerformedByName`
- **CreateReturnItemDTO**: `Guid OrderItemId`, `int Quantity`, `string Reason`
- **CreateReturnRequestDTO**: `Guid OrderId`, `string? Description`, `List<CreateReturnItemDTO> Items`
- **ProcessRefundRequestDTO**: `RefundMethod RefundMethod`
- **RejectReturnRequestDTO**: `string Reason`
- **ReturnDetailsResponseDTO**: `Guid Id`, `string ReturnNumber`, `Guid OrderId`, `ReturnStatus Status`, `string? Description`, `string? RejectionReason`, `decimal RefundAmount`, `RefundMethod? RefundMethod`, `DateTime RequestedDate`, `List<ReturnItemResponseDTO> Items`, `List<ReturnHistoryResponseDTO> History`
- **ReturnHistoryResponseDTO**: `Guid Id`, `ReturnStatus? OldStatus`, `ReturnStatus NewStatus`, `string Action`, `DateTime CreatedAt`
- **ReturnItemResponseDTO**: `Guid Id`, `Guid OrderItemId`, `Guid ProductId`, `string ProductName`, `int Quantity`, `string Reason`, `decimal RefundAmount`, `ReturnItemStatus Status`
- **ReturnResponseDTO**: `Guid Id`, `string ReturnNumber`, `Guid OrderId`, `ReturnStatus Status`, `decimal RefundAmount`, `DateTime RequestedDate`, `int ItemCount`

### Review

- **AddReviewDTO**: `int Rating`, `string Title`, `Guid ProductId`, `Guid OrderId`
- **GetReviewDTO**: `Guid Id`, `int Rating`, `string Title`, `bool IsVerifiedPurchase`, `int HelpfulCount`, `string Status`, `Guid ProductId`, `string UserId`, `DateTime CreatedAt`

### Shipping

- **CreateShippingDTO**: `Guid OrderId`, `Guid AddressId`, `ShippingMethod Method`, `ShippingStatus Status`, `decimal Cost`, `string? Carrier`, `DateTime? EstimatedDeliveryDate`, `string? TrackingNumber`
- **GetShippingDTO**: `Guid Id`, `string TrackingNumber`, `ShippingMethod Method`, `decimal Cost`, `ShippingStatus Status`, `DateTime? ShippedDate`, `DateTime? DeliveredDate`, `Guid OrderId`, `List<GetShippingStatusHistoryDTO> StatusHistory`
- **GetShippingStatusHistoryDTO**: `Guid Id`, `string ShippingStatus`, `string Source`, `string? Reason`, `string? ChangedBy`, `DateTime CreatedAt`
- **UpdateShippingDTO**: `string? TrackingNumber`, `string? Carrier`, `decimal? Cost`, `ShippingMethod Method`, `ShippingStatus Status`, `DateTime? EstimatedDeliveryDate`

### UserSession

- **GetUserSessionDTO**: `Guid Id`, `string IpAddress`, `string DeviceInfo`, `string UserAgent`, `bool IsActive`, `DateTime CreatedAt`, `DateTime? LastUsedAt`, `DateTime RefreshTokenExpiresAt`, `bool IsExpired`

### VariantSelectors

- **FindVariantRequestDTO**: `IReadOnlyList<Guid> OptionValueIds`
- **FindVariantResponseDTO**: `GetProductsDTO? Product`, `GetProductVariantDTO? Variant`
- **VariantSelectorOptionDTO**: `Guid OptionId`, `string Name`, `string DisplayType`, `bool IsRequired`, `int SortOrder`, `IReadOnlyList<VariantSelectorOptionValueDTO> Values`
- **VariantSelectorOptionValueDTO**: `Guid ValueId`, `string Label`, `decimal PriceAdjustment`, `bool IsAvailable`, `string? HexCode`
- **VariantSelectorsResponseDTO**: `Guid ProductId`, `string ProductName`, `decimal BasePrice`, `IReadOnlyList<VariantSelectorOptionDTO> VariantSelectors`

### Wishlist

- **AddWishlistDTO**: `Guid ProductId`
- **GetWishlistDTO**: `Guid Id`, `Guid ProductId`, `string ProductName`, `string UserId`, `string Status`, `DateTime CreatedAt`

## 10. Enums (`ECommerce.Domain/Enums`)

The API registers `JsonStringEnumConverter` globally, so enums travel as strings.

- **AddressStatus** (Address): Active=1, Inactive=2, Deleted=3
- **AddressType** (Address): Billing=1, Shipping=2
- **AppRoles** (User): Admin, Customer
- **BrandStatus** (Brand): Active=1, Inactive=2, Featured=3, Suspended=4
- **CartStatus** (Cart): Active=1, Abandoned=2, Converted=3, Expired=4
- **CategoryStatus** (Category): Active=1, Inactive=2, Archived=3, Hidden=4
- **CouponStatus** (Coupon): Active=1, Expired=2, Disabled=3, UsageLimitReached=4
- **CouponType** (Coupon): Public=1, Private=2, FirstOrder=3, Loyalty=4, Seasonal=5, Referral=6
- **DiscountType** (Coupon): Percentage=1, Fixed=2, FreeShipping=3, BuyOneGetOne=4, Bundle=5
- **FileType** (Media): Image=1, Video=2, Document=3, Audio=4, Archive=5
- **Gender** (User): Male=1, Female=2
- **ImageSubType** (Media): Icon=1, Banner=2, Thumbnail=3
- **InventoryChangeType** (Inventory): Purchase=1, Restock=2, Adjustment=3, Return=4, Damage=5, Expired=6, Transfer=7
- **NotificationChannel** (Notification): InApp, Email
- **NotificationType** (Notification): SecurityAlert, LoginFromNewDevice, PasswordChanged, NewProduct, BackInStock, OrderPlaced, OrderShipped, OrderDelivered, OrderCancelled, Promotion, PaymentSucceeded, PaymentFailed, ShipmentFailed, CartCouponRemoved, ReturnRequested, ReturnApproved, ReturnRejected, RefundProcessed
- **OptionDisplayType** (Product): Dropdown=1, RadioButtons=2, ColorSwatch=3, ImageSwatch=4, Text=5, Checkbox=6
- **OptionType** (Product): VariantSelector=1, Customization=2
- **OrderStatus** (Order): Pending=1, Confirmed=2, Processing=3, ReadyForShipping=4, Shipped=5, OutForDelivery=6, Delivered=7, Cancelled=8, Refunded=9, OnHold=10, PartiallyShipped=11
- **OrderType** (Order): Standard=1, PreOrder=2, Subscription=3, Bulk=4, Custom=5
- **PaymentMethod** (Payment): CreditCard=1, DebitCard=2, PayPal=3, Stripe=4, ApplePay=5, GooglePay=6, CashOnDelivery=7, BankTransfer=8, Cryptocurrency=9
- **PaymentStatus** (Payment): Pending=1, Processing=2, Paid=3, Failed=4, Expired=5, Refunded=6
- **ProductStatus** (Product): Draft=1, Published=2, Archived=3, Discontinued=4, ComingSoon=5
- **ProductVariantStatus** (Product): Active=1, Inactive=2, OutOfSTock=3, Discontinued=4
- **RefundMethod** (Return): OriginalPaymentMethod=1, StoreCredit=2, Cash=3
- **ReturnItemStatus** (Return): Pending=1, Approved=2, Rejected=3, Received=4, Inspected=5, Refunded=6
- **ReturnStatus** (Return): Requested=1, Approved=2, Rejected=3, InTransit=4, Received=5, Processing=6, Refunded=7, Completed=8, Cancelled=9
- **ReviewStatus** (Review): Pending=1, Approved=2, Rejected=3, Flagged=4, Edited=5
- **ShippingMethod** (Shipping): Standard=1, Express=2, Overnight=3, International=4, Pickup=5, Free=6
- **ShippingStatus** (Shipping): Pending=1, LabelCreated=2, InTransit=3, OutForDelivery=4, Delivered=5, Failed=6, Returned=7
- **StockStatus** (Inventory): InStock=1, OutOfStock=2, HighStock=3, LowStock=4
- **UserStatus** (User): PendingVerification=1, Active=2, Inactive=3, Suspended=4, Banned=5, Deleted=6
- **WishlistStatus** (Wishlist): Active=1, Archived=2, Purchased=3

## 11. Verification notes

- Endpoint list: 134 actions across 31 controller files, extracted by script from `[Http*]` attributes plus class and method `[Authorize]`/`[AllowAnonymous]`. Both bare `[HttpGet()]` and `[HttpGet("x")]` forms were included.
- Response status codes in section 4 come from the exception middleware and service exceptions, not from `[ProducesResponseType]` (most actions do not declare them).
- Not verified: live runtime behavior beyond what the SmartHub badge work saw on `https://smarthub.runasp.net/api/v1/products`; Swagger contents at runtime.

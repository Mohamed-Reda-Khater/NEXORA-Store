# Figma design spec — "Exclusive" e-commerce UI kit

Source file: https://www.figma.com/design/yn2DFQJla0UiSMvomFsqwT/E-Commerce-Website-%D9%90Almdrasa
(node-id 1-3, page "Design"). File is public (`link_access: "view"`), read on 2026-12-21 with
the cloud browser at 100% zoom. Reference captures live in `docs/figma-ref/`.

This document is the build target for the storefront. The admin has **no** frame in the
Figma file, so the admin reuses the same tokens and components (see "Admin" below).

## Frames captured

| Frame | Node | Size | Capture |
| --- | --- | --- | --- |
| E-Commerce HomePage | 34:213 | 1440 × 5902 | `cloud-browser-20261221-044514.png` (whole canvas, 40% zoom) |
| Product Details page | 250:4806 | 1440 × 1440 | `cloud-browser-20261221-044116.png` |
| Cart | 178:3781 | 1440 × 1210 | `cloud-browser-20261221-044052.png` |
| CheckOut | 193:4066 | 1440 × 1183 | `cloud-browser-20261221-044223.png` |
| Sign Up | 142:2763 | 1440 × 1183 | `cloud-browser-20261221-044153.png` |
| Log In | 155:1711 | 1440 × 1183 | `cloud-browser-20261221-044245.png` |
| Account | 193:4067 | 1440 × 1183 | `cloud-browser-20261221-044306.png` |
| Wishlist | 164:4451 | 1440 × 1278 | `cloud-browser-20261221-044327.png` |
| About | 205:4904 | 1440 × 1210 | `cloud-browser-20261221-044348.png` |
| Contact | 208:4308 | 1440 × 1210 | pending (first capture caught the canvas loader) |
| 404 Error | 175:3732 | 1440 × 710 | pending (same) |
| Category Dropdown | 163:2539 | — | pending |
| Account Dropdown | 157:1749 | — | pending |

Figma chrome (grey canvas, toolbar, comment bar) is present in the raw captures; the frame
edge is the white/black page. Cropping is only needed for presentation, not for reading values.

## Palette (sampled from the captures)

| Token | Hex | Use |
| --- | --- | --- |
| `--brand` | `#DB4444` | primary red: buttons, prices, badges, radio/checkbox, eyebrow square, "View All", links on hover |
| `--brand-dark` | `#C13C3C` | red hover (derived, not sampled) |
| `--ink` | `#000000` | text, announcement bar, footer, "Add To Cart" / "Buy Now" black bars |
| `--surface` | `#FFFFFF` | page background, cards |
| `--tile` | `#F5F5F5` | product image tiles, input fills, table header rows, icon tiles |
| `--muted` | `#7D7D7D` | secondary text, struck prices, placeholders, footer legal line |
| `--line` | `#E5E5E5` | input underlines, table borders, header divider |
| `--star` | `#FFAD33` | rating stars |
| `--stock` | `#00FF66` | "In Stock" (also the "Buy Now" button on the music banner) |

Grey `#828282` in the captures is the Figma canvas, not part of the design.

## Type

Family: **Poppins** (geometric sans, matches the letterforms in every frame).
Weights used: 300/400 body, 500 UI and prices, 600 headings, 700 wordmark.

| Role | Size / weight / line-height |
| --- | --- |
| Hero headline | 48 / 600 / 60 |
| Section title (h2) | 36 / 600 / 48 |
| Page title ("Billing Details", "Create an account") | 36 / 500 |
| Eyebrow ("Today's", "Our Products", "Related Item") | 16 / 500, red, with a 20 × 40 red rounded square to its left |
| Nav link | 16 / 400 |
| Body / input / button | 16 / 400–500 |
| Product name | 16 / 500 |
| Price | 16 / 500, red; struck original in `--muted` 16 / 500 |
| Meta (reviews, legal) | 14 / 400 |

## Layout

Frame width 1440. Content column ≈ 1170 px, centred (side gutters 24 px on smaller
viewports). Section vertical rhythm: 80–140 px between blocks, section header row
(eyebrow + title on the left, arrows or "View All" on the right) 60 px tall.

## Global chrome

**Announcement bar** — black, 48 px, centred 14 px white text:
"Summer Sale For All Swim Suits And Free Express Delivery - OFF 50%!" + bold underlined
"ShopNow". Right side, white 14 px: "English" with a chevron.

**Header** — white, 80 px, bottom divider. Wordmark left (the kit's placeholder is "Exclusive"; this store uses its own name) (700, 24 px).
Nav: Home, Contact, About, Sign Up (16 px). Right: search field (grey `#F5F5F5`, 16 px
placeholder "What are you looking for?", magnifier icon inside), heart icon, cart icon with
a red round count badge, user icon. Icons are 24 px line icons, black.

**Footer** — black, four link columns plus brand column:
- Col 1: "Exclusive" (700, 24 px), "Subscribe", "Get 10% off your first order",
  email input (transparent, white 1 px border, placeholder "Enter your email") with a
  paper-plane button.
- Col 2 "Support": III Bijoy sarani, Dhaka, DH 1515, Bangladesh / exclusive@gmail.com /
  +88015-88888-9999
- Col 3 "Account": My Account, Login / Register, Cart, Wishlist, Shop
- Col 4 "Quick Link": Privacy Policy, Terms Of Use, FAQ, Contact
- Col 5 "Download App": "Save $3 with App New User Only", QR image + Google Play / App Store
  badges, social icons (facebook, twitter, instagram, linkedin)
- Bottom: centred `© Copyright Rimel 2022. All right reserved` in `--muted`.

**Breadcrumb** — 14 px, `--muted`, separators "/", last item black. Home / Cart, etc.

## Components

**Product card** — width ~270, no border. Image tile `--tile`, 270 × 250, product image
centred with padding, radius 4. Discount badge top-left: red, white 12 px, radius 4, `-40%`.
Top-right: two 34 px white circles with heart and eye icons. On hover the bottom of the tile
turns into a full-width black "Add To Cart" bar with a white cart glyph. Below the tile:
name 16/500 (one line, ellipsis), price row (red price + struck grey), star row (5 stars,
`--star`, 14 px) + "(88)" in `--muted`.

**Buttons** — primary: red fill, white 16/500, 8 px radius, padding 16 × 48 (full-width
"Create Account" / "Place Order" / "Buy Now"). Secondary: transparent, 1 px black or grey
border, same metrics ("Return To Shop", "Update Cart", "Sign up with Google", "Move All To Bag").
Black bar buttons: "Add To Cart" on cards.

**Inputs** — no border box, just a `--tile` fill with a 1 px `--line` bottom rule, 8 px radius
on the fill, 16 px, 56 px tall, label above in 16/400 `--muted` with a red `*`.

**Icon tiles (categories)** — 170 × 145, 1 px `--line` border, radius 4, centred 56 px line
icon over a 16 px label. Active state: red fill, white icon and label.

**Countdown (Flash Sales)** — four groups "Days / Hours / Minutes / Seconds": 14 px muted
label above a 46 px red-free bold number, colon separators. Numbers black 32/700.

**Service strip** — three items, each a 80 px black circle with a white glyph over a
20/600 title and 14 px muted line, centred.

## Pages

### Home (34:213)
1. Announcement bar + header.
2. Hero: black block 1440 × 344, left column (small "iPhone 15 Pro" label with Apple mark,
   48/600 white headline "Up to 10% off Voucher", underlined "Shop Now →"), right: product
   photo, four dots bottom-centre, arrows.
3. Below hero, a left category sidebar is *not* in this frame's home — categories come as the
   "Browse By Category" block.
4. **Flash Sales** — eyebrow "Today's" + h2 "Flash Sales", countdown right, prev/next circles.
   One row of 4+ cards (design shows 4.5), then centred red "View All Products".
5. **Browse By Category** — eyebrow "Categories" + h2 "Browse By Category", arrows; 6 icon
   tiles: Phones, Computers, SmartWatch, Camera, HeadPhones, Gaming.
6. **Best Selling Products** — eyebrow "This Month", h2, right "View All" red button; 4 cards.
7. **Music banner** — black block, left: green eyebrow "Categories", white 48/600
   "Enhance Your Music Experience", countdown chips (23 Hours / 05 Days / 59 Minutes /
   35 Seconds) as white circles, green "Buy Now" button; right: speaker photo.
8. **Explore Our Products** — eyebrow "Our Products", h2, arrows; 8 cards in 2 rows of 4,
   centred "View All Products" red button.
9. **New Arrival** — eyebrow "Featured", h2 "New Arrival"; grid: large PlayStation 5 tile
   (2 cols × 2 rows) with title/subtitle/"Shop Now" link, and three smaller tiles
   (Women's Collections, Speakers, Perfume) in black with the same overlay.
10. **Service strip** — Free and Fast Delivery / 24/7 Customer Service / Money Back Guarantee.
11. Footer.

Product names/prices visible in the design: HAVIT HV-G92 Gamepad $120 (was $160, -40%),
AK-900 Wired Keyboard $960 (was $1160, -35%), IPS LCD Gaming Monitor $370 (was $400, -30%),
S-Series Comfort Chair $375 (was $400, -25%), The north coat $260 (was $360),
Gucci duffle bag $960 (was $1160), RGB liquid CPU Cooler $160 (was $170),
Small BookSelf $360, Breed Dry Dog Food $100, CANON EOS DSLR Camera $360,
ASUS FHD Gaming Laptop $700, Curology Product Set $500, Kids Electric Car $960,
Jr. Zoom Soccer Cleats $1160, GP11 Shooter USB Gamepad $660, Quilted Satin Jacket $660.

### Product Details (250:4806)
Breadcrumb "Account / Gaming / Havic HV-G92 Gamepad". Two-column: left a 4-thumbnail column
(grey tiles, selected thumb has a red outline) + a 500 × 600 main tile; right: title 24/600,
star row + "150 Reviews" + divider + "In Stock" green, price 24/500 "$192.00", short
description, divider, "Colours:" two 20 px swatches (red selected with ring), "Size:" four
40 × 40 chips XS S M L XL (M red-filled), quantity stepper (40 px − / value / +, bordered) +
red "Buy Now" + heart button, then two bordered info cards: truck "Free Delivery"
("Enter your postal code for Delivery Availability") and rotate "Return Delivery"
("Free 30 Days Delivery Returns. Details"). Below: eyebrow "Related Item" + 4 product cards.

### Cart (178:3781)
Breadcrumb "Home / Cart". Table with a `--tile` header row: Product | Price | Quantity |
Subtotal, rows 100 px tall (thumbnail 54 × 54 tile, name, price, quantity stepper, subtotal,
a remove ✕ at the row's right). Below the table: outlined "Return To Shop" and "Update Cart"
side by side. Then two columns: left a coupon row (input "Coupon Code" + red "Apply Coupon"),
right a bordered card 430 px: "Cart Total" 20/500, rows Subtotal / Shipping ("Free") /
Total, red full-width "Proceses to checkout".

### Checkout (193:4066)
Breadcrumb "Account / My Account / Product / View Cart / CheckOut". h2 "Billing Details" 36/500.
Left form (labels with red `*`): First Name, Company Name, Street Address, Apartment, floor,
etc. (optional), Town/City, Phone Number, Email Address; checkbox "Save this information for
faster check-out next time" (red when checked). Right column: two line items (64 px tile,
name, price), Subtotal / Shipping "Free" / Total rows, payment radios "Bank" (Visa,
Mastercard, Amex, Discover marks) and "Cash on delivery" (selected), coupon input + red
"Apply Coupon", red "Place Order".

### Sign Up (142:2763) / Log In (155:1711)
Split 1440: left ~805 px panel `#CBE4E8`-family pale blue with a phone + shopping-basket
illustration; right: title 36/500 ("Create an account" / "Log in to Exclusive"),
subtitle "Enter your details below" / "Enter your email and password", fields Name / Email or
Phone Number / Password with underline-only styling, red full-width "Create Account" /
"Log In", link "Forgot Password?" (red) on log in, outlined "Sign up with Google" (sign up),
"Already have account? Log In" / "Don't have an account? Sign Up" centred with the action in
red underline.

### Account (193:4067)
Breadcrumb "Home / My Account". Right-aligned "Welcome! Mohamed" with red "Log Out" link;
h2 "Manage My Account"; three-column: left a `--tile` panel listing Manage My Account (red,
active), My Orders, My Cancellations, My Wishlist; middle card "Edit Your Profile" with
First name / Last name / Email / Address rows (label + value) and Password / New password /
Confirm password inputs; right "My Orders" card listing order rows with a red "View All
Orders" link.

### Wishlist (164:4451)
Header "Wishlist (4)" with an outlined "Move All To Bag" on the right; 4 cards each with a
remove (trash) icon in the top-right circle and a black "Add To Cart" bar. Then "Just For You"
section with a red "See All" button on the right and 4 cards with red "Add To Cart" buttons.

### About (205:4904) / Contact (208:4308) / 404 (175:3732)
About and Contact follow the same chrome with a breadcrumb and centred content blocks;
404 is a centred "404 Not Found" with a red "Back to home" button.

## Admin
No Figma frame exists for the admin. It is re-skinned with the same tokens so the two halves
read as one product: Poppins, `--brand` red primary actions, black sidebar (like the footer),
`--tile` panels, the same input and button metrics, product cards reused for the catalogue.

## Imagery
The Figma supplies photos for its own sample products (gamepad, keyboard, monitor, chair,
coat, bag, cooler, bookshelf, dog food, camera, laptop, skincare, kids car, cleats, gamepad,
jacket, PS5, speakers, perfume). Those are Figma-hosted assets that cannot be exported
through the browser at usable resolution, so the store keeps its own product photography and
matches the Figma's framing: square-ish grey tile, product centred with generous padding,
no background. Anything substituted is listed in the README.

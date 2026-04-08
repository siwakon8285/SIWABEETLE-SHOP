# Siwabeetle Shop — Product Specification Document

## Overview
Siwabeetle Shop is a full-stack E-commerce web application with a Rust/Axum backend API running on `http://localhost:8080` and a Next.js frontend on `http://localhost:3000`.

---

## 1. Authentication

### 1.1 User Registration
- Users can register with email and password
- Email must be unique; duplicate email returns 409 Conflict
- Password must meet minimum security requirements
- Successful registration returns a JWT token or session

### 1.2 User Login
- Users can log in with email and password
- Invalid credentials return 401 Unauthorized
- Successful login returns a JWT access token
- Token must be included in subsequent authenticated requests via Authorization header

### 1.3 Session / Token Management
- Protected routes return 401 if no token is provided
- Protected routes return 403 if token is invalid or expired

---

## 2. Product Catalog

### 2.1 Browse Products
- Users can view a list of all available products
- Each product has: name, description, price, stock quantity, and images
- Products can be filtered by category

### 2.2 Product Detail
- Users can view individual product detail page
- Product detail shows full description, price, stock status, and images

### 2.3 Product Search
- Users can search products by name or keyword
- Search returns relevant results; empty query returns all products

### 2.4 Admin: Product Management (if applicable)
- Admin can create, update, and delete products
- Non-admin users receive 403 Forbidden when attempting admin actions

---

## 3. Shopping Cart & Orders

### 3.1 Add to Cart
- Authenticated users can add products to their cart
- Adding an out-of-stock product should return an appropriate error
- Cart persists across sessions for logged-in users

### 3.2 View Cart
- Users can view all items in their cart with quantities and subtotal
- Cart updates quantity correctly when the same product is added multiple times

### 3.3 Update / Remove Cart Items
- Users can change quantity of items in the cart
- Users can remove individual items from the cart
- Cart total recalculates correctly after each change

### 3.4 Place Order
- Users can convert their cart into an order at checkout
- Order captures: items, quantities, prices, shipping address, and timestamp
- Stock quantity decreases upon successful order placement
- Empty cart cannot be checked out

### 3.5 View Order History
- Users can view their past orders
- Each order shows status: pending, processing, shipped, delivered, cancelled

---

## 4. Payment

### 4.1 Payment Initiation
- Users can initiate payment for a confirmed order
- Payment requires a valid order in "pending" status

### 4.2 Payment Processing
- System processes payment and updates order status to "processing" or "paid"
- Failed payment returns an appropriate error and order remains in "pending"

### 4.3 Payment Status
- Users can check the payment status of their orders
- Paid orders cannot be paid again (idempotency)

---

## 5. API Endpoints Summary

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register new user |
| POST | /api/auth/login | Login user |
| GET | /api/products | List all products |
| GET | /api/products/:id | Get product detail |
| POST | /api/cart | Add item to cart |
| GET | /api/cart | View cart |
| PUT | /api/cart/:id | Update cart item |
| DELETE | /api/cart/:id | Remove cart item |
| POST | /api/orders | Place order |
| GET | /api/orders | Get order history |
| POST | /api/payments | Initiate payment |
| GET | /api/payments/:orderId | Get payment status |

---

## 6. Non-Functional Requirements
- All API responses must be JSON
- Response time under normal load should be under 500ms
- Rate limiting: 100 requests/min globally, 20 requests/min for sensitive endpoints
- CORS restricted to `http://localhost:3000`

# Siwabeetle Shop — Frontend Product Specification (UI Testing)

## Overview
Siwabeetle Shop is a Next.js E-commerce web application running at `http://localhost:3000`.
Authentication is handled by Supabase Auth on the frontend.
The backend API runs at `http://localhost:8080`.

---

## 1. Authentication (Supabase Auth)

### 1.1 Register Page (`/register`)
- User can fill in email and password to create a new account
- Submitting with an already-used email shows an error message
- Submitting with mismatched passwords shows a validation error
- Successful registration redirects user to homepage or dashboard

### 1.2 Login Page (`/login`)
- User can log in with email and password
- Incorrect credentials show an error message "Invalid email or password"
- Successful login redirects user to homepage
- Login page is accessible when not authenticated

### 1.3 Logout
- Authenticated user can log out via a button in the navbar/header
- After logout, user is redirected to login page
- Protected pages redirect to login when accessed without authentication

---

## 2. Product Browsing

### 2.1 Homepage (`/`)
- Displays a list or grid of products
- Each product card shows: name, price, and image
- Page loads within a reasonable time

### 2.2 Product Detail Page (`/products/[id]`)
- Clicking a product navigates to its detail page
- Detail page shows: product name, full description, price, stock status, and images
- "Add to Cart" button is visible on the product detail page

### 2.3 Search
- Search bar is available in the header/navbar
- Typing a keyword and submitting shows relevant products
- Searching for a non-existent product shows "No results found" message

---

## 3. Shopping Cart

### 3.1 Add to Cart
- User can click "Add to Cart" on a product detail page
- Cart icon/counter in navbar updates after adding a product
- Adding the same product again increases the quantity

### 3.2 Cart Page (`/cart`)
- Displays all items added with name, quantity, unit price, and subtotal
- User can increase or decrease quantity of each item
- User can remove an item from the cart
- Total price updates correctly after any change
- "Proceed to Checkout" button is visible

### 3.3 Empty Cart
- When cart is empty, a message "Your cart is empty" is shown
- "Continue Shopping" link is available

---

## 4. Checkout & Order

### 4.1 Checkout Page (`/checkout`)
- Only accessible to authenticated users (redirect to login if not)
- User can enter shipping address details
- Order summary shows items, quantities, and total price
- "Place Order" or "Confirm Order" button submits the order

### 4.2 Order Confirmation
- After placing an order, user sees a confirmation message or order ID
- User is redirected to order confirmation or history page

### 4.3 Order History (`/orders`)
- Authenticated user can view list of past orders
- Each order shows: order ID, date, status, and total amount
- User can click an order to see its detail

---

## 5. General UI Requirements

- All pages must be responsive (desktop view primary)
- Navigation bar is present on all pages with: Logo, Search, Cart icon, Login/Logout
- Error states show user-friendly messages (not raw API errors)
- Loading states are shown while data is being fetched
- Pages do not show blank white screens on any user flow

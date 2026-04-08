import requests
import time

BASE_URL = "http://localhost:8080"
TIMEOUT = 30


def test_post_api_v1_payment_promptpay_generate_qr():
    session = requests.Session()
    unique_suffix = str(int(time.time()*1000))
    try:
        # Step 1: Register a new user with unique email
        register_payload = {
            "email": f"testuser_for_promptpay_{unique_suffix}@example.com",
            "password": "StrongPassword123!"
        }
        reg_resp = session.post(
            f"{BASE_URL}/api/auth/register",
            json=register_payload,
            timeout=TIMEOUT
        )
        assert reg_resp.status_code == 201, f"User registration failed: {reg_resp.text}"
        token = reg_resp.json().get("access_token")
        assert token, "JWT token not found in registration response"
        headers = {"Authorization": f"Bearer {token}"}

        # Step 2: Add a product to the cart (need a product_id)
        products_resp = session.get(f"{BASE_URL}/api/v1/products", timeout=TIMEOUT)
        assert products_resp.status_code == 200, f"Failed to list products: {products_resp.text}"
        products = products_resp.json()
        assert isinstance(products, list) and len(products) > 0, "No products available to add to cart"
        product_id = products[0].get("id") or products[0].get("product_id")
        assert product_id, "Product ID not found in product list"

        cart_payload = {"product_id": product_id, "quantity": 1}
        add_cart_resp = session.post(
            f"{BASE_URL}/api/cart",
            headers=headers,
            json=cart_payload,
            timeout=TIMEOUT
        )
        assert add_cart_resp.status_code == 201, f"Add to cart failed: {add_cart_resp.text}"
        cart_item_id = add_cart_resp.json().get("id")
        assert cart_item_id, "Cart item ID missing after adding to cart"

        # Step 3: Create an order from the cart (order status = pending)
        order_create_resp = session.post(
            f"{BASE_URL}/api/v1/orders",
            headers=headers,
            json={},  # Assume empty body or cart inferred server-side
            timeout=TIMEOUT
        )
        assert order_create_resp.status_code == 201, f"Order creation failed: {order_create_resp.text}"
        order_data = order_create_resp.json()
        order_id = order_data.get("id") or order_data.get("order_id")
        order_status = order_data.get("status")
        assert order_id, "Order ID missing in creation response"
        assert order_status == "pending", f"Order status expected 'pending' but got '{order_status}'"

        # Step 4: Generate PromptPay QR code for the pending order
        payment_payload = {"order_id": order_id}
        payment_resp = session.post(
            f"{BASE_URL}/api/v1/payment/promptpay",
            headers=headers,
            json=payment_payload,
            timeout=TIMEOUT
        )
        assert payment_resp.status_code == 200, f"PromptPay QR generation failed: {payment_resp.text}"
        qr_data = payment_resp.json()
        # Validate expected fields in the QR payload; guessing image/data and reference
        assert "image" in qr_data or "data" in qr_data, "QR payload missing image/data"
        assert "reference" in qr_data, "QR payload missing reference"

    finally:
        # Cleanup: Cancel/delete the created order
        # The PRD does not mention order deletion API, so skipping order deletion.
        # Clear cart item
        try:
            session.delete(
                f"{BASE_URL}/api/cart/{cart_item_id}",
                headers=headers,
                timeout=TIMEOUT
            )
        except Exception:
            pass

test_post_api_v1_payment_promptpay_generate_qr()
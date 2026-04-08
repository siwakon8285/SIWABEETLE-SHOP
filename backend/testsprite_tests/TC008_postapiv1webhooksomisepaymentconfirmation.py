import requests
import hmac
import hashlib
import json
import time

BASE_URL = "http://localhost:8080"

def test_post_api_v1_webhooks_omise_payment_confirmation():
    # Assuming we have no auth requirement for webhook,
    # but we need an order in place to test status update.
    orders_endpoint = f"{BASE_URL}/api/v1/orders"
    auth_login_endpoint = f"{BASE_URL}/api/auth/login"

    # We'll create a new user, login, add cart item, create order (pending), then test webhook.
    user_email = f"testuser_{int(time.time())}@example.com"
    user_password = "TestPassword123!"

    # Register user
    try:
        r = requests.post(f"{BASE_URL}/api/auth/register",
                          json={"email": user_email, "password": user_password},
                          timeout=30)
        assert r.status_code == 201, f"User registration failed: {r.status_code} {r.text}"
    except AssertionError:
        # If user registration fails (e.g. already exists), continue to login
        pass

    # Login
    r = requests.post(auth_login_endpoint,
                      json={"email": user_email, "password": user_password},
                      timeout=30)
    assert r.status_code == 200, f"User login failed: {r.status_code} {r.text}"
    token = r.json().get("access_token")
    assert token, "No access_token in login response"
    headers = {"Authorization": f"Bearer {token}"}

    # Get product list to pick one product for the cart
    r = requests.get(f"{BASE_URL}/api/v1/products", timeout=30)
    assert r.status_code == 200, f"Get products failed: {r.status_code} {r.text}"
    products = r.json()
    assert isinstance(products, list) and len(products) > 0, "No products available"
    product_id = products[0].get("id") or products[0].get("product_id") or products[0].get("id")
    assert product_id, "Product does not have an id"

    # Add product to cart
    r = requests.post(f"{BASE_URL}/api/cart",
                      headers=headers,
                      json={"product_id": product_id, "quantity": 1},
                      timeout=30)
    assert r.status_code == 201, f"Add to cart failed: {r.status_code} {r.text}"
    cart_item_id = r.json().get("id") or r.json().get("cart_item_id")
    assert cart_item_id, "No cart item id in response"

    # Create order from cart
    r = requests.post(orders_endpoint,
                      headers=headers,
                      json={},  # Assuming empty json creates order from cart
                      timeout=30)
    assert r.status_code == 201, f"Create order failed: {r.status_code} {r.text}"
    order = r.json()
    order_id = order.get("id") or order.get("order_id")
    order_status = order.get("status")
    assert order_id, "No order id in response"
    assert order_status == "pending", f"Order status is not 'pending', got {order_status}"

    # Prepare Omise webhook payload for payment confirmation referencing above order
    # Example minimal payload and signature generation
    # Omise signs payload with HMAC SHA256 with a secret key that server uses to verify
    # We'll mimic this here for valid signature test
    omise_secret = "test_omise_webhook_secret"
    payload = {
        "id": "evt_test_webhook",
        "livemode": False,
        "location": f"/api/v1/orders/{order_id}",
        "message": "Your payment is confirmed.",
        "object": "event",
        "request": None,
        "created": int(time.time()),
        "type": "charge.complete",
        "data": {
            "object": {
                "id": "chrg_test_123",
                "amount": 1000,
                "currency": "thb",
                "status": "successful",
                "paid": True,
                "order_id": order_id
            }
        }
    }
    payload_json = json.dumps(payload, separators=(',', ':'))  # compact JSON for signature

    signature = hmac.new(
        omise_secret.encode('utf-8'),
        payload_json.encode('utf-8'),
        hashlib.sha256
    ).hexdigest()

    webhook_url = f"{BASE_URL}/api/v1/webhooks/omise"

    # Test valid signature request
    headers_webhook_valid = {
        "Content-Type": "application/json",
        "x-omise-signature": signature
    }
    r = requests.post(webhook_url, data=payload_json, headers=headers_webhook_valid, timeout=30)
    assert r.status_code == 200, f"Webhook with valid signature failed: {r.status_code} {r.text}"

    # After valid webhook, verify order status updated to 'paid' or 'processing'
    r = requests.get(f"{orders_endpoint}/{order_id}", headers=headers, timeout=30)
    assert r.status_code == 200, f"Get order detail failed: {r.status_code} {r.text}"
    updated_order = r.json()
    updated_status = updated_order.get("status")
    assert updated_status in ("paid", "processing"), f"Order status not updated after webhook, got {updated_status}"

    # Test webhook with missing signature
    headers_webhook_no_sig = {"Content-Type": "application/json"}
    r = requests.post(webhook_url, data=payload_json, headers=headers_webhook_no_sig, timeout=30)
    assert r.status_code == 401, f"Webhook without signature should be unauthorized, got {r.status_code}"

    # Test webhook with invalid signature
    headers_webhook_bad_sig = {
        "Content-Type": "application/json",
        "x-omise-signature": "bad_signature_value"
    }
    r = requests.post(webhook_url, data=payload_json, headers=headers_webhook_bad_sig, timeout=30)
    assert r.status_code == 401, f"Webhook with bad signature should be unauthorized, got {r.status_code}"

test_post_api_v1_webhooks_omise_payment_confirmation()
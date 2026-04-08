import requests
import traceback

BASE_URL = "http://localhost:8080"
TIMEOUT = 30

# Placeholder admin credentials and 2FA code (should be replaced with valid test creds)
ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "AdminPass123!"
VALID_2FA_CODE = "123456"

def login_admin():
    url = f"{BASE_URL}/api/auth/login"
    payload = {
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    }
    resp = requests.post(url, json=payload, timeout=TIMEOUT)
    resp.raise_for_status()
    data = resp.json()
    token = data.get("access_token") or data.get("token") or data.get("jwt")
    if not token:
        raise Exception("Admin JWT token not found in login response")
    return token

def create_test_order(admin_token, two_fa_code):
    # Create a simple product first (required to create an order)
    prod_url = f"{BASE_URL}/api/v1/admin/products"
    product_payload = {
        "name": "Test Product for Order",
        "description": "Product used for order creation test",
        "price": 10.0,
        "stock": 100,
        "images": []
    }
    headers = {
        "Authorization": f"Bearer {admin_token}",
        "X-2FA-Code": two_fa_code,
        "Content-Type": "application/json"
    }
    prod_resp = requests.post(prod_url, json=product_payload, headers=headers, timeout=TIMEOUT)
    prod_resp.raise_for_status()
    product_id = prod_resp.json().get("id")
    if not product_id:
        raise Exception("Product ID not returned after creation")

    # Simulate a user placing an order with the created product
    # For order creation, we need a user JWT (non-admin)
    # To simplify, assume there's a user to login
    USER_EMAIL = "user@example.com"
    USER_PASSWORD = "UserPass123!"

    user_login_url = f"{BASE_URL}/api/auth/login"
    user_login_payload = {
        "email": USER_EMAIL,
        "password": USER_PASSWORD
    }
    user_resp = requests.post(user_login_url, json=user_login_payload, timeout=TIMEOUT)
    user_resp.raise_for_status()
    user_token = user_resp.json().get("access_token") or user_resp.json().get("token") or user_resp.json().get("jwt")
    if not user_token:
        raise Exception("User JWT token not found in login response")

    # Add the product to the user's cart
    add_cart_url = f"{BASE_URL}/api/cart"
    cart_payload = {
        "product_id": product_id,
        "quantity": 1
    }
    cart_headers = {
        "Authorization": f"Bearer {user_token}",
        "Content-Type": "application/json"
    }
    cart_resp = requests.post(add_cart_url, json=cart_payload, headers=cart_headers, timeout=TIMEOUT)
    cart_resp.raise_for_status()

    # Create an order from the cart
    order_create_url = f"{BASE_URL}/api/v1/orders"
    order_payload = {}  # Assuming empty payload or optional carts? Using empty
    order_resp = requests.post(order_create_url, headers=cart_headers, json=order_payload, timeout=TIMEOUT)
    order_resp.raise_for_status()
    order_data = order_resp.json()
    order_id = order_data.get("id")
    if not order_id:
        raise Exception("Order ID not returned after creation")

    return product_id, order_id

def delete_test_product(admin_token, two_fa_code, product_id):
    url = f"{BASE_URL}/api/v1/admin/products/{product_id}"
    headers = {
        "Authorization": f"Bearer {admin_token}",
        "X-2FA-Code": two_fa_code
    }
    resp = requests.delete(url, headers=headers, timeout=TIMEOUT)
    # The delete may fail if already deleted but let's ignore that here

def test_putapiv1adminordersupdateorderstatuswith2fa():
    admin_token = None
    product_id = None
    order_id = None

    try:
        # Login as admin to get admin JWT
        admin_token = login_admin()

        # Create test product and order to get order_id
        product_id, order_id = create_test_order(admin_token, VALID_2FA_CODE)

        # Endpoint to update order status and tracking
        url = f"{BASE_URL}/api/v1/admin/orders/{order_id}"
        headers = {
            "Authorization": f"Bearer {admin_token}",
            "X-2FA-Code": VALID_2FA_CODE,
            "Content-Type": "application/json"
        }
        update_payload = {
            "status": "shipped",
            "tracking_number": "TRACK123456789"
        }

        # Attempt update with valid admin JWT and valid 2FA code - expect 200 OK
        resp = requests.put(url, json=update_payload, headers=headers, timeout=TIMEOUT)
        assert resp.status_code == 200, f"Expected 200 OK, got {resp.status_code}"
        json_data = resp.json()
        assert json_data.get("status") == update_payload["status"], "Order status not updated correctly"
        assert json_data.get("tracking_number") == update_payload["tracking_number"], "Tracking number not updated correctly"

        # Attempt update without 2FA code - expect 403 Forbidden
        headers_no_2fa = {
            "Authorization": f"Bearer {admin_token}",
            "Content-Type": "application/json"
        }
        resp_no_2fa = requests.put(url, json=update_payload, headers=headers_no_2fa, timeout=TIMEOUT)
        assert resp_no_2fa.status_code == 403, f"Expected 403 Forbidden without 2FA code, got {resp_no_2fa.status_code}"

        # Attempt update with invalid 2FA code - expect 403 Forbidden
        headers_invalid_2fa = {
            "Authorization": f"Bearer {admin_token}",
            "X-2FA-Code": "000000",
            "Content-Type": "application/json"
        }
        resp_invalid_2fa = requests.put(url, json=update_payload, headers=headers_invalid_2fa, timeout=TIMEOUT)
        assert resp_invalid_2fa.status_code == 403, f"Expected 403 Forbidden with invalid 2FA code, got {resp_invalid_2fa.status_code}"

        # Attempt update without admin JWT - expect 401 Unauthorized
        headers_no_auth = {
            "X-2FA-Code": VALID_2FA_CODE,
            "Content-Type": "application/json"
        }
        resp_no_auth = requests.put(url, json=update_payload, headers=headers_no_auth, timeout=TIMEOUT)
        assert resp_no_auth.status_code == 401, f"Expected 401 Unauthorized without admin JWT, got {resp_no_auth.status_code}"

    except Exception:
        traceback.print_exc()
        raise
    finally:
        if admin_token and product_id:
            try:
                delete_test_product(admin_token, VALID_2FA_CODE, product_id)
            except Exception:
                pass

test_putapiv1adminordersupdateorderstatuswith2fa()
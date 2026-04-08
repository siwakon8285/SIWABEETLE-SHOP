import requests

BASE_URL = "http://localhost:8080"
ADMIN_2FA_CODE = "123456"  # Set a valid 2FA code for testing
ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "AdminPass123!"


def test_get_api_v1_admin_orders_list_all_orders_with_admin_auth():
    """Verify that listing all orders via GET /api/v1/admin/orders requires admin JWT and returns the complete order list."""

    # Step 1: Admin login to obtain JWT token
    login_url = f"{BASE_URL}/api/auth/login"
    login_payload = {
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    }
    try:
        login_resp = requests.post(login_url, json=login_payload, timeout=30)
        assert login_resp.status_code == 200, f"Admin login failed with status {login_resp.status_code}"
        login_data = login_resp.json()
        admin_jwt = login_data.get("access_token") or login_data.get("token") or login_data.get("jwt")
        assert admin_jwt and isinstance(admin_jwt, str), "Admin JWT token missing in login response"
    except Exception as e:
        raise AssertionError(f"Admin login request failed: {e}")

    headers_auth = {
        "Authorization": f"Bearer {admin_jwt}",
        "X-2FA-Code": ADMIN_2FA_CODE,
        "Accept": "application/json"
    }

    # Step 2: Attempt to list orders without Authorization header (should fail)
    orders_url = f"{BASE_URL}/api/v1/admin/orders"
    try:
        no_auth_resp = requests.get(orders_url, timeout=30)
        assert no_auth_resp.status_code == 401, f"Expected 401 Unauthorized without auth, got {no_auth_resp.status_code}"
    except Exception as e:
        raise AssertionError(f"GET /api/v1/admin/orders without auth failed: {e}")

    # Step 3: Attempt to list orders with Authorization but without 2FA header (should fail)
    headers_no_2fa = {
        "Authorization": f"Bearer {admin_jwt}",
        "Accept": "application/json"
    }
    try:
        no_2fa_resp = requests.get(orders_url, headers=headers_no_2fa, timeout=30)
        # According to PRD: non-admin or missing 2FA attempts rejected, expect 403 Forbidden
        assert no_2fa_resp.status_code == 403, f"Expected 403 Forbidden without 2FA, got {no_2fa_resp.status_code}"
    except Exception as e:
        raise AssertionError(f"GET /api/v1/admin/orders without 2FA header failed: {e}")

    # Step 4: List orders with correct admin JWT and 2FA header (should succeed)
    try:
        resp = requests.get(orders_url, headers=headers_auth, timeout=30)
        assert resp.status_code == 200, f"Expected 200 OK on orders list with admin auth, got {resp.status_code}"
        orders_list = resp.json()
        assert isinstance(orders_list, list), "Orders response payload is not a list"
        # Optionally, verify contents if not empty
        for order in orders_list:
            assert isinstance(order, dict), "Each order should be a dictionary"
            # Basic expected keys (based on typical orders): id, status, items, created_at
            assert "id" in order, "Order missing 'id' field"
            assert "status" in order, "Order missing 'status' field"
    except Exception as e:
        raise AssertionError(f"GET /api/v1/admin/orders with admin auth failed: {e}")


test_get_api_v1_admin_orders_list_all_orders_with_admin_auth()
import requests

BASE_URL = "http://localhost:8080"
TIMEOUT = 30

# These should be set to valid admin credentials and 2FA code for the test environment
ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "StrongAdminPass123!"
VALID_2FA_CODE = "123456"  # The valid 2FA code expected by the API


def test_post_api_v1_admin_products_create_product_with_2fa():
    # Step 1: Log in as admin to get JWT token
    login_url = f"{BASE_URL}/api/auth/login"
    login_payload = {
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    }
    try:
        login_resp = requests.post(login_url, json=login_payload, timeout=TIMEOUT)
    except requests.RequestException as e:
        assert False, f"Login request failed: {e}"
    assert login_resp.status_code == 200, f"Admin login failed: {login_resp.text}"
    login_data = login_resp.json()
    assert "access_token" in login_data and login_data["access_token"], "No access_token in login response"
    admin_jwt = login_data["access_token"]

    headers_with_2fa = {
        "Authorization": f"Bearer {admin_jwt}",
        "X-2FA-Code": VALID_2FA_CODE,
        "Content-Type": "application/json"
    }
    headers_without_2fa = {
        "Authorization": f"Bearer {admin_jwt}",
        "Content-Type": "application/json"
    }

    product_payload = {
        "name": "Test Product 2FA",
        "description": "A product created during 2FA test",
        "price": 19.99,
        "stock": 15,
        "images": ["http://example.com/image1.jpg", "http://example.com/image2.jpg"]
    }

    created_product_id = None
    try:
        # Attempt without 2FA header: expect 403 Forbidden
        try:
            resp_no_2fa = requests.post(f"{BASE_URL}/api/v1/admin/products", json=product_payload,
                                       headers=headers_without_2fa, timeout=TIMEOUT)
        except requests.RequestException as e:
            assert False, f"POST without 2FA request failed: {e}"
        assert resp_no_2fa.status_code == 403, f"Expected 403 Forbidden without 2FA, got {resp_no_2fa.status_code}"

        # Attempt with correct 2FA header: expect 201 Created with product id
        try:
            resp_yes_2fa = requests.post(f"{BASE_URL}/api/v1/admin/products", json=product_payload,
                                        headers=headers_with_2fa, timeout=TIMEOUT)
        except requests.RequestException as e:
            assert False, f"POST with 2FA request failed: {e}"
        assert resp_yes_2fa.status_code == 201, f"Expected 201 Created with 2FA, got {resp_yes_2fa.status_code}"

        resp_data = resp_yes_2fa.json()
        assert "id" in resp_data and resp_data["id"], "Response missing product id"
        created_product_id = resp_data["id"]

        # Validate the product data by GET /api/v1/products/:id (public endpoint, no auth)
        try:
            product_detail_resp = requests.get(f"{BASE_URL}/api/v1/products/{created_product_id}", timeout=TIMEOUT)
        except requests.RequestException as e:
            assert False, f"GET product detail request failed: {e}"

        assert product_detail_resp.status_code == 200, f"Failed to get created product detail: {product_detail_resp.text}"
        detail_data = product_detail_resp.json()
        # Check that the returned product data matches what was sent
        assert detail_data.get("name") == product_payload["name"], "Product name mismatch"
        assert detail_data.get("description") == product_payload["description"], "Product description mismatch"
        assert float(detail_data.get("price", 0)) == product_payload["price"], "Product price mismatch"
        assert int(detail_data.get("stock", 0)) == product_payload["stock"], "Product stock mismatch"
        assert isinstance(detail_data.get("images"), list) and set(detail_data["images"]) == set(product_payload["images"]), "Product images mismatch"

    finally:
        # Cleanup: delete the created product if it exists
        if created_product_id:
            delete_headers = {
                "Authorization": f"Bearer {admin_jwt}",
                "X-2FA-Code": VALID_2FA_CODE,
            }
            try:
                requests.delete(f"{BASE_URL}/api/v1/admin/products/{created_product_id}", headers=delete_headers, timeout=TIMEOUT)
            except requests.RequestException:
                pass  # Ignore errors on cleanup


test_post_api_v1_admin_products_create_product_with_2fa()
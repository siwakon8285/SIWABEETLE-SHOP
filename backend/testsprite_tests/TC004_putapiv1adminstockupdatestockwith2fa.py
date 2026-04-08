import requests


BASE_URL = "http://localhost:8080"
TIMEOUT = 30

# Replace these with valid admin credentials and 2FA code for testing
ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "adminpassword"
VALID_2FA_CODE = "123456"


def login_admin():
    url = f"{BASE_URL}/api/auth/login"
    payload = {
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    }
    response = requests.post(url, json=payload, timeout=TIMEOUT)
    response.raise_for_status()
    data = response.json()
    assert "access_token" in data, "Login response missing access_token"
    return data["access_token"]


def create_product(admin_token, two_fa_code):
    url = f"{BASE_URL}/api/v1/admin/products"
    headers = {
        "Authorization": f"Bearer {admin_token}",
        "X-2FA-Code": two_fa_code,
        "Content-Type": "application/json"
    }
    payload = {
        "name": "Test Product for Stock Update",
        "description": "A product created for testing stock update",
        "price": 1000,
        "stock": 10,
        "images": ["http://example.com/image1.jpg"]
    }
    response = requests.post(url, json=payload, headers=headers, timeout=TIMEOUT)
    response.raise_for_status()
    data = response.json()
    assert "id" in data, "Create product response missing id"
    return data["id"]


def delete_product(product_id, admin_token, two_fa_code):
    url = f"{BASE_URL}/api/v1/admin/products/{product_id}"
    headers = {
        "Authorization": f"Bearer {admin_token}",
        "X-2FA-Code": two_fa_code
    }
    response = requests.delete(url, headers=headers, timeout=TIMEOUT)
    if response.status_code not in [200, 204, 404]:
        response.raise_for_status()


def get_product(product_id):
    url = f"{BASE_URL}/api/v1/products/{product_id}"
    response = requests.get(url, timeout=TIMEOUT)
    response.raise_for_status()
    return response.json()


def test_put_api_v1_admin_stock_update_stock_with_2fa():
    admin_token = login_admin()

    # Create product to update stock
    product_id = None
    try:
        product_id = create_product(admin_token, VALID_2FA_CODE)

        update_url = f"{BASE_URL}/api/v1/admin/stock/{product_id}"
        headers_with_2fa = {
            "Authorization": f"Bearer {admin_token}",
            "X-2FA-Code": VALID_2FA_CODE,
            "Content-Type": "application/json"
        }
        headers_without_2fa = {
            "Authorization": f"Bearer {admin_token}",
            "Content-Type": "application/json"
        }
        update_payload = {"stock": 50}

        # Attempt update without 2FA - should be 403 Forbidden
        response_no_2fa = requests.put(update_url, json=update_payload, headers=headers_without_2fa, timeout=TIMEOUT)
        assert response_no_2fa.status_code == 403, f"Expected 403 without 2FA, got {response_no_2fa.status_code}"

        # Attempt update with 2FA - should be 200 OK with updated stock
        response_with_2fa = requests.put(update_url, json=update_payload, headers=headers_with_2fa, timeout=TIMEOUT)
        assert response_with_2fa.status_code == 200, f"Expected 200 with 2FA, got {response_with_2fa.status_code}"
        updated_data = response_with_2fa.json()
        assert "stock" in updated_data, "Response missing 'stock' after update"
        assert updated_data["stock"] == 50, f"Stock value not updated correctly, expected 50, got {updated_data['stock']}"

        # Verify the product detail also reflects updated stock
        product_data = get_product(product_id)
        assert "stock" in product_data, "Product detail missing 'stock'"
        assert product_data["stock"] == 50, f"Product stock not updated in product detail, expected 50, got {product_data['stock']}"

    finally:
        if product_id:
            delete_product(product_id, admin_token, VALID_2FA_CODE)


test_put_api_v1_admin_stock_update_stock_with_2fa()
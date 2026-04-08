import requests
import uuid

BASE_URL = "http://localhost:8080"
TIMEOUT = 30

ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "AdminPass123!"
VALID_2FA_CODE = "123456"  # Assumed valid 2FA code for testing


def login_admin():
    url = f"{BASE_URL}/api/auth/login"
    data = {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
    resp = requests.post(url, json=data, timeout=TIMEOUT)
    resp.raise_for_status()
    return resp.json()["access_token"]


def create_product(admin_jwt, two_fa_code):
    url = f"{BASE_URL}/api/v1/admin/products"
    headers = {
        "Authorization": f"Bearer {admin_jwt}",
        "X-2FA-Code": two_fa_code,
        "Content-Type": "application/json"
    }
    # Minimal product payload
    data = {
        "name": f"Test Product {uuid.uuid4()}",
        "description": "Test product description",
        "price": 12.34,
        "stock": 10,
        "images": []
    }
    resp = requests.post(url, headers=headers, json=data, timeout=TIMEOUT)
    resp.raise_for_status()
    product_info = resp.json()
    assert "id" in product_info and isinstance(product_info["id"], int)
    return product_info["id"]


def get_product(product_id):
    url = f"{BASE_URL}/api/v1/products/{product_id}"
    resp = requests.get(url, timeout=TIMEOUT)
    if resp.status_code == 404:
        return None
    resp.raise_for_status()
    return resp.json()


def delete_product(product_id, admin_jwt, two_fa_code):
    url = f"{BASE_URL}/api/v1/admin/products/{product_id}"
    headers = {
        "Authorization": f"Bearer {admin_jwt}",
        "X-2FA-Code": two_fa_code
    }
    resp = requests.delete(url, headers=headers, timeout=TIMEOUT)
    return resp


def test_deleteapiv1adminproductsdeleteproductwith2fa():
    admin_jwt = login_admin()

    # Create a product to delete
    product_id = None
    try:
        product_id = create_product(admin_jwt, VALID_2FA_CODE)

        # Trying to delete without auth headers should 401 Unauthorized or 403 Forbidden (depending on implementation)
        resp = requests.delete(f"{BASE_URL}/api/v1/admin/products/{product_id}", timeout=TIMEOUT)
        assert resp.status_code in (401, 403), "Delete without auth should fail with 401 or 403"

        # Trying to delete with only admin JWT but no 2FA code should fail 403 Forbidden
        headers_missing_2fa = {"Authorization": f"Bearer {admin_jwt}"}
        resp = requests.delete(f"{BASE_URL}/api/v1/admin/products/{product_id}", headers=headers_missing_2fa, timeout=TIMEOUT)
        assert resp.status_code == 403, "Delete without 2FA code should return 403 Forbidden"

        # Trying to delete with admin JWT and invalid 2FA code should fail 403 Forbidden
        headers_invalid_2fa = {
            "Authorization": f"Bearer {admin_jwt}",
            "X-2FA-Code": "000000"
        }
        resp = requests.delete(f"{BASE_URL}/api/v1/admin/products/{product_id}", headers=headers_invalid_2fa, timeout=TIMEOUT)
        assert resp.status_code == 403, "Delete with invalid 2FA code should return 403 Forbidden"

        # Proper delete with admin JWT and valid 2FA code
        resp = delete_product(product_id, admin_jwt, VALID_2FA_CODE)
        assert resp.status_code == 200 or resp.status_code == 204, "Successful delete should return 200 or 204"

        # Verify product no longer exists
        product = get_product(product_id)
        assert product is None, "Deleted product should no longer be retrievable (404 Not Found)"
    finally:
        # Cleanup if product still exists (in case test failed before deletion)
        if product_id is not None:
            # Try to delete ignoring errors, with admin and 2FA code
            try:
                delete_product(product_id, admin_jwt, VALID_2FA_CODE)
            except Exception:
                pass


test_deleteapiv1adminproductsdeleteproductwith2fa()
import requests

BASE_URL = "http://localhost:8080"
TIMEOUT = 30

# These admin credentials and 2FA code must be valid in the test environment
ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "AdminPass123!"
VALID_2FA_CODE = "123456"  # Presumed valid 2FA code for testing

def test_putapiv1adminproductsupdateproductwith2fa():
    # Step 1: Authenticate as admin to get JWT token
    login_url = f"{BASE_URL}/api/auth/login"
    login_payload = {
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    }
    try:
        login_resp = requests.post(login_url, json=login_payload, timeout=TIMEOUT)
        login_resp.raise_for_status()
    except requests.RequestException as e:
        assert False, f"Admin login failed: {e}"
    login_data = login_resp.json()
    assert 'access_token' in login_data, "Login response missing access_token"
    admin_jwt = login_data['access_token']

    headers_create = {
        "Authorization": f"Bearer {admin_jwt}",
        "X-2FA-Code": VALID_2FA_CODE,
        "Content-Type": "application/json",
    }

    # Step 2: Create a new product to update later
    create_url = f"{BASE_URL}/api/v1/admin/products"
    new_product_payload = {
        "name": "Test Product Update",
        "description": "Product for update testing",
        "price": 19.99,
        "stock": 10,
        "images": ["https://example.com/image1.jpg"]
    }

    try:
        create_resp = requests.post(create_url, json=new_product_payload, headers=headers_create, timeout=TIMEOUT)
        create_resp.raise_for_status()
    except requests.RequestException as e:
        assert False, f"Failed to create product for update test: {e}"

    created_product = create_resp.json()
    assert "id" in created_product, "Created product response missing 'id'"
    product_id = created_product["id"]

    update_url = f"{BASE_URL}/api/v1/admin/products/{product_id}"

    # Step 3: Attempt to update product WITHOUT 2FA header (should fail)
    update_payload = {
        "name": "Updated Product Name",
        "description": "Updated product description",
        "price": 29.99,
        "stock": 15,
        "images": ["https://example.com/image2.jpg"]
    }
    headers_update_fail = {
        "Authorization": f"Bearer {admin_jwt}",
        "Content-Type": "application/json"
    }
    try:
        resp_no_2fa = requests.put(update_url, json=update_payload, headers=headers_update_fail, timeout=TIMEOUT)
    except requests.RequestException as e:
        assert False, f"Request without 2FA failed unexpectedly: {e}"
    assert resp_no_2fa.status_code == 403, f"Expected 403 Forbidden for missing 2FA, got {resp_no_2fa.status_code}"

    # Step 4: Update product WITH valid 2FA
    headers_update = {
        "Authorization": f"Bearer {admin_jwt}",
        "X-2FA-Code": VALID_2FA_CODE,
        "Content-Type": "application/json",
    }
    try:
        resp_update = requests.put(update_url, json=update_payload, headers=headers_update, timeout=TIMEOUT)
        resp_update.raise_for_status()
    except requests.RequestException as e:
        assert False, f"Failed to update product with 2FA: {e}"

    updated_product = resp_update.json()
    assert updated_product.get("id") == product_id, "Updated product ID mismatch"
    assert updated_product.get("name") == update_payload["name"], "Product name not updated correctly"
    assert updated_product.get("description") == update_payload["description"], "Product description not updated correctly"
    assert abs(updated_product.get("price", 0) - update_payload["price"]) < 0.001, "Product price not updated correctly"
    assert updated_product.get("stock") == update_payload["stock"], "Product stock not updated correctly"
    assert updated_product.get("images") == update_payload["images"], "Product images not updated correctly"

    # Step 5: Clean up - delete the created product
    delete_url = f"{BASE_URL}/api/v1/admin/products/{product_id}"
    headers_delete = headers_update
    try:
        del_resp = requests.delete(delete_url, headers=headers_delete, timeout=TIMEOUT)
        del_resp.raise_for_status()
    except requests.RequestException as e:
        # Cleanup failure should not mask the test result but should be noted
        print(f"Warning: Failed to delete test product: {e}")

test_putapiv1adminproductsupdateproductwith2fa()
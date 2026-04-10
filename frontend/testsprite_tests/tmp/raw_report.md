
# TestSprite AI Testing Report(MCP)

---

## 1️⃣ Document Metadata
- **Project Name:** frontend
- **Date:** 2026-04-10
- **Prepared by:** TestSprite AI Team

---

## 2️⃣ Requirement Validation Summary

#### Test TC001 Complete checkout with auth redirect and PromptPay QR flow
- **Test Code:** [TC001_Complete_checkout_with_auth_redirect_and_PromptPay_QR_flow.py](./TC001_Complete_checkout_with_auth_redirect_and_PromptPay_QR_flow.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/457f7be9-4f0b-4673-a735-42d6af01a0e5
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC002 Add a product to cart and view it in the cart sidebar
- **Test Code:** [TC002_Add_a_product_to_cart_and_view_it_in_the_cart_sidebar.py](./TC002_Add_a_product_to_cart_and_view_it_in_the_cart_sidebar.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/7f205c14-a037-4526-a1ff-30cf65018408
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC003 Cart sidebar updates badge and totals after adding multiple items
- **Test Code:** [TC003_Cart_sidebar_updates_badge_and_totals_after_adding_multiple_items.py](./TC003_Cart_sidebar_updates_badge_and_totals_after_adding_multiple_items.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/a845c6da-69f6-4962-9e47-06fc7b9af1fd
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC004 Cart sidebar open and close behavior while continuing to browse
- **Test Code:** [TC004_Cart_sidebar_open_and_close_behavior_while_continuing_to_browse.py](./TC004_Cart_sidebar_open_and_close_behavior_while_continuing_to_browse.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/d4f1ddd9-420a-47c7-b264-100cd49c1667
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC005 Protected payment route requires authentication
- **Test Code:** [TC005_Protected_payment_route_requires_authentication.py](./TC005_Protected_payment_route_requires_authentication.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/fe70323b-2146-4260-afd1-2a12deee9ecb
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC006 Cart badge reflects multiple added items
- **Test Code:** [TC006_Cart_badge_reflects_multiple_added_items.py](./TC006_Cart_badge_reflects_multiple_added_items.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/701dc589-b5cc-4f34-885d-29e674c20bfe
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC007 Logout returns to guest state and re-blocks payment page
- **Test Code:** [TC007_Logout_returns_to_guest_state_and_re_blocks_payment_page.py](./TC007_Logout_returns_to_guest_state_and_re_blocks_payment_page.py)
- **Test Error:** TEST BLOCKED

The test cannot proceed because logging in with the provided standard test credentials failed.

Observations:
- The login page displays the error message 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' (email or password incorrect).
- The page remains on the login form and the user is not authenticated.
- Because the user is not logged in, the profile/logout and /payment redirect checks cannot be performed.
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/b3560508-1c19-4dd7-b4b1-949a14680857
- **Status:** BLOCKED
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC008 Log in and reach authenticated homepage state
- **Test Code:** [TC008_Log_in_and_reach_authenticated_homepage_state.py](./TC008_Log_in_and_reach_authenticated_homepage_state.py)
- **Test Error:** TEST BLOCKED

The login test could not be completed because the provided non-admin test credentials appear invalid or the test account does not exist.

Observations:
- After submitting the login form the page showed the error message 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' (email or password incorrect).
- The page remained on the login screen and the navbar still shows 'เข้าสู่ระบบ' (not signed in).
- No valid non-admin credentials were provided to continue the test.
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/e4c794e8-045d-4834-bb15-b35a526a4e74
- **Status:** BLOCKED
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC009 Search existing product and scroll/highlight matching product card
- **Test Code:** [TC009_Search_existing_product_and_scrollhighlight_matching_product_card.py](./TC009_Search_existing_product_and_scrollhighlight_matching_product_card.py)
- **Test Error:** TEST FAILURE

The homepage did not scroll to or highlight the product card after selecting the search suggestion.

Observations:
- After selecting the suggestion, the page remained at the top (hero image) instead of scrolling to the product.
- No visual highlight or focus was applied to the product card for 'เฮอร์คิวลิส'.
- The product exists in the DOM (id=product-19) but was not brought into view.
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/7dc876ab-35ab-4113-8003-8118f41b240e
- **Status:** ❌ Failed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC010 Login and view wishlist with a saved item
- **Test Code:** [TC010_Login_and_view_wishlist_with_a_saved_item.py](./TC010_Login_and_view_wishlist_with_a_saved_item.py)
- **Test Error:** TEST BLOCKED

The login form cannot be used because the email and password input fields and the login/submit control are not available as interactive elements on the login page. I cannot authenticate, so I cannot add a product to the wishlist or verify the wishlist page.

Observations:
- The login page is visible but the email and password input fields and the submit button do not appear in the interactive element list.
- Without interactive form controls I cannot log in, so I cannot proceed to add items to or verify the wishlist.
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/03336982-e55a-4d83-ad6b-5ff393964d78
- **Status:** BLOCKED
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC011 Create a new account and become signed in
- **Test Code:** [TC011_Create_a_new_account_and_become_signed_in.py](./TC011_Create_a_new_account_and_become_signed_in.py)
- **Test Error:** TEST BLOCKED

The registration could not be completed because the application is preventing email delivery due to rate limiting.

Observations:
- The registration page displays the message 'email rate limit exceeded'.
- The registration form is still shown and the navbar remains in an unauthenticated state.

- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/5b9be72b-4f1c-4a9c-b3d2-89a30017d47c
- **Status:** BLOCKED
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC012 Save payment slip after QR is displayed
- **Test Code:** [TC012_Save_payment_slip_after_QR_is_displayed.py](./TC012_Save_payment_slip_after_QR_is_displayed.py)
- **Test Error:** TEST BLOCKED

The test cannot proceed because a standard user account could not be created and the provided non-admin credentials did not log in.

Observations:
- Registration submissions failed (an 'email rate limit exceeded' toast appeared and subsequent submits left the registration form visible with no confirmation).
- Login with the non-admin credential (example@gmail.com / password123) was rejected.

Provide a valid non-admin test account or resolve the registration/email rate-limit so I can continue the flow (add product → checkout → generate payment QR → trigger save-slip).
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/2168a17b-0661-45b5-abe8-01f350c52c4c
- **Status:** BLOCKED
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC013 Reject login with invalid credentials
- **Test Code:** [TC013_Reject_login_with_invalid_credentials.py](./TC013_Reject_login_with_invalid_credentials.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/bf9d616b-5b4a-467f-ba1e-eacbc00f5fea
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC014 View profile information after login
- **Test Code:** [TC014_View_profile_information_after_login.py](./TC014_View_profile_information_after_login.py)
- **Test Error:** TEST FAILURE

Logging in did not work — the email and password were not accepted.

Observations:
- The login page displayed an authentication error 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'.
- The page remained on the login screen with the email and password fields still populated.
- Two login submit attempts were made and neither redirected to a profile or authenticated view.
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/4d650559-6cd6-4039-b26d-1f440b101c4d
- **Status:** ❌ Failed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC015 Remove product from wishlist and reach empty state
- **Test Code:** [TC015_Remove_product_from_wishlist_and_reach_empty_state.py](./TC015_Remove_product_from_wishlist_and_reach_empty_state.py)
- **Test Error:** TEST BLOCKED

The test cannot continue because account registration and authentication for a normal user cannot be completed due to an email rate limiting error from the application.

Observations:
- After submitting the registration form the page displayed a visible message: 'email rate limit exceeded'.
- A prior login attempt with example@gmail.com / password123 failed with authentication error.
- Without creating or signing in as a normal user, the wishlist removal functionality cannot be exercised or verified.
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/48858dee-3b1a-4237-8e99-881c4670d3a9
- **Status:** BLOCKED
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC016 Search-to-cart flow from highlighted result
- **Test Code:** [TC016_Search_to_cart_flow_from_highlighted_result.py](./TC016_Search_to_cart_flow_from_highlighted_result.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/1d4fb78f-d1ae-436e-b225-54868588f9d0
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC017 Cart sidebar open and close without losing items
- **Test Code:** [TC017_Cart_sidebar_open_and_close_without_losing_items.py](./TC017_Cart_sidebar_open_and_close_without_losing_items.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/2a55da49-903c-4c74-bbfc-225fcac0e8ce
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC018 Wishlist page is protected for logged-out users
- **Test Code:** [TC018_Wishlist_page_is_protected_for_logged_out_users.py](./TC018_Wishlist_page_is_protected_for_logged_out_users.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/cd037c52-6a47-4ced-be1c-1593841021c8
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC019 Protected profile route redirects to login when logged out
- **Test Code:** [TC019_Protected_profile_route_redirects_to_login_when_logged_out.py](./TC019_Protected_profile_route_redirects_to_login_when_logged_out.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/30ecb7ee-f777-4363-95d6-0fe8cc4cee7a
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC020 Order creation requires delivery info validation
- **Test Code:** [TC020_Order_creation_requires_delivery_info_validation.py](./TC020_Order_creation_requires_delivery_info_validation.py)
- **Test Error:** TEST BLOCKED

The feature could not be reached because I could not authenticate with a standard test account.

Observations:
- After submitting example@gmail.com / password123 the login page displayed 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' indicating invalid credentials.
- I could not access authenticated pages (cart/checkout) because the login did not succeed.
- No alternate non-admin test credentials were provided (an admin account exists but must not be used).
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/e62203cf-7821-426e-a31e-06cec47b7e63
- **Status:** BLOCKED
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC021 Cart persists after page refresh within the same session
- **Test Code:** [TC021_Cart_persists_after_page_refresh_within_the_same_session.py](./TC021_Cart_persists_after_page_refresh_within_the_same_session.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/f83326bd-0790-437e-b189-df34b2c5e641
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC022 Logout is idempotent from profile
- **Test Code:** [TC022_Logout_is_idempotent_from_profile.py](./TC022_Logout_is_idempotent_from_profile.py)
- **Test Error:** TEST BLOCKED

The test cannot proceed because the standard test credentials do not authenticate, preventing access to the profile page and logout flow.

Observations:
- The login form shows the error message "อีเมลหรือรหัสผ่านไม่ถูกต้อง" (email or password incorrect).
- The Email and Password fields are populated with example@gmail.com / password123 after submit attempts.
- Login was attempted 2 times but authentication did not succeed, so the profile/logout verification cannot be performed.
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/b8393026-108a-4b23-82b7-d45fdd8c96af
- **Status:** BLOCKED
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC023 Validate required fields on login
- **Test Code:** [TC023_Validate_required_fields_on_login.py](./TC023_Validate_required_fields_on_login.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/9882143a-a5ed-4821-acc9-c89310d9c5fb
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC024 Validate required fields on registration
- **Test Code:** [TC024_Validate_required_fields_on_registration.py](./TC024_Validate_required_fields_on_registration.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/d6b9b06c-1abe-4b4f-b22b-c9f44e735e26
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC025 Search with no matches shows no-results state
- **Test Code:** [TC025_Search_with_no_matches_shows_no_results_state.py](./TC025_Search_with_no_matches_shows_no_results_state.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/e47ff5a5-9bf2-448e-a72d-dafde6abace6
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC026 Profile page does not expose admin/dashboard content to non-admin users
- **Test Code:** [TC026_Profile_page_does_not_expose_admindashboard_content_to_non_admin_users.py](./TC026_Profile_page_does_not_expose_admindashboard_content_to_non_admin_users.py)
- **Test Error:** TEST BLOCKED

Unable to authenticate with the provided standard user credentials, so the profile cannot be verified.

Observations:
- The login page remained on /auth/login and displayed 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' (email or password incorrect).
- No navigation to a user profile or dashboard occurred, so admin-only sections could not be checked.
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/4ad5c6fd-d940-4079-9605-0e59a4cdbcdd/76358f7b-6ee5-4d4a-9bb7-0d50f86126d5
- **Status:** BLOCKED
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---


## 3️⃣ Coverage & Matching Metrics

- **57.69** of tests passed

| Requirement        | Total Tests | ✅ Passed | ❌ Failed  |
|--------------------|-------------|-----------|------------|
| ...                | ...         | ...       | ...        |
---


## 4️⃣ Key Gaps / Risks
{AI_GNERATED_KET_GAPS_AND_RISKS}
---
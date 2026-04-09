use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct WishlistRequest {
    pub product_id: i32,
}

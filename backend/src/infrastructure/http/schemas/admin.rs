use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct Verify2FaRequest {
    pub code: String,
}

use serde::Deserialize;

use crate::application::dtos::admin_dtos::MaintenanceCacheTarget;

#[derive(Debug, Deserialize)]
pub struct Verify2FaRequest {
    pub code: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateProductRequest {
    pub name: String,
    pub category: String,
    pub price: f64,
    pub stock: i32,
    pub image: Option<String>,
    pub description: Option<String>,
    pub additional_info: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateProductRequest {
    pub name: Option<String>,
    pub category: Option<String>,
    pub price: Option<f64>,
    pub stock: Option<i32>,
    pub image: Option<String>,
    pub description: Option<String>,
    pub additional_info: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ReviewPaymentSlipRequest {
    pub approved: bool,
    pub rejection_reason: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ListAuditLogsQuery {
    pub limit: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct InvalidateMaintenanceCacheRequest {
    pub cache_type: MaintenanceCacheTarget,
}

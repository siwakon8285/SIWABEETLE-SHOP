use crate::errors::AppError;

pub const STATUS_PENDING_PAYMENT: &str = "pending_payment";
pub const STATUS_PENDING_CONFIRMATION: &str = "pending_confirmation";
pub const STATUS_CONFIRMED: &str = "confirmed";
pub const STATUS_PREPARING: &str = "preparing";
pub const STATUS_SHIPPED: &str = "shipped";
pub const STATUS_DELIVERED: &str = "delivered";
pub const STATUS_CANCELLED: &str = "cancelled";

pub fn is_valid_status(status: &str) -> bool {
    matches!(
        status,
        STATUS_PENDING_PAYMENT
            | STATUS_PENDING_CONFIRMATION
            | STATUS_CONFIRMED
            | STATUS_PREPARING
            | STATUS_SHIPPED
            | STATUS_DELIVERED
            | STATUS_CANCELLED
    )
}

pub fn validate_status(status: &str) -> Result<(), AppError> {
    if is_valid_status(status) {
        Ok(())
    } else {
        Err(AppError::BadRequest(format!(
            "Invalid order status: {}",
            status
        )))
    }
}

pub fn canonicalize_status(status: &str) -> Result<&str, AppError> {
    match status {
        "paid" => Ok(STATUS_CONFIRMED),
        "packing" => Ok(STATUS_PREPARING),
        _ => {
            validate_status(status)?;
            Ok(status)
        }
    }
}

pub fn validate_transition(current_status: &str, next_status: &str) -> Result<(), AppError> {
    let next_status = canonicalize_status(next_status)?;

    let allowed = match current_status {
        STATUS_PENDING_PAYMENT => [STATUS_PENDING_CONFIRMATION, STATUS_CANCELLED].as_slice(),
        STATUS_PENDING_CONFIRMATION => [STATUS_CONFIRMED, STATUS_CANCELLED].as_slice(),
        STATUS_CONFIRMED => [STATUS_PREPARING, STATUS_CANCELLED].as_slice(),
        STATUS_PREPARING => [STATUS_SHIPPED, STATUS_CANCELLED].as_slice(),
        STATUS_SHIPPED => [STATUS_DELIVERED].as_slice(),
        STATUS_DELIVERED | STATUS_CANCELLED => [].as_slice(),
        _ => {
            return Err(AppError::BadRequest(format!(
                "Unknown current order status: {}",
                current_status
            )))
        }
    };

    if current_status == next_status || allowed.contains(&next_status) {
        Ok(())
    } else {
        Err(AppError::Conflict(format!(
            "Invalid order status transition: {} -> {}",
            current_status, next_status
        )))
    }
}

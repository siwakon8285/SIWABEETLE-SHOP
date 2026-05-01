use crate::errors::AppError;
use rust_decimal::Decimal;

const VALID_CATEGORIES: [&str; 4] = ["adult", "larva", "set", "accessory"];
const MAX_STOCK: i32 = 100_000;

pub(super) fn validate_required_text<'a>(
    value: &'a str,
    field_name: &str,
) -> Result<&'a str, AppError> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err(AppError::BadRequest(format!("{field_name} is required")));
    }
    Ok(trimmed)
}

pub(super) fn validate_category(category: &str) -> Result<&str, AppError> {
    let trimmed = validate_required_text(category, "Product category")?;
    if !VALID_CATEGORIES.contains(&trimmed) {
        return Err(AppError::BadRequest("Invalid product category".to_string()));
    }
    Ok(trimmed)
}

pub(super) fn decimal_from_price(price: f64) -> Result<Decimal, AppError> {
    if !price.is_finite() {
        return Err(AppError::BadRequest("Invalid price format".to_string()));
    }

    let decimal_price = Decimal::try_from(price)
        .map_err(|_| AppError::BadRequest("Invalid price format".to_string()))?;
    if decimal_price <= Decimal::ZERO {
        return Err(AppError::BadRequest(
            "Price must be greater than zero".to_string(),
        ));
    }

    Ok(decimal_price)
}

pub(super) fn validate_stock(stock: i32) -> Result<(), AppError> {
    if stock < 0 {
        return Err(AppError::BadRequest("Stock cannot be negative".to_string()));
    }
    if stock > MAX_STOCK {
        return Err(AppError::BadRequest("Stock is too high".to_string()));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decimal_from_price_rejects_invalid_price() {
        assert!(matches!(
            decimal_from_price(f64::NAN),
            Err(AppError::BadRequest(_))
        ));
        assert!(matches!(
            decimal_from_price(0.0),
            Err(AppError::BadRequest(_))
        ));
    }

    #[test]
    fn validate_stock_rejects_negative_and_unrealistic_stock() {
        assert!(matches!(validate_stock(-1), Err(AppError::BadRequest(_))));
        assert!(matches!(
            validate_stock(100_001),
            Err(AppError::BadRequest(_))
        ));
    }

    #[test]
    fn validate_category_rejects_unknown_category() {
        assert!(matches!(
            validate_category("unknown"),
            Err(AppError::BadRequest(_))
        ));
        assert_eq!(
            validate_category("adult").expect("category should pass"),
            "adult"
        );
    }
}

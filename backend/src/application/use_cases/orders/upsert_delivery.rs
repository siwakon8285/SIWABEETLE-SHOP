use crate::domain::entities::delivery::DeliveryInfo;
use crate::domain::repositories::delivery_repository::{DeliveryRepository, DeliveryUpsertData};
use crate::errors::AppError;
use uuid::Uuid;

pub struct UpsertDeliveryUseCase<R: DeliveryRepository> {
    repository: R,
}

pub struct UpsertDeliveryCommand<'a> {
    pub id: Option<i32>,
    pub label: Option<&'a str>,
    pub full_name: &'a str,
    pub phone: &'a str,
    pub address: &'a str,
    pub note: Option<&'a str>,
    pub is_default: bool,
}

impl<R: DeliveryRepository> UpsertDeliveryUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(
        &self,
        user_id: Uuid,
        command: UpsertDeliveryCommand<'_>,
    ) -> Result<DeliveryInfo, AppError> {
        let input = validate_delivery_input(
            command.label,
            command.full_name,
            command.phone,
            command.address,
            command.note,
        )?;
        self.repository
            .upsert(
                user_id,
                DeliveryUpsertData {
                    id: command.id,
                    label: input.label,
                    full_name: input.full_name,
                    phone: input.phone,
                    address: input.address,
                    note: input.note,
                    is_default: command.is_default,
                },
            )
            .await
    }
}

struct ValidDeliveryInput {
    label: String,
    full_name: String,
    phone: String,
    address: String,
    note: Option<String>,
}

fn validate_delivery_input(
    label: Option<&str>,
    full_name: &str,
    phone: &str,
    address: &str,
    note: Option<&str>,
) -> Result<ValidDeliveryInput, AppError> {
    let label = label
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or("ที่อยู่หลัก");
    if label.chars().count() > 50 {
        return Err(AppError::BadRequest("ชื่อที่อยู่ต้องไม่เกิน 50 ตัวอักษร".to_string()));
    }

    let full_name = full_name.trim();
    if full_name.chars().count() < 2 || full_name.chars().count() > 100 {
        return Err(AppError::BadRequest(
            "กรุณากรอกชื่อผู้รับ 2-100 ตัวอักษร".to_string(),
        ));
    }

    let phone_digits: String = phone.chars().filter(|ch| ch.is_ascii_digit()).collect();
    if phone_digits.len() < 9 || phone_digits.len() > 10 || !phone_digits.starts_with('0') {
        return Err(AppError::BadRequest("กรุณากรอกเบอร์ติดต่อให้ถูกต้อง".to_string()));
    }

    let address = address.trim();
    if address.chars().count() < 10 || address.chars().count() > 500 {
        return Err(AppError::BadRequest(
            "กรุณากรอกที่อยู่จัดส่งให้ละเอียดพอ".to_string(),
        ));
    }

    let note = note
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(|value| value.chars().take(300).collect());

    Ok(ValidDeliveryInput {
        label: label.to_string(),
        full_name: full_name.to_string(),
        phone: phone_digits,
        address: address.to_string(),
        note,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use async_trait::async_trait;
    use chrono::Utc;

    struct MockDeliveryRepository;

    #[async_trait]
    impl DeliveryRepository for MockDeliveryRepository {
        async fn get_by_user(&self, _user_id: Uuid) -> Result<Option<DeliveryInfo>, AppError> {
            Ok(None)
        }

        async fn list_by_user(&self, _user_id: Uuid) -> Result<Vec<DeliveryInfo>, AppError> {
            Ok(Vec::new())
        }

        async fn upsert(
            &self,
            user_id: Uuid,
            data: DeliveryUpsertData,
        ) -> Result<DeliveryInfo, AppError> {
            Ok(DeliveryInfo {
                id: data.id.unwrap_or(1),
                user_id,
                label: data.label,
                full_name: data.full_name,
                phone: data.phone,
                address: data.address,
                note: data.note,
                is_default: data.is_default,
                created_at: Some(Utc::now()),
                updated_at: Some(Utc::now()),
            })
        }

        async fn set_default(
            &self,
            _user_id: Uuid,
            _delivery_id: i32,
        ) -> Result<DeliveryInfo, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn delete(&self, _user_id: Uuid, _delivery_id: i32) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }
    }

    #[tokio::test]
    async fn execute_trims_and_normalizes_delivery_input() {
        let user_id = Uuid::new_v4();
        let use_case = UpsertDeliveryUseCase::new(MockDeliveryRepository);

        let result = use_case
            .execute(
                user_id,
                UpsertDeliveryCommand {
                    id: None,
                    label: Some(" บ้าน "),
                    full_name: " Customer ",
                    phone: "081-234-5678",
                    address: " 123 Example Road Bangkok ",
                    note: Some("  ฝากหน้าบ้าน "),
                    is_default: true,
                },
            )
            .await
            .expect("delivery should be valid");

        assert_eq!(result.label, "บ้าน");
        assert_eq!(result.full_name, "Customer");
        assert_eq!(result.phone, "0812345678");
        assert_eq!(result.address, "123 Example Road Bangkok");
        assert_eq!(result.note.as_deref(), Some("ฝากหน้าบ้าน"));
    }

    #[tokio::test]
    async fn execute_rejects_invalid_phone() {
        let use_case = UpsertDeliveryUseCase::new(MockDeliveryRepository);
        let result = use_case
            .execute(
                Uuid::new_v4(),
                UpsertDeliveryCommand {
                    id: None,
                    label: None,
                    full_name: "Customer",
                    phone: "123",
                    address: "123 Example Road Bangkok",
                    note: None,
                    is_default: true,
                },
            )
            .await;

        assert!(matches!(result, Err(AppError::BadRequest(_))));
    }
}

use crate::domain::entities::profile::Profile;
use crate::domain::repositories::profile_repository::ProfileRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct GetProfileUseCase<R: ProfileRepository> {
    repository: R,
}

impl<R: ProfileRepository> GetProfileUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(&self, id: Uuid) -> Result<Profile, AppError> {
        self.repository
            .get_by_id(id)
            .await?
            .ok_or_else(|| AppError::NotFound("Profile not found".to_string()))
    }
}

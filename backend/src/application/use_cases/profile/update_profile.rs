use crate::domain::entities::profile::Profile;
use crate::domain::repositories::profile_repository::ProfileRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct UpdateProfileInput {
    pub username: Option<String>,
    pub avatar: Option<String>,
}

pub struct UpdateProfileUseCase<R: ProfileRepository> {
    repository: R,
}

impl<R: ProfileRepository> UpdateProfileUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(&self, id: Uuid, input: UpdateProfileInput) -> Result<Profile, AppError> {
        self.repository
            .update(id, input.username, input.avatar)
            .await
    }
}

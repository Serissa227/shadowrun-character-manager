use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};

/// JWT secret key (in production, load from env/config)
const JWT_SECRET: &[u8] = b"shadowrun-toolkit-jwt-secret-change-in-production";

/// 用户角色 / User role
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum UserRole {
    /// 管理员 / Admin — full control
    Admin,
    /// GM — can manage assigned rooms, review characters
    Gm,
    /// 玩家 / Player — can create characters, join rooms
    Player,
}

impl UserRole {
    pub fn from_str(s: &str) -> Self {
        match s {
            "admin" => Self::Admin,
            "gm" => Self::Gm,
            _ => Self::Player,
        }
    }

    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Admin => "admin",
            Self::Gm => "gm",
            Self::Player => "player",
        }
    }

    pub fn is_admin(&self) -> bool {
        matches!(self, Self::Admin)
    }

    pub fn is_gm_or_above(&self) -> bool {
        matches!(self, Self::Admin | Self::Gm)
    }
}

/// JWT token claims
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Claims {
    /// User ID
    pub sub: String,
    /// Username
    pub username: String,
    /// Display name
    pub display_name: String,
    /// User role
    pub role: String,
    /// Expiration time (Unix timestamp)
    pub exp: usize,
}

impl Claims {
    pub fn user_role(&self) -> UserRole {
        UserRole::from_str(&self.role)
    }
}

/// Create a JWT token for a user (valid for 7 days)
pub fn create_token(
    user_id: &str,
    username: &str,
    display_name: &str,
    role: &str,
) -> Result<String, jsonwebtoken::errors::Error> {
    let expiration = chrono::Utc::now()
        .checked_add_signed(chrono::Duration::days(7))
        .expect("valid timestamp")
        .timestamp() as usize;

    let claims = Claims {
        sub: user_id.to_string(),
        username: username.to_string(),
        display_name: display_name.to_string(),
        role: role.to_string(),
        exp: expiration,
    };

    encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(JWT_SECRET),
    )
}

/// Validate and decode a JWT token
pub fn validate_token(token: &str) -> Result<Claims, jsonwebtoken::errors::Error> {
    let token_data = decode::<Claims>(
        token,
        &DecodingKey::from_secret(JWT_SECRET),
        &Validation::default(),
    )?;
    Ok(token_data.claims)
}

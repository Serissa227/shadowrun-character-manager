use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::types::character::Character;

/// .srsession 文件格式 / GM session snapshot file format
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SrSessionFile {
    pub format_version: String,
    pub session_name: String,
    pub session_date: String,
    pub gm_id: String,
    pub characters: Vec<Character>,
    pub notes: String,
    pub exported_at: DateTime<Utc>,
    pub checksum: String,
}

/// 导出错误 / Export error
#[derive(Debug, thiserror::Error)]
pub enum SessionExportError {
    #[error("Serialization error: {0}")]
    Serialization(#[from] serde_json::Error),
}

/// 导入错误 / Import error
#[derive(Debug, thiserror::Error)]
pub enum SessionImportError {
    #[error("Deserialization error: {0}")]
    Deserialization(#[from] serde_json::Error),
    #[error("Checksum mismatch: expected {expected}, got {actual}")]
    ChecksumMismatch { expected: String, actual: String },
}

fn compute_session_checksum(
    characters: &[Character],
    session_name: &str,
) -> Result<String, serde_json::Error> {
    let chars_json = serde_json::to_string(characters)?;
    let mut hasher = Sha256::new();
    hasher.update(session_name.as_bytes());
    hasher.update(chars_json.as_bytes());
    let result = hasher.finalize();
    Ok(format!("sha256:{:x}", result))
}

/// 导出 session 快照 / Export session snapshot
pub fn export(
    session_name: &str,
    session_date: &str,
    gm_id: &str,
    characters: &[Character],
    notes: &str,
) -> Result<Vec<u8>, SessionExportError> {
    let checksum = compute_session_checksum(characters, session_name)?;

    let session = SrSessionFile {
        format_version: "1.0".to_string(),
        session_name: session_name.to_string(),
        session_date: session_date.to_string(),
        gm_id: gm_id.to_string(),
        characters: characters.to_vec(),
        notes: notes.to_string(),
        exported_at: Utc::now(),
        checksum,
    };

    let json = serde_json::to_string_pretty(&session)?;
    Ok(json.into_bytes())
}

/// 导入 session 快照 / Import session snapshot
pub fn import(data: &[u8]) -> Result<SrSessionFile, SessionImportError> {
    let session: SrSessionFile = serde_json::from_slice(data)?;

    let actual_checksum = compute_session_checksum(&session.characters, &session.session_name)
        .map_err(SessionImportError::Deserialization)?;
    if actual_checksum != session.checksum {
        return Err(SessionImportError::ChecksumMismatch {
            expected: session.checksum,
            actual: actual_checksum,
        });
    }

    Ok(session)
}

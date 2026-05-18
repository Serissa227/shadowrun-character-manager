use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::types::character::Character;

/// .sr 文件格式 / .sr file format
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SrFile {
    pub format_version: String,
    pub app_version: String,
    pub character: Character,
    pub exported_at: DateTime<Utc>,
    pub checksum: String,
}

/// 导出错误 / Export error
#[derive(Debug, thiserror::Error)]
pub enum ExportError {
    #[error("Serialization error: {0}")]
    Serialization(#[from] serde_json::Error),
}

/// 导入错误 / Import error
#[derive(Debug, thiserror::Error)]
pub enum ImportError {
    #[error("Deserialization error: {0}")]
    Deserialization(#[from] serde_json::Error),
    #[error("Checksum mismatch: expected {expected}, got {actual}")]
    ChecksumMismatch { expected: String, actual: String },
}

/// 计算角色数据的SHA-256校验和 / Compute SHA-256 checksum of character data
fn compute_checksum(character: &Character) -> Result<String, serde_json::Error> {
    let character_json = serde_json::to_string(character)?;
    let mut hasher = Sha256::new();
    hasher.update(character_json.as_bytes());
    let result = hasher.finalize();
    Ok(format!("sha256:{:x}", result))
}

/// 导出角色为 .sr 文件 / Export character to .sr file bytes
pub fn export(character: &Character) -> Result<Vec<u8>, ExportError> {
    let checksum = compute_checksum(character)?;

    let sr_file = SrFile {
        format_version: "1.0".to_string(),
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        character: character.clone(),
        exported_at: Utc::now(),
        checksum,
    };

    let json = serde_json::to_string_pretty(&sr_file)?;
    Ok(json.into_bytes())
}

/// 导入 .sr 文件 / Import from .sr file bytes
pub fn import(data: &[u8]) -> Result<Character, ImportError> {
    let sr_file: SrFile = serde_json::from_slice(data)?;

    // Verify checksum
    let actual_checksum =
        compute_checksum(&sr_file.character).map_err(ImportError::Deserialization)?;
    if actual_checksum != sr_file.checksum {
        return Err(ImportError::ChecksumMismatch {
            expected: sr_file.checksum,
            actual: actual_checksum,
        });
    }

    Ok(sr_file.character)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::types::character::Character;

    #[test]
    fn test_sr_file_round_trip() {
        let character = Character::new_human("Test Runner");
        let exported = export(&character).expect("export should succeed");
        let imported = import(&exported).expect("import should succeed");
        assert_eq!(character.name, imported.name);
        assert_eq!(character.metatype, imported.metatype);
        assert_eq!(character.attributes, imported.attributes);
    }

    #[test]
    fn test_sr_file_tamper_detection() {
        let character = Character::new_human("Test Runner");
        let mut exported = export(&character).expect("export should succeed");

        // Tamper with the data by changing a byte
        if let Some(byte) = exported.iter().position(|&b| b == b'T') {
            exported[byte] = b'X';
        }

        let result = import(&exported);
        // Should either fail to deserialize or fail checksum
        assert!(result.is_err());
    }
}

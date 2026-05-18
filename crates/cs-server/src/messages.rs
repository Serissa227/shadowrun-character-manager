use serde::{Deserialize, Serialize};

/// WebSocket message types shared by the server and clients.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type")]
pub enum WsMessage {
    /// Character data updated.
    CharacterUpdated {
        character_id: String,
        user_id: String,
    },
    /// Character status changed.
    CharacterStatusChanged {
        character_id: String,
        status: String,
    },
    /// Chat message.
    ChatMessage {
        sender: String,
        content: String,
    },
    /// System notification.
    SystemNotice {
        message: String,
    },
}

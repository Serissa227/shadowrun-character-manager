use axum::{
    extract::{
        ws::{Message, WebSocket},
        Query, State, WebSocketUpgrade,
    },
    response::Response,
};
use futures_util::{SinkExt, StreamExt};
use serde::Deserialize;
use std::sync::Arc;

use crate::auth::jwt;
use crate::messages::WsMessage;
use crate::state::AppState;

pub use crate::messages::WsMessage as WsMsg;

#[derive(Deserialize)]
pub struct WsQuery {
    pub token: String,
    pub room_id: String,
}

/// WebSocket upgrade handler: GET /ws?token=...&room_id=...
pub async fn ws_handler(
    State(state): State<Arc<AppState>>,
    Query(query): Query<WsQuery>,
    ws: WebSocketUpgrade,
) -> Result<Response, (axum::http::StatusCode, String)> {
    let claims = jwt::validate_token(&query.token)
        .map_err(|_| (axum::http::StatusCode::UNAUTHORIZED, "无效token".to_string()))?;

    let room_id = query.room_id.clone();
    let user_name = claims.display_name.clone();

    Ok(ws.on_upgrade(move |socket| handle_socket(socket, state, room_id, user_name)))
}

async fn handle_socket(
    socket: WebSocket,
    state: Arc<AppState>,
    room_id: String,
    user_name: String,
) {
    let (mut sender, mut receiver) = socket.split();

    // Get room broadcast channel
    let tx = state.get_room_tx(&room_id).await;
    let mut rx = tx.subscribe();

    // Notify room about join
    let _ = tx.send(WsMessage::SystemNotice {
        message: format!("{} 加入了房间", user_name),
    });

    let user_name_clone = user_name.clone();

    // Task: forward broadcast messages to this client
    let mut send_task = tokio::spawn(async move {
        while let Ok(msg) = rx.recv().await {
            if let Ok(json) = serde_json::to_string(&msg) {
                if sender.send(Message::Text(json.into())).await.is_err() {
                    break;
                }
            }
        }
    });

    // Task: receive messages from this client and broadcast
    let tx_clone = tx.clone();
    let mut recv_task = tokio::spawn(async move {
        while let Some(Ok(msg)) = receiver.next().await {
            match msg {
                Message::Text(text) => {
                    if let Ok(ws_msg) = serde_json::from_str::<WsMessage>(&text) {
                        let _ = tx_clone.send(ws_msg);
                    }
                }
                Message::Close(_) => break,
                _ => {}
            }
        }
    });

    // Wait for either task to finish
    tokio::select! {
        _ = &mut send_task => recv_task.abort(),
        _ = &mut recv_task => send_task.abort(),
    }

    let _ = tx.send(WsMessage::SystemNotice {
        message: format!("{} 离开了房间", user_name_clone),
    });
}

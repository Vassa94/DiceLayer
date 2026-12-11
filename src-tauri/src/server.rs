use crate::state::{AppState, DiceTerm, PlayerInfo, RollRequest};
use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        State,
    },
    response::{Html, IntoResponse},
    routing::get,
    Router,
};
use futures_util::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};
use tokio::net::TcpListener;
use tokio::sync::oneshot;
use uuid::Uuid;

const EMBEDDED_MOBILE_HTML: &str = include_str!("../mobile-dist/mobile.html");

#[derive(Clone)]
struct ServerContext {
    app_handle: AppHandle,
    app_state: Arc<AppState>,
}

#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
enum ClientWsMessage {
    Register {
        name: String,
        color: String,
    },
    Roll {
        dice: Vec<DiceTerm>,
        modifier: i32,
        mode: String,
        label: Option<String>,
    },
    Ping,
}

#[derive(Debug, Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
enum ServerWsMessage<'a> {
    Welcome {
        #[serde(rename = "playerId")]
        player_id: &'a str,
        #[serde(rename = "playersAllowed")]
        players_allowed: bool,
        history: &'a [crate::state::RollResult],
    },
    RollQueued {
        request: &'a RollRequest,
    },
    Error {
        code: &'a str,
        message: &'a str,
    },
    Pong,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn sanitize_name(input: &str) -> String {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return "Jugador".to_string();
    }
    trimmed.chars().take(28).collect()
}

fn sanitize_color(input: &str) -> String {
    let trimmed = input.trim();
    if trimmed.len() == 7
        && trimmed.starts_with('#')
        && trimmed[1..].chars().all(|c| c.is_ascii_hexdigit())
    {
        trimmed.to_string()
    } else {
        "#2563eb".to_string()
    }
}

fn is_valid_die(die: &str) -> bool {
    matches!(die, "d4" | "d6" | "d8" | "d10" | "d12" | "d20" | "d100")
}

async fn serve_mobile_page() -> impl IntoResponse {
    // In debug mode, prefer the freshly built mobile.html on disk if available.
    #[cfg(debug_assertions)]
    {
        if let Ok(contents) = std::fs::read_to_string("mobile-dist/mobile.html") {
            return Html(contents);
        }
        if let Ok(contents) = std::fs::read_to_string("src-tauri/mobile-dist/mobile.html") {
            return Html(contents);
        }
    }
    Html(EMBEDDED_MOBILE_HTML.to_string())
}

async fn ws_handler(
    ws: WebSocketUpgrade,
    State(ctx): State<ServerContext>,
) -> impl IntoResponse {
    ws.on_upgrade(move |socket| handle_socket(socket, ctx))
}

async fn handle_socket(socket: WebSocket, ctx: ServerContext) {
    let player_id = Uuid::new_v4().to_string();
    let (mut sender, mut receiver) = socket.split();

    // Send initial welcome message with recent history
    {
        let state = ctx.app_state.inner.read().await;
        let welcome = ServerWsMessage::Welcome {
            player_id: &player_id,
            players_allowed: state.players_allowed,
            history: &state.history,
        };
        if let Ok(json) = serde_json::to_string(&welcome) {
            let _ = sender.send(Message::Text(json.into())).await;
        }
    }

    // Channel for direct replies to this specific client
    let (direct_tx, mut direct_rx) = tokio::sync::mpsc::unbounded_channel::<String>();
    let mut broadcast_rx = ctx.app_state.ws_tx.subscribe();

    let send_task = tokio::spawn(async move {
        loop {
            tokio::select! {
                Some(msg) = direct_rx.recv() => {
                    if sender.send(Message::Text(msg.into())).await.is_err() {
                        break;
                    }
                }
                Ok(msg) = broadcast_rx.recv() => {
                    if sender.send(Message::Text(msg.into())).await.is_err() {
                        break;
                    }
                }
                else => break,
            }
        }
    });

    while let Some(Ok(msg)) = receiver.next().await {
        match msg {
            Message::Text(text) => {
                let parsed: Result<ClientWsMessage, _> = serde_json::from_str(text.as_str());
                match parsed {
                    Ok(ClientWsMessage::Register { name, color }) => {
                        let clean_name = sanitize_name(&name);
                        let clean_color = sanitize_color(&color);
                        {
                            let mut state = ctx.app_state.inner.write().await;
                            let connected_at = state
                                .players
                                .get(&player_id)
                                .map(|p| p.connected_at)
                                .unwrap_or_else(now_ms);
                            state.players.insert(
                                player_id.clone(),
                                PlayerInfo {
                                    id: player_id.clone(),
                                    name: clean_name,
                                    color: clean_color,
                                    connected_at,
                                },
                            );
                        }
                        let status = ctx.app_state.lan_status().await;
                        let _ = ctx.app_handle.emit("lan-status-changed", &status);
                    }
                    Ok(ClientWsMessage::Roll {
                        dice,
                        modifier,
                        mode,
                        label,
                    }) => {
                        let (allowed, player) = {
                            let state = ctx.app_state.inner.read().await;
                            (
                                state.players_allowed,
                                state.players.get(&player_id).cloned(),
                            )
                        };

                        if !allowed {
                            let err = ServerWsMessage::Error {
                                code: "players_paused",
                                message: "El DM ha pausado las tiradas de jugadores.",
                            };
                            if let Ok(json) = serde_json::to_string(&err) {
                                let _ = direct_tx.send(json);
                            }
                            continue;
                        }

                        let valid_dice: Vec<DiceTerm> = dice
                            .into_iter()
                            .filter(|d| is_valid_die(&d.die) && d.count > 0 && d.count <= 20)
                            .collect();

                        let total_count: u32 = valid_dice.iter().map(|d| d.count).sum();
                        if valid_dice.is_empty() || total_count > 25 {
                            let err = ServerWsMessage::Error {
                                code: "invalid_dice",
                                message: "Elige entre 1 y 25 dados válidos.",
                            };
                            if let Ok(json) = serde_json::to_string(&err) {
                                let _ = direct_tx.send(json);
                            }
                            continue;
                        }

                        let clean_mode = match mode.as_str() {
                            "advantage" | "disadvantage" => mode,
                            _ => "normal".to_string(),
                        };

                        let clean_label = label
                            .map(|l| l.trim().chars().take(40).collect::<String>())
                            .filter(|l| !l.is_empty());

                        let (roller_name, roller_color) = match player {
                            Some(p) => (p.name, p.color),
                            None => ("Jugador".to_string(), "#2563eb".to_string()),
                        };

                        let request = RollRequest {
                            id: Uuid::new_v4().to_string(),
                            roller_name,
                            roller_color,
                            source: "player".to_string(),
                            dice: valid_dice,
                            modifier: modifier.clamp(-99, 99),
                            mode: clean_mode,
                            label: clean_label,
                            timestamp: now_ms(),
                        };

                        // Forward to TV overlay
                        let _ = ctx.app_handle.emit("roll-request", &request);

                        let ack = ServerWsMessage::RollQueued { request: &request };
                        if let Ok(json) = serde_json::to_string(&ack) {
                            let _ = direct_tx.send(json);
                        }
                    }
                    Ok(ClientWsMessage::Ping) => {
                        if let Ok(json) = serde_json::to_string(&ServerWsMessage::Pong) {
                            let _ = direct_tx.send(json);
                        }
                    }
                    Err(_) => {
                        let err = ServerWsMessage::Error {
                            code: "invalid_message",
                            message: "Mensaje inválido.",
                        };
                        if let Ok(json) = serde_json::to_string(&err) {
                            let _ = direct_tx.send(json);
                        }
                    }
                }
            }
            Message::Close(_) => break,
            _ => {}
        }
    }

    send_task.abort();

    // Remove disconnected player
    {
        let mut state = ctx.app_state.inner.write().await;
        state.players.remove(&player_id);
    }
    let status = ctx.app_state.lan_status().await;
    let _ = ctx.app_handle.emit("lan-status-changed", &status);
}

pub fn detect_lan_ip() -> String {
    match local_ip_address::local_ip() {
        Ok(ip) => ip.to_string(),
        Err(_) => "127.0.0.1".to_string(),
    }
}

pub async fn start_server(
    app_handle: AppHandle,
    app_state: Arc<AppState>,
) -> Result<(String, u16), String> {
    let mut bound_listener: Option<(TcpListener, u16)> = None;
    for port in 4820..=4835 {
        if let Ok(listener) = TcpListener::bind(("0.0.0.0", port)).await {
            bound_listener = Some((listener, port));
            break;
        }
    }

    let (listener, port) =
        bound_listener.ok_or_else(|| "No se encontró un puerto disponible (4820-4835)".to_string())?;

    let ip = detect_lan_ip();
    let (shutdown_tx, shutdown_rx) = oneshot::channel::<()>();

    {
        let mut state = app_state.inner.write().await;
        state.lan_running = true;
        state.lan_port = port;
        state.lan_ip = Some(ip.clone());
        state.server_shutdown = Some(shutdown_tx);
    }

    let ctx = ServerContext {
        app_handle: app_handle.clone(),
        app_state: app_state.clone(),
    };

    let router = Router::new()
        .route("/", get(serve_mobile_page))
        .route("/ws", get(ws_handler))
        .with_state(ctx);

    let state_on_exit = app_state.clone();
    let handle_on_exit = app_handle.clone();

    tokio::spawn(async move {
        let _ = axum::serve(listener, router)
            .with_graceful_shutdown(async move {
                let _ = shutdown_rx.await;
            })
            .await;

        {
            let mut state = state_on_exit.inner.write().await;
            state.lan_running = false;
            state.show_qr_on_tv = false;
            state.players.clear();
            state.server_shutdown = None;
        }
        let status = state_on_exit.lan_status().await;
        let _ = handle_on_exit.emit("lan-status-changed", &status);
    });

    Ok((ip, port))
}

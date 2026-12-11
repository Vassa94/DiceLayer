use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::{broadcast, oneshot, RwLock};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiceTerm {
    pub die: String,
    pub count: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RollRequest {
    pub id: String,
    pub roller_name: String,
    pub roller_color: String,
    pub source: String, // "dm" | "player"
    pub dice: Vec<DiceTerm>,
    pub modifier: i32,
    pub mode: String, // "normal" | "advantage" | "disadvantage"
    #[serde(skip_serializing_if = "Option::is_none")]
    pub label: Option<String>,
    pub timestamp: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DieOutcome {
    pub die: String,
    pub sides: u32,
    pub value: u32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub dropped: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RollResult {
    pub id: String,
    pub roller_name: String,
    pub roller_color: String,
    pub source: String,
    pub notation: String,
    pub dice: Vec<DieOutcome>,
    pub dice_total: i32,
    pub modifier: i32,
    pub total: i32,
    pub mode: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub label: Option<String>,
    pub is_crit: bool,
    pub is_fumble: bool,
    pub timestamp: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorInfo {
    pub index: usize,
    pub name: String,
    pub width: u32,
    pub height: u32,
    pub x: i32,
    pub y: i32,
    pub scale_factor: f64,
    pub is_primary: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerInfo {
    pub id: String,
    pub name: String,
    pub color: String,
    pub connected_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LanStatus {
    pub running: bool,
    pub url: Option<String>,
    pub ip: Option<String>,
    pub port: u16,
    pub players_allowed: bool,
    pub show_qr_on_tv: bool,
    pub players: Vec<PlayerInfo>,
}

fn default_language() -> String {
    "es".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OverlaySettings {
    pub visible: bool,
    pub monitor_index: usize,
    pub click_through: bool,
    pub auto_fade_seconds: u32,
    pub sound_enabled: bool,
    pub dice_scale: f32,
    #[serde(default = "default_language")]
    pub language: String,
}

impl Default for OverlaySettings {
    fn default() -> Self {
        Self {
            visible: true,
            monitor_index: 0,
            click_through: true,
            auto_fade_seconds: 6,
            sound_enabled: true,
            dice_scale: 6.0,
            language: default_language(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QrVisibilityPayload {
    pub show: bool,
    pub url: Option<String>,
}

pub struct InnerState {
    pub overlay_settings: OverlaySettings,
    pub lan_running: bool,
    pub lan_port: u16,
    pub lan_ip: Option<String>,
    pub players_allowed: bool,
    pub show_qr_on_tv: bool,
    pub players: HashMap<String, PlayerInfo>,
    pub history: Vec<RollResult>,
    pub server_shutdown: Option<oneshot::Sender<()>>,
}

pub struct AppState {
    pub inner: Arc<RwLock<InnerState>>,
    pub ws_tx: broadcast::Sender<String>,
}

impl AppState {
    pub fn new() -> Self {
        let (ws_tx, _) = broadcast::channel(128);
        Self {
            inner: Arc::new(RwLock::new(InnerState {
                overlay_settings: OverlaySettings::default(),
                lan_running: false,
                lan_port: 4820,
                lan_ip: None,
                players_allowed: true,
                show_qr_on_tv: false,
                players: HashMap::new(),
                history: Vec::new(),
                server_shutdown: None,
            })),
            ws_tx,
        }
    }

    pub async fn lan_status(&self) -> LanStatus {
        let state = self.inner.read().await;
        let mut players: Vec<PlayerInfo> = state.players.values().cloned().collect();
        players.sort_by_key(|p| p.connected_at);
        let url = if state.lan_running {
            state
                .lan_ip
                .as_ref()
                .map(|ip| format!("http://{}:{}", ip, state.lan_port))
        } else {
            None
        };

        LanStatus {
            running: state.lan_running,
            url,
            ip: state.lan_ip.clone(),
            port: state.lan_port,
            players_allowed: state.players_allowed,
            show_qr_on_tv: state.show_qr_on_tv,
            players,
        }
    }
}

mod server;
mod state;

use serde_json::json;
use state::{
    AppState, LanStatus, MonitorInfo, OverlaySettings, QrVisibilityPayload, RollRequest, RollResult,
};
use std::sync::Arc;
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, Position, Size, State,
    WebviewUrl, WebviewWindowBuilder, WindowEvent,
};

const OVERLAY_LABEL: &str = "overlay";

fn collect_monitors(app: &AppHandle) -> Vec<MonitorInfo> {
    let primary = app.primary_monitor().ok().flatten();
    let primary_pos = primary.as_ref().map(|m| *m.position());
    let primary_size = primary.as_ref().map(|m| *m.size());

    match app.available_monitors() {
        Ok(monitors) => monitors
            .into_iter()
            .enumerate()
            .map(|(index, m)| {
                let pos = *m.position();
                let size = *m.size();
                let is_primary =
                    primary_pos == Some(pos) && primary_size == Some(size);
                let raw_name = m
                    .name()
                    .map(|n| n.to_string())
                    .unwrap_or_else(|| format!("Monitor {}", index + 1));
                let friendly_name = if is_primary {
                    format!("Pantalla {} (Principal) — {}x{}", index + 1, size.width, size.height)
                } else {
                    format!("Pantalla {} (Secundaria / TV) — {}x{}", index + 1, size.width, size.height)
                };
                let _ = raw_name;

                MonitorInfo {
                    index,
                    name: friendly_name,
                    width: size.width,
                    height: size.height,
                    x: pos.x,
                    y: pos.y,
                    scale_factor: m.scale_factor(),
                    is_primary,
                }
            })
            .collect(),
        Err(_) => Vec::new(),
    }
}

fn apply_overlay_window(app: &AppHandle, settings: &OverlaySettings) -> Result<(), String> {
    let window = app
        .get_webview_window(OVERLAY_LABEL)
        .ok_or_else(|| "La ventana de overlay no está disponible".to_string())?;

    let monitors = app
        .available_monitors()
        .map_err(|e| format!("Error leyendo monitores: {e}"))?;

    if let Some(target) = monitors
        .get(settings.monitor_index)
        .or_else(|| monitors.first())
    {
        let pos = *target.position();
        let size = *target.size();
        let _ = window.set_position(Position::Physical(PhysicalPosition::new(pos.x, pos.y)));
        let _ = window.set_size(Size::Physical(PhysicalSize::new(size.width, size.height)));
    }

    let _ = window.set_always_on_top(true);
    let _ = window.set_ignore_cursor_events(settings.click_through);

    if settings.visible {
        let _ = window.show();
    } else {
        let _ = window.hide();
    }

    Ok(())
}

#[tauri::command]
fn get_monitors(app: AppHandle) -> Vec<MonitorInfo> {
    collect_monitors(&app)
}

#[tauri::command]
async fn get_overlay_settings(state: State<'_, Arc<AppState>>) -> Result<OverlaySettings, String> {
    Ok(state.inner.read().await.overlay_settings.clone())
}

#[tauri::command]
async fn update_overlay_settings(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    settings: OverlaySettings,
) -> Result<OverlaySettings, String> {
    {
        let mut inner = state.inner.write().await;
        inner.overlay_settings = settings.clone();
    }
    apply_overlay_window(&app, &settings)?;
    let _ = app.emit("overlay-settings-changed", &settings);
    Ok(settings)
}

#[tauri::command]
async fn trigger_dm_roll(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    request: RollRequest,
) -> Result<(), String> {
    // Ensure overlay is visible when DM triggers a roll
    let settings = {
        let mut inner = state.inner.write().await;
        if !inner.overlay_settings.visible {
            inner.overlay_settings.visible = true;
            Some(inner.overlay_settings.clone())
        } else {
            None
        }
    };
    if let Some(updated) = settings {
        let _ = apply_overlay_window(&app, &updated);
        let _ = app.emit("overlay-settings-changed", &updated);
    }

    app.emit("roll-request", &request)
        .map_err(|e| format!("Error enviando tirada al overlay: {e}"))
}

#[tauri::command]
fn clear_overlay_dice(app: AppHandle) -> Result<(), String> {
    app.emit("clear-dice", ())
        .map_err(|e| format!("Error limpiando dados: {e}"))
}

#[tauri::command]
async fn report_roll_result(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    result: RollResult,
) -> Result<(), String> {
    {
        let mut inner = state.inner.write().await;
        inner.history.insert(0, result.clone());
        if inner.history.len() > 50 {
            inner.history.truncate(50);
        }
    }

    // Notify DM panel
    let _ = app.emit("roll-result", &result);

    // Broadcast to connected LAN mobile clients
    let ws_msg = json!({
        "type": "roll_result",
        "result": result,
    });
    if let Ok(text) = serde_json::to_string(&ws_msg) {
        let _ = state.ws_tx.send(text);
    }

    Ok(())
}

#[tauri::command]
async fn get_roll_history(state: State<'_, Arc<AppState>>) -> Result<Vec<RollResult>, String> {
    Ok(state.inner.read().await.history.clone())
}

#[tauri::command]
async fn clear_roll_history(state: State<'_, Arc<AppState>>) -> Result<(), String> {
    state.inner.write().await.history.clear();
    Ok(())
}

#[tauri::command]
async fn get_lan_status(state: State<'_, Arc<AppState>>) -> Result<LanStatus, String> {
    Ok(state.lan_status().await)
}

#[tauri::command]
async fn start_lan_server(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) -> Result<LanStatus, String> {
    {
        let inner = state.inner.read().await;
        if inner.lan_running {
            drop(inner);
            return Ok(state.lan_status().await);
        }
    }

    let app_state = state.inner().clone();
    server::start_server(app.clone(), app_state).await?;

    let status = state.lan_status().await;
    let _ = app.emit("lan-status-changed", &status);
    Ok(status)
}

#[tauri::command]
async fn stop_lan_server(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) -> Result<LanStatus, String> {
    let shutdown = {
        let mut inner = state.inner.write().await;
        inner.lan_running = false;
        inner.show_qr_on_tv = false;
        inner.players.clear();
        inner.server_shutdown.take()
    };

    if let Some(tx) = shutdown {
        let _ = tx.send(());
    }

    let _ = app.emit(
        "qr-visibility-changed",
        &QrVisibilityPayload {
            show: false,
            url: None,
        },
    );

    let status = state.lan_status().await;
    let _ = app.emit("lan-status-changed", &status);
    Ok(status)
}

#[tauri::command]
async fn set_players_allowed(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    allowed: bool,
) -> Result<LanStatus, String> {
    {
        let mut inner = state.inner.write().await;
        inner.players_allowed = allowed;
    }

    let ws_msg = json!({
        "type": "players_allowed",
        "allowed": allowed,
    });
    if let Ok(text) = serde_json::to_string(&ws_msg) {
        let _ = state.ws_tx.send(text);
    }

    let status = state.lan_status().await;
    let _ = app.emit("lan-status-changed", &status);
    Ok(status)
}

#[tauri::command]
async fn set_show_qr_on_tv(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    show: bool,
) -> Result<LanStatus, String> {
    let url = {
        let mut inner = state.inner.write().await;
        if show && !inner.lan_running {
            return Err("Primero activa el servidor LAN para mostrar el QR.".to_string());
        }
        inner.show_qr_on_tv = show;
        inner
            .lan_ip
            .as_ref()
            .map(|ip| format!("http://{}:{}", ip, inner.lan_port))
    };

    let _ = app.emit("qr-visibility-changed", &QrVisibilityPayload { show, url });

    let status = state.lan_status().await;
    let _ = app.emit("lan-status-changed", &status);
    Ok(status)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app_state = Arc::new(AppState::new());

    tauri::Builder::default()
        .manage(app_state.clone())
        .setup(move |app| {
            let handle = app.handle().clone();
            let monitors = collect_monitors(&handle);

            // Default to the first non-primary monitor (the TV!) if present, else primary (0)
            let default_monitor_idx = monitors
                .iter()
                .find(|m| !m.is_primary)
                .map(|m| m.index)
                .unwrap_or(0);

            let target = monitors
                .get(default_monitor_idx)
                .or_else(|| monitors.first());

            let mut builder = WebviewWindowBuilder::new(
                app,
                OVERLAY_LABEL,
                WebviewUrl::App("overlay.html".into()),
            )
            .title("DiceLayer — TV Overlay")
            .decorations(false)
            .transparent(true)
            .always_on_top(true)
            .skip_taskbar(true)
            .resizable(false)
            .focused(false)
            .shadow(false);

            if let Some(mon) = target {
                builder = builder
                    .inner_size(
                        mon.width as f64 / mon.scale_factor,
                        mon.height as f64 / mon.scale_factor,
                    )
                    .position(
                        mon.x as f64 / mon.scale_factor,
                        mon.y as f64 / mon.scale_factor,
                    );
            }

            let overlay_win = builder.build()?;
            let _ = overlay_win.set_ignore_cursor_events(true);

            // Re-apply exact physical dimensions to guarantee crisp multi-DPI alignment
            if let Some(mon) = target {
                let _ = overlay_win.set_position(Position::Physical(PhysicalPosition::new(
                    mon.x, mon.y,
                )));
                let _ = overlay_win.set_size(Size::Physical(PhysicalSize::new(
                    mon.width, mon.height,
                )));
            }

            // Save initial monitor index in state
            let state_clone = app_state.clone();
            tauri::async_runtime::spawn(async move {
                let mut inner = state_clone.inner.write().await;
                inner.overlay_settings.monitor_index = default_monitor_idx;
            });

            // Closing the DM control window exits the entire app (so the invisible overlay closes too)
            if let Some(main_win) = app.get_webview_window("main") {
                let exit_handle = handle.clone();
                main_win.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { .. } = event {
                        exit_handle.exit(0);
                    }
                });
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_monitors,
            get_overlay_settings,
            update_overlay_settings,
            trigger_dm_roll,
            clear_overlay_dice,
            report_roll_result,
            get_roll_history,
            clear_roll_history,
            get_lan_status,
            start_lan_server,
            stop_lan_server,
            set_players_allowed,
            set_show_qr_on_tv,
        ])
        .run(tauri::generate_context!())
        .expect("error while running DiceLayer");
}

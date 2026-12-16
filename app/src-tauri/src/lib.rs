use chrono::{Duration, Local, NaiveDate, Timelike};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, PhysicalPosition, WebviewWindow, Wry,
};

const TRAY_ID: &str = "sip";
const ISLAND_W: f64 = 400.0;

/// Dodo Payments public license API base URL.
/// Override at build time with SIP_DODO_API_BASE=https://test.dodopayments.com for sandbox testing.
const DODO_API_BASE: &str = match option_env!("SIP_DODO_API_BASE") {
    Some(v) => v,
    None => "https://live.dodopayments.com",
};

/// Dodo Payments product_id check so only Sip Pro keys can unlock the app.
const DODO_PRODUCT_ID: Option<&str> = match option_env!("SIP_DODO_PRODUCT_ID") {
    Some(v) => Some(v),
    None => Some("pdt_0NuCvZjDeeWUriNJW11kB"),
};

fn default_interval_min() -> i64 { 45 }
fn default_goal() -> u32 { 8 }
fn default_glass_ml() -> u32 { 250 }
fn default_start_hour() -> u32 { 9 }
fn default_end_hour() -> u32 { 20 }
fn default_sound() -> bool { true }
fn default_monitor_mode() -> String { "primary".to_string() }

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default, rename_all = "camelCase")]
pub struct Settings {
    pub language: String,
    /// Minutes between two reminders.
    #[serde(default = "default_interval_min")]
    pub interval_min: i64,
    /// Glasses per day.
    #[serde(default = "default_goal")]
    pub goal: u32,
    /// Milliliters per glass/bottle (Pro).
    #[serde(default = "default_glass_ml")]
    pub glass_ml: u32,
    /// Reminders only between these hours (local time, end exclusive).
    #[serde(default = "default_start_hour")]
    pub start_hour: u32,
    #[serde(default = "default_end_hour")]
    pub end_hour: u32,
    #[serde(default = "default_sound")]
    pub sound: bool,
    /// Stop sending reminders once today's goal is reached (Pro).
    #[serde(default)]
    pub stop_when_goal_reached: bool,
    /// "primary" or "cursor" (Pro).
    #[serde(default = "default_monitor_mode")]
    pub monitor_mode: String,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            language: "en".into(),
            interval_min: default_interval_min(),
            goal: default_goal(),
            glass_ml: default_glass_ml(),
            start_hour: default_start_hour(),
            end_hour: default_end_hour(),
            sound: default_sound(),
            stop_when_goal_reached: false,
            monitor_mode: default_monitor_mode(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default, rename_all = "camelCase")]
struct License {
    key: Option<String>,
    instance_id: Option<String>,
    active: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default, rename_all = "camelCase")]
struct Data {
    settings: Settings,
    /// "YYYY-MM-DD" -> glasses drunk that day.
    history: BTreeMap<String, u32>,
    /// Unix seconds of the next reminder.
    next_due: i64,
    /// Unix seconds until which reminders are paused.
    paused_until: i64,
    /// Dodo Payments Pro license state.
    license: License,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DayCount {
    date: String,
    count: u32,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    settings: Settings,
    today: u32,
    week: Vec<DayCount>,
    streak: u32,
    next_due: i64,
    paused_until: i64,
    now: i64,
    is_pro: bool,
    license_key_masked: Option<String>,
}

struct AppState {
    data: Mutex<Data>,
    path: PathBuf,
    /// What the island is showing ("remind" or "logged"), also while its page loads.
    pending: Mutex<Option<String>>,
    /// Tracks local date to trigger midnight rollover broadcasts.
    last_day: Mutex<String>,
    /// Tray pause/resume menu item so we can toggle its label dynamically.
    pause_item: Mutex<Option<MenuItem<Wry>>>,
}

fn now_ts() -> i64 {
    Local::now().timestamp()
}

fn today_key() -> String {
    Local::now().format("%Y-%m-%d").to_string()
}

fn mask_key(key: &str) -> String {
    let trimmed = key.trim();
    if trimmed.len() <= 8 {
        return "••••".to_string();
    }
    let head: String = trimmed.chars().take(4).collect();
    let tail: String = trimmed.chars().rev().take(4).collect::<Vec<_>>().into_iter().rev().collect();
    format!("{head}-••••-{tail}")
}

fn compute_streak(d: &Data) -> u32 {
    let today = Local::now().date_naive();
    let goal = d.settings.goal.max(1);
    let mut streak = 0u32;
    let today_count = *d.history.get(&today.format("%Y-%m-%d").to_string()).unwrap_or(&0);
    // Start counting from today if goal reached, otherwise from yesterday.
    let mut offset = if today_count >= goal { 0 } else { 1 };
    loop {
        let date = today - Duration::days(offset);
        let key = date.format("%Y-%m-%d").to_string();
        if *d.history.get(&key).unwrap_or(&0) >= goal {
            streak += 1;
            offset += 1;
        } else {
            break;
        }
    }
    streak
}

impl AppState {
    fn load(path: PathBuf) -> Self {
        let mut data = std::fs::read_to_string(&path)
            .ok()
            .and_then(|s| serde_json::from_str::<Data>(s.trim_start_matches('\u{feff}')).ok())
            .unwrap_or_default();
        if data.next_due == 0 {
            data.next_due = now_ts() + data.settings.interval_min.clamp(10, 240) * 60;
        }
        Self {
            data: Mutex::new(data),
            path,
            pending: Mutex::new(None),
            last_day: Mutex::new(today_key()),
            pause_item: Mutex::new(None),
        }
    }

    fn save(&self, data: &Data) {
        if let Some(dir) = self.path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        if let Ok(json) = serde_json::to_string_pretty(data) {
            let _ = std::fs::write(&self.path, json);
        }
    }

    fn snapshot(&self) -> Snapshot {
        let d = self.data.lock().unwrap();
        snapshot_of(&d)
    }
}

fn snapshot_of(d: &Data) -> Snapshot {
    let today = Local::now().date_naive();
    let week = (0..7)
        .rev()
        .map(|i| {
            let date: NaiveDate = today - Duration::days(i);
            let key = date.format("%Y-%m-%d").to_string();
            DayCount { count: *d.history.get(&key).unwrap_or(&0), date: key }
        })
        .collect();
    Snapshot {
        settings: d.settings.clone(),
        today: *d.history.get(&today_key()).unwrap_or(&0),
        week,
        streak: compute_streak(d),
        next_due: d.next_due,
        paused_until: d.paused_until,
        now: now_ts(),
        is_pro: d.license.active,
        license_key_masked: if d.license.active {
            d.license.key.as_deref().map(mask_key)
        } else {
            None
        },
    }
}

/// Publish the new state to every window, the tray tooltip, and the pause menu item.
struct TrayLabels([MenuItem<Wry>;3]);
fn broadcast(app: &AppHandle) {
    let state = app.state::<AppState>();
    let snap = state.snapshot();
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let _ = tray.set_tooltip(Some(format!(
            "Sip · {}/{}",
            snap.today, snap.settings.goal
        )));
    }
    static TEXT:std::sync::OnceLock<serde_json::Value>=std::sync::OnceLock::new();
    let strings=TEXT.get_or_init(||serde_json::from_str(include_str!("../../src/lib/strings.json")).unwrap());
    let l=strings.get(&snap.settings.language).unwrap_or(&strings["en"]);
    if let Some(labels)=app.try_state::<TrayLabels>(){
        for (item,key) in labels.0.iter().zip(["log","open","quit"]){
            if let Some(label)=l[key].as_str(){let _=item.set_text(label);}
        }
    }
    if let Some(item)=state.pause_item.lock().unwrap().as_ref(){
        let key=if snap.paused_until>snap.now{"resume"}else{"pause"};
        if let Some(label)=l[key].as_str(){let _=item.set_text(label);}
    }
    let _ = app.emit("sip://state", snap);
}

fn mutate<F: FnOnce(&mut Data)>(app: &AppHandle, f: F) {
    let state = app.state::<AppState>();
    {
        let mut d = state.data.lock().unwrap();
        f(&mut d);
        // Keep ~60 days of history.
        while d.history.len() > 60 {
            let first = d.history.keys().next().cloned().unwrap();
            d.history.remove(&first);
        }
        state.save(&d);
    }
    broadcast(app);
}

/// True when the user is in a fullscreen game, a presentation or "busy" mode.
#[cfg(windows)]
fn user_is_busy() -> bool {
    use windows::Win32::UI::Shell::{
        SHQueryUserNotificationState, QUNS_BUSY, QUNS_PRESENTATION_MODE,
        QUNS_RUNNING_D3D_FULL_SCREEN,
    };
    match unsafe { SHQueryUserNotificationState() } {
        Ok(s) => s == QUNS_BUSY || s == QUNS_RUNNING_D3D_FULL_SCREEN || s == QUNS_PRESENTATION_MODE,
        Err(_) => false,
    }
}

#[cfg(not(windows))]
fn user_is_busy() -> bool {
    false
}

fn place_reminder(win: &WebviewWindow, follow_cursor: bool) {
    let cursor_monitor = if follow_cursor {
        win.cursor_position().ok().and_then(|pos| {
            let cx = pos.x as i32;
            let cy = pos.y as i32;
            win.available_monitors().ok().and_then(|list| {
                list.into_iter().find(|m| {
                    let p = m.position();
                    let s = m.size();
                    cx >= p.x
                        && cx < p.x + s.width as i32
                        && cy >= p.y
                        && cy < p.y + s.height as i32
                })
            })
        })
    } else {
        None
    };

    let monitor = cursor_monitor
        .or_else(|| win.primary_monitor().ok().flatten())
        .or_else(|| win.current_monitor().ok().flatten());

    if let Some(m) = monitor {
        let scale = m.scale_factor();
        let area = m.work_area();
        let w = (ISLAND_W * scale) as i32;
        // Hang from the top edge, centered, like a notch.
        let x = area.position.x + (area.size.width as i32 - w) / 2;
        let y = area.position.y;
        let _ = win.set_position(PhysicalPosition::new(x, y));
    }
}

fn show_island(app: &AppHandle, kind: &str) {
    let state = app.state::<AppState>();
    let follow_cursor = {
        let d = state.data.lock().unwrap();
        d.license.active && d.settings.monitor_mode == "cursor"
    };
    *state.pending.lock().unwrap() = Some(kind.to_string());
    if let Some(win) = app.get_webview_window("reminder") {
        place_reminder(&win, follow_cursor);
        let _ = win.set_always_on_top(true);
        let _ = win.show();
        let _ = app.emit_to("reminder", &format!("sip://{kind}"), ());
    }
}

fn show_reminder(app: &AppHandle) {
    show_island(app, "remind");
}

fn open_main(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

fn scheduler_tick(app: &AppHandle) {
    let state = app.state::<AppState>();
    let mut remind = false;
    let mut day_changed = false;

    // Detect midnight rollover so the UI resets today's count automatically.
    let current_day = today_key();
    {
        let mut last = state.last_day.lock().unwrap();
        if *last != current_day {
            *last = current_day.clone();
            day_changed = true;
        }
    }

    {
        let mut d = state.data.lock().unwrap();
        let now = Local::now();
        let ts = now.timestamp();
        let interval = d.settings.interval_min.clamp(10, 240) * 60;
        if d.next_due == 0 {
            d.next_due = ts + interval;
        }
        let h = now.hour();
        let active = if d.settings.start_hour <= d.settings.end_hour {
            h >= d.settings.start_hour && h < d.settings.end_hour
        } else {
            // Overnight schedule, e.g. 20h → 4h.
            h >= d.settings.start_hour || h < d.settings.end_hour
        };
        let today_count = *d.history.get(&current_day).unwrap_or(&0);
        let goal_done = d.license.active
            && d.settings.stop_when_goal_reached
            && today_count >= d.settings.goal;

        if ts >= d.next_due && d.paused_until <= ts {
            if !active || goal_done {
                d.next_due = ts + 5 * 60;
            } else if user_is_busy() {
                // Never interrupt a game or a presentation: retry soon.
                d.next_due = ts + 2 * 60;
            } else {
                d.next_due = ts + interval;
                remind = true;
            }
            state.save(&d);
        }
    }
    if remind {
        show_reminder(app);
        broadcast(app);
    } else if day_changed {
        broadcast(app);
    }
}

// ---------- Dodo Payments license helpers ----------

#[derive(Deserialize)]
struct DodoActivateResponse {
    id: String,
    product: Option<DodoProduct>,
}

#[derive(Deserialize)]
struct DodoProduct {
    product_id: String,
}

#[derive(Deserialize)]
struct DodoErrorResponse {
    message: Option<String>,
    error: Option<String>,
}

// ---------- commands ----------

#[tauri::command]
fn get_snapshot(state: tauri::State<AppState>) -> Snapshot {
    state.snapshot()
}

#[tauri::command]
fn drink(app: AppHandle) {
    mutate(&app, |d| {
        *d.history.entry(today_key()).or_insert(0) += 1;
        d.next_due = now_ts() + d.settings.interval_min.clamp(10, 240) * 60;
    });
}

#[tauri::command]
fn undo(app: AppHandle) {
    mutate(&app, |d| {
        if let Some(c) = d.history.get_mut(&today_key()) {
            *c = c.saturating_sub(1);
        }
    });
}

#[tauri::command]
fn snooze(app: AppHandle, minutes: i64) {
    mutate(&app, |d| d.next_due = now_ts() + minutes.clamp(1, 240) * 60);
}

#[tauri::command]
fn pause(app: AppHandle, minutes: i64) {
    mutate(&app, |d| {
        let until = if minutes <= 0 { 0 } else { now_ts() + minutes * 60 };
        d.paused_until = until;
        if until > 0 {
            d.next_due = until;
        }
    });
}

#[tauri::command]
fn hide_reminder(app: AppHandle) {
    *app.state::<AppState>().pending.lock().unwrap() = None;
    if let Some(win) = app.get_webview_window("reminder") {
        let _ = win.hide();
    }
}

/// Asked by the reminder page once it has loaded, in case it missed the event.
#[tauri::command]
fn reminder_pending(state: tauri::State<AppState>) -> Option<String> {
    state.pending.lock().unwrap().clone()
}

#[tauri::command]
fn preview_reminder(app: AppHandle) {
    show_reminder(&app);
}

#[tauri::command]
fn update_settings(app: AppHandle, settings: Settings) {
    mutate(&app, |d| {
        let changed_interval = d.settings.interval_min != settings.interval_min;
        if d.license.active {
            d.settings = Settings {
                interval_min: settings.interval_min.clamp(15, 180),
                goal: settings.goal.clamp(3, 16),
                glass_ml: settings.glass_ml.clamp(100, 1000),
                start_hour: settings.start_hour.min(23),
                end_hour: settings.end_hour.clamp(1, 24),
                language: settings.language.clone(),
                sound: settings.sound,
                stop_when_goal_reached: settings.stop_when_goal_reached,
                monitor_mode: if settings.monitor_mode == "cursor" {
                    "cursor".to_string()
                } else {
                    "primary".to_string()
                },
            };
        } else {
            // Free tier keeps defaults; sound is always configurable.
            d.settings = Settings {
                language: settings.language.clone(),
                sound: settings.sound,
                ..Settings::default()
            };
        }
        if changed_interval && d.license.active {
            d.next_due = now_ts() + d.settings.interval_min.clamp(10, 240) * 60;
        }
    });
}

#[tauri::command]
async fn activate_license(app: AppHandle, key: String) -> Result<Snapshot, String> {
    let trimmed = key.trim().to_string();
    if trimmed.is_empty() {
        return Err("Please enter your license key.".to_string());
    }

    // Local dev shortcut so you can test Pro UI without a network call in debug builds.
    #[cfg(debug_assertions)]
    if trimmed.eq_ignore_ascii_case("SIP-DEV-PRO") {
        mutate(&app, |d| {
            d.license = License {
                key: Some(trimmed.clone()),
                instance_id: Some("lki_dev".to_string()),
                active: true,
            };
        });
        return Ok(app.state::<AppState>().snapshot());
    }

    let device_name = format!("Sip ({})", std::env::consts::OS);
    let url = format!("{DODO_API_BASE}/licenses/activate");
    let client = reqwest::Client::new();
    let res = client
        .post(&url)
        .json(&serde_json::json!({
            "license_key": trimmed,
            "name": device_name,
        }))
        .send()
        .await
        .map_err(|_| "Could not reach the license server. Check your internet connection.".to_string())?;

    if !res.status().is_success() {
        let msg = res
            .json::<DodoErrorResponse>()
            .await
            .ok()
            .and_then(|e| e.message.or(e.error))
            .unwrap_or_else(|| "Invalid or already maxed-out license key.".to_string());
        return Err(msg);
    }

    let body = res
        .json::<DodoActivateResponse>()
        .await
        .map_err(|_| "Unexpected response from license server.".to_string())?;

    if let Some(expected_product) = DODO_PRODUCT_ID {
        let matches = body
            .product
            .as_ref()
            .map(|p| p.product_id == expected_product)
            .unwrap_or(false);
        if !matches {
            return Err("This license key is not for Sip Pro.".to_string());
        }
    }

    mutate(&app, |d| {
        d.license = License {
            key: Some(trimmed),
            instance_id: Some(body.id),
            active: true,
        };
    });

    Ok(app.state::<AppState>().snapshot())
}

#[tauri::command]
async fn deactivate_license(app: AppHandle) -> Result<Snapshot, String> {
    let (key, instance_id) = {
        let state = app.state::<AppState>();
        let d = state.data.lock().unwrap();
        (d.license.key.clone(), d.license.instance_id.clone())
    };

    // Best-effort remote deactivation to free up the device slot on Dodo Payments.
    if let (Some(k), Some(id)) = (key, instance_id) {
        if id != "lki_dev" {
            let url = format!("{DODO_API_BASE}/licenses/deactivate");
            let client = reqwest::Client::new();
            let _ = client
                .post(&url)
                .json(&serde_json::json!({
                    "license_key": k,
                    "license_key_instance_id": id,
                }))
                .send()
                .await;
        }
    }

    mutate(&app, |d| {
        let sound = d.settings.sound;
        d.license = License::default();
        d.settings = Settings { sound, language:d.settings.language.clone(), ..Settings::default() };
    });

    Ok(app.state::<AppState>().snapshot())
}

#[tauri::command]
fn show_main(app: AppHandle) {
    open_main(&app);
}

#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| open_main(app)))
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--background"]),
        ))
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let path = app.path().app_data_dir()?.join("sip.json");
            app.manage(AppState::load(path));

            // Create the windows only now, so their first call finds the state ready.
            for cfg in app.config().app.windows.clone() {
                tauri::WebviewWindowBuilder::from_config(app.handle(), &cfg)?.build()?;
            }

            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            // Tray
            let drink_i = MenuItem::with_id(app, "drink", "Log a glass", true, None::<&str>)?;
            let open_i = MenuItem::with_id(app, "open", "Open Sip", true, None::<&str>)?;
            let pause_i = MenuItem::with_id(app, "pause", "Pause for 1 hour", true, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit Sip", true, None::<&str>)?;
            *app.state::<AppState>().pause_item.lock().unwrap() = Some(pause_i.clone());

            let menu = Menu::with_items(app, &[&drink_i, &open_i, &pause_i, &sep, &quit_i])?;
            app.manage(TrayLabels([drink_i,open_i,quit_i]));
            TrayIconBuilder::with_id(TRAY_ID)
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Sip")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "drink" => {
                        drink(app.clone());
                        show_island(app, "logged");
                    }
                    "open" => open_main(app),
                    "pause" => {
                        let is_paused = {
                            let s = app.state::<AppState>().snapshot();
                            s.paused_until > s.now
                        };
                        pause(app.clone(), if is_paused { 0 } else { 60 });
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        open_main(tray.app_handle());
                    }
                })
                .build(app)?;

            // Closing the main window only hides it: Sip keeps living in the tray.
            if let Some(main) = app.get_webview_window("main") {
                let m = main.clone();
                main.on_window_event(move |e| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = e {
                        api.prevent_close();
                        let _ = m.hide();
                    }
                });
                let background = std::env::args().any(|a| a == "--background");
                if !background {
                    let _ = main.show();
                }
            }

            // Scheduler
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                // Let the webviews load before the first reminder.
                std::thread::sleep(std::time::Duration::from_secs(4));
                loop {
                    scheduler_tick(&handle);
                    std::thread::sleep(std::time::Duration::from_secs(5));
                }
            });

            broadcast(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_snapshot,
            drink,
            undo,
            snooze,
            pause,
            hide_reminder,
            reminder_pending,
            preview_reminder,
            update_settings,
            activate_license,
            deactivate_license,
            show_main,
            quit
        ])
        .run(tauri::generate_context!())
        .expect("error while running Sip");
}

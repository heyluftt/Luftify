//! The export names songs without cover, length or artist link. They are
//! fetched afterwards, most listened first, a hundred songs per request.
use std::{
    collections::HashSet,
    sync::{
        Arc,
        atomic::{AtomicBool, Ordering},
    },
    time::Duration,
};

use luft_infrastructure::{Database, DatabaseHandle, TrackSnapshot};
use luft_librespot::LibrespotService;
use tauri::{AppHandle, Emitter};
use tracing::{info, warn};

use crate::commands::analytics::analytics_snapshot;

const CHUNK: usize = 100;
const PAUSE: Duration = Duration::from_millis(1_500);
// chunks between ui refreshes
const REFRESH_EVERY: usize = 10;
const MAX_SONGS: u32 = 200_000;
// no session yet, or the connection dropped
const RETRY_AFTER: Duration = Duration::from_secs(20);
const RETRIES: usize = 6;
// removed or region locked songs
const UNANSWERED_KEY: &str = "analytics.import.unanswered";
const UNANSWERED_REST_SECONDS: i64 = 30 * 24 * 60 * 60;

static RUNNING: AtomicBool = AtomicBool::new(false);

pub fn spawn(app: AppHandle, database: DatabaseHandle, librespot: Arc<LibrespotService>, delay: Duration) {
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(delay).await;
        if RUNNING.swap(true, Ordering::SeqCst) {
            return;
        }
        let outcome = match database.get().await {
            Ok(database) => fetch(&app, database, &librespot).await,
            Err(error) => Err(error.to_string()),
        };
        RUNNING.store(false, Ordering::SeqCst);
        match outcome {
            Ok(0) => {}
            Ok(filled) => info!(phase = "import-details", filled, "details of imported songs stored"),
            Err(error) => warn!(phase = "import-details", error = %error, "details of imported songs stopped early"),
        }
    });
}

async fn fetch(app: &AppHandle, database: &Database, librespot: &LibrespotService) -> Result<usize, String> {
    let mut unanswered: HashSet<String> =
        database.cached::<Vec<String>>(UNANSWERED_KEY).await.ok().flatten().unwrap_or_default().into_iter().collect();
    let mut filled = 0;
    // again after a pass: a second import may have arrived meanwhile
    loop {
        let waiting: Vec<String> = database
            .imported_tracks_missing_details(MAX_SONGS)
            .await
            .map_err(|error| error.to_string())?
            .into_iter()
            .filter(|uri| !unanswered.contains(uri))
            .collect();
        if waiting.is_empty() {
            return Ok(filled);
        }
        let before = filled;
        for (index, chunk) in waiting.chunks(CHUNK).enumerate() {
            let Some(found) = answer(librespot, chunk).await else {
                rest(database, &unanswered).await;
                return Err("Spotify did not answer".into());
            };
            let tracks: Vec<TrackSnapshot> =
                chunk.iter().filter_map(|uri| found.get(uri).cloned()).map(analytics_snapshot).collect();
            filled += database.fill_imported_details(&tracks).await.map_err(|error| error.to_string())?;
            // also songs that came back without a cover, or they are asked forever
            unanswered.extend(
                chunk.iter().filter(|uri| found.get(*uri).is_none_or(|item| item.cover_uri.is_none())).cloned(),
            );
            if (index + 1) % REFRESH_EVERY == 0 {
                rest(database, &unanswered).await;
                let _ = app.emit("analytics://changed", ());
            }
            tokio::time::sleep(PAUSE).await;
        }
        rest(database, &unanswered).await;
        let _ = app.emit("analytics://changed", ());
        // a pass without a single stored song would only repeat itself
        if filled == before {
            return Ok(filled);
        }
    }
}

async fn answer(
    librespot: &LibrespotService,
    uris: &[String],
) -> Option<std::collections::HashMap<String, luft_core::MediaItem>> {
    for attempt in 0..RETRIES {
        if attempt > 0 {
            tokio::time::sleep(RETRY_AFTER).await;
        }
        if let Some(found) = librespot.resolve_tracks_metadata(uris).await {
            return Some(found);
        }
    }
    None
}

async fn rest(database: &Database, unanswered: &HashSet<String>) {
    if unanswered.is_empty() {
        return;
    }
    let songs: Vec<&String> = unanswered.iter().collect();
    if let Err(error) = database.cache(UNANSWERED_KEY, "analytics", &songs, UNANSWERED_REST_SECONDS).await {
        warn!(phase = "import-details", error = %error, "unanswered songs were not stored");
    }
}

//! Luftify: fetches a song's file into the audio cache, without its key and
//! without playing it (see LUFTIFY.md).
use std::time::Duration;

use tokio::time::sleep;

use crate::{
    config::Bitrate,
    core::{FileId, Session, SpotifyUri},
    player::{open_file_with_retry, pick_file, playable_item, stream_data_rate},
};

const CHECK: Duration = Duration::from_millis(250);
// w/o pauses
const DOWNLOAD_LIMIT: Duration = Duration::from_secs(120);
const PAUSE_LIMIT: Duration = Duration::from_secs(60);

/// Whether the file is in the cache afterwards
pub async fn warm_audio_file(
    session: &Session,
    uri: SpotifyUri,
    bitrate: Bitrate,
    paused: impl Fn() -> bool,
) -> bool {
    let Some(cache) = session.cache() else { return false };
    let Ok(item) = playable_item(session, uri).await else { return false };
    let Some((format, file_id)) = pick_file(&item.files, bitrate) else { return false };
    if cache.file(file_id).is_some() {
        return true;
    }
    let Some(rate) = stream_data_rate(format) else { return false };
    let file = match open_file_with_retry(session, file_id, rate).await {
        Ok(file) => file,
        Err(e) => {
            warn!("luft-patch: <{}> could not be fetched ahead: {e}", item.uri);
            return false;
        }
    };
    let Ok(controller) = file.get_stream_loader_controller() else { return false };

    let (mut downloading, mut waiting) = (Duration::ZERO, Duration::ZERO);
    while downloading < DOWNLOAD_LIMIT && waiting < PAUSE_LIMIT {
        if controller.range_to_end_available() {
            return saved(session, file_id, controller.len()).await;
        }
        if paused() {
            controller.set_random_access_mode();
            waiting += CHECK;
        } else {
            controller.set_stream_mode();
            // nudge, the download loop sleeps otherwise
            let _ = controller.fetch_next_and_wait(0, 0);
            downloading += CHECK;
        }
        sleep(CHECK).await;
    }
    false
}

// librespot copies it there on its own
async fn saved(session: &Session, file_id: FileId, size: usize) -> bool {
    for _ in 0..20 {
        let stored = session.cache().and_then(|cache| cache.file(file_id)).and_then(|file| file.metadata().ok());
        if stored.is_some_and(|stored| stored.len() == size as u64) {
            return true;
        }
        sleep(CHECK).await;
    }
    false
}

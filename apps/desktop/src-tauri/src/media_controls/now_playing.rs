use std::time::{Duration, Instant};

use luft_core::PlaybackState;

use crate::local_playback::LocalPlayback;

const JUMP: Duration = Duration::from_secs(1);

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Song {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub cover: Option<String>,
}

#[derive(Debug, Clone)]
pub struct NowPlaying {
    pub song: Song,
    pub playing: bool,
    pub duration: Duration,
    pub can_previous: bool,
    pub can_next: bool,
    position: Duration,
    taken_at: Instant,
}

impl NowPlaying {
    pub fn from_player(state: &PlaybackState) -> Option<Self> {
        let item = state.current_item.as_ref()?;
        let artists: Vec<&str> = item.creators.iter().map(|creator| creator.name.as_str()).collect();
        Some(Self {
            song: Song {
                title: item.title.clone(),
                artist: artists.join(", "),
                album: item.album_name.clone().unwrap_or_default(),
                cover: item.cover_uri.clone().filter(|uri| uri.starts_with("https://")),
            },
            playing: state.is_playing,
            duration: Duration::from_millis(state.duration_ms),
            can_previous: true,
            can_next: true,
            position: Duration::from_millis(state.position_ms),
            taken_at: Instant::now(),
        })
    }

    pub fn from_local(local: &LocalPlayback) -> Self {
        Self {
            song: Song {
                title: local.title.clone(),
                artist: local.folder.clone(),
                album: String::new(),
                cover: None,
            },
            playing: local.playing,
            duration: Duration::from_millis(local.duration_ms),
            can_previous: local.can_previous,
            can_next: local.can_next,
            position: Duration::from_millis(local.position_ms),
            taken_at: Instant::now(),
        }
    }

    pub fn position(&self) -> Duration {
        let passed = if self.playing { self.taken_at.elapsed() } else { Duration::ZERO };
        (self.position + passed).min(self.duration)
    }

    /// windows counts on by itself
    pub fn timeline_differs(&self, shown: &Self) -> bool {
        self.song != shown.song
            || self.playing != shown.playing
            || self.duration != shown.duration
            || self.position().abs_diff(shown.position()) > JUMP
    }

    /// keeps the old clock, else small drifts never count
    pub fn shown_after(&self, shown: Option<Self>) -> Self {
        match shown {
            Some(shown) if !self.timeline_differs(&shown) => {
                Self { can_previous: self.can_previous, can_next: self.can_next, ..shown }
            }
            _ => self.clone(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn playing(position_ms: u64, seconds_ago: u64) -> NowPlaying {
        NowPlaying {
            song: Song { title: "Song".into(), artist: String::new(), album: String::new(), cover: None },
            playing: true,
            duration: Duration::from_secs(200),
            can_previous: true,
            can_next: true,
            position: Duration::from_millis(position_ms),
            taken_at: Instant::now().checked_sub(Duration::from_secs(seconds_ago)).expect("uptime"),
        }
    }

    #[test]
    fn only_jumps_and_state_changes_move_the_timeline() {
        let shown = playing(10_000, 5);
        assert!(!playing(15_300, 0).timeline_differs(&shown));
        assert!(playing(40_000, 0).timeline_differs(&shown));
        assert!(playing(0, 0).timeline_differs(&shown));
        assert!(NowPlaying { playing: false, ..playing(15_000, 0) }.timeline_differs(&shown));
    }

    #[test]
    fn position_stops_at_the_end() {
        assert_eq!(playing(199_000, 30).position(), Duration::from_secs(200));
    }
}

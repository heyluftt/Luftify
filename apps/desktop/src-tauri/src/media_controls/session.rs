use std::time::Duration;

use windows::{
    Foundation::{TimeSpan, TypedEventHandler, Uri},
    Media::{
        MediaPlaybackStatus, MediaPlaybackType, PlaybackPositionChangeRequestedEventArgs,
        SystemMediaTransportControls, SystemMediaTransportControlsButton,
        SystemMediaTransportControlsButtonPressedEventArgs,
        SystemMediaTransportControlsTimelineProperties,
    },
    Storage::Streams::RandomAccessStreamReference,
    Win32::{Foundation::HWND, System::WinRT::ISystemMediaTransportControlsInterop},
    core::{HSTRING, Result, factory},
};

use super::now_playing::{NowPlaying, Song};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Request {
    Play,
    Pause,
    Previous,
    Next,
    Seek(Duration),
}

pub struct Session {
    controls: SystemMediaTransportControls,
}

impl Session {
    pub fn open(hwnd: HWND, on_request: impl Fn(Request) + Clone + Send + 'static) -> Result<Self> {
        let interop = factory::<SystemMediaTransportControls, ISystemMediaTransportControlsInterop>()?;
        let controls: SystemMediaTransportControls = unsafe { interop.GetForWindow(hwnd)? };
        controls.SetIsEnabled(false)?;
        controls.SetIsPlayEnabled(true)?;
        controls.SetIsPauseEnabled(true)?;
        let seek = on_request.clone();
        controls.ButtonPressed(&TypedEventHandler::<_, SystemMediaTransportControlsButtonPressedEventArgs>::new(
            move |_, args| {
                if let Some(request) = args.as_ref().and_then(|args| args.Button().ok()).and_then(button_request) {
                    on_request(request);
                }
                Ok(())
            },
        ))?;
        controls.PlaybackPositionChangeRequested(
            &TypedEventHandler::<_, PlaybackPositionChangeRequestedEventArgs>::new(move |_, args| {
                if let Some(position) = args.as_ref().and_then(|args| args.RequestedPlaybackPosition().ok()) {
                    seek(Request::Seek(Duration::from_nanos(position.Duration.max(0) as u64 * 100)));
                }
                Ok(())
            }),
        )?;
        Ok(Self { controls })
    }

    pub fn close(&self) -> Result<()> {
        self.controls.SetPlaybackStatus(MediaPlaybackStatus::Closed)?;
        self.controls.DisplayUpdater()?.ClearAll()?;
        self.controls.SetIsEnabled(false)
    }

    pub fn show(&self, now: &NowPlaying, shown: Option<&NowPlaying>) -> Result<()> {
        if shown.is_none() {
            self.controls.SetIsEnabled(true)?;
        }
        if shown.is_none_or(|shown| shown.song != now.song) {
            self.set_song(&now.song)?;
        }
        if shown.is_none_or(|shown| (shown.can_previous, shown.can_next) != (now.can_previous, now.can_next)) {
            self.controls.SetIsPreviousEnabled(now.can_previous)?;
            self.controls.SetIsNextEnabled(now.can_next)?;
        }
        if shown.is_none_or(|shown| shown.playing != now.playing) {
            self.controls.SetPlaybackStatus(if now.playing {
                MediaPlaybackStatus::Playing
            } else {
                MediaPlaybackStatus::Paused
            })?;
        }
        if shown.is_none_or(|shown| now.timeline_differs(shown)) {
            self.set_timeline(now)?;
        }
        Ok(())
    }

    fn set_song(&self, song: &Song) -> Result<()> {
        let display = self.controls.DisplayUpdater()?;
        display.SetType(MediaPlaybackType::Music)?;
        let music = display.MusicProperties()?;
        music.SetTitle(&HSTRING::from(&song.title))?;
        music.SetArtist(&HSTRING::from(&song.artist))?;
        music.SetAlbumTitle(&HSTRING::from(&song.album))?;
        display.SetThumbnail(song.cover.as_deref().and_then(thumbnail).as_ref())?;
        display.Update()
    }

    fn set_timeline(&self, now: &NowPlaying) -> Result<()> {
        let timeline = SystemMediaTransportControlsTimelineProperties::new()?;
        let end = time_span(now.duration);
        timeline.SetStartTime(TimeSpan::default())?;
        timeline.SetMinSeekTime(TimeSpan::default())?;
        timeline.SetPosition(time_span(now.position()))?;
        timeline.SetMaxSeekTime(end)?;
        timeline.SetEndTime(end)?;
        self.controls.UpdateTimelineProperties(&timeline)
    }
}

fn thumbnail(cover: &str) -> Option<RandomAccessStreamReference> {
    let uri = Uri::CreateUri(&HSTRING::from(cover)).ok()?;
    RandomAccessStreamReference::CreateFromUri(&uri).ok()
}

fn button_request(button: SystemMediaTransportControlsButton) -> Option<Request> {
    match button {
        SystemMediaTransportControlsButton::Play => Some(Request::Play),
        SystemMediaTransportControlsButton::Pause => Some(Request::Pause),
        SystemMediaTransportControlsButton::Previous => Some(Request::Previous),
        SystemMediaTransportControlsButton::Next => Some(Request::Next),
        _ => None,
    }
}

fn time_span(duration: Duration) -> TimeSpan {
    TimeSpan { Duration: i64::try_from(duration.as_nanos() / 100).unwrap_or(i64::MAX) }
}

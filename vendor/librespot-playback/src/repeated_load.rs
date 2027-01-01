use crate::core::SpotifyUri;

const JUST_STARTED_MS: u32 = 3_000;

/// Loads the app sent again because the first seemed lost. Only these may be
/// skipped; a song restarted on purpose is never announced here.
#[derive(Default)]
pub(crate) struct RepeatedLoads {
    track: Option<SpotifyUri>,
    left: u8,
}

impl RepeatedLoads {
    pub(crate) fn expect(&mut self, track: SpotifyUri) {
        if self.track.as_ref() != Some(&track) {
            self.track = Some(track);
            self.left = 0;
        }
        self.left = self.left.saturating_add(1);
    }

    pub(crate) fn forget(&mut self) {
        *self = Self::default();
    }

    pub(crate) fn take(&mut self, track: &SpotifyUri, current: &SpotifyUri, asked_ms: u32, at_ms: u32) -> bool {
        let just_started = at_ms.checked_sub(asked_ms).is_some_and(|ms| ms < JUST_STARTED_MS);
        if self.left == 0 || self.track.as_ref() != Some(track) || current != track || !just_started {
            return false;
        }
        self.left -= 1;
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn song(id: &str) -> SpotifyUri {
        SpotifyUri::from_uri(&format!("spotify:track:{id}")).unwrap()
    }

    #[test]
    fn luftify_only_announced_repeats_of_a_fresh_start_are_skipped() {
        let (one, two) = (song("3q3FAdTIqTixiMyM4O0pKv"), song("6UnwGr16MHIQGv504JkbUG"));
        let mut loads = RepeatedLoads::default();
        assert!(!loads.take(&one, &one, 0, 200), "pressing back restarts");

        loads.expect(one.clone());
        loads.expect(one.clone());
        assert!(!loads.take(&one, &two, 0, 90_000), "the first load starts the song");
        assert!(!loads.take(&one, &one, 0, 4_000));
        assert!(loads.take(&one, &one, 0, 0));
        assert!(loads.take(&one, &one, 0, 600));
        assert!(!loads.take(&one, &one, 0, 700));

        loads.expect(one.clone());
        loads.forget();
        assert!(!loads.take(&one, &one, 0, 100));
        loads.expect(one.clone());
        assert!(!loads.take(&one, &one, 60_000, 200), "another position");
    }
}

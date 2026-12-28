//! Which new releases the listener sees first: seats go to each taste direction
//! by its share of the listening, so one direction with many releases can't take the row.
use std::collections::{HashMap, HashSet};

use chrono::NaiveDate;
use luft_core::{ArtistRelease, ArtistReleaseType};

#[derive(Debug, Clone, Default)]
pub struct ReleaseTaste {
    /// Most heard first.
    pub artists: Vec<ReleaseArtist>,
    pub heard_albums: HashSet<String>,
    pub muted_artists: HashSet<String>,
    /// never played, best guess first
    pub unheard: Vec<String>,
}

#[derive(Debug, Clone)]
pub struct ReleaseArtist {
    pub uri: String,
    pub share: f64,
    pub direction: Option<usize>,
}

#[derive(Debug, Clone)]
pub(super) struct Found {
    pub release: ArtistRelease,
    pub date: NaiveDate,
}

const HALF_LIFE_DAYS: f64 = 21.0;
const PER_ARTIST: usize = 3;
/// artists that sit in playlists but are hardly played
const LIBRARY_SHARE: f64 = 0.06;
const UNHEARD_SHARE: f64 = 0.25;
const MAX_DIRECTION_SHARE: f64 = 0.35;
/// more than that is a composer or a label
const LARGE_CATALOG: f64 = 250.0;

#[derive(Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
enum Group {
    Direction(usize),
    Loose,
    Library,
    Unheard,
}

struct Seat<'a> {
    found: &'a Found,
    artist: &'a str,
    score: f64,
}

pub(super) fn rank(
    found: &[Found],
    taste: &ReleaseTaste,
    library: &[String],
    catalogs: &HashMap<String, usize>,
    today: NaiveDate,
    limit: usize,
) -> Vec<ArtistRelease> {
    let mut known: HashMap<&str, (f64, Group)> = HashMap::new();
    let mut shares: HashMap<Group, f64> = HashMap::new();
    for artist in &taste.artists {
        let group = artist.direction.map_or(Group::Loose, Group::Direction);
        known.insert(&artist.uri, (artist.share, group));
        *shares.entry(group).or_default() += artist.share;
    }
    for (place, uri) in library.iter().enumerate() {
        known.entry(uri).or_insert((0.01 / (1.0 + place as f64 / 20.0), Group::Library));
    }
    for share in shares.values_mut() {
        *share = share.min(MAX_DIRECTION_SHARE);
    }
    for (place, uri) in taste.unheard.iter().enumerate() {
        known.entry(uri).or_insert((0.01 / (1.0 + place as f64 / 20.0), Group::Unheard));
    }
    shares.insert(Group::Unheard, UNHEARD_SHARE);
    shares.insert(Group::Library, if taste.artists.is_empty() { 1.0 } else { LIBRARY_SHARE });

    let mut groups: HashMap<Group, Vec<Seat>> = HashMap::new();
    for entry in found {
        if entry.release.artists.iter().any(|artist| taste.muted_artists.contains(&artist.uri)) {
            continue;
        }
        let best = entry.release.artists.iter().enumerate()
            .filter_map(|(place, artist)| {
                let (share, group) = *known.get(artist.uri.as_str())?;
                let role = [1.0, 0.4].get(place).copied().unwrap_or(0.15);
                let catalog = catalogs.get(&artist.uri).copied().unwrap_or(0) as f64;
                let news = (LARGE_CATALOG / catalog.max(1.0)).min(1.0);
                Some((share.sqrt() * role * news, group, artist.uri.as_str()))
            })
            .max_by(|a, b| a.0.total_cmp(&b.0));
        let Some((affinity, group, artist)) = best else { continue };
        let age = today.signed_duration_since(entry.date).num_days().max(0) as f64;
        let kind = match entry.release.release_type {
            ArtistReleaseType::Album => 1.0,
            ArtistReleaseType::Ep => 0.9,
            ArtistReleaseType::Compilation => 0.4,
            _ => 0.75,
        };
        let heard = if taste.heard_albums.contains(&entry.release.uri) { 0.3 } else { 1.0 };
        let score = affinity * kind * heard * 0.5_f64.powf(age / HALF_LIFE_DAYS);
        groups.entry(group).or_default().push(Seat { found: entry, artist, score });
    }

    let total: f64 = groups.keys().map(|group| shares[group]).sum();
    let mut rows: Vec<(Group, f64, Vec<Seat>, usize)> = groups
        .into_iter()
        .map(|(group, seats)| (group, shares[&group] / total, seats, 0))
        .collect();
    rows.sort_by_key(|row| row.0);
    let mut taken: HashMap<&str, usize> = HashMap::new();
    let mut picked = Vec::new();
    while picked.len() < limit {
        // a direction that ran dry leaves its seats empty instead of handing them on
        rows.retain(|(_, share, seats, seated)| !seats.is_empty() && (*seated as f64) < (share * limit as f64 * 1.5).max(1.0));
        let Some(row) = rows.iter_mut()
            .max_by(|a, b| (a.1 / (2 * a.3 + 1) as f64).total_cmp(&(b.1 / (2 * b.3 + 1) as f64)))
        else { break };
        let worth = |seat: &Seat| seat.score / (1 + 2 * taken.get(seat.artist).copied().unwrap_or(0)) as f64;
        let best = (0..row.2.len()).max_by(|&a, &b| worth(&row.2[a]).total_cmp(&worth(&row.2[b]))).unwrap_or(0);
        let seat = row.2.swap_remove(best);
        let count = taken.entry(seat.artist).or_default();
        if *count >= PER_ARTIST {
            continue;
        }
        *count += 1;
        row.3 += 1;
        picked.push(seat.found.release.clone());
    }
    picked
}

#[cfg(test)]
mod tests {
    use super::*;
    use luft_core::EntitySummary;

    fn today() -> NaiveDate {
        NaiveDate::from_ymd_opt(2026, 12, 28).unwrap()
    }

    fn found(name: &str, artists: &[&str], days_ago: i64) -> Found {
        Found {
            date: today() - chrono::Duration::days(days_ago),
            release: ArtistRelease {
                uri: format!("spotify:album:{name}"),
                name: name.into(),
                subtitle: None,
                cover_uri: None,
                release_date: None,
                year: None,
                release_type: ArtistReleaseType::Album,
                artists: artists.iter().map(|artist| EntitySummary {
                    uri: (*artist).into(), name: (*artist).into(), subtitle: None, cover_uri: None, can_modify: None, library: None,
                }).collect(),
            },
        }
    }

    fn artist(uri: &str, share: f64, direction: usize) -> ReleaseArtist {
        ReleaseArtist { uri: uri.into(), share, direction: Some(direction) }
    }

    fn taste() -> ReleaseTaste {
        let mut artists: Vec<_> = (0..10).map(|index| artist(&format!("rap{index}"), 0.09, 0)).collect();
        artists.extend((0..5).map(|index| artist(&format!("bach{index}"), 0.02, 1)));
        ReleaseTaste { artists, ..Default::default() }
    }

    #[test]
    fn a_small_direction_with_many_fresh_releases_stays_small() {
        let mut all: Vec<Found> = (0..60).map(|index| found(&format!("k{index}"), &[&format!("bach{}", index % 5)], 0)).collect();
        all.extend((0..20).map(|index| found(&format!("r{index}"), &[&format!("rap{}", index % 10)], 30)));
        let names: Vec<String> = rank(&all, &taste(), &[], &HashMap::new(), today(), 12).into_iter().map(|release| release.name).collect();
        assert!(names.iter().filter(|name| name.starts_with('k')).count() <= 3);
        assert!(names[..2].iter().all(|name| name.starts_with('r')));
    }

    #[test]
    fn unheard_artists_get_their_seats_in_a_phase() {
        let mut taste = taste();
        taste.unheard = vec!["neu1".into(), "neu2".into(), "neu3".into()];
        let mut all: Vec<Found> = (0..40).map(|index| found(&format!("r{index}"), &[&format!("rap{}", index % 10)], 0)).collect();
        all.extend((1..4).map(|index| found(&format!("n{index}"), &[&format!("neu{index}")], 20)));
        let names: Vec<String> = rank(&all, &taste, &[], &HashMap::new(), today(), 12).into_iter().map(|release| release.name).collect();
        assert!((2..=3).contains(&names[..6].iter().filter(|name| name.starts_with('n')).count()), "{names:?}");
    }

    #[test]
    fn muted_artists_and_guests_step_back() {
        let mut taste = taste();
        taste.muted_artists.insert("rap1".into());
        let all = [found("stumm", &["rap1"], 0), found("gast", &["fremd", "x", "rap0"], 0), found("eigen", &["rap0"], 10)];
        let names: Vec<String> = rank(&all, &taste, &[], &HashMap::new(), today(), 12).into_iter().map(|release| release.name).collect();
        assert_eq!(names, ["eigen", "gast"]);
    }

    #[test]
    fn works_from_the_library_alone() {
        let library = ["a".to_string(), "b".to_string()];
        let all = [found("eins", &["a"], 1), found("zwei", &["b"], 1)];
        assert_eq!(rank(&all, &ReleaseTaste::default(), &library, &HashMap::new(), today(), 12).len(), 2);
    }
}

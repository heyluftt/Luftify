use sqlx::Row;

use super::*;
use crate::analytics::{AnalyticsRangeRequest, Creator, ListeningSessionRecord, TrackSnapshot};

const NOW_ISH: i64 = 1_750_000_000_000;
const YEAR: i64 = 365 * 86_400_000;

fn song(id: char) -> String {
    format!("spotify:track:{}", id.to_string().repeat(22))
}

fn play(id: char, ended_at_ms: i64, played_ms: u64, artist: &str, reason: &str) -> ExportPlay {
    ExportPlay {
        ended_at_ms,
        played_ms,
        track_uri: song(id),
        title: Some(format!("Export {id}")),
        artist: Some(artist.into()),
        album: Some("Album".into()),
        end_reason: Some(reason.into()),
        skipped: false,
    }
}

fn own(id: &str, track: char, started_at_ms: i64, artist: &str, artist_uri: &str) -> ListeningSessionRecord {
    ListeningSessionRecord {
        id: id.into(),
        track: TrackSnapshot {
            uri: song(track),
            item_type: "track".into(),
            title: format!("Echt {track}"),
            creators: vec![Creator { name: artist.into(), uri: Some(artist_uri.into()) }],
            album_uri: Some("spotify:album:x".into()),
            album_name: Some("Echtes Album".into()),
            duration_ms: Some(200_000),
            cover_uri: Some("spotify:image:x".into()),
        },
        context_uri: None,
        context_name: None,
        context_type: "unknown".into(),
        source: "spotifyInternal".into(),
        started_at_ms,
        ended_at_ms: Some(started_at_ms + 200_000),
        start_position_ms: Some(0),
        end_position_ms: Some(200_000),
        listened_ms: 200_000,
        qualified_play: true,
        completed: true,
        seek_count: 0,
        pause_count: 0,
        repeat_cycle: 0,
        end_reason: Some("track-changed".into()),
    }
}

async fn creator_keys(database: &Database, track: char) -> Vec<String> {
    sqlx::query("SELECT creator_key FROM analytics_track_creators WHERE track_uri = ? ORDER BY ordinal")
        .bind(song(track))
        .fetch_all(database.pool())
        .await
        .unwrap()
        .into_iter()
        .map(|row| row.get("creator_key"))
        .collect()
}

async fn overview(database: &Database) -> crate::analytics::ListeningOverview {
    database
        .listening_overview(AnalyticsRangeRequest { limit: 50, ..AnalyticsRangeRequest::default() })
        .await
        .unwrap()
}

#[tokio::test]
async fn imports_once_and_leaves_own_plays_and_details_alone() {
    let database = Database::open_memory().await.unwrap();
    database.upsert_listening_session(&own("own-a", 'a', NOW_ISH, "One", "spotify:artist:one")).await.unwrap();
    let plays = vec![
        // Spotify's record of the play Luftify stored itself
        play('a', NOW_ISH + 201_000, 200_000, "One", "trackdone"),
        play('a', NOW_ISH - YEAR, 200_000, "One", "trackdone"),
        play('b', NOW_ISH - YEAR + 300_000, 180_000, "one", "trackdone"),
        play('c', NOW_ISH - YEAR + 600_000, 5_000, "Two", "fwdbtn"),
        play('c', NOW_ISH - YEAR + 900_000, 45_000, "Two", "logout"),
        play('c', i64::MAX / 2, 45_000, "Two", "trackdone"),
    ];

    let first = database.import_spotify_export(&plays).await.unwrap();
    assert_eq!((first.imported, first.already_known, first.overlapping, first.ignored), (4, 0, 1, 1));
    assert_eq!(first.first_ms, Some(NOW_ISH - YEAR - 200_000));
    assert_eq!(first.last_ms, Some(NOW_ISH - YEAR + 900_000));
    let again = database.import_spotify_export(&plays).await.unwrap();
    assert_eq!((again.imported, again.already_known, again.overlapping), (0, 4, 1));

    let stats = overview(&database).await;
    assert_eq!(stats.session_count, 5);
    assert_eq!(stats.qualified_play_count, 4);
    assert_eq!(stats.completed_play_count, 3);
    assert_eq!(stats.behavior.skip_count, 1);
    let a = stats.top_tracks.iter().find(|entry| entry.track.uri == song('a')).unwrap();
    assert_eq!(a.track.title, "Echt a");
    assert_eq!(a.track.cover_uri.as_deref(), Some("spotify:image:x"));
    assert_eq!(a.play_count, 2);
    // a name Luftify has the link for gets it at once, whatever the case
    assert_eq!(creator_keys(&database, 'a').await, ["spotify:artist:one"]);
    assert_eq!(creator_keys(&database, 'b').await, ["spotify:artist:one"]);
    assert_eq!(creator_keys(&database, 'c').await, ["name:two"]);
    assert_eq!(stats.top_artists.len(), 2);

    let status = database.spotify_export_status().await.unwrap();
    assert_eq!(status.plays, 4);
    assert_eq!(database.recently_played_tracks().await.unwrap().len(), 1);
    assert_eq!(database.imported_tracks_missing_details(10).await.unwrap(), [song('b'), song('c')]);
}

#[tokio::test]
async fn an_artist_known_by_name_joins_the_link_once_it_shows_up() {
    let database = Database::open_memory().await.unwrap();
    database
        .import_spotify_export(&[
            play('c', NOW_ISH - YEAR, 60_000, "Two", "trackdone"),
            play('d', NOW_ISH - YEAR + 100_000, 60_000, "Two", "trackdone"),
        ])
        .await
        .unwrap();
    assert_eq!(overview(&database).await.top_artists[0].creator.uri, None);

    database.upsert_listening_session(&own("own-e", 'e', NOW_ISH, "Two", "spotify:artist:two")).await.unwrap();
    let artists = overview(&database).await.top_artists;
    assert_eq!(artists.len(), 1);
    assert_eq!(artists[0].creator.uri.as_deref(), Some("spotify:artist:two"));
    assert_eq!(artists[0].play_count, 3);
    assert_eq!(creator_keys(&database, 'd').await, ["spotify:artist:two"]);
}

#[tokio::test]
async fn two_artists_with_one_name_are_not_merged_by_guessing() {
    let database = Database::open_memory().await.unwrap();
    database.upsert_listening_session(&own("own-a", 'a', NOW_ISH, "Twin", "spotify:artist:first")).await.unwrap();
    database.upsert_listening_session(&own("own-b", 'b', NOW_ISH + 400_000, "Twin", "spotify:artist:second")).await.unwrap();
    database.import_spotify_export(&[play('c', NOW_ISH - YEAR, 60_000, "Twin", "trackdone")]).await.unwrap();
    assert_eq!(creator_keys(&database, 'c').await, ["name:twin"]);
    database.upsert_listening_session(&own("own-a2", 'a', NOW_ISH + 900_000, "Twin", "spotify:artist:first")).await.unwrap();
    assert_eq!(creator_keys(&database, 'c').await, ["name:twin"]);
}

#[tokio::test]
async fn removing_the_import_keeps_what_luftify_recorded() {
    let database = Database::open_memory().await.unwrap();
    database.upsert_listening_session(&own("own-a", 'a', NOW_ISH, "One", "spotify:artist:one")).await.unwrap();
    database
        .import_spotify_export(&[
            play('a', NOW_ISH - YEAR, 200_000, "One", "trackdone"),
            play('b', NOW_ISH - YEAR + 300_000, 180_000, "Two", "trackdone"),
        ])
        .await
        .unwrap();

    assert_eq!(database.remove_spotify_export().await.unwrap(), 2);
    assert_eq!(database.spotify_export_status().await.unwrap(), ExportStatus::default());
    let stats = overview(&database).await;
    assert_eq!(stats.session_count, 1);
    assert_eq!(stats.top_tracks[0].track.title, "Echt a");
    assert!(creator_keys(&database, 'b').await.is_empty());
    let tracks: i64 = sqlx::query("SELECT COUNT(*) AS count FROM analytics_tracks")
        .fetch_one(database.pool())
        .await
        .unwrap()
        .get("count");
    assert_eq!(tracks, 1);
}

#[tokio::test]
async fn fetched_details_fill_imported_songs_most_listened_first() {
    let database = Database::open_memory().await.unwrap();
    let plays = [
        play('a', NOW_ISH - YEAR, 60_000, "Artist", "trackdone"),
        play('b', NOW_ISH - YEAR + 400_000, 200_000, "Artist", "trackdone"),
        play('c', NOW_ISH - YEAR + 800_000, 90_000, "Other", "trackdone"),
    ];
    database.import_spotify_export(&plays).await.unwrap();
    assert_eq!(database.imported_tracks_missing_details(10).await.unwrap(), vec![song('b'), song('c'), song('a')]);

    let details = |track: char, cover: Option<&str>| TrackSnapshot {
        cover_uri: cover.map(str::to_owned),
        ..own("unused", track, 0, "Artist", "spotify:artist:1").track
    };
    let placeholder = TrackSnapshot { title: song('c'), ..details('c', Some("spotify:image:c")) };
    let filled = database
        .fill_imported_details(&[details('b', Some("spotify:image:b")), placeholder])
        .await
        .unwrap();
    assert_eq!(filled, 1);
    assert_eq!(database.imported_tracks_missing_details(10).await.unwrap(), vec![song('c'), song('a')]);
    assert_eq!(creator_keys(&database, 'b').await, vec!["spotify:artist:1"]);
    // same name, so the song still waiting joins the link
    assert_eq!(creator_keys(&database, 'a').await, vec!["spotify:artist:1"]);
    assert_eq!(creator_keys(&database, 'c').await, vec!["name:other"]);

    let plan: Vec<String> = sqlx::query(
        "EXPLAIN QUERY PLAN SELECT track_uri, MAX(started_at_ms) FROM listening_sessions
         WHERE listened_ms >= 4000 AND source <> 'spotifyExport' GROUP BY track_uri",
    )
    .fetch_all(database.pool())
    .await
    .unwrap()
    .into_iter()
    .map(|row| row.get::<String, _>("detail"))
    .collect();
    assert!(plan.iter().any(|step| step.contains("idx_listening_sessions_own")), "{plan:?}");
}

#[tokio::test]
async fn a_database_file_takes_an_import_and_stays_usable() {
    let dir = tempfile::tempdir().unwrap();
    let database = Database::open(&dir.path().join("luft.db")).await.unwrap();
    let plays: Vec<ExportPlay> = (0..9_000)
        .map(|index| play(char::from(b'a' + (index % 20) as u8), NOW_ISH - YEAR + index * 300_000, 200_000, "Artist", "trackdone"))
        .collect();
    assert_eq!(database.import_spotify_export(&plays).await.unwrap().imported, 9_000);
    database.upsert_listening_session(&own("own-1", 'a', NOW_ISH, "Artist", "spotify:artist:1")).await.unwrap();

    // several connections at once, each handed back to the pool afterwards
    let (status, recent, all) =
        tokio::join!(database.spotify_export_status(), database.recently_played_tracks(), overview(&database));
    assert_eq!(status.unwrap().plays, 9_000);
    assert_eq!(recent.unwrap().len(), 1);
    assert_eq!(all.session_count, 9_001);
    assert_eq!(database.remove_spotify_export().await.unwrap(), 9_000);
    assert_eq!(overview(&database).await.session_count, 1);
    database.pool().close().await;
}

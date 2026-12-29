use luft_listen_together::admin::{Moderation, ServerSettings};

use super::*;

const DAY_MS: i64 = 24 * 60 * 60_000;

fn moderate(profile_id: &str, moderation: Moderation) -> SocialAction {
    SocialAction::Moderate { profile_id: profile_id.into(), moderation }
}

#[tokio::test]
async fn only_luft_sees_users_and_moderates_others() {
    let store = Store::memory().await;
    let luft = user(&store, "Luft").await;
    let tester = user(&store, "Tester").await;
    befriend(&store, &luft, &tester).await;
    let (luft_id, tester_id) = (&luft.snapshot.me.id, &tester.snapshot.me.id);
    assert_eq!(store.admin_overview(luft_id).await.unwrap_err().code, "notAllowed");
    store.grant_owner(&luft.snapshot.me.friend_code).await.unwrap();
    assert_eq!(store.admin_overview(tester_id).await.unwrap_err().code, "notAllowed");

    let mut update = PresenceUpdate { online: true, track: None, is_playing: false, away: false, position_ms: None, room: None, app_version: Some("0.1.12".into()), app_platform: None };
    store.update_presence(tester_id, update.clone()).await.unwrap();
    let overview = store.admin_overview(luft_id).await.unwrap();
    let seen = overview.users.iter().find(|entry| entry.profile.id == *tester_id).unwrap();
    assert!(seen.online && !seen.suspended);
    assert_eq!((seen.friends, seen.app_version.as_deref()), (1, Some("0.1.12")));
    // The phone reports its own version; nonsense and going offline keep the last one.
    store.update_presence(tester_id, PresenceUpdate { app_version: Some("0.2.3".into()), app_platform: Some("android".into()), ..update.clone() }).await.unwrap();
    update.app_version = Some("<script>".into());
    update.online = false;
    store.update_presence(tester_id, update).await.unwrap();
    let overview = store.admin_overview(luft_id).await.unwrap();
    let seen = overview.users.iter().find(|entry| entry.profile.id == *tester_id).unwrap();
    assert_eq!((seen.app_version.as_deref(), seen.phone_version.as_deref()), (Some("0.1.12"), Some("0.2.3")));

    // Others cannot moderate, and nobody moderates Luft.
    assert_eq!(store.action(tester_id, moderate(luft_id, Moderation::Suspend)).await.unwrap_err().code, "notAllowed");
    assert_eq!(store.action(luft_id, moderate(luft_id, Moderation::ClearProfile)).await.unwrap_err().code, "notAllowed");

    store.action(tester_id, SocialAction::SetBio { bio: Some("Hallo".into()) }).await.unwrap();
    store.action(luft_id, moderate(tester_id, Moderation::ClearProfile)).await.unwrap();
    let cleared = store.snapshot(tester_id).await.unwrap().me;
    assert!(cleared.bio.is_none() && cleared.display_name == "Tester");

    // A suspended profile is turned away until unsuspended.
    store.action(luft_id, moderate(tester_id, Moderation::Suspend)).await.unwrap();
    assert_eq!(store.authenticate(&headers(&tester.token)).await.unwrap_err().code, "suspended");
    assert!(store.admin_overview(luft_id).await.unwrap().users.iter().any(|entry| entry.profile.id == *tester_id && entry.suspended));
    store.action(luft_id, moderate(tester_id, Moderation::Unsuspend)).await.unwrap();
    assert_eq!(store.authenticate(&headers(&tester.token)).await.unwrap(), *tester_id);
}

#[tokio::test]
async fn luft_tools_log_switch_announce_and_back_up() {
    let directory = std::env::temp_dir().join(format!("luft-admin-{}", uuid::Uuid::new_v4().simple()));
    let store = Store::open(&directory.join("social.sqlite")).await.unwrap();
    let luft = user(&store, "Luft").await;
    let tester = user(&store, "Tester").await;
    befriend(&store, &luft, &tester).await;
    let (luft_id, tester_id) = (&luft.snapshot.me.id, &tester.snapshot.me.id);
    store.grant_owner(&luft.snapshot.me.friend_code).await.unwrap();

    // Only Luft changes the switches.
    let closed = ServerSettings { signups_open: false, announcement: Some("Update um 20 Uhr".into()), announcement_until_ms: None };
    let set = |settings: ServerSettings| SocialAction::SetServerSettings { settings };
    assert_eq!(store.action(tester_id, set(closed.clone())).await.unwrap_err().code, "notAllowed");
    store.action(luft_id, set(closed)).await.unwrap();
    assert_eq!(store.snapshot(tester_id).await.unwrap().announcement.as_deref(), Some("Update um 20 Uhr"));
    let input = SocialProfileInput { display_name: "Neu".into(), avatar_uri: None };
    assert_eq!(store.register(input.clone()).await.err().unwrap().code, "signupsClosed");
    store.action(luft_id, set(ServerSettings::default())).await.unwrap();
    assert!(store.register(input).await.is_ok());
    assert!(store.snapshot(tester_id).await.unwrap().announcement.is_none());

    store.action(luft_id, moderate(tester_id, Moderation::ResetName)).await.unwrap();
    assert!(store.snapshot(tester_id).await.unwrap().me.display_name.starts_with("Person "));

    let backup = store.backup(luft_id).await.unwrap();
    assert!(backup.starts_with(b"SQLite format 3"));
    assert_eq!(store.backup(luft_id).await.err().unwrap().code, "limitReached");
    assert_eq!(store.backup(tester_id).await.err().unwrap().code, "notAllowed");

    let overview = store.admin_overview(luft_id).await.unwrap();
    let actions: Vec<_> = overview.log.iter().map(|entry| entry.action.as_str()).collect();
    assert_eq!(actions[..5], ["backup", "resetName", "announcement", "signups", "announcement"]);
    // The name before the reset stays in the log.
    assert_eq!(overview.log[1].target.as_deref(), Some("Tester"));
    assert!(overview.server.database_bytes > 0 && overview.server.started_at_ms > 0);
    drop(store);
    let _ = std::fs::remove_dir_all(directory);
}

#[tokio::test]
async fn announcements_can_end_on_their_own() {
    let store = Store::memory().await;
    let luft = user(&store, "Luft").await;
    let luft_id = &luft.snapshot.me.id;
    store.grant_owner(&luft.snapshot.me.friend_code).await.unwrap();
    let set = |text: Option<&str>, until| SocialAction::SetServerSettings {
        settings: ServerSettings { announcement: text.map(Into::into), announcement_until_ms: until, ..Default::default() },
    };
    let until = server_now_ms() + DAY_MS;

    assert_eq!(store.action(luft_id, set(Some("Pause"), Some(1))).await.unwrap_err().code, "invalidAnnouncement");
    store.action(luft_id, set(Some("Pause"), None)).await.unwrap();
    store.action(luft_id, set(Some("Pause"), Some(until))).await.unwrap();
    assert_eq!(store.admin_overview(luft_id).await.unwrap().server.settings.announcement_until_ms, Some(until));

    sqlx::query("UPDATE server_settings SET value = '1' WHERE key = 'announcement_until'").execute(&store.pool).await.unwrap();
    assert!(store.snapshot(luft_id).await.unwrap().announcement.is_none());
    assert_eq!(store.admin_overview(luft_id).await.unwrap().server.settings, ServerSettings::default());

    // a page still showing the old one
    let stale = ServerSettings { signups_open: false, announcement: Some("Pause".into()), announcement_until_ms: Some(1) };
    store.action(luft_id, SocialAction::SetServerSettings { settings: stale }).await.unwrap();
    assert_eq!(store.server_settings().await.unwrap(), ServerSettings { signups_open: false, ..Default::default() });
    assert_eq!(store.action(luft_id, set(Some("Neu"), Some(1))).await.unwrap_err().code, "invalidAnnouncement");

    // same text again, now without an end
    store.action(luft_id, set(Some("Pause"), None)).await.unwrap();
    assert_eq!(store.snapshot(luft_id).await.unwrap().announcement.as_deref(), Some("Pause"));
    store.action(luft_id, set(Some("Pause"), Some(until))).await.unwrap();
    store.action(luft_id, set(None, Some(until))).await.unwrap();
    let left: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM server_settings WHERE key != 'signups_open'").fetch_one(&store.pool).await.unwrap();
    assert_eq!(left, 0);
}

#[tokio::test]
async fn days_count_everyone_together() {
    let store = Store::memory().await;
    let luft = user(&store, "Luft").await;
    let tester = user(&store, "Tester").await;
    let (luft_id, tester_id) = (&luft.snapshot.me.id, &tester.snapshot.me.id);
    let now = server_now_ms();
    let today = now - now % DAY_MS;
    let seen = |id: String, at: i64| sqlx::query("UPDATE profiles SET last_seen = ? WHERE id = ?").bind(at).bind(id).execute(&store.pool);
    let last = async |at: i64| {
        store.note_day(at).await.unwrap();
        store.days(at).await.unwrap().pop().unwrap()
    };

    store.write_listening(luft_id, 500_000, 0, now).await.unwrap();
    let update = PresenceUpdate { online: true, track: None, is_playing: false, away: false, position_ms: None, room: None, app_version: None, app_platform: None };
    store.update_presence(tester_id, update.clone()).await.unwrap();
    seen(tester_id.clone(), today).await.unwrap();
    let first = last(today + 1).await;
    assert_eq!((first.profiles, first.active, first.peak_online, first.listen_ms), (2, 1, 1, 0));
    assert_eq!(first.day, chrono::Utc::now().format("%Y-%m-%d").to_string());

    store.write_listening(tester_id, 60_000, 0, now).await.unwrap();
    store.update_presence(tester_id, PresenceUpdate { online: false, ..update }).await.unwrap();
    seen(tester_id.clone(), today).await.unwrap();
    let later = last(today + 2).await;
    assert_eq!((later.active, later.peak_online, later.listen_ms), (1, 1, 60_000));

    // like a deleted profile
    sqlx::query("UPDATE profiles SET listen_ms = 0 WHERE id = ?").bind(luft_id).execute(&store.pool).await.unwrap();
    assert_eq!(last(today + 3).await.listen_ms, 60_000);
    store.write_listening(tester_id, 5_000, 0, now).await.unwrap();
    assert_eq!(last(today + 4).await.listen_ms, 65_000);

    let tomorrow = today + DAY_MS;
    store.write_listening(tester_id, 7_000, 0, now).await.unwrap();
    seen(luft_id.clone(), tomorrow).await.unwrap();
    let next = last(tomorrow).await;
    assert_eq!((next.active, next.peak_online, next.listen_ms), (1, 0, 7_000));
    let days = store.days(tomorrow).await.unwrap();
    assert_eq!(days.len(), 2);
    assert_eq!((days[0].active, days[0].listen_ms), (1, 65_000));

    assert_eq!(last(today + 60 * DAY_MS).await.active, 0);
    assert_eq!(store.days(today + 60 * DAY_MS).await.unwrap().len(), 2);
    last(today + 402 * DAY_MS).await;
    let kept: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM admin_days").fetch_one(&store.pool).await.unwrap();
    assert_eq!(kept, 2);
}

#[tokio::test]
async fn overview_knows_age_and_devices() {
    let store = Store::memory().await;
    let luft = user(&store, "Luft").await;
    let old = user(&store, "Old").await;
    let (luft_id, old_id) = (&luft.snapshot.me.id, &old.snapshot.me.id);
    store.grant_owner(&luft.snapshot.me.friend_code).await.unwrap();
    sqlx::query("UPDATE profiles SET created_at = NULL WHERE id = ?").bind(old_id).execute(&store.pool).await.unwrap();
    let link = store.new_link_code(old_id).await.unwrap();
    store.redeem_link_code(&link.code, "Handy", Some(&"a".repeat(64))).await.unwrap();

    let overview = store.admin_overview(luft_id).await.unwrap();
    let find = |id: &str| overview.users.iter().find(|entry| entry.profile.id == id).unwrap();
    assert!(find(luft_id).created_at_ms.is_some_and(|at| (server_now_ms() - at).abs() < 60_000));
    assert_eq!((find(luft_id).devices, find(old_id).devices, find(old_id).created_at_ms), (0, 1, None));
    assert_eq!(overview.days.len(), 1);
}

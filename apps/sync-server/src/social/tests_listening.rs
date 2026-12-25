use luft_listen_together::ProfileStyle;

use super::*;

#[tokio::test]
async fn listening_counts_towards_stats_achievements_and_the_record_frame() {
    let store = Store::memory().await;
    let one = user(&store, "One").await;
    let two = user(&store, "Two").await;
    befriend(&store, &one, &two).await;
    let id = &one.snapshot.me.id;
    let day = 24 * 60 * 60_000;
    let now = server_now_ms();
    let record = ProfileStyle { accent: "rose".into(), frame: "record".into(), ..Default::default() };
    assert_eq!(store.action(id, SocialAction::SetStyle { style: Some(record.clone()) }).await.unwrap_err().code, "invalidStyle");
    let named = |effect: &str| ProfileStyle { accent: "rose".into(), name_effect: effect.into(), ..Default::default() };
    assert_eq!(store.action(id, SocialAction::SetStyle { style: Some(named("gold")) }).await.unwrap_err().code, "invalidStyle");
    store.action(id, SocialAction::SetStyle { style: Some(named("shine")) }).await.unwrap();

    store.write_listening(id, 100 * 60 * 60_000, 120, now - day).await.unwrap();
    store.write_listening(id, 60_000, 1, now).await.unwrap();
    let snapshot = store.snapshot(id).await.unwrap();
    let stats = snapshot.stats.unwrap();
    assert_eq!((stats.tracks, stats.streak), (121, 2));
    for reached in ["listen_1", "listen_10", "listen_100", "tracks_100"] {
        assert!(snapshot.me.achievements.iter().any(|known| known == reached), "{reached}");
    }
    let state = |key: &str| snapshot.achievement_progress.iter().find(|state| state.id == key).map(|state| (state.progress, state.goal)).unwrap();
    assert_eq!(state("tracks_1000"), (121, 1000));
    assert_eq!(state("streak_7"), (2, 7));
    assert_eq!(state("chatty"), (0, 50));
    store.action(id, SocialAction::SetStyle { style: Some(named("gold")) }).await.unwrap();
    assert_eq!(store.action(id, SocialAction::SetStyle { style: Some(named("fire")) }).await.unwrap_err().code, "invalidStyle");
    store.action(id, SocialAction::SetStyle { style: Some(record) }).await.unwrap();

    // freunde nur mit freigabe
    let friend = &two.snapshot.me.id;
    assert!(store.snapshot(friend).await.unwrap().friends[0].stats.is_none());
    let sharing = SocialOptions { share_listening: true, ..Default::default() };
    store.action(id, SocialAction::UpdateOptions { options: sharing.clone() }).await.unwrap();
    assert_eq!(store.snapshot(friend).await.unwrap().friends[0].stats.unwrap().tracks, 121);

    // zuletzt gehört: gespeichert, weg ohne freigabe
    let update = PresenceUpdate {
        online: true, track: TrackRef::new("spotify", "spotify:track:one"), is_playing: true,
        room: None, away: false, position_ms: None, app_version: None, app_platform: None,
    };
    store.update_presence(id, update).await.unwrap();
    assert_eq!(crate::social::listening::load_recent(&store.pool).await.unwrap()[id].len(), 1);
    store.action(id, SocialAction::UpdateOptions { options: SocialOptions::default() }).await.unwrap();
    assert!(crate::social::listening::load_recent(&store.pool).await.unwrap().is_empty());
}

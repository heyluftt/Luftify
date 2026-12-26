//! Achievements: small goals around friends, the profile and listening
//! together. The server decides when one is reached; each gives a badge for
//! the badge inventory (`quest:<id>`), the collector also the frame "aurum".
use serde::{Deserialize, Serialize};

/// In display order. New ones only at the end; ids never change.
pub const ACHIEVEMENTS: [&str; 29] = [
    "first_friend", "circle", "styled", "song", "together", "along", "host", "collector",
    "listen_1", "listen_10", "listen_100", "tracks_100", "tracks_1000", "streak_7", "chatty",
    "listen_50", "listen_250", "listen_500", "tracks_500", "tracks_5000", "streak_3", "streak_30", "streak_100",
    "marathon", "circle_10", "duet", "chatty_500", "reactor", "legend",
];
/// Friends for "circle", and other achievements for "collector".
pub const CIRCLE_GOAL: u32 = 5;
pub const COLLECTOR_GOAL: u32 = 5;
pub const CHATTY_GOAL: u32 = 50;
pub const CIRCLE_10_GOAL: u32 = 10;
pub const CHATTY_500_GOAL: u32 = 500;
pub const REACTOR_GOAL: u32 = 25;
pub const LEGEND_GOAL: u32 = 20;
pub const MARATHON_GOAL: u32 = 3;
pub const DUET_GOAL: u32 = 10;
pub const HOUR_MS: i64 = 60 * 60_000;

/// Frames that need an achievement.
pub fn frame_reward(frame: &str) -> Option<&'static str> {
    match frame {
        "aurum" => Some("collector"),
        "record" => Some("listen_100"),
        "glass" => Some("listen_50"),
        "bearing" => Some("tracks_500"),
        "mercury" => Some("duet"),
        "eclipse" => Some("streak_30"),
        "horizon" => Some("streak_100"),
        "kintsugi" => Some("legend"),
        _ => None,
    }
}

pub fn name_effect_reward(effect: &str) -> Option<&'static str> {
    match effect {
        "fire" => Some("streak_7"),
        "ice" => Some("tracks_100"),
        "glitch" => Some("chatty"),
        "gold" => Some("listen_10"),
        "chrome" => Some("listen_250"),
        "neon" => Some("marathon"),
        "holo" => Some("chatty_500"),
        "magma" => Some("tracks_5000"),
        _ => None,
    }
}

pub fn effect_reward(effect: &str) -> Option<&'static str> {
    match effect {
        "rain" => Some("streak_3"),
        "spheres" => Some("circle_10"),
        "smoke" => Some("reactor"),
        "silk" => Some("listen_500"),
        _ => None,
    }
}

pub fn listening_goal(id: &str) -> Option<u32> {
    match id {
        "listen_1" => Some(1),
        "streak_3" => Some(3),
        "streak_7" => Some(7),
        "listen_10" => Some(10),
        "streak_30" => Some(30),
        "listen_50" => Some(50),
        "listen_100" | "tracks_100" | "streak_100" => Some(100),
        "listen_250" => Some(250),
        "listen_500" | "tracks_500" => Some(500),
        "tracks_1000" => Some(1000),
        "tracks_5000" => Some(5000),
        _ => None,
    }
}

/// One achievement as its owner sees it: reached when, and how far along.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AchievementState {
    pub id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub unlocked_at_ms: Option<i64>,
    pub progress: u32,
    pub goal: u32,
}

pub fn known(id: &str) -> bool {
    ACHIEVEMENTS.contains(&id)
}

/// Stored as `id:ms` pairs, comma separated; unknown or broken entries are dropped.
pub fn parse_unlocked(stored: &str) -> Vec<(String, i64)> {
    stored
        .split(',')
        .filter_map(|entry| {
            let (id, at) = entry.split_once(':')?;
            Some((id.to_owned(), at.parse().ok()?)).filter(|(id, _)| known(id))
        })
        .collect()
}

pub fn store_unlocked(unlocked: &[(String, i64)]) -> String {
    unlocked.iter().map(|(id, at)| format!("{id}:{at}")).collect::<Vec<_>>().join(",")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_reward_belongs_to_a_known_achievement() {
        use crate::appearance::{PROFILE_EFFECTS, PROFILE_FRAMES, PROFILE_NAME_EFFECTS};
        let rewards: Vec<_> = PROFILE_FRAMES.iter().filter_map(|key| frame_reward(key))
            .chain(PROFILE_EFFECTS.iter().filter_map(|key| effect_reward(key)))
            .chain(PROFILE_NAME_EFFECTS.iter().filter_map(|key| name_effect_reward(key)))
            .collect();
        assert_eq!(rewards.len(), 20);
        assert!(rewards.iter().all(|id| known(id)));
    }

    #[test]
    fn unlocked_achievements_round_trip_and_ignore_unknown_ones() {
        let stored = store_unlocked(&[("first_friend".into(), 10), ("along".into(), 20)]);
        assert_eq!(stored, "first_friend:10,along:20");
        assert_eq!(parse_unlocked(&format!("{stored},dragon:5,broken")), vec![("first_friend".into(), 10), ("along".into(), 20)]);
        assert!(parse_unlocked("").is_empty());
    }
}

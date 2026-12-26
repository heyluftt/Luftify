//! Achievements, decided here and nowhere else: the snapshot checks the goals
//! it can see (friends, look, profile song, other achievements); listening
//! along and rooms unlock theirs where they happen. Each is stored once with
//! its time in `profiles.achievements`.
use luft_listen_together::{
    achievements::{
        ACHIEVEMENTS, AchievementState, CHATTY_500_GOAL, CHATTY_GOAL, CIRCLE_10_GOAL, CIRCLE_GOAL, COLLECTOR_GOAL, DUET_GOAL, HOUR_MS, LEGEND_GOAL,
        MARATHON_GOAL, REACTOR_GOAL, listening_goal, parse_unlocked, store_unlocked,
    },
    server_now_ms,
};
use sqlx::{Row, sqlite::SqliteRow};

use super::{ApiResult, Store};

pub(super) fn unlocked(row: &SqliteRow) -> Vec<(String, i64)> {
    parse_unlocked(&row.try_get::<String, _>("achievements").unwrap_or_default())
}

impl Store {
    /// Records one reached achievement, once; true when it is new.
    pub(super) async fn unlock(&self, me: &str, id: &str) -> ApiResult<bool> {
        let stored: Option<String> = sqlx::query_scalar("SELECT achievements FROM profiles WHERE id = ?")
            .bind(me).fetch_optional(&self.pool).await?;
        let Some(stored) = stored else { return Ok(false) };
        let mut list = parse_unlocked(&stored);
        if list.iter().any(|(known, _)| known == id) {
            return Ok(false);
        }
        list.push((id.to_owned(), server_now_ms()));
        sqlx::query("UPDATE profiles SET achievements = ? WHERE id = ?")
            .bind(store_unlocked(&list)).bind(me).execute(&self.pool).await?;
        Ok(true)
    }

    /// Unlocks what the snapshot can tell, then the owner's view with progress.
    pub(super) async fn review_achievements(&self, me: &str, own: &SqliteRow, friends: usize) -> ApiResult<(Vec<String>, Vec<AchievementState>)> {
        let friends = friends as u32;
        let stats = super::listening::stats(own);
        let mut list = unlocked(own);
        let has = |id: &str| list.iter().any(|(known, _)| known == id);
        let sent = if has("chatty_500") {
            CHATTY_500_GOAL
        } else {
            sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM (SELECT 1 FROM chat_messages WHERE sender = ? LIMIT ?)")
                .bind(me).bind(CHATTY_500_GOAL).fetch_one(&self.pool).await? as u32
        };
        let reactions = if has("reactor") {
            REACTOR_GOAL
        } else {
            sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM (SELECT 1 FROM chat_reactions WHERE profile_id = ? LIMIT ?)")
                .bind(me).bind(REACTOR_GOAL).fetch_one(&self.pool).await? as u32
        };
        let hours = |column: &str| (own.get::<i64, _>(column) / HOUR_MS) as u32;
        let counted = |id: &str| match id {
            "circle" => Some((friends, CIRCLE_GOAL)),
            "chatty" => Some((sent, CHATTY_GOAL)),
            "circle_10" => Some((friends, CIRCLE_10_GOAL)),
            "chatty_500" => Some((sent, CHATTY_500_GOAL)),
            "reactor" => Some((reactions, REACTOR_GOAL)),
            "marathon" => Some((hours("longest_ms"), MARATHON_GOAL)),
            "duet" => Some((hours("shared_ms"), DUET_GOAL)),
            id if id.starts_with("streak_") => listening_goal(id).map(|goal| (stats.streak, goal)),
            id if id.starts_with("tracks_") => listening_goal(id).map(|goal| (stats.tracks, goal)),
            _ => listening_goal(id).map(|goal| ((stats.listen_ms / HOUR_MS) as u32, goal)),
        };
        let reached = |id: &str| match id {
            "first_friend" => friends >= 1,
            "styled" => own.get::<Option<String>, _>("look").is_some() || own.get::<Option<String>, _>("accent").is_some(),
            "song" => own.get::<Option<String>, _>("favorite").is_some(),
            _ => counted(id).is_some_and(|(progress, goal)| progress >= goal),
        };
        for id in ACHIEVEMENTS {
            if reached(id) && !list.iter().any(|(known, _)| known == id) && self.unlock(me, id).await? {
                list.push((id.to_owned(), server_now_ms()));
            }
        }
        let others = |list: &[(String, i64)], id: &str| list.iter().filter(|(known, _)| known != id).count() as u32;
        for (id, goal) in [("collector", COLLECTOR_GOAL), ("legend", LEGEND_GOAL)] {
            if others(&list, id) >= goal && !list.iter().any(|(known, _)| known == id) && self.unlock(me, id).await? {
                list.push((id.into(), server_now_ms()));
            }
        }
        let progress = ACHIEVEMENTS
            .iter()
            .map(|id| {
                let unlocked_at_ms = list.iter().find(|(known, _)| known == id).map(|(_, at)| *at);
                let (progress, goal) = match *id {
                    "collector" => (others(&list, id).min(COLLECTOR_GOAL), COLLECTOR_GOAL),
                    "legend" => (others(&list, id).min(LEGEND_GOAL), LEGEND_GOAL),
                    id => counted(id).map_or((u32::from(unlocked_at_ms.is_some()), 1), |(progress, goal)| (progress.min(goal), goal)),
                };
                AchievementState { id: (*id).into(), unlocked_at_ms, progress: if unlocked_at_ms.is_some() { goal } else { progress }, goal }
            })
            .collect();
        Ok((list.into_iter().map(|(id, _)| id).collect(), progress))
    }
}

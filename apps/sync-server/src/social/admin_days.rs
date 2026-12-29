//! A few numbers per day for Luft, never per person.
use luft_listen_together::{admin::AdminDay, social::PRESENCE_TTL_MS};
use sqlx::Row;

use super::{ApiResult, Store};

const DAY_MS: i64 = 24 * 60 * 60_000;
const SHOWN_DAYS: i64 = 60;
const KEPT_DAYS: i64 = 400;

impl Store {
    pub(super) async fn note_day(&self, now: i64) -> ApiResult<()> {
        let day = now.div_euclid(DAY_MS);
        let online = self.presence.lock().await.values().filter(|value| now - value.updated_at < PRESENCE_TTL_MS).count();
        let mut conn = self.pool.acquire().await?;
        let row = sqlx::query("SELECT COUNT(*) AS profiles, COALESCE(SUM(last_seen >= ? AND last_seen < ?), 0) AS active, COALESCE(SUM(listen_ms), 0) AS listened FROM profiles")
            .bind(day * DAY_MS).bind((day + 1) * DAY_MS).fetch_one(&mut *conn).await?;
        // a deleted profile lowers the total
        sqlx::query("INSERT INTO admin_days (day, profiles, active, peak_online, listen_from, listen_ms) \
            SELECT ?1, ?2, ?3, ?4, start, ?5 - start FROM (SELECT COALESCE((SELECT MIN(?5, listen_from + listen_ms) FROM admin_days WHERE day = ?1 - 1), ?5) AS start) WHERE true \
            ON CONFLICT(day) DO UPDATE SET profiles = excluded.profiles, active = MAX(active, excluded.active), peak_online = MAX(peak_online, excluded.peak_online), \
            listen_from = MIN(listen_from, ?5 - listen_ms), listen_ms = MAX(listen_ms, ?5 - listen_from)")
            .bind(day).bind(row.get::<i64, _>("profiles")).bind(row.get::<i64, _>("active")).bind(online as i64).bind(row.get::<i64, _>("listened"))
            .execute(&mut *conn).await?;
        sqlx::query("DELETE FROM admin_days WHERE day < ?").bind(day - KEPT_DAYS).execute(&mut *conn).await?;
        Ok(())
    }

    pub(super) async fn days(&self, now: i64) -> ApiResult<Vec<AdminDay>> {
        let today = now.div_euclid(DAY_MS);
        let rows = sqlx::query("SELECT day, profiles, active, peak_online, listen_ms FROM admin_days WHERE day > ? AND day <= ? ORDER BY day")
            .bind(today - SHOWN_DAYS).bind(today).fetch_all(&self.pool).await?;
        Ok(rows.iter().map(|row| AdminDay {
            day: chrono::DateTime::from_timestamp_millis(row.get::<i64, _>("day") * DAY_MS).map(|at| at.format("%Y-%m-%d").to_string()).unwrap_or_default(),
            profiles: row.get::<i64, _>("profiles") as u32,
            active: row.get::<i64, _>("active") as u32,
            peak_online: row.get::<i64, _>("peak_online") as u32,
            listen_ms: row.get("listen_ms"),
        }).collect())
    }
}

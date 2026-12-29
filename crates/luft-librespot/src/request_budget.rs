use std::{
    sync::{LazyLock, Mutex},
    time::Duration,
};

use tokio::time::Instant;

// librespot erlaubt 300 pro 30 s, der Rest bleibt für Songstarts
const BURST: f64 = 60.0;
const PER_SECOND: f64 = 5.0;

struct Budget {
    tokens: f64,
    at: Instant,
}

impl Budget {
    fn take(&mut self, now: Instant) -> Duration {
        let refill = now.saturating_duration_since(self.at).as_secs_f64() * PER_SECOND;
        self.tokens = (self.tokens + refill).min(BURST) - 1.0;
        self.at = now;
        Duration::from_secs_f64((-self.tokens / PER_SECOND).max(0.0))
    }

    fn give_back(&mut self) {
        self.tokens = (self.tokens + 1.0).min(BURST);
    }
}

static BUDGET: LazyLock<Mutex<Budget>> =
    LazyLock::new(|| Mutex::new(Budget { tokens: BURST, at: Instant::now() }));

// for everything a song start doesnt need
pub(crate) async fn background_turn() {
    let wait = match BUDGET.lock() {
        Ok(mut budget) => budget.take(Instant::now()),
        Err(_) => return,
    };
    if wait.is_zero() {
        return;
    }
    let turn = Turn(true);
    tokio::time::sleep(wait).await;
    turn.used();
}

struct Turn(bool);

impl Turn {
    fn used(mut self) {
        self.0 = false;
    }
}

impl Drop for Turn {
    fn drop(&mut self) {
        if self.0 && let Ok(mut budget) = BUDGET.lock() {
            budget.give_back();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_burst_is_free_and_then_requests_queue_up() {
        let start = Instant::now();
        let mut budget = Budget { tokens: BURST, at: start };
        for _ in 0..BURST as usize {
            assert!(budget.take(start).is_zero());
        }
        assert_eq!(budget.take(start), Duration::from_millis(200));
        assert_eq!(budget.take(start), Duration::from_millis(400));
        assert!(budget.take(start + Duration::from_secs(1)).is_zero());
    }

    #[test]
    fn a_long_pause_never_saves_up_more_than_one_burst() {
        let start = Instant::now();
        let mut budget = Budget { tokens: 0.0, at: start };
        budget.take(start + Duration::from_secs(3600));
        assert_eq!(budget.tokens, BURST - 1.0);
    }
}

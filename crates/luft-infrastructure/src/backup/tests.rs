use super::*;
use crate::{Database, Settings};

async fn named(handle: &DatabaseHandle, theme: &str) {
    handle.get().await.unwrap().save_settings(&Settings { theme: theme.into(), ..Settings::default() }).await.unwrap();
}

async fn theme(path: &Path) -> String {
    let database = Database::open(path).await.unwrap();
    let theme = database.settings().await.unwrap().theme;
    database.pool().close().await;
    theme
}

fn names(dir: &Path) -> Vec<String> {
    let mut names: Vec<String> = std::fs::read_dir(dir)
        .map(|entries| entries.flatten().map(|entry| entry.file_name().to_string_lossy().into_owned()).collect())
        .unwrap_or_default();
    names.sort();
    names
}

#[tokio::test]
async fn one_copy_a_day_three_stay_and_clearing_takes_them_all() {
    let root = tempfile::tempdir().unwrap();
    let handle = DatabaseHandle::new(root.path().join("luft-player.db"));
    handle.initialize().await.unwrap();
    let dir = backup_dir(&root.path().join("luft-player.db"));
    assert!(!dir.exists(), "a new database has nothing to copy");
    assert_eq!(handle.last_backup_ms().await, None);
    std::fs::create_dir_all(&dir).unwrap();
    for day in 1..=4 {
        std::fs::write(dir.join(format!("luftify-2026-01-0{day}.db")), b"old").unwrap();
    }
    std::fs::write(dir.join("luftify-2026-01-05.db.partial"), b"half").unwrap();
    std::fs::write(dir.join("mine.txt"), b"keep").unwrap();

    let written = handle.daily_backup().await.unwrap().unwrap();
    assert!(handle.daily_backup().await.unwrap().is_none());
    let today = written.file_name().unwrap().to_string_lossy().into_owned();
    assert_eq!(names(&dir), ["luftify-2026-01-03.db", "luftify-2026-01-04.db", today.as_str(), "mine.txt"]);
    assert!(handle.last_backup_ms().await.is_some());

    handle.delete_backups().await.unwrap();
    assert_eq!(names(&dir), ["mine.txt"]);
}

#[tokio::test]
async fn copies_before_a_pending_migration_only() {
    let root = tempfile::tempdir().unwrap();
    let path = root.path().join("luft-player.db");
    let database = Database::open(&path).await.unwrap();
    database.pool().close().await;
    Database::open(&path).await.unwrap().pool().close().await;
    assert!(!backup_dir(&path).exists());

    // as if it was new, harmless to run twice
    let pool = connect(&path).await.unwrap();
    sqlx::query("DELETE FROM _sqlx_migrations WHERE version = 7").execute(&pool).await.unwrap();
    pool.close().await;
    let database = Database::open(&path).await.unwrap();
    database.pool().close().await;
    assert_eq!(names(&backup_dir(&path)), [format!("before-update-{}.db", today())]);
}

#[tokio::test]
async fn restore_swaps_at_the_next_start_and_keeps_the_old_one() {
    let root = tempfile::tempdir().unwrap();
    let path = root.path().join("luft-player.db");
    let saved = root.path().join("o'copy.db");
    let handle = DatabaseHandle::new(path.clone());
    named(&handle, "before").await;
    std::fs::write(&saved, b"replaced").unwrap();
    handle.save_copy(&saved).await.unwrap();
    named(&handle, "after").await;

    handle.prepare_restore(&saved).await.unwrap();
    handle.close().await;
    std::fs::write(root.path().join("luft-player.db-journal"), b"stale").unwrap();
    assert!(finish_restore(&path).unwrap());
    assert!(!finish_restore(&path).unwrap());
    assert!(!root.path().join("luft-player.db-journal").exists());
    assert_eq!(theme(&path).await, "before");

    let kept = ours(&backup_dir(&path), &[BEFORE_RESTORE]).await;
    let old = kept.iter().find(|path| path.to_string_lossy().ends_with(SUFFIX)).unwrap();
    std::fs::remove_file(with_suffix(old, "-journal")).unwrap();
    assert_eq!(theme(old).await, "after");
}

#[tokio::test]
async fn foreign_or_broken_files_are_not_restored() {
    let root = tempfile::tempdir().unwrap();
    let path = root.path().join("luft-player.db");
    let handle = DatabaseHandle::new(path.clone());
    named(&handle, "mine").await;

    let text = root.path().join("notes.db");
    std::fs::write(&text, b"not a database at all").unwrap();
    assert!(matches!(handle.prepare_restore(&text).await, Err(BackupError::NotABackup)));

    let other = root.path().join("other.db");
    let pool = connect(&other).await.unwrap();
    sqlx::query("CREATE TABLE settings (key TEXT)").execute(&pool).await.unwrap();
    pool.close().await;
    assert!(matches!(handle.prepare_restore(&other).await, Err(BackupError::NotABackup)));

    handle.close().await;
    assert!(!finish_restore(&path).unwrap());
    assert_eq!(theme(&path).await, "mine");
}

//! Copies of the local database: daily, before a migration, before a restore.
use std::{
    io,
    path::{Path, PathBuf},
    time::UNIX_EPOCH,
};

use chrono::{Local, NaiveDate};
use sqlx::{SqlitePool, sqlite::{SqliteConnectOptions, SqlitePoolOptions}};
use thiserror::Error;
use tokio::sync::Mutex;

use crate::database::{DatabaseError, DatabaseHandle, connect, migrate, migrator};

mod space;

const KEPT: usize = 3;
const DAILY: &str = "luftify-";
const BEFORE_UPDATE: &str = "before-update-";
const BEFORE_RESTORE: &str = "before-restore-";
const SUFFIX: &str = ".db";
const PARTIAL: &str = ".partial";
/// left free after a copy
const SPARE_BYTES: u64 = 512 * 1024 * 1024;
const COMPANIONS: [&str; 3] = ["-journal", "-wal", "-shm"];

static WRITING: Mutex<()> = Mutex::const_new(());

#[derive(Debug, Error)]
pub enum BackupError {
    #[error("not enough free space")]
    NoSpace,
    #[error("not a Luftify backup")]
    NotABackup,
    #[error(transparent)]
    Database(#[from] DatabaseError),
    #[error("backup file failed: {0}")]
    Io(#[from] io::Error),
}

impl From<sqlx::Error> for BackupError {
    fn from(error: sqlx::Error) -> Self {
        Self::Database(error.into())
    }
}

impl DatabaseHandle {
    pub async fn daily_backup(&self) -> Result<Option<PathBuf>, BackupError> {
        // open first, a migration takes the lock too
        let pool = self.get().await?.pool();
        let _writing = WRITING.lock().await;
        let dir = backup_dir(self.path());
        let target = dir.join(format!("{DAILY}{}{SUFFIX}", today()));
        if tokio::fs::try_exists(&target).await? {
            return Ok(None);
        }
        tokio::fs::create_dir_all(&dir).await?;
        copy_into(pool, self.path(), &target).await?;
        prune(&dir, DAILY, KEPT).await;
        Ok(Some(target))
    }

    pub async fn last_backup_ms(&self) -> Option<i64> {
        let copies = dated(&backup_dir(self.path()), DAILY).await;
        let written = tokio::fs::metadata(copies.last()?).await.ok()?.modified().ok()?;
        i64::try_from(written.duration_since(UNIX_EPOCH).ok()?.as_millis()).ok()
    }

    pub async fn save_copy(&self, target: &Path) -> Result<(), BackupError> {
        let pool = self.get().await?.pool();
        let _writing = WRITING.lock().await;
        copy_into(pool, self.path(), target).await
    }

    pub async fn delete_backups(&self) -> Result<(), BackupError> {
        let _writing = WRITING.lock().await;
        for path in ours(&backup_dir(self.path()), &[DAILY, BEFORE_UPDATE, BEFORE_RESTORE]).await {
            tokio::fs::remove_file(path).await?;
        }
        Ok(())
    }

    /// swapped in at the next start
    pub async fn prepare_restore(&self, source: &Path) -> Result<(), BackupError> {
        let _writing = WRITING.lock().await;
        let staged = staged_path(self.path());
        let partial = with_suffix(&staged, PARTIAL);
        remove_database(&partial).await;
        let current = file_size(self.path()).await;
        if !space::fits(self.path(), file_size(source).await.saturating_add(current).saturating_add(SPARE_BYTES)) {
            return Err(BackupError::NoSpace);
        }
        let result = stage(source, &partial).await;
        if result.is_err() {
            remove_database(&partial).await;
            return result;
        }
        tokio::fs::rename(&partial, &staged).await?;
        Ok(())
    }
}

/// only while the database is closed
pub fn finish_restore(database: &Path) -> io::Result<bool> {
    let staged = staged_path(database);
    if !staged.is_file() {
        return Ok(false);
    }
    let result = swap_in(&staged, database);
    if result.is_err() {
        // otherwise it would come back at some later start
        let _ = std::fs::remove_file(&staged);
    }
    result.map(|()| true)
}

fn swap_in(staged: &Path, database: &Path) -> io::Result<()> {
    if !database.is_file() {
        return std::fs::rename(staged, database);
    }
    let dir = backup_dir(database);
    std::fs::create_dir_all(&dir)?;
    let earlier: Vec<PathBuf> = std::fs::read_dir(&dir)?
        .flatten()
        .filter(|entry| entry.file_name().to_string_lossy().starts_with(BEFORE_RESTORE))
        .map(|entry| entry.path())
        .collect();
    let old = dir.join(format!("{BEFORE_RESTORE}{}{SUFFIX}", Local::now().format("%Y-%m-%d-%H%M%S")));
    std::fs::copy(database, &old)?;
    // a leftover journal would be played into the restored file
    let leftovers: Vec<&str> = COMPANIONS.into_iter().filter(|name| with_suffix(database, name).is_file()).collect();
    for name in &leftovers {
        std::fs::copy(with_suffix(database, name), with_suffix(&old, name))?;
    }
    let swapped = leftovers
        .iter()
        .try_for_each(|name| std::fs::remove_file(with_suffix(database, name)))
        .and_then(|()| std::fs::rename(staged, database));
    if swapped.is_err() {
        for name in &leftovers {
            let _ = std::fs::copy(with_suffix(&old, name), with_suffix(database, name));
        }
        return swapped;
    }
    for path in earlier.iter().filter(|path| **path != old) {
        let _ = std::fs::remove_file(path);
    }
    Ok(())
}

/// without a copy it still migrates, better than no app
pub(crate) async fn before_migration(pool: &SqlitePool, database: &Path) {
    match copy_before_migration(pool, database).await {
        Ok(Some(path)) => tracing::info!(path = %path.display(), "database copied before migration"),
        Ok(None) => {}
        Err(error) => tracing::warn!(error = %error, "no database copy before migration"),
    }
}

async fn copy_before_migration(pool: &SqlitePool, database: &Path) -> Result<Option<PathBuf>, BackupError> {
    if !migration_pending(pool).await? {
        return Ok(None);
    }
    let _writing = WRITING.lock().await;
    let dir = backup_dir(database);
    let target = dir.join(format!("{BEFORE_UPDATE}{}{SUFFIX}", today()));
    if tokio::fs::try_exists(&target).await? {
        return Ok(None);
    }
    tokio::fs::create_dir_all(&dir).await?;
    copy_into(pool, database, &target).await?;
    prune(&dir, BEFORE_UPDATE, 1).await;
    Ok(Some(target))
}

async fn migration_pending(pool: &SqlitePool) -> Result<bool, sqlx::Error> {
    if !has_table(pool, "_sqlx_migrations").await? {
        return Ok(false);
    }
    let applied: Vec<(i64,)> = sqlx::query_as("SELECT version FROM _sqlx_migrations").fetch_all(pool).await?;
    Ok(!applied.is_empty() && migrator().iter().any(|migration| !applied.contains(&(migration.version,))))
}

async fn has_table(pool: &SqlitePool, name: &str) -> Result<bool, sqlx::Error> {
    sqlx::query_as::<_, (i64,)>("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?")
        .bind(name)
        .fetch_optional(pool)
        .await
        .map(|row| row.is_some())
}

async fn copy_into(pool: &SqlitePool, database: &Path, target: &Path) -> Result<(), BackupError> {
    if !space::fits(target, file_size(database).await.saturating_add(SPARE_BYTES)) {
        return Err(BackupError::NoSpace);
    }
    // half a copy must never look complete
    let partial = with_suffix(target, PARTIAL);
    let _ = tokio::fs::remove_file(&partial).await;
    let result = async {
        vacuum_into(pool, &partial).await?;
        tokio::fs::OpenOptions::new().write(true).open(&partial).await?.sync_all().await?;
        tokio::fs::rename(&partial, target).await?;
        Ok(())
    }
    .await;
    if result.is_err() {
        let _ = tokio::fs::remove_file(&partial).await;
    }
    result
}

async fn vacuum_into(pool: &SqlitePool, target: &Path) -> Result<(), sqlx::Error> {
    let quoted = target.to_string_lossy().replace('\'', "''");
    sqlx::query(&format!("VACUUM INTO '{quoted}'")).execute(pool).await.map(|_| ())
}

async fn stage(source: &Path, partial: &Path) -> Result<(), BackupError> {
    let options = SqliteConnectOptions::new().filename(source).read_only(true);
    let backup = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(options)
        .await
        .map_err(|_| BackupError::NotABackup)?;
    let copied = copy_checked(&backup, partial).await;
    backup.close().await;
    copied?;
    // this build must be able to open it, otherwise the next start has no data at all
    let pool = connect(partial).await?;
    let migrated = migrate(&pool).await;
    pool.close().await;
    migrated.map_err(|_| BackupError::NotABackup)
}

async fn copy_checked(backup: &SqlitePool, partial: &Path) -> Result<(), BackupError> {
    for table in ["_sqlx_migrations", "settings", "listening_sessions"] {
        if !has_table(backup, table).await.map_err(|_| BackupError::NotABackup)? {
            return Err(BackupError::NotABackup);
        }
    }
    let health: Vec<(String,)> = sqlx::query_as("PRAGMA quick_check")
        .fetch_all(backup)
        .await
        .map_err(|_| BackupError::NotABackup)?;
    if health != [("ok".to_owned(),)] {
        return Err(BackupError::NotABackup);
    }
    Ok(vacuum_into(backup, partial).await?)
}

pub fn backup_dir(database: &Path) -> PathBuf {
    database.with_file_name("Backups")
}

fn staged_path(database: &Path) -> PathBuf {
    database.with_extension("restore")
}

fn with_suffix(path: &Path, suffix: &str) -> PathBuf {
    let mut name = path.as_os_str().to_owned();
    name.push(suffix);
    name.into()
}

fn today() -> String {
    Local::now().format("%Y-%m-%d").to_string()
}

async fn file_size(path: &Path) -> u64 {
    tokio::fs::metadata(path).await.map(|data| data.len()).unwrap_or_default()
}

async fn remove_database(path: &Path) {
    let _ = tokio::fs::remove_file(path).await;
    for companion in COMPANIONS {
        let _ = tokio::fs::remove_file(with_suffix(path, companion)).await;
    }
}

async fn ours(dir: &Path, prefixes: &[&str]) -> Vec<PathBuf> {
    let Ok(mut entries) = tokio::fs::read_dir(dir).await else {
        return Vec::new();
    };
    let mut paths = Vec::new();
    while let Ok(Some(entry)) = entries.next_entry().await {
        if prefixes.iter().any(|prefix| entry.file_name().to_string_lossy().starts_with(prefix)) {
            paths.push(entry.path());
        }
    }
    paths
}

/// Oldest first.
async fn dated(dir: &Path, prefix: &str) -> Vec<PathBuf> {
    let mut copies = ours(dir, &[prefix]).await;
    copies.retain(|path| {
        path.file_name()
            .and_then(|name| name.to_str())
            .and_then(|name| name.strip_prefix(prefix)?.strip_suffix(SUFFIX))
            .is_some_and(|date| NaiveDate::parse_from_str(date, "%Y-%m-%d").is_ok())
    });
    copies.sort();
    copies
}

async fn prune(dir: &Path, prefix: &str, keep: usize) {
    let copies = dated(dir, prefix).await;
    let unfinished = ours(dir, &[prefix]).await.into_iter().filter(|path| path.to_string_lossy().ends_with(PARTIAL));
    for path in copies.iter().take(copies.len().saturating_sub(keep)).cloned().chain(unfinished) {
        let _ = tokio::fs::remove_file(path).await;
    }
}

#[cfg(test)]
mod tests;

use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::Mutex,
};

use tauri::{AppHandle, Manager};

static FOLDERS_LOCK: Mutex<()> = Mutex::new(());

fn settings_path() -> Result<PathBuf, String> {
    let base = luft_infrastructure::AppPaths::discover_base().map_err(|error| error.to_string())?;
    Ok(base.data.join("local-music-folders.json"))
}

fn read_folders(path: &Path, default: Option<PathBuf>) -> Result<Vec<PathBuf>, String> {
    match fs::read(path) {
        Ok(bytes) => serde_json::from_slice(&bytes)
            .or_else(|error| previous_folders(path).ok_or(error))
            .map_err(|error| error.to_string()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(default.into_iter().collect()),
        Err(error) => Err(error.to_string()),
    }
}

fn previous_folders(path: &Path) -> Option<Vec<PathBuf>> {
    serde_json::from_slice(&fs::read(path.with_extension("bak")).ok()?).ok()
}

fn write_synced(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let mut file = fs::File::create(path)?;
    file.write_all(bytes)?;
    file.sync_all()
}

fn save_folders(path: &Path, folders: &[PathBuf]) -> Result<(), String> {
    let parent = path.parent().ok_or("Missing settings directory")?;
    fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    let temporary = parent.join(format!("local-music-{}.tmp", uuid::Uuid::new_v4()));
    let bytes = serde_json::to_vec(folders).map_err(|error| error.to_string())?;
    let result = write_synced(&temporary, &bytes).and_then(|()| {
        // copied, so a crash never leaves it without a list
        let readable = fs::read(path).is_ok_and(|bytes| serde_json::from_slice::<Vec<PathBuf>>(&bytes).is_ok());
        if readable {
            fs::copy(path, path.with_extension("bak"))?;
        }
        fs::rename(&temporary, path)
    });
    if result.is_err() {
        let _ = fs::remove_file(temporary);
    }
    result.map_err(|error| error.to_string())
}

pub(super) fn configured_folders(app: &AppHandle) -> Result<Vec<PathBuf>, String> {
    let _guard = FOLDERS_LOCK.lock().map_err(|error| error.to_string())?;
    read_folders(&settings_path()?, app.path().audio_dir().ok())
}

fn add_folders(folders: &mut Vec<PathBuf>, chosen: Vec<PathBuf>) -> bool {
    let mut changed = false;
    for path in chosen {
        let Ok(canonical) = path.canonicalize() else {
            continue;
        };
        if !canonical.is_dir() {
            continue;
        }
        let already_covered = folders.iter().any(|folder| {
            folder.canonicalize().is_ok_and(|existing| canonical.starts_with(existing))
        });
        if !already_covered {
            folders.push(path);
            changed = true;
        }
    }
    changed
}

pub(super) fn add_chosen_folders(app: &AppHandle, chosen: Vec<PathBuf>) -> Result<bool, String> {
    let _guard = FOLDERS_LOCK.lock().map_err(|error| error.to_string())?;
    let path = settings_path()?;
    let mut folders = read_folders(&path, app.path().audio_dir().ok())?;
    let changed = add_folders(&mut folders, chosen);
    if changed {
        save_folders(&path, &folders)?;
    }
    Ok(changed)
}

pub(super) fn remove_folder(app: &AppHandle, folder: &str) -> Result<bool, String> {
    let _guard = FOLDERS_LOCK.lock().map_err(|error| error.to_string())?;
    let path = settings_path()?;
    let mut folders = read_folders(&path, app.path().audio_dir().ok())?;
    let before = folders.len();
    folders.retain(|entry| entry.to_string_lossy() != folder);
    if folders.len() == before {
        return Ok(false);
    }
    save_folders(&path, &folders)?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn windows_music_folder_is_the_default_and_choices_are_persisted() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("folders.json");
        let default = dir.path().join("Music");
        let other = dir.path().join("Other");
        fs::create_dir_all(&default).unwrap();
        fs::create_dir_all(&other).unwrap();
        let mut folders = read_folders(&path, Some(default.clone())).unwrap();
        assert_eq!(folders, vec![default.clone()]);
        assert!(add_folders(&mut folders, vec![other.clone()]));
        assert!(!add_folders(&mut folders, vec![other.clone(), default.clone()]));
        save_folders(&path, &folders).unwrap();
        assert_eq!(read_folders(&path, None).unwrap(), vec![default, other]);
        save_folders(&path, &[]).unwrap();
        assert!(read_folders(&path, None).unwrap().is_empty());
        fs::write(&path, [0; 20]).unwrap();
        assert_eq!(read_folders(&path, None).unwrap().len(), 2);
    }
}

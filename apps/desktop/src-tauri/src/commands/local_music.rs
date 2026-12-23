mod folders;

use serde::Serialize;
use std::{
    collections::HashSet,
    fs,
    path::{Component, Path, PathBuf},
};
use tauri::{AppHandle, WebviewWindow};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalMusicLibrary {
    folders: Vec<LocalMusicFolder>,
    tracks: Vec<LocalTrack>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LocalMusicFolder {
    path: String,
    readable: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LocalTrack {
    root: String,
    relative_path: String,
    name: String,
    folder: String,
    format: String,
}

fn audio_format(path: &Path) -> Option<String> {
    let extension = path.extension()?.to_str()?.to_ascii_lowercase();
    match extension.as_str() {
        "mp3" | "m4a" | "aac" | "wav" | "flac" | "ogg" | "opus" => Some(extension),
        _ => None,
    }
}

fn scan_music(root: &Path, seen: &mut HashSet<PathBuf>) -> std::io::Result<Vec<LocalTrack>> {
    let canonical_root = root.canonicalize()?;
    let mut tracks = Vec::new();
    let mut directories = vec![fs::read_dir(root)?];

    while let Some(entries) = directories.pop() {
        for entry in entries.flatten() {
            let Ok(file_type) = entry.file_type() else {
                continue;
            };
            let path = entry.path();
            #[cfg(windows)]
            {
                use std::os::windows::fs::MetadataExt;
                const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x400;
                if !entry.metadata().is_ok_and(|metadata| {
                    metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT == 0
                }) {
                    continue;
                }
            }

            if file_type.is_dir() {
                if let Ok(children) = fs::read_dir(path) {
                    directories.push(children);
                }
            } else if file_type.is_file() {
                let Some(format) = audio_format(&path) else {
                    continue;
                };
                let relative = path.strip_prefix(root).expect("path from music directory");
                if !seen.insert(canonical_root.join(relative)) {
                    continue;
                }
                let Some(relative_path) = relative.to_str() else {
                    continue;
                };
                tracks.push(LocalTrack {
                    root: root.to_string_lossy().into_owned(),
                    relative_path: relative_path.to_owned(),
                    name: relative
                        .file_stem()
                        .unwrap_or_default()
                        .to_string_lossy()
                        .into_owned(),
                    folder: relative
                        .parent()
                        .unwrap_or(Path::new(""))
                        .to_string_lossy()
                        .into_owned(),
                    format,
                });
            }
        }
    }

    Ok(tracks)
}

fn scan_library(roots: Vec<PathBuf>) -> LocalMusicLibrary {
    let mut library = LocalMusicLibrary { folders: Vec::new(), tracks: Vec::new() };
    let mut seen = HashSet::new();
    for root in roots {
        let result = scan_music(&root, &mut seen);
        library.folders.push(LocalMusicFolder {
            path: root.to_string_lossy().into_owned(),
            readable: result.is_ok(),
        });
        if let Ok(tracks) = result {
            library.tracks.extend(tracks);
        }
    }
    library
}

fn resolve_track(root: &Path, relative_path: &Path) -> Option<PathBuf> {
    if !relative_path
        .components()
        .all(|part| matches!(part, Component::Normal(_)))
        || audio_format(relative_path).is_none()
    {
        return None;
    }
    let root = root.canonicalize().ok()?;
    let path = root.join(relative_path).canonicalize().ok()?;
    (path.starts_with(&root) && path.is_file() && audio_format(&path).is_some()).then_some(path)
}

#[tauri::command]
pub async fn list_local_music(app: AppHandle) -> Result<LocalMusicLibrary, String> {
    tauri::async_runtime::spawn_blocking(move || {
        Ok(scan_library(folders::configured_folders(&app)?))
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn add_local_music_folders(app: AppHandle, window: WebviewWindow) -> Result<bool, String> {
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(move || {
            let folders = folders::configured_folders(&app)?;
            let mut dialog = rfd::FileDialog::new().set_parent(&window);
            if let Some(directory) = folders.iter().find(|folder| folder.is_dir()) {
                dialog = dialog.set_directory(directory);
            }
            match dialog.pick_folders() {
                Some(chosen) => folders::add_chosen_folders(&app, chosen),
                None => Ok(false),
            }
        })
        .await
        .map_err(|error| error.to_string())?
    }
    #[cfg(not(windows))]
    {
        let _ = (app, window);
        Err("Folder selection is unavailable on this platform".into())
    }
}

#[tauri::command]
pub async fn remove_local_music_folder(app: AppHandle, folder: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || folders::remove_folder(&app, &folder))
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn open_local_track(
    app: AppHandle,
    state: tauri::State<'_, crate::state::AppState>,
    root: String,
    relative_path: String,
    id: String,
) -> Result<(), String> {
    let path = tauri::async_runtime::spawn_blocking(move || {
        let folders = folders::configured_folders(&app)?;
        let selected = folders.iter().find(|folder| folder.to_string_lossy() == root);
        selected
            .and_then(|folder| resolve_track(folder, Path::new(&relative_path)))
            .ok_or_else(|| "Local track is unavailable".to_owned())
    })
    .await
    .map_err(|error| error.to_string())??;
    let device = state.librespot.local_audio_device().await;
    state.librespot.local_audio().open(id, path, device)
}

#[tauri::command]
pub fn local_track_state(
    state: tauri::State<'_, crate::state::AppState>,
) -> Option<luft_librespot::LocalSnapshot> {
    state.librespot.local_audio().snapshot()
}

#[derive(serde::Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum TrackAction {
    Pause,
    Resume,
    Seek { milliseconds: u64 },
    Stop,
}

#[tauri::command]
pub fn local_track_transport(
    state: tauri::State<'_, crate::state::AppState>,
    id: String,
    action: TrackAction,
) {
    use luft_librespot::LocalAction;
    let action = match action {
        TrackAction::Pause => LocalAction::Pause,
        TrackAction::Resume => LocalAction::Resume,
        TrackAction::Seek { milliseconds } => LocalAction::Seek(milliseconds),
        TrackAction::Stop => LocalAction::Stop,
    };
    state.librespot.local_audio().transport(id, action);
}

#[tauri::command]
pub fn set_local_track_gain(state: tauri::State<'_, crate::state::AppState>, gain: f32) {
    state.librespot.local_audio().set_gain(gain);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn multiple_folders_keep_distinct_tracks_and_skip_overlaps() {
        let dir = tempfile::tempdir().unwrap();
        let first = dir.path().join("One");
        let second = dir.path().join("Two");
        let nested = first.join("Album");
        fs::create_dir_all(&nested).unwrap();
        fs::create_dir_all(&second).unwrap();
        fs::write(nested.join("song.mp3"), []).unwrap();
        fs::write(second.join("song.mp3"), []).unwrap();
        let library = scan_library(vec![first.clone(), nested, second.clone(), dir.path().join("Missing")]);
        assert_eq!(library.tracks.len(), 2);
        assert!(library.tracks.iter().any(|track| track.root == first.to_string_lossy()));
        assert!(library.tracks.iter().any(|track| track.root == second.to_string_lossy()));
        assert!(!library.folders[3].readable);
        assert!(resolve_track(&first, Path::new("../Two/song.mp3")).is_none());
    }
}

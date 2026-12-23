use crate::{
    deserialize_with::*,
    protocol::{
        context::Context,
        context_player_options::ContextPlayerOptionOverrides,
        player::{PlayOrigin, ProvidedTrack},
        transfer_state::TransferState,
    },
};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fmt::{Display, Formatter};

#[derive(Clone, Debug, Deserialize)]
pub struct Request {
    pub message_id: u32,
    // todo: did only send target_alias_id: null so far, maybe we just ignore it, will see
    // pub target_alias_id: Option<()>,
    pub sent_by_device_id: String,
    pub command: Command,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(tag = "endpoint", rename_all = "snake_case")]
pub enum Command {
    Transfer(TransferCommand),
    #[serde(deserialize_with = "boxed")]
    Play(Box<PlayCommand>),
    Pause(PauseCommand),
    SeekTo(SeekToCommand),
    SetShufflingContext(SetValueCommand),
    SetRepeatingTrack(SetValueCommand),
    SetRepeatingContext(SetValueCommand),
    AddToQueue(AddToQueueCommand),
    SetQueue(SetQueueCommand),
    SetOptions(SetOptionsCommand),
    UpdateContext(UpdateContextCommand),
    SkipNext(SkipNextCommand),
    // commands that don't send any context (at least not usually...)
    SkipPrev(GenericCommand),
    Resume(GenericCommand),
    // catch unknown commands, so that we can implement them later
    #[serde(untagged)]
    Unknown(Value),
}

impl Display for Command {
    fn fmt(&self, f: &mut Formatter<'_>) -> std::fmt::Result {
        use Command::*;

        write!(
            f,
            "endpoint: {}{}",
            matches!(self, Unknown(_))
                .then_some("unknown ")
                .unwrap_or_default(),
            match self {
                Transfer(_) => "transfer",
                Play(_) => "play",
                Pause(_) => "pause",
                SeekTo(_) => "seek_to",
                SetShufflingContext(_) => "set_shuffling_context",
                SetRepeatingContext(_) => "set_repeating_context",
                SetRepeatingTrack(_) => "set_repeating_track",
                AddToQueue(_) => "add_to_queue",
                SetQueue(_) => "set_queue",
                SetOptions(_) => "set_options",
                UpdateContext(_) => "update_context",
                SkipNext(_) => "skip_next",
                SkipPrev(_) => "skip_prev",
                Resume(_) => "resume",
                Unknown(json) => {
                    json.as_object()
                        .and_then(|obj| obj.get("endpoint").map(|v| v.as_str()))
                        .flatten()
                        .unwrap_or("???")
                }
            }
        )
    }
}

#[derive(Clone, Debug, Deserialize)]
pub struct TransferCommand {
    #[serde(default, deserialize_with = "base64_proto")]
    pub data: Option<TransferState>,
    pub options: TransferOptions,
    pub from_device_identifier: String,
    pub logging_params: LoggingParams,
}

#[derive(Clone, Debug, Deserialize)]
pub struct PlayCommand {
    #[serde(deserialize_with = "play_context")]
    pub context: Context,
    #[serde(deserialize_with = "json_proto")]
    pub play_origin: PlayOrigin,
    pub options: PlayOptions,
    pub logging_params: LoggingParams,
}

fn play_context<'de, D: serde::Deserializer<'de>>(de: D) -> Result<Context, D::Error> {
    let mut context: Context = json_proto(de)?;
    let uri = context.uri.as_deref().unwrap_or_default();
    let inline_context = matches!(uri, "" | "-" | "spotify:webapi" | "spotify:web-api")
        || uri.starts_with("spotify:webapi:");

    // Luftify: inline tracks for Web API playback
    if inline_context
        && context
            .pages
            .iter()
            .flat_map(|page| &page.tracks)
            .any(|track| track.uri.as_deref().is_some_and(|uri| !uri.is_empty()))
    {
        if context.uri.take().is_some() {
            log::info!("Spotify Connect play uses an inline track list");
        }
    }

    Ok(context)
}

#[derive(Clone, Debug, Deserialize)]
pub struct PauseCommand {
    // does send options with it, but seems to be empty, investigate which options are send here
    pub logging_params: LoggingParams,
}

#[derive(Clone, Debug, Deserialize)]
pub struct SeekToCommand {
    pub value: u32,
    pub position: u32,
    pub logging_params: LoggingParams,
}

#[derive(Clone, Debug, Deserialize)]
pub struct SkipNextCommand {
    #[serde(default, deserialize_with = "option_json_proto")]
    pub track: Option<ProvidedTrack>,
    pub logging_params: LoggingParams,
}

#[derive(Clone, Debug, Deserialize)]
pub struct SetValueCommand {
    pub value: bool,
    pub logging_params: LoggingParams,
}

#[derive(Clone, Debug, Deserialize)]
pub struct AddToQueueCommand {
    #[serde(deserialize_with = "json_proto")]
    pub track: ProvidedTrack,
    pub logging_params: LoggingParams,
}

#[derive(Clone, Debug, Deserialize)]
pub struct SetQueueCommand {
    #[serde(deserialize_with = "vec_json_proto")]
    pub next_tracks: Vec<ProvidedTrack>,
    #[serde(deserialize_with = "vec_json_proto")]
    pub prev_tracks: Vec<ProvidedTrack>,
    // this queue revision is actually the last revision, so using it will not update the web ui
    // might be that internally they use the last revision to create the next revision
    pub queue_revision: String,
    pub logging_params: LoggingParams,
}

#[derive(Clone, Debug, Deserialize)]
pub struct SetOptionsCommand {
    pub shuffling_context: Option<bool>,
    pub repeating_context: Option<bool>,
    pub repeating_track: Option<bool>,
    pub options: Option<OptionsOptions>,
    pub logging_params: LoggingParams,
}

#[derive(Clone, Debug, Deserialize)]
pub struct UpdateContextCommand {
    #[serde(deserialize_with = "json_proto")]
    pub context: Context,
    pub session_id: Option<String>,
}

#[derive(Clone, Debug, Deserialize)]
pub struct GenericCommand {
    pub logging_params: LoggingParams,
}

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
pub struct TransferOptions {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub restore_paused: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub restore_position: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub restore_track: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub retain_session: Option<String>,
}

#[derive(Clone, Debug, Deserialize)]
pub struct PlayOptions {
    pub skip_to: Option<SkipTo>,
    #[serde(default, deserialize_with = "option_json_proto")]
    pub player_options_override: Option<ContextPlayerOptionOverrides>,
    pub license: Option<String>,
    // possible to send wie web-api
    pub seek_to: Option<u32>,
    // mobile
    pub always_play_something: Option<bool>,
    pub audio_stream: Option<String>,
    pub initially_paused: Option<bool>,
    pub prefetch_level: Option<String>,
    pub system_initiated: Option<bool>,
}

#[derive(Clone, Debug, Deserialize)]
pub struct OptionsOptions {
    only_for_local_device: bool,
    override_restrictions: bool,
    system_initiated: bool,
}

#[derive(Clone, Debug, Deserialize, Default)]
pub struct SkipTo {
    pub track_uid: Option<String>,
    pub track_uri: Option<String>,
    pub track_index: Option<u32>,
}

#[derive(Clone, Debug, Deserialize)]
pub struct LoggingParams {
    pub interaction_ids: Option<Vec<String>>,
    pub device_identifier: Option<String>,
    pub command_initiated_time: Option<i64>,
    pub page_instance_ids: Option<Vec<String>>,
    pub command_id: Option<String>,
}
#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const FIRST: &str = "spotify:track:1BdI8NEvZx61tnkbuAxC5x";
    const SECOND: &str = "spotify:track:4u615SPuJfGtPaEUSKwuK4";

    fn read_play(uri: Option<&str>, tracks: &[&str]) -> Box<PlayCommand> {
        let mut context = json!({
            "pages": [{"tracks": tracks.iter().map(|uri| json!({"uri": uri})).collect::<Vec<_>>()}]
        });
        if let Some(uri) = uri {
            context["uri"] = json!(uri);
        }
        let request: Request = serde_json::from_value(json!({
            "message_id": 1,
            "sent_by_device_id": "webapi-test",
            "command": {
                "endpoint": "play",
                "context": context,
                "play_origin": {},
                "options": {"seek_to": 42_500, "skip_to": {"track_index": 1}},
                "logging_params": {}
            }
        }))
        .unwrap();

        let Command::Play(play) = request.command else {
            panic!("expected a play command");
        };
        play
    }

    #[test]
    fn web_api_play_keeps_the_inline_tracks_and_start_position() {
        for uri in [
            None,
            Some(""),
            Some("-"),
            Some("spotify:webapi"),
            Some("spotify:webapi:2aXd9suNTEFnjREEhPhIjP"),
            Some("spotify:web-api"),
        ] {
            let play = read_play(uri, &[FIRST, SECOND]);
            assert_eq!(play.context.uri, None);
            let uris: Vec<_> = play.context.pages[0]
                .tracks
                .iter()
                .map(|track| track.uri.as_deref())
                .collect();
            assert_eq!(uris, [Some(FIRST), Some(SECOND)]);
            assert_eq!(play.options.seek_to, Some(42_500));
            assert_eq!(play.options.skip_to.unwrap().track_index, Some(1));
        }
    }

    #[test]
    fn real_contexts_and_unusable_inline_lists_keep_their_uris() {
        for uri in [
            "spotify:album:3KIlhMEiSYNn8VD7e6yglU",
            "spotify:webapiplaylist",
        ] {
            assert_eq!(
                read_play(Some(uri), &[FIRST]).context.uri.as_deref(),
                Some(uri)
            );
        }
        let uri = "spotify:webapi";
        for tracks in [&[][..], &[""][..]] {
            assert_eq!(
                read_play(Some(uri), tracks).context.uri.as_deref(),
                Some(uri)
            );
        }
    }
}

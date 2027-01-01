#[macro_use]
extern crate log;

use librespot_audio as audio;
use librespot_core as core;
use librespot_metadata as metadata;

pub mod audio_backend;
pub mod config;
pub mod convert;
pub mod decoder;
pub mod dither;
// Luftify: audio keys kept and paced (key_pacing/).
mod key_pacing;
pub use key_pacing::{
    KeptKey, KeyBudget, kept_keys, observe_kept_keys, observe_key_budget, observe_key_waits,
    restore_kept_keys, restore_key_budget,
};
mod local_file;
pub mod mixer;
pub mod player;
// Luftify: loads sent twice (repeated_load.rs).
mod repeated_load;
mod symphonia_util;
// Luftify: files fetched ahead (warm.rs).
mod warm;
pub use warm::warm_audio_file;

pub const SAMPLE_RATE: u32 = 44100;
pub const NUM_CHANNELS: u8 = 2;
pub const SAMPLES_PER_SECOND: u32 = SAMPLE_RATE * NUM_CHANNELS as u32;
pub const PAGES_PER_MS: f64 = SAMPLE_RATE as f64 / 1000.0;
pub const MS_PER_PAGE: f64 = 1000.0 / SAMPLE_RATE as f64;

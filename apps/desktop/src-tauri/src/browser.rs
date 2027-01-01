use std::{io, process::Command};

pub fn open(url: &str) -> io::Result<()> {
    Command::new("rundll32").args(["url.dll,FileProtocolHandler", url]).spawn().map(|_| ())
}

use std::time::Duration;
use tokio::net::TcpStream;

const PROBE_TIMEOUT: Duration = Duration::from_secs(3);

/// slow or proxied networks dont count
pub(super) async fn is_offline(host: &str, port: u16) -> bool {
    let system = tokio::task::spawn_blocking(system_sees_internet);
    matches!(tokio::time::timeout(PROBE_TIMEOUT, system).await, Ok(Ok(false)))
        && unreachable(host, port).await
}

async fn unreachable(host: &str, port: u16) -> bool {
    matches!(
        tokio::time::timeout(PROBE_TIMEOUT, TcpStream::connect((host, port))).await,
        Ok(Err(_))
    )
}

#[cfg(windows)]
fn system_sees_internet() -> bool {
    use windows::Win32::{
        Networking::NetworkListManager::{INetworkListManager, NetworkListManager},
        System::Com::{
            CLSCTX_ALL, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx, CoUninitialize,
        },
    };
    unsafe {
        let entered = CoInitializeEx(None, COINIT_MULTITHREADED).is_ok();
        let answer =
            CoCreateInstance::<_, INetworkListManager>(&NetworkListManager, None, CLSCTX_ALL)
                .and_then(|manager| manager.IsConnectedToInternet());
        if entered {
            CoUninitialize();
        }
        answer.map_or(true, |online| online.as_bool())
    }
}

#[cfg(not(windows))]
fn system_sees_internet() -> bool {
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn only_a_clear_failure_counts_as_unreachable() {
        let listener = tokio::net::TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
        let port = listener.local_addr().unwrap().port();
        assert!(!unreachable("127.0.0.1", port).await);
        assert!(unreachable("127.0.0.1", 0).await);
    }
}

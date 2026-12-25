//! WebView2 says when one of its processes hangs or dies; this puts it in the log.
use tauri::WebviewWindow;

pub fn watch(window: &WebviewWindow) {
    #[cfg(windows)]
    {
        let label = window.label().to_owned();
        let result = window.with_webview(move |webview| {
            use webview2_com::{
                Microsoft::Web::WebView2::Win32::{
                    COREWEBVIEW2_PROCESS_FAILED_KIND, COREWEBVIEW2_PROCESS_FAILED_REASON,
                    ICoreWebView2ProcessFailedEventArgs2,
                },
                ProcessFailedEventHandler,
            };
            use windows::core::Interface;
            let handler = ProcessFailedEventHandler::create(Box::new(move |_, args| {
                let Some(args) = args else { return Ok(()) };
                let mut kind = COREWEBVIEW2_PROCESS_FAILED_KIND::default();
                unsafe { args.ProcessFailedKind(&mut kind)? };
                let mut reason = COREWEBVIEW2_PROCESS_FAILED_REASON::default();
                if let Ok(more) = args.cast::<ICoreWebView2ProcessFailedEventArgs2>() {
                    let _ = unsafe { more.Reason(&mut reason) };
                }
                tracing::error!(window = %label, kind = kind_name(kind.0), reason = reason.0, "webview process failed");
                Ok(())
            }));
            let mut token = 0i64;
            let added = unsafe {
                webview
                    .controller()
                    .CoreWebView2()
                    .and_then(|core| core.add_ProcessFailed(&handler, &mut token))
            };
            if added.is_err() {
                tracing::debug!("webview process watch unavailable");
            }
        });
        if result.is_err() {
            tracing::debug!("webview process watch not set");
        }
    }
    #[cfg(not(windows))]
    let _ = window;
}

#[cfg(windows)]
fn kind_name(kind: i32) -> &'static str {
    match kind {
        0 => "browser-exited",
        1 => "render-exited",
        2 => "render-unresponsive",
        3 => "frame-render-exited",
        6 => "gpu-exited",
        _ => "other-exited",
    }
}

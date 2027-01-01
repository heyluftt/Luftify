/// wry's defaults plus no media session from the page.
/// must be the same for every window, else webview2 wont open it
pub const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,HardwareMediaKeyHandling --autoplay-policy=no-user-gesture-required";

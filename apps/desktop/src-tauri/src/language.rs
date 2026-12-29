/// same rule as the frontend
pub fn pick<T>(german: T, english: T) -> T {
    if is_german() { german } else { english }
}

#[cfg(all(windows, not(test)))]
fn is_german() -> bool {
    const LANG_GERMAN: u16 = 0x07;
    let language = unsafe { windows::Win32::Globalization::GetUserDefaultUILanguage() };
    language & 0x3ff == LANG_GERMAN
}

#[cfg(any(not(windows), test))]
fn is_german() -> bool {
    true
}

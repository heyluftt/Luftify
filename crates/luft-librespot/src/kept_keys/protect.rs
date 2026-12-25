//! DPAPI: only this Windows account reads it back. elsewhere nothing is stored

#[cfg(windows)]
pub(super) fn seal(plain: &[u8]) -> Option<Vec<u8>> {
    crypt(plain, true)
}

#[cfg(windows)]
pub(super) fn open(sealed: &[u8]) -> Option<Vec<u8>> {
    crypt(sealed, false)
}

#[cfg(not(windows))]
pub(super) fn seal(_plain: &[u8]) -> Option<Vec<u8>> {
    None
}

#[cfg(not(windows))]
pub(super) fn open(_sealed: &[u8]) -> Option<Vec<u8>> {
    None
}

#[cfg(windows)]
fn crypt(bytes: &[u8], protect: bool) -> Option<Vec<u8>> {
    use windows::{
        Win32::{
            Foundation::{HLOCAL, LocalFree},
            Security::Cryptography::{
                CRYPT_INTEGER_BLOB, CRYPTPROTECT_UI_FORBIDDEN, CryptProtectData, CryptUnprotectData,
            },
        },
        core::PCWSTR,
    };
    let input = CRYPT_INTEGER_BLOB {
        cbData: u32::try_from(bytes.len()).ok()?,
        pbData: bytes.as_ptr().cast_mut(),
    };
    let mut output = CRYPT_INTEGER_BLOB::default();
    let done = unsafe {
        if protect {
            CryptProtectData(&input, PCWSTR::null(), None, None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut output)
        } else {
            CryptUnprotectData(&input, None, None, None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut output)
        }
    };
    done.ok()?;
    if output.pbData.is_null() {
        return None;
    }
    let result = unsafe { std::slice::from_raw_parts(output.pbData, output.cbData as usize) }.to_vec();
    unsafe {
        let _ = LocalFree(Some(HLOCAL(output.pbData.cast())));
    }
    Some(result)
}

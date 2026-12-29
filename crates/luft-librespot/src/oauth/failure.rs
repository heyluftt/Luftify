pub(crate) const CANCELLED: &str = "start.error.cancelled";
pub(crate) const TIMEOUT: &str = "start.error.timeout";
pub(crate) const PORT_BUSY: &str = "start.error.portBusy";
pub(crate) const OFFLINE: &str = "start.error.offline";
pub(crate) const REJECTED: &str = "start.error.rejected";
pub(crate) const EXCHANGE: &str = "start.error.exchange";
pub(crate) const WRONG_ACCOUNT: &str = "start.error.wrongAccount";
pub(crate) const CONNECT: &str = "start.error.connect";
pub(crate) const GENERIC: &str = "start.error.generic";

pub(crate) fn known(message: &str) -> &'static str {
    [CANCELLED, WRONG_ACCOUNT]
        .into_iter()
        .find(|key| *key == message)
        .unwrap_or(GENERIC)
}

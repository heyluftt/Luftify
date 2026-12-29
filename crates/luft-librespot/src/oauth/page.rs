use base64::{Engine, engine::general_purpose::STANDARD};

const TEMPLATE: &str = include_str!("page.html");
const MARK: &[u8] = include_bytes!("mark.png");

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Language {
    De,
    En,
}

impl Language {
    pub(crate) fn from_tag(tag: &str) -> Self {
        if tag.trim().to_ascii_lowercase().starts_with("de") {
            Self::De
        } else {
            Self::En
        }
    }

    pub(super) fn from_headers(headers: &str) -> Self {
        headers
            .lines()
            .filter_map(|line| line.split_once(':'))
            .find(|(name, _)| name.eq_ignore_ascii_case("accept-language"))
            .map_or(Self::De, |(_, value)| Self::from_tag(value))
    }
}

pub(super) fn render(language: Language, confirmed: bool) -> String {
    let (title, text) = match (language, confirmed) {
        (Language::De, true) => ("Zurück zu Luftify", "Du kannst diesen Tab schließen."),
        (Language::De, false) => (
            "Anmeldung abgebrochen",
            "In Luftify kannst du es noch einmal versuchen.",
        ),
        (Language::En, true) => ("Back to Luftify", "You can close this tab."),
        (Language::En, false) => ("Sign-in cancelled", "You can try again in Luftify."),
    };
    TEMPLATE
        .replace("{{lang}}", if language == Language::En { "en" } else { "de" })
        .replace("{{kind}}", if confirmed { "confirmed" } else { "cancelled" })
        .replace("{{title}}", title)
        .replace("{{text}}", text)
        .replace("{{mark}}", &STANDARD.encode(MARK))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_page_is_filled_in_and_loads_nothing() {
        for language in [Language::De, Language::En] {
            for confirmed in [true, false] {
                let page = render(language, confirmed);
                assert!(!page.contains("{{"));
                assert!(!page.contains("http"));
            }
        }
    }

    #[test]
    fn without_a_language_the_browser_decides() {
        assert_eq!(
            Language::from_headers("GET / HTTP/1.1\r\naccept-language: en-GB,de;q=0.5\r\n"),
            Language::En
        );
        assert_eq!(Language::from_headers("GET / HTTP/1.1\r\n"), Language::De);
    }
}

-- "Recently played" reads only what Luftify recorded, also next to a large imported history.
CREATE INDEX IF NOT EXISTS idx_listening_sessions_own
    ON listening_sessions(track_uri, started_at_ms)
    WHERE source <> 'spotifyExport';

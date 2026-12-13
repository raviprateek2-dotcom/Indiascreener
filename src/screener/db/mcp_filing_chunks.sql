CREATE TABLE IF NOT EXISTS mcp_filing_chunks (
    filing_id INTEGER NOT NULL REFERENCES documents_and_filings(id) ON DELETE CASCADE,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 12000),
    as_of DATE,
    PRIMARY KEY (filing_id, ordinal)
);
CREATE INDEX IF NOT EXISTS idx_mcp_filing_chunks_search
    ON mcp_filing_chunks USING GIN (to_tsvector('simple', body));

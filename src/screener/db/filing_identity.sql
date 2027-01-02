-- F65/F67: an attachment URL identifies the same filing for one issuer/date,
-- irrespective of a title or category change. The exchange list page is not
-- an attachment identity: keep distinct reported announcement titles there.
-- Do not delete or merge legacy rows. A collision aborts the owner migration.
CREATE UNIQUE INDEX IF NOT EXISTS uq_docs_issuer_date_attachment
    ON public.documents_and_filings(company_id, date, url)
    WHERE url <> 'https://www.nseindia.com/companies-listing/corporate-filings-announcements';

CREATE UNIQUE INDEX IF NOT EXISTS uq_docs_issuer_date_portal_title
    ON public.documents_and_filings(company_id, date, title)
    WHERE url = 'https://www.nseindia.com/companies-listing/corporate-filings-announcements';

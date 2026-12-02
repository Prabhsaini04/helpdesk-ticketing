-- ENG-HLP-010: sequential human-readable Ticket ID (e.g. OES-1001) generated
-- from a Postgres sequence read inside the same transaction as the ticket
-- insert, not an app-level "read max, add 1" (a known race-condition
-- source under concurrent submission, per the implementation plan §6).

CREATE SEQUENCE IF NOT EXISTS ticket_number_seq START WITH 1001;

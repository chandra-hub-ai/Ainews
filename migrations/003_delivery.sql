ALTER TABLE outbox ADD COLUMN first_attempt_at timestamptz;
CREATE TABLE email_previews(id uuid PRIMARY KEY REFERENCES outbox ON DELETE CASCADE, envelope jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE delivery_usage(day date PRIMARY KEY DEFAULT current_date, attempts int NOT NULL DEFAULT 0);

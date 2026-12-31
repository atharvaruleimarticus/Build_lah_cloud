/* ========================================================================
   BUILD LAH Cloud — v208 · Supabase Database Schema
   
   Run this SQL in your Supabase SQL Editor to create the required tables.
   Then run 003_smtp_state.sql to add the SMTP/rate-limit functions and
   keep existing databases in sync.
   ======================================================================== */

-- Table: registered_users
-- Stores user registrations from the details.html form
CREATE TABLE IF NOT EXISTS registered_users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) UNIQUE NOT NULL,
  phone VARCHAR(30),
  page_link TEXT NOT NULL,
  registration_timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  email_status VARCHAR(20) DEFAULT 'PENDING' CHECK (email_status IN ('PENDING', 'SENDING', 'SENT', 'FAILED')),
  email_sent_timestamp TIMESTAMP WITH TIME ZONE,
  delivery_error TEXT,
  provider_message_id VARCHAR(255),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  last_attempt_at TIMESTAMP WITH TIME ZONE
);

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_registered_users_email ON registered_users(email);
CREATE INDEX IF NOT EXISTS idx_registered_users_status ON registered_users(email_status);
CREATE INDEX IF NOT EXISTS idx_registered_users_timestamp ON registered_users(registration_timestamp);

-- Table: rate_limits (optional — for persistent rate limiting across serverless instances)
CREATE TABLE IF NOT EXISTS rate_limits (
  id SERIAL PRIMARY KEY,
  ip_address VARCHAR(45) NOT NULL,
  hit_timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for rate limit queries
CREATE INDEX IF NOT EXISTS idx_rate_limits_ip_timestamp ON rate_limits(ip_address, hit_timestamp);

-- Table: daily_email_log (optional — for tracking daily email counts)
CREATE TABLE IF NOT EXISTS daily_email_log (
  id SERIAL PRIMARY KEY,
  email_sent_date DATE DEFAULT CURRENT_DATE,
  count INTEGER DEFAULT 1,
  UNIQUE(email_sent_date)
);

-- Function: increment daily email count
CREATE OR REPLACE FUNCTION increment_daily_email_count()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO daily_email_log (email_sent_date, count)
  VALUES (CURRENT_DATE, 1)
  ON CONFLICT (email_sent_date)
  DO UPDATE SET count = daily_email_log.count + 1;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger: increment daily count when email is sent
CREATE TRIGGER trigger_increment_daily_email
  AFTER UPDATE ON registered_users
  FOR EACH ROW
  WHEN (NEW.email_status = 'SENT' AND OLD.email_status != 'SENT')
  EXECUTE FUNCTION increment_daily_email_count();

-- Row Level Security (RLS) policies
-- Enable RLS on registered_users table
ALTER TABLE registered_users ENABLE ROW LEVEL SECURITY;

-- Policy: Allow service role to do everything (for serverless functions)
CREATE POLICY "Enable all for service role" ON registered_users
  FOR ALL
  USING (auth.role() = 'service_role');

-- Comments for documentation
COMMENT ON TABLE registered_users IS 'User registrations from BUILD LAH kiosk details form';
COMMENT ON COLUMN registered_users.email_status IS 'PENDING, SENDING, SENT, or FAILED';
COMMENT ON COLUMN registered_users.page_link IS 'The webpage URL that was emailed to the user';
COMMENT ON COLUMN registered_users.provider_message_id IS 'SMTP message id returned when the email was accepted';
COMMENT ON COLUMN registered_users.attempt_count IS 'Number of SMTP send attempts (used for atomic claim/retry)';
COMMENT ON COLUMN registered_users.last_attempt_at IS 'When the latest send attempt started/ended';

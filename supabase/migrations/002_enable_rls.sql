-- Migration: Enable RLS on daily_email_log and rate_limits tables
-- Fixes security warning: "Table is public, but RLS has not been enabled"

-- Enable RLS on daily_email_log
ALTER TABLE daily_email_log ENABLE ROW LEVEL SECURITY;

-- Policy: Allow service role to do everything
CREATE POLICY "Enable all for service role on daily_email_log" ON daily_email_log
  FOR ALL
  USING (auth.role() = 'service_role');

-- Enable RLS on rate_limits
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;

-- Policy: Allow service role to do everything
CREATE POLICY "Enable all for service role on rate_limits" ON rate_limits
  FOR ALL
  USING (auth.role() = 'service_role');

-- Add comments for documentation
COMMENT ON TABLE daily_email_log IS 'Tracks daily email send counts for rate limiting';
COMMENT ON TABLE rate_limits IS 'Tracks API request rates per IP address';

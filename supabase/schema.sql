-- Create Teachers Table
CREATE TABLE teachers (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create Attendance Table
CREATE TABLE attendance (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    teacher_name TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL, -- 'Absensi Masuk', 'Absensi Pulang', 'Terlambat'
    latitude FLOAT,
    longitude FLOAT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    -- Constraint to prevent duplicate attendance entries for the same time
    CONSTRAINT unique_attendance UNIQUE (teacher_name, timestamp)
);

-- Enable Row Level Security (RLS)
ALTER TABLE teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;

-- Create Policies for Teachers
CREATE POLICY "Allow all actions for authenticated users" ON teachers
    FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);

-- Create Policies for Attendance
CREATE POLICY "Allow all actions for authenticated users" ON attendance
    FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);

-- Optional: Create an index on timestamp for faster queries
CREATE INDEX idx_attendance_timestamp ON attendance(timestamp);
CREATE INDEX idx_attendance_teacher_name ON attendance(teacher_name);

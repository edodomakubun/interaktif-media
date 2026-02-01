import { supabase } from '../lib/supabaseClient.js';
import Papa from 'papaparse';

const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/16H2sTQFVhbNQwjEf2GU41-zZL-crm5Ulq_ahXbrGLgo/export?format=csv';

export async function syncData() {
    try {
        console.log('Fetching CSV...');
        const response = await fetch(SHEET_CSV_URL);
        const csvText = await response.text();

        console.log('Parsing CSV...');
        const parseResult = Papa.parse(csvText, {
            header: true,
            skipEmptyLines: true,
        });

        const rows = parseResult.data;
        if (rows.length === 0) {
            console.warn('No data found in CSV');
            return { success: true, message: 'Data kosong' };
        }

        // 1. Extract Unique Teachers
        const uniqueTeachers = [...new Set(rows.map(r => r['Nama Guru']).filter(n => n))];
        console.log(`Found ${uniqueTeachers.length} unique teachers.`);

        // 2. Upsert Teachers
        const teacherData = uniqueTeachers.map(name => ({ name }));
        const { error: teacherError } = await supabase
            .from('teachers')
            .upsert(teacherData, { onConflict: 'name', ignoreDuplicates: true });

        if (teacherError) {
            console.error('Error upserting teachers:', teacherError);
            throw teacherError;
        }

        // 3. Prepare Attendance Data
        // Map CSV columns to DB columns
        const attendanceData = rows.map(row => {
            // Helper to clean coords
            const cleanCoord = (val) => {
                if (!val) return null;
                // Replace comma with dot if present (Indonesian format sometimes)
                const standardized = val.toString().replace(',', '.');
                const parsed = parseFloat(standardized);
                return isNaN(parsed) ? null : parsed;
            };

            return {
                teacher_name: row['Nama Guru'],
                timestamp: row['ISO Timestamp'], // Assuming standard ISO format from Google Forms
                status: row['Keterangan'],
                latitude: cleanCoord(row['Latitude']),
                longitude: cleanCoord(row['Longitude'])
            };
        }).filter(item => item.teacher_name && item.timestamp); // Ensure critical data exists

        console.log(`Prepared ${attendanceData.length} attendance records.`);

        // 4. Upsert Attendance (Batching usually recommended for large datasets, let's do batches of 100)
        const batchSize = 100;
        for (let i = 0; i < attendanceData.length; i += batchSize) {
            const batch = attendanceData.slice(i, i + batchSize);
            const { error: attError } = await supabase
                .from('attendance')
                .upsert(batch, { onConflict: 'teacher_name,timestamp', ignoreDuplicates: true });

            if (attError) {
                console.error(`Error upserting batch ${i}:`, attError);
                throw attError;
            }
        }

        console.log('Sync completed successfully.');
        return { success: true, message: 'Sinkronisasi berhasil!' };

    } catch (error) {
        console.error('Sync failed:', error);
        return { success: false, message: error.message };
    }
}

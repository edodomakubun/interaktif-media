import { supabase } from '../lib/supabaseClient.js';

// Helper: Get weeks (Mon-Sat) for a given month
function getWeeksInMonth(month, year) {
    const weeks = [];
    let date = new Date(year, month, 1);

    // Find first Monday, or if starts on Mon/Tue..Sat, that's the partial week.
    // If we strictly follow "Senin - Sabtu", we find the first Monday before or on the 1st?
    // Let's assume we list weeks starting from the first day of month, aligned to Monday.

    // Adjust to Monday
    // Day 0 = Sun, 1 = Mon ... 6 = Sat
    // We want to skip Sundays? The image shows Mon-Sat.

    // Strategy: Iterate through every day of the month.
    // Group into chunks of Mon-Sat.

    // Let's iterate from Day 1 to Last Day.
    const lastDay = new Date(year, month + 1, 0).getDate();

    let currentWeek = [];

    for (let d = 1; d <= lastDay; d++) {
        const currentDate = new Date(year, month, d);
        const dayOfWeek = currentDate.getDay(); // 0=Sun

        if (dayOfWeek === 0) continue; // Skip Sunday

        currentWeek.push(currentDate);

        // If Saturday (6), end of week chunk
        if (dayOfWeek === 6 || d === lastDay) {
            weeks.push(currentWeek);
            currentWeek = [];
        }
    }

    return weeks;
}

// Format Date: DD/MM/YYYY
function formatDate(date) {
    return date.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// Format Time: HH:mm
function formatTime(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

// Main Generate Function
async function generateReport() {
    const month = parseInt(document.getElementById('monthSelect').value);
    const year = parseInt(document.getElementById('yearSelect').value);
    const container = document.getElementById('reportContainer');

    container.innerHTML = 'Loading...';

    // 1. Fetch Teachers
    const { data: teachers, error: tError } = await supabase
        .from('teachers')
        .select('name')
        .order('name');

    if (tError) {
        container.innerHTML = 'Error loading teachers: ' + tError.message;
        return;
    }

    // 2. Fetch Attendance for Month
    // Start of month
    const startStr = new Date(year, month, 1).toISOString();
    // End of month
    const endStr = new Date(year, month + 1, 0, 23, 59, 59).toISOString();

    const { data: attendance, error: aError } = await supabase
        .from('attendance')
        .select('*')
        .gte('timestamp', startStr)
        .lte('timestamp', endStr);

    if (aError) {
        container.innerHTML = 'Error loading attendance: ' + aError.message;
        return;
    }

    // Clear Container
    container.innerHTML = '';

    // Update Header Info
    const monthName = document.getElementById('monthSelect').options[document.getElementById('monthSelect').selectedIndex].text;

    // 3. Generate Tables per Week
    const weeks = getWeeksInMonth(month, year);

    if (weeks.length === 0) {
        container.innerHTML = '<p class="text-center">Tidak ada hari efektif (Senin-Sabtu) pada bulan ini.</p>';
        return;
    }

    weeks.forEach((weekDays, index) => {
        // Create Page Block
        const pageDiv = document.createElement('div');
        pageDiv.className = 'mb-8 page-break'; // Add spacing and print break

        // Header HTML (Repeated per page)
        const headerHtml = `
            <div class="text-center mb-6">
                <h1 class="text-lg font-bold uppercase">DAFTAR KEHADIRAN GURU DAN STAFF SD INPRES LELINGLUAN</h1>
                <h2 class="text-lg font-bold uppercase">TAHUN AJARAN ${year}/${year+1}</h2>
                <h3 class="text-md font-bold uppercase mt-2">MINGGU KE-${index + 1} (${formatDate(weekDays[0])} - ${formatDate(weekDays[weekDays.length-1])})</h3>
            </div>
            <div class="mb-2 font-bold text-xs">
                <p>Bulan: ${monthName}</p>
                <p>Tahun: ${year}</p>
            </div>
        `;

        // Table Construction
        let tableHtml = `
            <div class="overflow-x-auto">
                <table class="w-full border-collapse border border-black border-black-all text-center text-xs">
                    <thead>
                        <tr>
                            <th rowspan="3" class="w-8">No</th>
                            <th rowspan="3" class="w-48 text-left px-2">Nama</th>
                            <th colspan="${weekDays.length * 2}" class="py-1">Hari Efektif</th>
                        </tr>
                        <tr>
        `;

        // Day Names Row
        const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
        weekDays.forEach(d => {
            tableHtml += `<th colspan="2" class="px-1">${days[d.getDay()]}</th>`;
        });
        tableHtml += `</tr><tr>`;

        // Dates Row
        weekDays.forEach(d => {
            tableHtml += `<th colspan="2" class="px-1">${formatDate(d)}</th>`;
        });
        tableHtml += `</tr><tr>`;

        // Type Row (Masuk/Pulang) - Actually the image combines Date/Type in a way,
        // but let's strictly follow the image structure:
        // Row 2: Date
        // Row 3: Masuk | Pulang
        tableHtml += `<th class="hidden"></th><th class="hidden"></th>`; // Spacer for No/Nama columns if structure needs it? No, standard <thead> handles it.
        // Wait, the structure in image:
        // Row 2: [Date] [Date] ...
        // Row 3: Masuk|Pulang Masuk|Pulang ...
        // My previous row was Dates. Now I add Masuk/Pulang subheaders.
        weekDays.forEach(() => {
            tableHtml += `<th class="w-12">Masuk</th><th class="w-12">Pulang</th>`;
        });
        tableHtml += `</tr></thead><tbody>`;

        // Body Rows (Teachers)
        teachers.forEach((teacher, tIndex) => {
            tableHtml += `<tr>
                <td>${tIndex + 1}</td>
                <td class="text-left px-2 whitespace-nowrap">${teacher.name}</td>`;

            weekDays.forEach(d => {
                // Find attendance for this teacher on this day
                // Date match logic: Compare YYYY-MM-DD
                const dayStr = d.toLocaleDateString('en-CA'); // YYYY-MM-DD local

                // Get all records for this teacher on this day
                const dayRecords = attendance.filter(a =>
                    a.teacher_name === teacher.name &&
                    a.timestamp.startsWith(dayStr) // Simple string match if ISO matches YYYY-MM-DD
                    // Warning: a.timestamp is ISO UTC usually "2025-10-13T07:29:00...".
                    // If we want local date match, we need to convert record timestamp to local YYYY-MM-DD
                );

                // Refined Match Logic
                const relevantRecords = attendance.filter(a => {
                    if (a.teacher_name !== teacher.name) return false;
                    // Convert DB timestamp to Date
                    const aDate = new Date(a.timestamp);
                    // Compare with d (which is 00:00 local time constructed in getWeeksInMonth)
                    return aDate.getDate() === d.getDate() &&
                           aDate.getMonth() === d.getMonth() &&
                           aDate.getFullYear() === d.getFullYear();
                });

                // Find Masuk (Earliest? or status 'Absensi Masuk'?)
                // The CSV has 'Absensi Masuk', 'Absensi Pulang', 'Terlambat'.
                // Terlambat usually counts as Masuk but late.
                const masukRecord = relevantRecords.find(r => r.status === 'Absensi Masuk' || r.status === 'Terlambat');
                const pulangRecord = relevantRecords.find(r => r.status === 'Absensi Pulang');

                tableHtml += `
                    <td>${masukRecord ? formatTime(masukRecord.timestamp) : ''}</td>
                    <td>${pulangRecord ? formatTime(pulangRecord.timestamp) : ''}</td>
                `;
            });

            tableHtml += `</tr>`;
        });

        tableHtml += `</tbody></table></div>`;

        // Footer / Signature
        // Only show signature on the last week? Or every week?
        // The image implies a form signed at the end of the month.
        // But if we print pages, usually each page is signed or just the last one.
        // I'll add it to the LAST week only to be safe, or as requested.
        // Let's add it to every page for validity of that week's log.
        // Actually, user prompt: "Cetak Kehadiran Guru seperti pada gambar ini".
        // The image shows "Lelingluan, 31 Oktober 2025" (End of Month).
        // It makes sense to be at the bottom of the report.
        // If I split by weeks, where does it go?
        // I'll put it at the very end of the container (after all weeks),
        // OR if the user wants strictly one page per week, maybe on each page.
        // Let's put it at the end of the LAST week for now.

        const footerHtml = `
            <div class="mt-8 flex justify-end break-inside-avoid">
                <div class="text-left w-64">
                    <p class="mb-16">Lelingluan, ${formatDate(new Date(year, month + 1, 0))}<br>Kepala Sekolah</p>
                    <p class="font-bold underline">SOFERET S DOMAKUBUN,S.Pd</p>
                    <p>NIP. 19680606 199111 1 001</p>
                </div>
            </div>
        `;

        pageDiv.innerHTML = headerHtml + tableHtml;
        if (index === weeks.length - 1) {
            pageDiv.innerHTML += footerHtml;
        }

        container.appendChild(pageDiv);
    });
}

// Event Listener
document.getElementById('generateBtn').addEventListener('click', generateReport);

// Initial Load (Current Month)
document.addEventListener('DOMContentLoaded', () => {
    const now = new Date();
    document.getElementById('monthSelect').value = now.getMonth();
    document.getElementById('yearSelect').value = now.getFullYear();
    // Don't auto generate to save reads, let user click.
});

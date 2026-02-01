import { supabase } from '../lib/supabaseClient.js';
import { syncData } from './syncService.js';

// Auth Check
async function checkSession() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
        window.location.href = '/index.html';
    }
}

// Stats
async function loadStats() {
    // Total Teachers
    const { count: teacherCount } = await supabase.from('teachers').select('*', { count: 'exact', head: true });
    document.getElementById('statTeachers').textContent = teacherCount || 0;

    // Today's Date Filter (Local Time approximation)
    const today = new Date().toISOString().split('T')[0];

    // Present (Absensi Masuk) Today
    const { count: presentCount } = await supabase
        .from('attendance')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'Absensi Masuk')
        .gte('timestamp', `${today}T00:00:00`)
        .lte('timestamp', `${today}T23:59:59`);
    document.getElementById('statPresent').textContent = presentCount || 0;

    // Home (Absensi Pulang) Today
    const { count: homeCount } = await supabase
        .from('attendance')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'Absensi Pulang')
        .gte('timestamp', `${today}T00:00:00`)
        .lte('timestamp', `${today}T23:59:59`);
    document.getElementById('statHome').textContent = homeCount || 0;

    // Late (Terlambat) Today
    const { count: lateCount } = await supabase
        .from('attendance')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'Terlambat')
        .gte('timestamp', `${today}T00:00:00`)
        .lte('timestamp', `${today}T23:59:59`);
    document.getElementById('statLate').textContent = lateCount || 0;
}

// Table
let currentPage = 0;
const pageSize = 20;

async function loadTable(page = 0, append = false) {
    const from = page * pageSize;
    const to = from + pageSize - 1;

    const { data, error } = await supabase
        .from('attendance')
        .select('*')
        .order('timestamp', { ascending: false })
        .range(from, to);

    if (error) {
        console.error('Error loading table:', error);
        return;
    }

    const tbody = document.getElementById('attendanceTableBody');
    if (!append) tbody.innerHTML = '';

    data.forEach(row => {
        const tr = document.createElement('tr');
        const dateObj = new Date(row.timestamp);
        const dateStr = dateObj.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
        const timeStr = dateObj.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

        let statusColor = 'text-gray-600';
        if (row.status === 'Absensi Masuk') statusColor = 'text-green-600 font-bold';
        if (row.status === 'Terlambat') statusColor = 'text-red-600 font-bold';
        if (row.status === 'Absensi Pulang') statusColor = 'text-blue-600 font-bold';

        const locationText = (row.latitude && row.longitude)
            ? `<a href="https://maps.google.com/?q=${row.latitude},${row.longitude}" target="_blank" class="text-blue-500 hover:underline">Lihat Peta</a>`
            : '<span class="text-gray-400">-</span>';

        tr.innerHTML = `
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${dateStr} <br> ${timeStr}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">${row.teacher_name}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm ${statusColor}">${row.status}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${locationText}</td>
            <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                <button class="text-indigo-600 hover:text-indigo-900 mr-2 edit-btn" data-id="${row.id}" data-name="${row.teacher_name}" data-status="${row.status}">Edit</button>
                <button class="text-red-600 hover:text-red-900 delete-btn" data-id="${row.id}">Hapus</button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    // Attach events to new buttons
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            if(confirm('Yakin ingin menghapus data ini?')) {
                const id = e.target.getAttribute('data-id');
                await deleteAttendance(id);
                loadTable(0, false); // Refresh
                loadStats();
            }
        });
    });

    document.querySelectorAll('.edit-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.target.getAttribute('data-id');
            const name = e.target.getAttribute('data-name');
            const status = e.target.getAttribute('data-status');
            openEditModal(id, name, status);
        });
    });
}

// CRUD Actions
async function deleteAttendance(id) {
    const { error } = await supabase.from('attendance').delete().eq('id', id);
    if (error) alert('Gagal menghapus: ' + error.message);
}

// Modal Logic
const modal = document.getElementById('editModal');
function openEditModal(id, name, status) {
    document.getElementById('editId').value = id;
    document.getElementById('editName').value = name;
    document.getElementById('editStatus').value = status;
    modal.classList.remove('hidden');
}

document.getElementById('closeModalBtn').addEventListener('click', () => {
    modal.classList.add('hidden');
});

document.getElementById('editForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editId').value;
    const status = document.getElementById('editStatus').value;

    const { error } = await supabase
        .from('attendance')
        .update({ status: status })
        .eq('id', id);

    if (error) {
        alert('Gagal update: ' + error.message);
    } else {
        modal.classList.add('hidden');
        loadTable(0, false);
        loadStats();
    }
});

// Initialization
document.addEventListener('DOMContentLoaded', async () => {
    await checkSession();
    loadStats();
    loadTable(0);

    // Sync Button
    const syncBtn = document.getElementById('syncBtn');
    const syncText = document.getElementById('syncText');
    const syncLoader = document.getElementById('syncLoader');

    syncBtn.addEventListener('click', async () => {
        syncBtn.disabled = true;
        syncText.textContent = 'Menyinkronkan...';
        syncLoader.classList.remove('hidden');

        const result = await syncData();

        if (result.success) {
            alert(result.message);
            loadStats();
            loadTable(0);
        } else {
            alert('Gagal: ' + result.message);
        }

        syncBtn.disabled = false;
        syncText.textContent = 'Sinkronisasi Data';
        syncLoader.classList.add('hidden');
    });

    // Load More
    document.getElementById('loadMoreBtn').addEventListener('click', () => {
        currentPage++;
        loadTable(currentPage, true);
    });

    // Logout listener handled in dashboard.html inline or separate script,
    // but auth.js was loaded in index.html.
    // In dashboard.html we need to import logout from somewhere or re-implement.
    // Let's implement it here directly or check if auth.js is suitable.
    // Since dashboard.html loads dashboard.js, let's add logout here.
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            await supabase.auth.signOut();
            window.location.href = '/index.html';
        });
    }
});

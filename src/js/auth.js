import { supabase } from '../lib/supabaseClient.js';

// Login Function
async function login(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
        email: email,
        password: password,
    });

    if (error) {
        throw error;
    }
    return data;
}

// Check Session
async function checkSession() {
    const { data: { session } } = await supabase.auth.getSession();
    const isLoginPage = window.location.pathname === '/' || window.location.pathname === '/index.html';

    if (!session && !isLoginPage) {
        window.location.href = '/index.html';
    } else if (session && isLoginPage) {
        window.location.href = '/dashboard.html';
    }
}

// Logout Function
async function logout() {
    const { error } = await supabase.auth.signOut();
    if (error) {
        console.error('Error logging out:', error);
    } else {
        window.location.href = '/index.html';
    }
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    checkSession();

    // Login Form Handler
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            const errorMsg = document.getElementById('errorMessage');

            try {
                errorMsg.classList.add('hidden');
                await login(email, password);
                window.location.href = '/dashboard.html';
            } catch (error) {
                errorMsg.textContent = 'Login Gagal: ' + error.message;
                errorMsg.classList.remove('hidden');
            }
        });
    }

    // Logout Button Handler
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
});

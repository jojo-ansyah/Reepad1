/* =============================================
   REEPAD — script.js
   Frontend logic: Auth, Books, Reader, Comments
   Data: localStorage (tanpa Google Sheets)
         + Google Apps Script API support
   ============================================= */

'use strict';

// ─── CONFIG ────────────────────────────────────
// Ganti dengan URL Apps Script Web App Anda setelah deploy
// Biarkan kosong ('') untuk mode localStorage saja
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbw_mHTQ5swezRr3mObinM_27TcreL8Xlvjr46VEsSPmBHXnYxMPwLoPo3MJoAEa5vby/exec';

// ─── STATE ─────────────────────────────────────
let currentUser   = JSON.parse(localStorage.getItem('reepad_user'))  || null;
let novels        = JSON.parse(localStorage.getItem('reepad_novels')) || [];
let chapters      = JSON.parse(localStorage.getItem('reepad_chapters')) || [];
let history_      = JSON.parse(localStorage.getItem('reepad_history')) || [];
let liked         = JSON.parse(localStorage.getItem('reepad_liked'))   || [];
let comments      = JSON.parse(localStorage.getItem('reepad_comments'))|| [];
let users         = JSON.parse(localStorage.getItem('reepad_users'))   || [];

let selectedRole  = 'reader';
let isRegister    = false;
let tempPhoto     = null;
let novelToDelete = null;

// Reader state
let readerBookId  = null;
let readerChapter = 1;
let readerChapters = [];

// Slideshow
const SLIDESHOW_IMAGES = [
    'https://images.pexels.com/photos/290595/pexels-photo-290595.jpeg?auto=compress&w=1200',
    'https://images.pexels.com/photos/1290141/pexels-photo-1290141.jpeg?auto=compress&w=1200',
    'https://images.pexels.com/photos/256541/pexels-photo-256541.jpeg?auto=compress&w=1200',
    'https://images.pexels.com/photos/301920/pexels-photo-301920.jpeg?auto=compress&w=1200',
    'https://images.pexels.com/photos/159775/library-la-trobe-study-students-159775.jpeg?auto=compress&w=1200',
];
let slideshowIndex = 0;
let slideshowTimer = null;

// ─── SAVE HELPERS ───────────────────────────────
function saveNovels()   { localStorage.setItem('reepad_novels',   JSON.stringify(novels)); }
function saveChapters() { localStorage.setItem('reepad_chapters', JSON.stringify(chapters)); }
function saveHistory()  { localStorage.setItem('reepad_history',  JSON.stringify(history_)); }
function saveLiked()    { localStorage.setItem('reepad_liked',    JSON.stringify(liked)); }
function saveComments() { localStorage.setItem('reepad_comments', JSON.stringify(comments)); }
function saveUsers()    { localStorage.setItem('reepad_users',    JSON.stringify(users)); }
function saveUser()     {
    if (currentUser) localStorage.setItem('reepad_user', JSON.stringify(currentUser));
    else localStorage.removeItem('reepad_user');
}

// ─── TOAST ──────────────────────────────────────
function showToast(msg, type = '') {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = 'toast show ' + type;
    setTimeout(() => { t.className = 'toast'; }, 3000);
}

// ─── SLIDE NAVIGATION ───────────────────────────
function showSlide(name) {
    document.querySelectorAll('.slide').forEach(s => s.classList.remove('active'));
    document.getElementById('slide-' + name).classList.add('active');

    document.querySelectorAll('.nav-link').forEach(a => a.classList.remove('active'));
    const navEl = document.getElementById('nav-' + name);
    if (navEl) navEl.classList.add('active');

    if (name === 'home')     { renderHomeBooks(); }
    if (name === 'read')     { renderReadBooks(); }
    if (name === 'profile')  { renderProfile(); }
    if (name === 'settings') { loadSettings(); }
    if (name === 'create')   { resetNovelForm(); }

    window.scrollTo({ top: 0, behavior: 'smooth' });
    closeMobileNav();
}

// ─── HEADER DROPDOWN ────────────────────────────
function toggleDropdown() {
    document.getElementById('dropdown').classList.toggle('open');
}
function closeDropdown() {
    document.getElementById('dropdown').classList.remove('open');
}
function toggleMobileNav() {
    document.getElementById('mobile-nav').classList.toggle('open');
}
function closeMobileNav() {
    document.getElementById('mobile-nav').classList.remove('open');
}
document.addEventListener('click', (e) => {
    if (!e.target.closest('.header-right')) closeDropdown();
});

// ─── UPDATE UI FOR LOGGED IN STATE ──────────────
function updateUI() {
    const loginBtn   = document.getElementById('login-btn');
    const userPill   = document.getElementById('user-pill');
    const navCreate  = document.getElementById('nav-create');
    const mCreate    = document.getElementById('mobile-create');
    const mProfile   = document.getElementById('mobile-profile');
    const mSettings  = document.getElementById('mobile-settings');
    const mLogout    = document.getElementById('mobile-logout');
    const worksTab   = document.getElementById('tab-works-btn');
    const heroWriteBtn = document.getElementById('hero-write-btn');

    if (currentUser) {
        loginBtn.style.display  = 'none';
        userPill.style.display  = 'flex';
        mProfile.style.display  = 'block';
        mSettings.style.display = 'block';
        mLogout.style.display   = 'block';

        document.getElementById('username-display').textContent = currentUser.username;
        const rp = document.getElementById('role-pill');
        rp.textContent = currentUser.role === 'author' ? 'Penulis' : 'Pembaca';
        rp.className   = 'role-pill' + (currentUser.role === 'author' ? ' author' : '');

        const avatarSm = document.getElementById('user-avatar-sm');
        if (currentUser.profilePhoto) {
            avatarSm.innerHTML = `<img src="${currentUser.profilePhoto}" alt="">`;
        } else {
            avatarSm.innerHTML = '<i class="fas fa-user"></i>';
        }

        if (currentUser.role === 'author') {
            navCreate.style.display = 'inline';
            mCreate.style.display   = 'block';
            if (worksTab) worksTab.style.display = 'inline-block';
        } else {
            navCreate.style.display = 'none';
            mCreate.style.display   = 'none';
            if (worksTab) worksTab.style.display = 'none';
        }

        // Hero write button
        if (heroWriteBtn) {
            if (currentUser.role === 'author') {
                heroWriteBtn.onclick = () => showSlide('create');
                heroWriteBtn.innerHTML = '<i class="fas fa-feather"></i> Buat Novel';
            } else {
                heroWriteBtn.style.display = 'none';
            }
        }
    } else {
        loginBtn.style.display  = 'inline-flex';
        userPill.style.display  = 'none';
        navCreate.style.display = 'none';
        mCreate.style.display   = 'none';
        mProfile.style.display  = 'none';
        mSettings.style.display = 'none';
        mLogout.style.display   = 'none';
        if (worksTab) worksTab.style.display = 'none';
        if (heroWriteBtn) {
            heroWriteBtn.style.display = 'inline-flex';
            heroWriteBtn.onclick = openLoginModal;
        }
    }
}

// ─── AUTH MODAL ─────────────────────────────────
function openLoginModal() {
    isRegister    = false;
    selectedRole  = 'reader';
    resetAuthModal();
    openModal('login-modal');
}
function closeLoginModal() { closeModal('login-modal'); }

function resetAuthModal() {
    document.getElementById('modal-title').textContent = isRegister ? 'Buat Akun Baru' : 'Selamat Datang';
    document.getElementById('modal-sub').textContent   = isRegister ? 'Bergabung dengan komunitas Reepad' : 'Masuk untuk mulai membaca dan menulis';
    document.getElementById('btn-submit').textContent  = isRegister ? 'Daftar' : 'Masuk';
    document.getElementById('footer-toggle-text').textContent = isRegister ? 'Sudah punya akun?' : 'Belum punya akun?';
    document.getElementById('footer-toggle-link').textContent = isRegister ? 'Masuk di sini' : 'Daftar sekarang';
    document.getElementById('role-tabs').style.display = isRegister ? 'flex' : 'none';
    document.getElementById('inp-username').value = '';
    document.getElementById('inp-password').value = '';
    clearMsg();
}

function toggleRegisterMode() {
    isRegister = !isRegister;
    resetAuthModal();
}

function selectRole(role) {
    selectedRole = role;
    document.getElementById('tab-reader').classList.toggle('active', role === 'reader');
    document.getElementById('tab-author').classList.toggle('active', role === 'author');
}

function togglePassword() {
    const inp  = document.getElementById('inp-password');
    const icon = document.getElementById('eye-icon');
    if (inp.type === 'password') { inp.type = 'text'; icon.className = 'fas fa-eye-slash'; }
    else { inp.type = 'password'; icon.className = 'fas fa-eye'; }
}

function clearMsg() {
    const m = document.getElementById('login-msg');
    m.className = 'msg';
    m.textContent = '';
}
function showMsg(text, type) {
    const m = document.getElementById('login-msg');
    m.className = 'msg ' + type;
    m.textContent = text;
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('inp-username').value.trim();
    const password = document.getElementById('inp-password').value.trim();
    if (!username || !password) { showMsg('Semua field harus diisi.', 'error'); return; }

    if (isRegister) {
        // Register
        if (password.length < 6) { showMsg('Kata sandi minimal 6 karakter.', 'error'); return; }
        if (users.find(u => u.username.toLowerCase() === username.toLowerCase())) {
            showMsg('Nama pengguna sudah digunakan.', 'error'); return;
        }
        const newUser = {
            username, password,
            role: selectedRole,
            email: '', bio: '',
            profilePhoto: null,
            created_at: new Date().toISOString()
        };
        users.push(newUser);
        saveUsers();

        // Send to API if configured
        if (APPS_SCRIPT_URL) {
            try {
                await apiPost('register', newUser);
            } catch (_) {}
        }

        showMsg('Akun berhasil dibuat! Silakan masuk.', 'success');
        isRegister = false;
        resetAuthModal();
        document.getElementById('inp-username').value = username;
    } else {
        // Login
        let user = users.find(u => u.username === username && u.password === password);

        if (!user && APPS_SCRIPT_URL) {
            // Try API
            try {
                const res = await apiPost('login', { username, password });
                if (res && res.success) user = res.user;
            } catch (_) {}
        }

        if (!user) { showMsg('Nama pengguna atau kata sandi salah.', 'error'); return; }

        currentUser = { ...user };
        saveUser();
        closeLoginModal();
        updateUI();
        renderHomeBooks();
        renderReadBooks();
        showToast(`Selamat datang, ${user.username}! 👋`, 'success');
    }
});

function logout() {
    currentUser = null;
    saveUser();
    updateUI();
    renderHomeBooks();
    renderReadBooks();
    showSlide('home');
    showToast('Sampai jumpa! 👋');
}

// ─── PHOTO MODAL ────────────────────────────────
function openPhotoModal() {
    if (!currentUser) { openLoginModal(); return; }
    tempPhoto = null;
    const prev = document.getElementById('photo-preview');
    if (currentUser.profilePhoto) {
        prev.innerHTML = `<img src="${currentUser.profilePhoto}" alt="">`;
    } else {
        prev.innerHTML = '<i class="fas fa-user" style="font-size:2.5rem;color:var(--cream-dark);"></i>';
    }
    openModal('photo-modal');
}
function closePhotoModal() { closeModal('photo-modal'); }

function previewPhoto(input) {
    const file = input.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { showToast('Ukuran file maksimal 2MB.', 'error'); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
        tempPhoto = e.target.result;
        document.getElementById('photo-preview').innerHTML = `<img src="${tempPhoto}" alt="">`;
    };
    reader.readAsDataURL(file);
}

function savePhoto() {
    if (!tempPhoto || !currentUser) { closePhotoModal(); return; }
    currentUser.profilePhoto = tempPhoto;
    saveUser();
    const uIdx = users.findIndex(u => u.username === currentUser.username);
    if (uIdx !== -1) { users[uIdx].profilePhoto = tempPhoto; saveUsers(); }
    updateUI();
    closePhotoModal();
    showToast('Foto profil berhasil diperbarui!', 'success');
}

// ─── DELETE MODAL ────────────────────────────────
function openDeleteModal(novelId) {
    novelToDelete = novelId;
    openModal('delete-modal');
}
function closeDeleteModal() {
    novelToDelete = null;
    closeModal('delete-modal');
}
function confirmDelete() {
    if (!novelToDelete) return;
    novels    = novels.filter(n => n.id !== novelToDelete);
    chapters  = chapters.filter(c => c.novel_id !== novelToDelete);
    liked     = liked.filter(l => l.bookId !== novelToDelete);
    history_  = history_.filter(h => h.bookId !== novelToDelete);
    comments  = comments.filter(c => c.bookId !== novelToDelete);
    saveNovels(); saveChapters(); saveLiked(); saveHistory(); saveComments();
    closeDeleteModal();
    renderHomeBooks();
    renderReadBooks();
    renderProfile();
    showToast('Novel berhasil dihapus.', 'success');
}

// ─── MODAL HELPERS ──────────────────────────────
function openModal(id)  { document.getElementById(id).classList.add('open'); document.body.style.overflow = 'hidden'; }
function closeModal(id) { document.getElementById(id).classList.remove('open'); document.body.style.overflow = ''; }
function handleModalOutsideClick(e, id) {
    if (e.target.id === id) closeModal(id);
}

// ─── SLIDESHOW ──────────────────────────────────
function initSlideshow() {
    const bg   = document.getElementById('hero-bg');
    const dots = document.getElementById('hero-dots');
    if (!bg) return;
    bg.innerHTML = '';
    dots.innerHTML = '';

    SLIDESHOW_IMAGES.forEach((src, i) => {
        const slide = document.createElement('div');
        slide.className = 'hero-slide' + (i === 0 ? ' active' : '');
        slide.style.backgroundImage = `url('${src}')`;
        bg.appendChild(slide);

        const dot = document.createElement('div');
        dot.className = 'hero-dot' + (i === 0 ? ' active' : '');
        dot.onclick = () => goToSlide(i);
        dots.appendChild(dot);
    });
    startSlideshow();
}

function startSlideshow() {
    if (slideshowTimer) clearInterval(slideshowTimer);
    slideshowTimer = setInterval(() => goToSlide((slideshowIndex + 1) % SLIDESHOW_IMAGES.length), 4000);
}

function goToSlide(idx) {
    const slides = document.querySelectorAll('.hero-slide');
    const dots   = document.querySelectorAll('.hero-dot');
    if (!slides.length) return;
    slides[slideshowIndex].classList.remove('active');
    dots[slideshowIndex].classList.remove('active');
    slideshowIndex = idx;
    slides[slideshowIndex].classList.add('active');
    dots[slideshowIndex].classList.add('active');
}

// ─── BOOK CARD BUILDER ──────────────────────────
function buildBookCard(novel, opts = {}) {
    const isLiked   = currentUser && liked.some(l => l.bookId === novel.id && l.username === currentUser.username);
    const isOwner   = currentUser && novel.createdBy === currentUser.username;
    const coverHtml = novel.coverImage
        ? `<img src="${novel.coverImage}" alt="${escHtml(novel.title)}" loading="lazy">`
        : `<div class="cover-icon"><i class="fas fa-book-open"></i></div>`;
    const coverBg   = novel.coverColor || '#D5CEC4';

    const authorTag = novel.role === 'author' || novel.createdBy
        ? `<span class="author-tag">Penulis</span>` : '';

    const deleteBtn = (isOwner && opts.showDelete)
        ? `<button class="btn-delete" onclick="openDeleteModal('${novel.id}')" title="Hapus"><i class="fas fa-trash"></i></button>` : '';

    return `
    <div class="book-card">
        <div class="book-cover" style="background:${coverBg};">
            ${coverHtml}
            <div class="book-cover-overlay"></div>
        </div>
        <div class="book-info">
            <div class="book-title">${escHtml(novel.title)}</div>
            <div class="book-author">oleh ${escHtml(novel.author)}</div>
            ${novel.synopsis ? `<div class="book-synopsis">${escHtml(novel.synopsis)}</div>` : ''}
            <div class="book-tags">
                <span class="genre-tag">${escHtml(novel.genre)}</span>
                ${authorTag}
            </div>
            <div class="book-actions">
                <button class="btn-like ${isLiked ? 'liked' : ''}" onclick="toggleLike('${novel.id}')" title="${isLiked ? 'Batalkan suka' : 'Suka'}">
                    <i class="fas fa-heart"></i>
                </button>
                <button class="btn-read" onclick="openReader('${novel.id}')">Baca</button>
                ${deleteBtn}
            </div>
        </div>
    </div>`;
}

// ─── RENDER HOME BOOKS ──────────────────────────
function renderHomeBooks() {
    const grid   = document.getElementById('home-books-grid');
    const filter = document.getElementById('home-genre-filter')?.value || 'all';
    let list = [...novels].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    if (filter !== 'all') list = list.filter(n => n.genre === filter);
    renderBooksGrid(grid, list, false);
}

function renderReadBooks() {
    const grid   = document.getElementById('read-books-grid');
    const filter = document.getElementById('read-genre-filter')?.value || 'all';
    let list = [...novels].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    if (filter !== 'all') list = list.filter(n => n.genre === filter);
    renderBooksGrid(grid, list, false);
}

function renderBooksGrid(grid, list, showDelete) {
    if (!grid) return;
    if (list.length === 0) {
        grid.innerHTML = `
        <div class="empty-state">
            <div class="empty-state-icon">📚</div>
            <h3>Belum ada novel</h3>
            <p>Yuk mulai tulis karyamu, atau tunggu penulis lain berbagi cerita!</p>
        </div>`;
        return;
    }
    grid.innerHTML = list.map(n => buildBookCard(n, { showDelete })).join('');
}

// ─── TOGGLE LIKE ────────────────────────────────
function toggleLike(bookId) {
    if (!currentUser) { openLoginModal(); return; }
    const idx = liked.findIndex(l => l.bookId === bookId && l.username === currentUser.username);
    if (idx !== -1) {
        liked.splice(idx, 1);
    } else {
        liked.push({ id: Date.now().toString(), bookId, username: currentUser.username, liked_at: new Date().toISOString() });
    }
    saveLiked();
    renderHomeBooks();
    renderReadBooks();
    if (document.getElementById('slide-profile').classList.contains('active')) renderProfile();
}

// ─── READER ─────────────────────────────────────
function openReader(bookId) {
    if (!currentUser) { openLoginModal(); return; }
    const novel = novels.find(n => n.id === bookId || n.id == bookId);
    if (!novel) return;

    readerBookId = bookId;
    readerChapter = 1;
    readerChapters = chapters.filter(c => c.novel_id === bookId || c.novel_id == bookId)
                              .sort((a, b) => a.chapter_number - b.chapter_number);

    // If no separate chapters, use novel.content as chapter 1
    if (readerChapters.length === 0) {
        readerChapters = [{
            id: 'main',
            novel_id: bookId,
            chapter_number: 1,
            title: 'Bab 1',
            content: novel.content || ''
        }];
    }

    document.getElementById('reader-book-title').textContent = novel.title;
    renderReaderChapter();
    renderComments(bookId);
    openModal('reader-modal');

    // Add to history
    history_ = history_.filter(h => !(h.bookId === bookId && h.username === currentUser.username));
    history_.unshift({
        id: Date.now().toString(),
        bookId,
        username: currentUser.username,
        title: novel.title,
        author: novel.author,
        read_at: new Date().toISOString()
    });
    if (history_.length > 100) history_.length = 100;
    saveHistory();
}

function renderReaderChapter() {
    const ch = readerChapters[readerChapter - 1];
    if (!ch) return;

    const label = `Bab ${readerChapter} dari ${readerChapters.length}`;
    document.getElementById('reader-chapter-label').textContent = label;
    document.getElementById('chapter-indicator').textContent    = label;

    const text = document.getElementById('reader-text');
    const paragraphs = (ch.content || '').split('\n').filter(p => p.trim()).map(p => `<p>${escHtml(p)}</p>`).join('');
    text.innerHTML = `<h3>${escHtml(ch.title || 'Bab ' + readerChapter)}</h3>${paragraphs || '<p><em>Belum ada konten.</em></p>'}`;
    text.scrollTop = 0;

    document.getElementById('btn-prev').disabled = readerChapter <= 1;
    document.getElementById('btn-next').disabled = readerChapter >= readerChapters.length;
}

function prevChapter() {
    if (readerChapter > 1) { readerChapter--; renderReaderChapter(); }
}
function nextChapter() {
    if (readerChapter < readerChapters.length) { readerChapter++; renderReaderChapter(); }
}

function closeReader() {
    closeModal('reader-modal');
    readerBookId = null;
}

// ─── COMMENTS ───────────────────────────────────
function renderComments(bookId) {
    const list = document.getElementById('comments-list');
    const bookComments = comments
        .filter(c => c.bookId === bookId || c.bookId == bookId)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

    if (bookComments.length === 0) {
        list.innerHTML = '<div class="no-comments">Belum ada komentar. Jadilah yang pertama! 🌟</div>';
        return;
    }

    list.innerHTML = bookComments.map(c => {
        const u       = users.find(u => u.username === c.username);
        const isOwner = currentUser && c.username === currentUser.username;
        const avatar  = (u && u.profilePhoto)
            ? `<img src="${u.profilePhoto}" alt="">`
            : '<i class="fas fa-user"></i>';
        const roleBadge = c.role === 'author'
            ? '<span class="comment-role-badge">Penulis</span>' : '';
        const deleteBtn = isOwner
            ? `<button class="comment-delete-btn" onclick="deleteComment('${c.id}')" title="Hapus"><i class="fas fa-trash"></i></button>` : '';
        const dateStr = formatDate(c.created_at);
        return `
        <div class="comment-item">
            <div class="comment-avatar">${avatar}</div>
            <div class="comment-bubble">
                <div class="comment-author">${escHtml(c.username)} ${roleBadge}</div>
                <div class="comment-text">${escHtml(c.text)}</div>
                <div class="comment-date">${dateStr}</div>
            </div>
            ${deleteBtn}
        </div>`;
    }).join('');
}

function submitComment() {
    if (!currentUser) { closeReader(); openLoginModal(); return; }
    const inp  = document.getElementById('comment-inp');
    const text = inp.value.trim();
    if (!text) { showToast('Tulis komentar terlebih dahulu.', 'error'); return; }

    const newComment = {
        id: Date.now().toString(),
        bookId: readerBookId,
        username: currentUser.username,
        role: currentUser.role,
        text,
        created_at: new Date().toISOString()
    };
    comments.push(newComment);
    saveComments();
    inp.value = '';
    renderComments(readerBookId);
}

function deleteComment(commentId) {
    comments = comments.filter(c => c.id !== commentId);
    saveComments();
    renderComments(readerBookId);
}

// ─── NOVEL FORM ──────────────────────────────────
function resetNovelForm() {
    document.getElementById('novel-form').reset();
    removeCover();
    document.getElementById('synopsis-count').textContent = '0/300 karakter';
}

document.getElementById('novel-synopsis')?.addEventListener('input', function () {
    const len = this.value.length;
    document.getElementById('synopsis-count').textContent = `${len}/300 karakter`;
});

function previewCover(input) {
    const file = input.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { showToast('Ukuran file maksimal 2MB.', 'error'); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
        document.getElementById('cover-preview-img').src = e.target.result;
        document.getElementById('cover-preview-wrap').style.display = 'block';
        document.getElementById('cover-upload-area').style.display  = 'none';
    };
    reader.readAsDataURL(file);
}
function removeCover() {
    document.getElementById('cover-file').value = '';
    document.getElementById('cover-preview-img').src = '';
    document.getElementById('cover-preview-wrap').style.display = 'none';
    document.getElementById('cover-upload-area').style.display  = 'block';
}

document.getElementById('novel-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!currentUser || currentUser.role !== 'author') {
        showToast('Hanya penulis yang bisa membuat novel.', 'error');
        return;
    }

    const title    = document.getElementById('novel-title').value.trim();
    const author   = document.getElementById('novel-author').value.trim();
    const genre    = document.getElementById('novel-genre').value;
    const synopsis = document.getElementById('novel-synopsis').value.trim();
    const content  = document.getElementById('novel-content').value.trim();
    const coverImg = document.getElementById('cover-preview-img').src || null;

    if (!title || !author || !genre || !content) {
        showToast('Lengkapi semua field yang wajib diisi.', 'error');
        return;
    }

    const COVER_COLORS = ['#C4D5C4','#D4C5B5','#C5C4D4','#D4B5B5','#B5C4D4','#C4C4B5'];
    const newNovel = {
        id: Date.now().toString(),
        title, author, genre, synopsis, content,
        coverImage: (coverImg && !coverImg.endsWith('reepad/')) ? coverImg : null,
        coverColor: COVER_COLORS[Math.floor(Math.random() * COVER_COLORS.length)],
        createdBy: currentUser.username,
        role: 'author',
        created_at: new Date().toISOString(),
        status: 'published'
    };

    novels.unshift(newNovel);
    saveNovels();
    resetNovelForm();
    showToast('Novel berhasil diterbitkan! 🎉', 'success');
    showSlide('home');
});

// ─── PROFILE ────────────────────────────────────
function renderProfile() {
    if (!currentUser) { showSlide('home'); return; }

    // Avatar
    const av = document.getElementById('profile-avatar-large');
    if (currentUser.profilePhoto) {
        av.innerHTML = `<img src="${currentUser.profilePhoto}" alt="">`;
    } else {
        av.innerHTML = '<i class="fas fa-user"></i>';
    }

    document.getElementById('profile-uname').textContent = currentUser.username;

    const rb = document.getElementById('profile-role-badge');
    rb.textContent = currentUser.role === 'author' ? 'Penulis' : 'Pembaca';
    rb.className   = 'role-badge' + (currentUser.role === 'author' ? ' author' : '');

    const emailEl = document.getElementById('profile-email-display');
    emailEl.textContent = currentUser.email || '';

    const bioEl = document.getElementById('profile-bio');
    bioEl.textContent = currentUser.bio || '';
    bioEl.style.display = currentUser.bio ? 'block' : 'none';

    // Stats
    const userHistory = history_.filter(h => h.username === currentUser.username);
    const userLiked   = liked.filter(l => l.username === currentUser.username);
    const userWorks   = novels.filter(n => n.createdBy === currentUser.username);
    document.getElementById('st-read').textContent    = userHistory.length;
    document.getElementById('st-liked').textContent   = userLiked.length;
    document.getElementById('st-written').textContent = userWorks.length;

    // History tab
    renderProfileGrid('history-grid', userHistory.map(h => novels.find(n => n.id === h.bookId)).filter(Boolean), false,
        '<i class="fas fa-history"></i>', 'Belum ada riwayat baca', 'Mulai baca novel untuk melihat riwayat di sini.');

    // Liked tab
    renderProfileGrid('liked-grid', userLiked.map(l => novels.find(n => n.id === l.bookId)).filter(Boolean), false,
        '<i class="fas fa-heart"></i>', 'Belum ada novel yang disukai', 'Tekan ikon hati pada novel untuk menyukai.');

    // Works tab
    if (currentUser.role === 'author') {
        renderProfileGrid('works-grid', userWorks, true,
            '<i class="fas fa-feather"></i>', 'Belum ada karya', 'Yuk mulai tulis novel pertamamu!');
    }
}

function renderProfileGrid(gridId, list, showDelete, icon, emptyTitle, emptyDesc) {
    const grid = document.getElementById(gridId);
    if (!grid) return;
    if (!list || list.length === 0) {
        grid.innerHTML = `<div class="empty-state"><div class="empty-state-icon">${icon}</div><h3>${emptyTitle}</h3><p>${emptyDesc}</p></div>`;
        return;
    }
    grid.innerHTML = list.map(n => buildBookCard(n, { showDelete })).join('');
}

function switchTab(name, btn) {
    document.querySelectorAll('.ptab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + name).classList.add('active');
}

// ─── SETTINGS ───────────────────────────────────
function loadSettings() {
    if (!currentUser) { showSlide('home'); return; }
    document.getElementById('s-username').value = currentUser.username;
    document.getElementById('s-email').value    = currentUser.email || '';
    document.getElementById('s-bio').value      = currentUser.bio   || '';
    document.getElementById('s-password').value = '';
}

document.getElementById('settings-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const newUsername = document.getElementById('s-username').value.trim();
    const email       = document.getElementById('s-email').value.trim();
    const bio         = document.getElementById('s-bio').value.trim();
    const newPass     = document.getElementById('s-password').value.trim();

    if (!newUsername) { showToast('Nama pengguna tidak boleh kosong.', 'error'); return; }

    if (newUsername !== currentUser.username && users.some(u => u.username.toLowerCase() === newUsername.toLowerCase())) {
        showToast('Nama pengguna sudah digunakan.', 'error'); return;
    }
    if (newPass && newPass.length < 6) { showToast('Kata sandi minimal 6 karakter.', 'error'); return; }

    // Update novels authored by this user
    novels = novels.map(n => n.createdBy === currentUser.username
        ? { ...n, createdBy: newUsername, author: n.author === currentUser.username ? newUsername : n.author }
        : n);
    saveNovels();

    // Update user in users array
    const uIdx = users.findIndex(u => u.username === currentUser.username);
    if (uIdx !== -1) {
        users[uIdx].username = newUsername;
        users[uIdx].email    = email;
        users[uIdx].bio      = bio;
        if (newPass) users[uIdx].password = newPass;
        saveUsers();
    }

    // Update currentUser
    currentUser.username = newUsername;
    currentUser.email    = email;
    currentUser.bio      = bio;
    saveUser();
    updateUI();
    showToast('Perubahan berhasil disimpan!', 'success');
    showSlide('profile');
});

// ─── API HELPERS (Google Apps Script) ──────────
async function apiPost(action, data) {
    const res = await fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...data })
    });
    return res.json();
}
async function apiGet(action, params = {}) {
    const qs  = new URLSearchParams({ action, ...params }).toString();
    const res = await fetch(`${APPS_SCRIPT_URL}?${qs}`);
    return res.json();
}

// Sync from API (called periodically if configured)
async function syncFromAPI() {
    if (!APPS_SCRIPT_URL) return;
    try {
        const data = await apiGet('getNovels');
        if (data && Array.isArray(data.novels)) {
            // Merge: remote has priority for shared novels
            const remoteIds = data.novels.map(n => n.id);
            const localOnly = novels.filter(n => !remoteIds.includes(n.id) && n.createdBy === currentUser?.username);
            novels = [...data.novels, ...localOnly];
            saveNovels();
            renderHomeBooks();
            renderReadBooks();
        }
    } catch (_) {}
}

// ─── UTILS ──────────────────────────────────────
function escHtml(str) {
    const d = document.createElement('div');
    d.textContent = String(str || '');
    return d.innerHTML;
}

function formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
        + ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

// ─── INIT ───────────────────────────────────────
function init() {
    initSlideshow();
    updateUI();
    renderHomeBooks();
    renderReadBooks();

    // Sync from API every 60s if configured
    if (APPS_SCRIPT_URL) {
        syncFromAPI();
        setInterval(syncFromAPI, 60000);
    }
}

document.addEventListener('DOMContentLoaded', init);

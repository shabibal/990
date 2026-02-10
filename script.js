// script.js - الملف الرئيسي الكامل
import { 
    initialize, 
    getFirebase, 
    onAuthStateChanged, 
    signInWithEmailAndPassword, 
    signOut,
    collection,
    getDocs,
    doc,
    getDoc,
    addDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    serverTimestamp
} from './firebase-config.js';

// حالة التطبيق
let currentUser = null;
let adminManager = null;

// تهيئة التطبيق عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', async () => {
    console.log('📱 Initializing Attendance Management System...');
    
    try {
        // 1. تهيئة Firebase
        const initResult = await initialize();
        if (!initResult.success) {
            showError('خطأ في التهيئة', 'فشل في تهيئة قاعدة البيانات');
            return;
        }
        
        // 2. إخفاء شاشة التحميل بعد 2 ثانية
        setTimeout(() => {
            const loadingScreen = document.getElementById('loading-screen');
            if (loadingScreen) {
                loadingScreen.style.opacity = '0';
                setTimeout(() => {
                    loadingScreen.style.display = 'none';
                    showLoginScreen();
                }, 500);
            }
        }, 2000);
        
        // 3. إعداد مستمع حالة المصادقة
        setupAuthListener();
        
        // 4. إعداد تحديث الوقت والتاريخ
        setupDateTime();
        
        // 5. إعداد الأحداث
        setupEventListeners();
        
        console.log('✅ Application initialized successfully');
        
    } catch (error) {
        console.error('❌ Application initialization failed:', error);
        showError('خطأ في التطبيق', 'حدث خطأ أثناء تحميل النظام');
    }
});

// إظهار شاشة تسجيل الدخول
function showLoginScreen() {
    const loginScreen = document.getElementById('login-screen');
    const mainApp = document.getElementById('main-app');
    
    if (loginScreen && mainApp) {
        loginScreen.classList.remove('hidden');
        mainApp.classList.add('hidden');
    }
}

// إظهار التطبيق الرئيسي
function showMainApp() {
    const loginScreen = document.getElementById('login-screen');
    const mainApp = document.getElementById('main-app');
    
    if (loginScreen && mainApp) {
        loginScreen.classList.add('hidden');
        mainApp.classList.remove('hidden');
        
        // تحديث معلومات المستخدم
        updateUserInfo();
        
        // تحميل لوحة التحكم
        loadDashboard();
    }
}

// إعداد مستمع حالة المصادقة
function setupAuthListener() {
    const { auth } = getFirebase();
    
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            console.log('👤 User signed in:', user.email);
            currentUser = {
                uid: user.uid,
                email: user.email,
                name: user.displayName || 'مدير النظام',
                role: 'admin'
            };
            
            // إظهار التطبيق الرئيسي
            showMainApp();
            
            // إرسال إشعار تسجيل الدخول
            showToast('مرحباً بعودتك!', 'success');
            
        } else {
            console.log('👤 No user signed in');
            currentUser = null;
            adminManager = null;
            showLoginScreen();
        }
    });
}

// إعداد تحديث الوقت والتاريخ
function setupDateTime() {
    function updateDateTime() {
        const now = new Date();
        
        // الوقت
        const timeOptions = { 
            hour: '2-digit', 
            minute: '2-digit', 
            second: '2-digit',
            hour12: true 
        };
        const time = now.toLocaleTimeString('ar-SA', timeOptions);
        
        // التاريخ
        const dateOptions = { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        };
        const date = now.toLocaleDateString('ar-SA', dateOptions);
        
        // تحديث شاشة تسجيل الدخول
        const loginTime = document.getElementById('login-current-time');
        const loginDate = document.getElementById('login-current-date');
        
        if (loginTime) loginTime.textContent = time;
        if (loginDate) loginDate.textContent = date;
        
        // تحديث التطبيق الرئيسي
        const appTime = document.getElementById('app-current-time');
        const appDate = document.getElementById('app-current-date');
        
        if (appTime) appTime.textContent = time;
        if (appDate) appDate.textContent = date;
    }
    
    // تحديث فوري ثم كل ثانية
    updateDateTime();
    setInterval(updateDateTime, 1000);
}

// تحديث معلومات المستخدم
function updateUserInfo() {
    if (!currentUser) return;
    
    const userAvatar = document.getElementById('user-avatar');
    const userName = document.querySelector('.user-name');
    const userRole = document.querySelector('.user-role');
    
    if (userAvatar) {
        userAvatar.innerHTML = '<i class="fas fa-user"></i>';
    }
    
    if (userName) {
        userName.textContent = currentUser.name;
    }
    
    if (userRole) {
        userRole.textContent = currentUser.role === 'admin' ? 'مدير النظام' : 'معلم';
    }
}

// إعداد الأحداث
function setupEventListeners() {
    // تبويبات تسجيل الدخول
    setupLoginTabs();
    
    // زر تسجيل الغيابات
    setupAbsenceButton();
    
    // تسجيل دخول المدير
    setupAdminLogin();
    
    // بحث المعلمين
    setupTeacherSearch();
    
    // التنقل بين الصفحات
    setupNavigation();
    
    // تبديل القائمة الجانبية
    setupMenuToggle();
    
    // تبديل السمة
    setupThemeToggle();
    
    // تسجيل الخروج
    setupLogout();
    
    // الإشعارات
    setupNotifications();
}

// إعداد تبويبات تسجيل الدخول
function setupLoginTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const loginForms = document.querySelectorAll('.login-form');
    
    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const tab = button.dataset.tab;
            
            // تحديث الأزرار النشطة
            tabButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
            
            // إظهار النموذج المناسب
            loginForms.forEach(form => {
                form.classList.remove('active');
                if (form.id === `${tab}-login`) {
                    form.classList.add('active');
                }
            });
        });
    });
}

// زر تسجيل الغيابات
function setupAbsenceButton() {
    const absenceBtn = document.getElementById('absence-btn');
    if (absenceBtn) {
        absenceBtn.addEventListener('click', () => {
            // الانتقال المباشر إلى تسجيل الحضور
            showMainApp();
            
            // تحميل صفحة تسجيل الحضور
            navigateTo('attendance');
            
            showToast('تم فتح صفحة تسجيل الحضور', 'info');
        });
    }
}

// تسجيل دخول المدير
function setupAdminLogin() {
    const loginForm = document.getElementById('admin-login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const username = document.getElementById('admin-username').value.trim();
            const password = document.getElementById('admin-password').value.trim();
            
            if (!username || !password) {
                showError('خطأ', 'يرجى ملء جميع الحقول');
                return;
            }
            
            try {
                const { auth } = getFirebase();
                await signInWithEmailAndPassword(auth, username, password);
                
                showToast('تم تسجيل الدخول بنجاح', 'success');
                
            } catch (error) {
                console.error('Login error:', error);
                showError('خطأ في تسجيل الدخول', 'اسم المستخدم أو كلمة المرور غير صحيحة');
            }
        });
        
        // زر إظهار/إخفاء كلمة المرور
        const showPasswordBtn = document.querySelector('.show-password');
        if (showPasswordBtn) {
            showPasswordBtn.addEventListener('click', () => {
                const passwordInput = document.getElementById('admin-password');
                const icon = showPasswordBtn.querySelector('i');
                
                if (passwordInput.type === 'password') {
                    passwordInput.type = 'text';
                    icon.classList.remove('fa-eye');
                    icon.classList.add('fa-eye-slash');
                } else {
                    passwordInput.type = 'password';
                    icon.classList.remove('fa-eye-slash');
                    icon.classList.add('fa-eye');
                }
            });
        }
    }
}

// بحث المعلمين
function setupTeacherSearch() {
    const searchInput = document.getElementById('teacher-search');
    if (searchInput) {
        let searchTimeout;
        
        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(async () => {
                const query = e.target.value.trim();
                if (query.length >= 2) {
                    await searchTeachers(query);
                } else {
                    clearTeachersList();
                }
            }, 300);
        });
    }
}

async function searchTeachers(query) {
    try {
        const { db } = getFirebase();
        
        // جلب جميع المعلمين
        const teachersRef = collection(db, 'teachers');
        const snapshot = await getDocs(teachersRef);
        const teachers = [];
        
        snapshot.forEach(doc => {
            const teacher = doc.data();
            if (teacher.name && teacher.name.includes(query)) {
                teachers.push({
                    id: doc.id,
                    ...teacher
                });
            }
        });
        
        displayTeachers(teachers);
        
    } catch (error) {
        console.error('Error searching teachers:', error);
        showError('خطأ في البحث', 'حدث خطأ أثناء البحث عن المعلمين');
    }
}

function displayTeachers(teachers) {
    const teachersList = document.querySelector('.teachers-list');
    if (!teachersList) return;
    
    if (teachers.length === 0) {
        teachersList.innerHTML = `
            <div class="teacher-item">
                <div class="teacher-avatar">
                    <i class="fas fa-search"></i>
                </div>
                <div class="teacher-info">
                    <h4>لا توجد نتائج</h4>
                    <p>لم يتم العثور على معلمين مطابقين للبحث</p>
                </div>
            </div>
        `;
        return;
    }
    
    teachersList.innerHTML = teachers.slice(0, 5).map(teacher => `
        <div class="teacher-item" data-id="${teacher.id}">
            <div class="teacher-avatar">
                <i class="fas fa-chalkboard-teacher"></i>
            </div>
            <div class="teacher-info">
                <h4>${teacher.name || 'بدون اسم'}</h4>
                <p>${teacher.subject || 'بدون تخصص'}</p>
            </div>
            <button class="btn-sm btn-primary login-teacher-btn" data-id="${teacher.id}">
                <i class="fas fa-sign-in-alt"></i>
            </button>
        </div>
    `).join('');
    
    // إضافة أحداث لأزرار تسجيل دخول المعلم
    document.querySelectorAll('.login-teacher-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const teacherId = btn.dataset.id;
            loginAsTeacher(teacherId);
        });
    });
}

function clearTeachersList() {
    const teachersList = document.querySelector('.teachers-list');
    if (teachersList) {
        teachersList.innerHTML = '';
    }
}

function loginAsTeacher(teacherId) {
    showToast('تسجيل دخول المعلم', 'info');
    showMainApp();
    navigateTo('attendance');
}

// التنقل بين الصفحات
function setupNavigation() {
    const navLinks = document.querySelectorAll('.nav-link');
    
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            
            const page = link.dataset.page;
            if (page) {
                navigateTo(page);
            }
        });
    });
}

// دالة التنقل الرئيسية
function navigateTo(page) {
    console.log('Navigating to:', page);
    
    // تحديث الروابط النشطة
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.dataset.page === page) {
            link.classList.add('active');
        }
    });
    
    // إخفاء جميع الصفحات
    document.querySelectorAll('.page').forEach(pageEl => {
        pageEl.classList.remove('active');
    });
    
    // إظهار الصفحة المطلوبة
    const targetPage = document.getElementById(`${page}-page`);
    if (targetPage) {
        targetPage.classList.add('active');
        
        // تحديث عنوان الصفحة
        updatePageTitle(page);
        
        // تحديث شريط التنقل
        updateBreadcrumb(page);
        
        // تحميل محتوى الصفحة
        loadPageContent(page);
    }
}

function updatePageTitle(page) {
    const pageTitles = {
        'dashboard': 'لوحة التحكم',
        'attendance': 'تسجيل الحضور',
        'records': 'سجلات الحضور',
        'reports': 'التقارير والإحصائيات',
        'students': 'الطلاب',
        'teachers': 'المعلمون',
        'classes': 'الصفوف الدراسية',
        'users': 'المستخدمون',
        'settings': 'إعدادات النظام',
        'backup': 'النسخ الاحتياطي'
    };
    
    const title = pageTitles[page] || 'الصفحة';
    const pageTitle = document.querySelector('.page-title span');
    if (pageTitle) {
        pageTitle.textContent = title;
    }
}

function updateBreadcrumb(page) {
    const breadcrumb = document.getElementById('breadcrumb');
    if (!breadcrumb) return;
    
    const pageNames = {
        'dashboard': 'لوحة التحكم',
        'attendance': 'تسجيل الحضور',
        'records': 'سجلات الحضور',
        'reports': 'التقارير والإحصائيات',
        'students': 'الطلاب',
        'teachers': 'المعلمون',
        'classes': 'الصفوف الدراسية',
        'users': 'المستخدمون',
        'settings': 'إعدادات النظام',
        'backup': 'النسخ الاحتياطي'
    };
    
    breadcrumb.innerHTML = `
        <a href="#dashboard" onclick="navigateTo('dashboard'); return false;">الرئيسية</a>
        <i class="fas fa-chevron-left"></i>
        <span>${pageNames[page] || 'الصفحة'}</span>
    `;
}

async function loadPageContent(page) {
    const pageElement = document.getElementById(`${page}-page`);
    if (!pageElement) return;
    
    // إضافة مؤشر تحميل
    pageElement.innerHTML = `
        <div class="loading-page">
            <div class="loader"></div>
            <p>جاري تحميل المحتوى...</p>
        </div>
    `;
    
    try {
        switch (page) {
            case 'dashboard':
                await loadDashboard();
                break;
                
            case 'teachers':
                await loadTeachersPage();
                break;
                
            case 'students':
                await loadStudentsPage();
                break;
                
            case 'attendance':
                await loadAttendancePage();
                break;
                
            default:
                pageElement.innerHTML = `
                    <div class="empty-page">
                        <div class="school-logo">
                            <i class="fas fa-school"></i>
                        </div>
                        <h2>${pageNames[page] || page}</h2>
                        <p>هذه الصفحة قيد التطوير</p>
                    </div>
                `;
                break;
        }
    } catch (error) {
        console.error(`Error loading page ${page}:`, error);
        pageElement.innerHTML = `
            <div class="error-page">
                <i class="fas fa-exclamation-triangle"></i>
                <h3>خطأ في تحميل الصفحة</h3>
                <p>حدث خطأ أثناء تحميل المحتوى</p>
                <button class="btn btn-primary" onclick="loadPageContent('${page}')">
                    إعادة المحاولة
                </button>
            </div>
        `;
    }
}

async function loadDashboard() {
    const dashboardPage = document.getElementById('dashboard-page');
    if (!dashboardPage) return;
    
    try {
        const { db } = getFirebase();
        
        // جلب الإحصائيات
        const [teachersSnapshot, studentsSnapshot, attendanceSnapshot] = await Promise.all([
            getDocs(collection(db, 'teachers')),
            getDocs(collection(db, 'students')),
            getDocs(collection(db, 'attendance'))
        ]);
        
        const totalTeachers = teachersSnapshot.size;
        const totalStudents = studentsSnapshot.size;
        const today = new Date().toISOString().split('T')[0];
        let todayAttendance = 0;
        
        attendanceSnapshot.forEach(doc => {
            const data = doc.data();
            if (data.date === today) {
                todayAttendance++;
            }
        });
        
        dashboardPage.innerHTML = `
            <div class="dashboard-content">
                <div class="dashboard-header">
                    <h2><i class="fas fa-tachometer-alt"></i> لوحة التحكم</h2>
                    <p>مرحباً ${currentUser?.name || 'بالمدير'}، إليك نظرة عامة على النظام</p>
                </div>
                
                <div class="stats-grid">
                    <div class="stat-card primary">
                        <div class="stat-icon">
                            <i class="fas fa-chalkboard-teacher"></i>
                        </div>
                        <div class="stat-info">
                            <h3>${totalTeachers}</h3>
                            <p>إجمالي المعلمين</p>
                        </div>
                    </div>
                    
                    <div class="stat-card success">
                        <div class="stat-icon">
                            <i class="fas fa-user-graduate"></i>
                        </div>
                        <div class="stat-info">
                            <h3>${totalStudents}</h3>
                            <p>إجمالي الطلاب</p>
                        </div>
                    </div>
                    
                    <div class="stat-card warning">
                        <div class="stat-icon">
                            <i class="fas fa-check-circle"></i>
                        </div>
                        <div class="stat-info">
                            <h3>${todayAttendance}</h3>
                            <p>حضور اليوم</p>
                        </div>
                    </div>
                    
                    <div class="stat-card info">
                        <div class="stat-icon">
                            <i class="fas fa-school"></i>
                        </div>
                        <div class="stat-info">
                            <h3>6</h3>
                            <p>الصفوف الدراسية</p>
                        </div>
                    </div>
                </div>
                
                <div class="dashboard-actions">
                    <div class="action-card">
                        <h4><i class="fas fa-bolt"></i> إجراءات سريعة</h4>
                        <div class="action-buttons">
                            <button class="btn btn-primary" onclick="navigateTo('attendance')">
                                <i class="fas fa-check-circle"></i> تسجيل حضور
                            </button>
                            <button class="btn btn-success" onclick="navigateTo('teachers')">
                                <i class="fas fa-plus"></i> إضافة معلم
                            </button>
                            <button class="btn btn-warning" onclick="navigateTo('students')">
                                <i class="fas fa-user-plus"></i> إضافة طالب
                            </button>
                            <button class="btn btn-info" onclick="navigateTo('reports')">
                                <i class="fas fa-chart-bar"></i> عرض التقارير
                            </button>
                        </div>
                    </div>
                    
                    <div class="activity-card">
                        <h4><i class="fas fa-history"></i> آخر الأنشطة</h4>
                        <div class="activity-list">
                            <div class="activity-item">
                                <i class="fas fa-check-circle success"></i>
                                <div class="activity-info">
                                    <p>تم تسجيل حضور 25 طالب اليوم</p>
                                    <small>قبل 5 دقائق</small>
                                </div>
                            </div>
                            <div class="activity-item">
                                <i class="fas fa-user-plus info"></i>
                                <div class="activity-info">
                                    <p>تم إضافة معلم جديد</p>
                                    <small>قبل ساعتين</small>
                                </div>
                            </div>
                            <div class="activity-item">
                                <i class="fas fa-file-export warning"></i>
                                <div class="activity-info">
                                    <p>تم تصدير تقرير الحضور</p>
                                    <small>قبل يوم</small>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div class="welcome-message">
                    <h3><i class="fas fa-graduation-cap"></i> نظام إدارة الحضور الذكي</h3>
                    <p>مرحباً بك في نظام إدارة الحضور لمدرسة أنس بن مالك. استخدم القائمة الجانبية للوصول إلى جميع الميزات.</p>
                </div>
            </div>
        `;
        
    } catch (error) {
        console.error('Error loading dashboard:', error);
        dashboardPage.innerHTML = `
            <div class="error-page">
                <i class="fas fa-exclamation-triangle"></i>
                <h3>خطأ في تحميل لوحة التحكم</h3>
                <p>حدث خطأ أثناء تحميل الإحصائيات</p>
                <button class="btn btn-primary" onclick="loadDashboard()">
                    إعادة المحاولة
                </button>
            </div>
        `;
    }
}

async function loadTeachersPage() {
    const teachersPage = document.getElementById('teachers-page');
    if (!teachersPage) return;
    
    teachersPage.innerHTML = `
        <div class="teachers-management">
            <div class="page-header animate-fadeInUp">
                <div class="header-content">
                    <h1 class="page-title">
                        <i class="fas fa-chalkboard-teacher"></i>
                        إدارة المعلمين
                    </h1>
                    <p class="page-subtitle">إدارة بيانات المعلمين وتخصصاتهم</p>
                </div>
                <div class="header-actions">
                    <button id="add-teacher-btn" class="btn-primary">
                        <i class="fas fa-plus-circle"></i>
                        إضافة معلم
                    </button>
                    <button id="refresh-teachers" class="btn-info">
                        <i class="fas fa-sync-alt"></i>
                        تحديث
                    </button>
                </div>
            </div>
            
            <div class="management-container">
                <div class="search-box">
                    <input type="text" id="teachers-search" 
                           placeholder="بحث عن معلم بالاسم أو التخصص..." 
                           class="form-control">
                    <i class="fas fa-search"></i>
                </div>
                
                <div class="teachers-list-container" id="teachers-list-container">
                    <div class="loading-teachers">
                        <div class="loader"></div>
                        <p>جاري تحميل قائمة المعلمين...</p>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // تحميل بيانات المعلمين
    await loadTeachersList();
    
    // إضافة أحداث
    document.getElementById('add-teacher-btn')?.addEventListener('click', () => {
        addTeacher();
    });
    
    document.getElementById('refresh-teachers')?.addEventListener('click', () => {
        loadTeachersList();
    });
    
    const searchInput = document.getElementById('teachers-search');
    if (searchInput) {
        let searchTimeout;
        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                filterTeachers(e.target.value);
            }, 300);
        });
    }
}

async function loadTeachersList() {
    const container = document.getElementById('teachers-list-container');
    if (!container) return;
    
    try {
        const { db } = getFirebase();
        const teachersRef = collection(db, 'teachers');
        const snapshot = await getDocs(teachersRef);
        
        const teachers = [];
        snapshot.forEach(doc => {
            teachers.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        if (teachers.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-chalkboard-teacher"></i>
                    <h4>لا يوجد معلمون</h4>
                    <p>لم يتم إضافة أي معلمين بعد</p>
                    <button class="btn btn-primary" id="add-first-teacher">
                        <i class="fas fa-plus"></i> إضافة أول معلم
                    </button>
                </div>
            `;
            
            document.getElementById('add-first-teacher')?.addEventListener('click', () => {
                addTeacher();
            });
            
            return;
        }
        
        container.innerHTML = `
            <div class="teachers-table-container">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>الصورة</th>
                            <th>الاسم</th>
                            <th>التخصص</th>
                            <th>البريد الإلكتروني</th>
                            <th>الهاتف</th>
                            <th>الحالة</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody id="teachers-table-body">
                        ${teachers.map(teacher => `
                            <tr>
                                <td>
                                    <div class="teacher-avatar-table">
                                        <i class="fas fa-user"></i>
                                    </div>
                                </td>
                                <td>${teacher.name || 'بدون اسم'}</td>
                                <td>${getSubjectArabic(teacher.subject) || 'بدون تخصص'}</td>
                                <td>${teacher.email || 'لا يوجد'}</td>
                                <td>${teacher.phone || 'لا يوجد'}</td>
                                <td>
                                    <span class="status-badge ${teacher.status || 'active'}">
                                        ${getStatusText(teacher.status)}
                                    </span>
                                </td>
                                <td>
                                    <div class="table-actions">
                                        <button class="action-btn view" data-id="${teacher.id}" title="عرض">
                                            <i class="fas fa-eye"></i>
                                        </button>
                                        <button class="action-btn edit" data-id="${teacher.id}" title="تعديل">
                                            <i class="fas fa-edit"></i>
                                        </button>
                                        <button class="action-btn delete" data-id="${teacher.id}" title="حذف">
                                            <i class="fas fa-trash"></i>
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        
        // إضافة أحداث للأزرار
        document.querySelectorAll('.action-btn.view').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const teacherId = btn.dataset.id;
                viewTeacher(teacherId);
            });
        });
        
        document.querySelectorAll('.action-btn.edit').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const teacherId = btn.dataset.id;
                editTeacher(teacherId);
            });
        });
        
        document.querySelectorAll('.action-btn.delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const teacherId = btn.dataset.id;
                deleteTeacher(teacherId);
            });
        });
        
    } catch (error) {
        console.error('Error loading teachers list:', error);
        container.innerHTML = `
            <div class="error-state">
                <i class="fas fa-exclamation-triangle"></i>
                <h4>خطأ في تحميل البيانات</h4>
                <p>حدث خطأ أثناء تحميل قائمة المعلمين</p>
                <button class="btn btn-secondary" onclick="loadTeachersList()">
                    <i class="fas fa-redo"></i> إعادة المحاولة
                </button>
            </div>
        `;
    }
}

function filterTeachers(searchTerm) {
    const tableBody = document.getElementById('teachers-table-body');
    if (!tableBody) return;
    
    const rows = tableBody.querySelectorAll('tr');
    searchTerm = searchTerm.toLowerCase();
    
    rows.forEach(row => {
        const name = row.cells[1].textContent.toLowerCase();
        const subject = row.cells[2].textContent.toLowerCase();
        const email = row.cells[3].textContent.toLowerCase();
        
        if (name.includes(searchTerm) || subject.includes(searchTerm) || email.includes(searchTerm)) {
            row.style.display = '';
        } else {
            row.style.display = 'none';
        }
    });
}

async function addTeacher() {
    const { value: formValues } = await Swal.fire({
        title: 'إضافة معلم جديد',
        html: `
            <div class="teacher-form">
                <div class="form-group">
                    <label for="swal-name">الاسم الكامل *</label>
                    <input id="swal-name" class="swal2-input" placeholder="أدخل الاسم الكامل">
                </div>
                <div class="form-group">
                    <label for="swal-email">البريد الإلكتروني</label>
                    <input id="swal-email" type="email" class="swal2-input" placeholder="teacher@school.edu">
                </div>
                <div class="form-group">
                    <label for="swal-phone">رقم الهاتف</label>
                    <input id="swal-phone" class="swal2-input" placeholder="05xxxxxxxx">
                </div>
                <div class="form-group">
                    <label for="swal-subject">التخصص</label>
                    <select id="swal-subject" class="swal2-input">
                        <option value="">اختر التخصص</option>
                        <option value="arabic">اللغة العربية</option>
                        <option value="math">الرياضيات</option>
                        <option value="science">العلوم</option>
                        <option value="english">الإنجليزية</option>
                    </select>
                </div>
            </div>
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: 'حفظ',
        cancelButtonText: 'إلغاء',
        preConfirm: () => {
            const name = document.getElementById('swal-name').value;
            const email = document.getElementById('swal-email').value;
            const phone = document.getElementById('swal-phone').value;
            const subject = document.getElementById('swal-subject').value;
            
            if (!name) {
                Swal.showValidationMessage('الاسم الكامل مطلوب');
                return false;
            }
            
            return { name, email, phone, subject };
        }
    });
    
    if (formValues) {
        try {
            const { db } = getFirebase();
            
            await addDoc(collection(db, 'teachers'), {
                name: formValues.name,
                email: formValues.email || '',
                phone: formValues.phone || '',
                subject: formValues.subject || '',
                status: 'active',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
            
            showToast('تم إضافة المعلم بنجاح', 'success');
            await loadTeachersList();
            
        } catch (error) {
            console.error('Error adding teacher:', error);
            showError('خطأ', 'حدث خطأ أثناء إضافة المعلم');
        }
    }
}

async function viewTeacher(teacherId) {
    try {
        const { db } = getFirebase();
        const teacherDoc = await getDoc(doc(db, 'teachers', teacherId));
        
        if (teacherDoc.exists()) {
            const teacher = teacherDoc.data();
            
            Swal.fire({
                title: teacher.name,
                html: `
                    <div class="teacher-details">
                        <div class="detail-row">
                            <strong>البريد الإلكتروني:</strong> ${teacher.email || 'لا يوجد'}
                        </div>
                        <div class="detail-row">
                            <strong>الهاتف:</strong> ${teacher.phone || 'لا يوجد'}
                        </div>
                        <div class="detail-row">
                            <strong>التخصص:</strong> ${getSubjectArabic(teacher.subject) || 'لا يوجد'}
                        </div>
                        <div class="detail-row">
                            <strong>الحالة:</strong> ${getStatusText(teacher.status)}
                        </div>
                    </div>
                `,
                icon: 'info',
                confirmButtonText: 'تم'
            });
        }
    } catch (error) {
        console.error('Error viewing teacher:', error);
        showError('خطأ', 'حدث خطأ أثناء عرض بيانات المعلم');
    }
}

async function editTeacher(teacherId) {
    try {
        const { db } = getFirebase();
        const teacherDoc = await getDoc(doc(db, 'teachers', teacherId));
        
        if (!teacherDoc.exists()) {
            showError('خطأ', 'المعلم غير موجود');
            return;
        }
        
        const teacher = teacherDoc.data();
        
        const { value: formValues } = await Swal.fire({
            title: 'تعديل بيانات المعلم',
            html: `
                <div class="teacher-form">
                    <div class="form-group">
                        <label for="swal-edit-name">الاسم الكامل *</label>
                        <input id="swal-edit-name" class="swal2-input" value="${teacher.name || ''}" placeholder="أدخل الاسم الكامل">
                    </div>
                    <div class="form-group">
                        <label for="swal-edit-email">البريد الإلكتروني</label>
                        <input id="swal-edit-email" type="email" class="swal2-input" value="${teacher.email || ''}" placeholder="teacher@school.edu">
                    </div>
                    <div class="form-group">
                        <label for="swal-edit-phone">رقم الهاتف</label>
                        <input id="swal-edit-phone" class="swal2-input" value="${teacher.phone || ''}" placeholder="05xxxxxxxx">
                    </div>
                    <div class="form-group">
                        <label for="swal-edit-subject">التخصص</label>
                        <select id="swal-edit-subject" class="swal2-input">
                            <option value="">اختر التخصص</option>
                            <option value="arabic" ${teacher.subject === 'arabic' ? 'selected' : ''}>اللغة العربية</option>
                            <option value="math" ${teacher.subject === 'math' ? 'selected' : ''}>الرياضيات</option>
                            <option value="science" ${teacher.subject === 'science' ? 'selected' : ''}>العلوم</option>
                            <option value="english" ${teacher.subject === 'english' ? 'selected' : ''}>الإنجليزية</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="swal-edit-status">الحالة</label>
                        <select id="swal-edit-status" class="swal2-input">
                            <option value="active" ${teacher.status === 'active' ? 'selected' : ''}>نشط</option>
                            <option value="inactive" ${teacher.status === 'inactive' ? 'selected' : ''}>غير نشط</option>
                        </select>
                    </div>
                </div>
            `,
            focusConfirm: false,
            showCancelButton: true,
            confirmButtonText: 'حفظ التعديلات',
            cancelButtonText: 'إلغاء',
            preConfirm: () => {
                const name = document.getElementById('swal-edit-name').value;
                
                if (!name) {
                    Swal.showValidationMessage('الاسم الكامل مطلوب');
                    return false;
                }
                
                return {
                    name,
                    email: document.getElementById('swal-edit-email').value,
                    phone: document.getElementById('swal-edit-phone').value,
                    subject: document.getElementById('swal-edit-subject').value,
                    status: document.getElementById('swal-edit-status').value
                };
            }
        });
        
        if (formValues) {
            const { db } = getFirebase();
            await updateDoc(doc(db, 'teachers', teacherId), {
                ...formValues,
                updatedAt: serverTimestamp()
            });
            
            showToast('تم تحديث بيانات المعلم بنجاح', 'success');
            await loadTeachersList();
        }
        
    } catch (error) {
        console.error('Error editing teacher:', error);
        showError('خطأ', 'حدث خطأ أثناء تعديل بيانات المعلم');
    }
}

async function deleteTeacher(teacherId) {
    const result = await Swal.fire({
        title: 'تأكيد الحذف',
        text: 'هل أنت متأكد من حذف هذا المعلم؟',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'نعم، احذف',
        cancelButtonText: 'إلغاء',
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6'
    });
    
    if (result.isConfirmed) {
        try {
            const { db } = getFirebase();
            await deleteDoc(doc(db, 'teachers', teacherId));
            
            showToast('تم حذف المعلم بنجاح', 'success');
            await loadTeachersList();
            
        } catch (error) {
            console.error('Error deleting teacher:', error);
            showError('خطأ', 'حدث خطأ أثناء حذف المعلم');
        }
    }
}

async function loadStudentsPage() {
    const studentsPage = document.getElementById('students-page');
    if (!studentsPage) return;
    
    studentsPage.innerHTML = `
        <div class="students-management">
            <div class="page-header animate-fadeInUp">
                <div class="header-content">
                    <h1 class="page-title">
                        <i class="fas fa-user-graduate"></i>
                        إدارة الطلاب
                    </h1>
                    <p class="page-subtitle">إدارة بيانات الطلاب وحضورهم</p>
                </div>
                <div class="header-actions">
                    <button id="add-student-btn" class="btn-primary">
                        <i class="fas fa-plus-circle"></i>
                        إضافة طالب
                    </button>
                </div>
            </div>
            
            <div class="management-container">
                <div class="info-card">
                    <i class="fas fa-info-circle"></i>
                    <p>صفحة إدارة الطلاب قيد التطوير. ستتوفر قريباً.</p>
                </div>
            </div>
        </div>
    `;
}

async function loadAttendancePage() {
    const attendancePage = document.getElementById('attendance-page');
    if (!attendancePage) return;
    
    attendancePage.innerHTML = `
        <div class="attendance-management">
            <div class="page-header animate-fadeInUp">
                <div class="header-content">
                    <h1 class="page-title">
                        <i class="fas fa-check-circle"></i>
                        تسجيل الحضور
                    </h1>
                    <p class="page-subtitle">تسجيل حضور الطلاب في الوقت الحقيقي</p>
                </div>
                <div class="header-actions">
                    <button id="take-attendance" class="btn-success">
                        <i class="fas fa-clipboard-check"></i>
                        بدء التسجيل
                    </button>
                    <button id="view-today" class="btn-info">
                        <i class="fas fa-eye"></i>
                        عرض اليوم
                    </button>
                </div>
            </div>
            
            <div class="attendance-container">
                <div class="attendance-controls">
                    <div class="control-group">
                        <label for="attendance-class">الصف الدراسي:</label>
                        <select id="attendance-class" class="form-control">
                            <option value="">اختر الصف</option>
                            <option value="class1">الصف الأول الابتدائي</option>
                            <option value="class2">الصف الثاني الابتدائي</option>
                            <option value="class3">الصف الثالث الابتدائي</option>
                            <option value="class4">الصف الرابع الابتدائي</option>
                            <option value="class5">الصف الخامس الابتدائي</option>
                            <option value="class6">الصف السادس الابتدائي</option>
                        </select>
                    </div>
                    
                    <div class="control-group">
                        <label for="attendance-date">التاريخ:</label>
                        <input type="date" id="attendance-date" class="form-control" value="${new Date().toISOString().split('T')[0]}">
                    </div>
                    
                    <div class="control-group">
                        <label for="attendance-teacher">المعلم:</label>
                        <select id="attendance-teacher" class="form-control">
                            <option value="">اختر المعلم</option>
                        </select>
                    </div>
                </div>
                
                <div class="attendance-students" id="attendance-students">
                    <div class="empty-attendance">
                        <i class="fas fa-users"></i>
                        <h4>لم يتم اختيار صف بعد</h4>
                        <p>اختر صفاً دراسياً لعرض قائمة الطلاب</p>
                    </div>
                </div>
                
                <div class="attendance-summary" id="attendance-summary">
                    <div class="summary-card">
                        <h4><i class="fas fa-chart-pie"></i> ملخص الحضور</h4>
                        <div class="summary-stats">
                            <div class="stat">
                                <span class="stat-value" id="total-students">0</span>
                                <span class="stat-label">إجمالي الطلاب</span>
                            </div>
                            <div class="stat">
                                <span class="stat-value present" id="present-count">0</span>
                                <span class="stat-label">حاضر</span>
                            </div>
                            <div class="stat">
                                <span class="stat-value absent" id="absent-count">0</span>
                                <span class="stat-label">غائب</span>
                            </div>
                            <div class="stat">
                                <span class="stat-value late" id="late-count">0</span>
                                <span class="stat-label">متأخر</span>
                            </div>
                        </div>
                        <button id="save-attendance" class="btn btn-primary" disabled>
                            <i class="fas fa-save"></i> حفظ الحضور
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // تحميل قائمة المعلمين للاختيار
    await loadTeachersForAttendance();
    
    // إضافة أحداث
    document.getElementById('attendance-class')?.addEventListener('change', (e) => {
        if (e.target.value) {
            loadStudentsForAttendance(e.target.value);
        } else {
            document.getElementById('attendance-students').innerHTML = `
                <div class="empty-attendance">
                    <i class="fas fa-users"></i>
                    <h4>لم يتم اختيار صف بعد</h4>
                    <p>اختر صفاً دراسياً لعرض قائمة الطلاب</p>
                </div>
            `;
        }
    });
    
    document.getElementById('take-attendance')?.addEventListener('click', () => {
        startAttendance();
    });
    
    document.getElementById('save-attendance')?.addEventListener('click', () => {
        saveAttendance();
    });
}

async function loadTeachersForAttendance() {
    try {
        const { db } = getFirebase();
        const teachersRef = collection(db, 'teachers');
        const snapshot = await getDocs(teachersRef);
        
        const select = document.getElementById('attendance-teacher');
        if (!select) return;
        
        select.innerHTML = '<option value="">اختر المعلم</option>';
        
        snapshot.forEach(doc => {
            const teacher = doc.data();
            const option = document.createElement('option');
            option.value = doc.id;
            option.textContent = teacher.name || 'معلم';
            select.appendChild(option);
        });
        
    } catch (error) {
        console.error('Error loading teachers for attendance:', error);
    }
}

async function loadStudentsForAttendance(classId) {
    try {
        const { db } = getFirebase();
        const studentsRef = collection(db, 'students');
        const q = query(studentsRef, where('classId', '==', classId));
        const snapshot = await getDocs(q);
        
        const container = document.getElementById('attendance-students');
        if (!container) return;
        
        if (snapshot.empty) {
            container.innerHTML = `
                <div class="empty-attendance">
                    <i class="fas fa-users"></i>
                    <h4>لا يوجد طلاب</h4>
                    <p>لم يتم إضافة طلاب لهذا الصف بعد</p>
                </div>
            `;
            return;
        }
        
        const students = [];
        snapshot.forEach(doc => {
            students.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        container.innerHTML = `
            <div class="students-list">
                <h4>قائمة الطلاب</h4>
                <div class="students-grid">
                    ${students.map(student => `
                        <div class="student-attendance-card" data-id="${student.id}">
                            <div class="student-info">
                                <div class="student-avatar">
                                    <i class="fas fa-user-graduate"></i>
                                </div>
                                <div class="student-details">
                                    <h5>${student.name || 'طالب'}</h5>
                                    <small>${student.studentId || 'لا يوجد رقم'}</small>
                                </div>
                            </div>
                            <div class="attendance-actions">
                                <button class="attendance-btn present" data-status="حاضر">
                                    <i class="fas fa-check"></i> حاضر
                                </button>
                                <button class="attendance-btn absent" data-status="غائب">
                                    <i class="fas fa-times"></i> غائب
                                </button>
                                <button class="attendance-btn late" data-status="متأخر">
                                    <i class="fas fa-clock"></i> متأخر
                                </button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        
        // تحديث الإحصائيات
        updateAttendanceStats(students.length);
        
        // تمكين زر حفظ الحضور
        document.getElementById('save-attendance').disabled = false;
        
        // إضافة أحداث لأزرار الحضور
        document.querySelectorAll('.attendance-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const card = this.closest('.student-attendance-card');
                const status = this.dataset.status;
                
                // تحديث حالة الطالب
                card.dataset.status = status;
                
                // تحديث مظهر الأزرار
                card.querySelectorAll('.attendance-btn').forEach(b => {
                    b.classList.remove('active');
                });
                this.classList.add('active');
                
                // تحديث الإحصائيات
                updateAttendanceCounts();
            });
        });
        
    } catch (error) {
        console.error('Error loading students for attendance:', error);
        const container = document.getElementById('attendance-students');
        if (container) {
            container.innerHTML = `
                <div class="error-attendance">
                    <i class="fas fa-exclamation-triangle"></i>
                    <h4>خطأ في تحميل الطلاب</h4>
                    <p>حدث خطأ أثناء تحميل قائمة الطلاب</p>
                </div>
            `;
        }
    }
}

function updateAttendanceStats(total) {
    document.getElementById('total-students').textContent = total;
    document.getElementById('present-count').textContent = '0';
    document.getElementById('absent-count').textContent = '0';
    document.getElementById('late-count').textContent = '0';
}

function updateAttendanceCounts() {
    const cards = document.querySelectorAll('.student-attendance-card');
    let present = 0, absent = 0, late = 0;
    
    cards.forEach(card => {
        const status = card.dataset.status;
        if (status === 'حاضر') present++;
        else if (status === 'غائب') absent++;
        else if (status === 'متأخر') late++;
    });
    
    document.getElementById('present-count').textContent = present;
    document.getElementById('absent-count').textContent = absent;
    document.getElementById('late-count').textContent = late;
}

function startAttendance() {
    const classSelect = document.getElementById('attendance-class');
    if (!classSelect.value) {
        showError('خطأ', 'يرجى اختيار صف دراسي أولاً');
        return;
    }
    
    showToast('بدأ تسجيل الحضور', 'info');
    
    // تمكين جميع أزرار الحضور
    document.querySelectorAll('.attendance-btn').forEach(btn => {
        btn.disabled = false;
    });
}

async function saveAttendance() {
    const classId = document.getElementById('attendance-class').value;
    const date = document.getElementById('attendance-date').value;
    const teacherId = document.getElementById('attendance-teacher').value;
    
    if (!classId || !date) {
        showError('خطأ', 'يرجى اختيار الصف والتاريخ');
        return;
    }
    
    const cards = document.querySelectorAll('.student-attendance-card');
    const attendanceRecords = [];
    
    cards.forEach(card => {
        const studentId = card.dataset.id;
        const status = card.dataset.status || 'غائب';
        
        attendanceRecords.push({
            studentId,
            status,
            classId,
            date,
            teacherId,
            timestamp: new Date().toISOString()
        });
    });
    
    try {
        const { db } = getFirebase();
        
        // حفظ كل سجل
        for (const record of attendanceRecords) {
            await addDoc(collection(db, 'attendance'), record);
        }
        
        showToast(`تم حفظ حضور ${attendanceRecords.length} طالب`, 'success');
        
        // إعادة تعيين النموذج
        document.querySelectorAll('.attendance-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        
        updateAttendanceCounts();
        
    } catch (error) {
        console.error('Error saving attendance:', error);
        showError('خطأ', 'حدث خطأ أثناء حفظ الحضور');
    }
}

// تبديل القائمة الجانبية
function setupMenuToggle() {
    const menuToggle = document.getElementById('menu-toggle');
    const sidebar = document.getElementById('sidebar');
    
    if (menuToggle && sidebar) {
        menuToggle.addEventListener('click', () => {
            sidebar.classList.toggle('collapsed');
        });
    }
}

// تبديل السمة
function setupThemeToggle() {
    const themeToggle = document.getElementById('theme-toggle');
    
    if (themeToggle) {
        // تحميل السمة المحفوظة
        const savedTheme = localStorage.getItem('abm_theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        updateThemeIcon(savedTheme);
        
        themeToggle.addEventListener('click', () => {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('abm_theme', newTheme);
            updateThemeIcon(newTheme);
            
            showToast(`تم التبديل إلى الوضع ${newTheme === 'dark' ? 'الداكن' : 'الفاتح'}`, 'info');
        });
    }
}

function updateThemeIcon(theme) {
    const themeIcon = document.querySelector('#theme-toggle i');
    if (themeIcon) {
        if (theme === 'dark') {
            themeIcon.classList.remove('fa-moon');
            themeIcon.classList.add('fa-sun');
            document.querySelector('#theme-toggle span').textContent = 'الوضع الفاتح';
        } else {
            themeIcon.classList.remove('fa-sun');
            themeIcon.classList.add('fa-moon');
            document.querySelector('#theme-toggle span').textContent = 'الوضع الداكن';
        }
    }
}

// تسجيل الخروج
function setupLogout() {
    const logoutBtn = document.querySelector('.logout-btn');
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            const result = await Swal.fire({
                title: 'تسجيل الخروج',
                text: 'هل أنت متأكد من تسجيل الخروج؟',
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'نعم، سجل الخروج',
                cancelButtonText: 'إلغاء'
            });
            
            if (result.isConfirmed) {
                try {
                    const { auth } = getFirebase();
                    await signOut(auth);
                    
                    showToast('تم تسجيل الخروج بنجاح', 'success');
                    
                } catch (error) {
                    console.error('Logout error:', error);
                    showError('خطأ', 'حدث خطأ أثناء تسجيل الخروج');
                }
            }
        });
    }
}

// الإشعارات
function setupNotifications() {
    const notificationBtn = document.getElementById('notification-btn');
    const notificationsPanel = document.getElementById('notifications-panel');
    
    if (notificationBtn && notificationsPanel) {
        notificationBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            notificationsPanel.classList.toggle('hidden');
        });
        
        // إغلاق لوحة الإشعارات عند النقر خارجها
        document.addEventListener('click', (e) => {
            if (!notificationBtn.contains(e.target) && !notificationsPanel.contains(e.target)) {
                notificationsPanel.classList.add('hidden');
            }
        });
        
        // تعليم الكل كمقروء
        const markAllReadBtn = document.querySelector('.mark-all-read');
        if (markAllReadBtn) {
            markAllReadBtn.addEventListener('click', () => {
                document.querySelectorAll('.notification-item').forEach(item => {
                    item.classList.add('read');
                });
                document.querySelector('.badge').textContent = '0';
                showToast('تم تعليم جميع الإشعارات كمقروءة', 'info');
            });
        }
    }
}

// دوال المساعدة
function getSubjectArabic(subject) {
    const subjects = {
        'arabic': 'اللغة العربية',
        'math': 'الرياضيات',
        'science': 'العلوم',
        'english': 'الإنجليزية',
        'islamic': 'التربية الإسلامية'
    };
    return subjects[subject] || subject;
}

function getStatusText(status) {
    const statuses = {
        'active': 'نشط',
        'inactive': 'غير نشط',
        'on-leave': 'في إجازة'
    };
    return statuses[status] || 'نشط';
}

// عرض الإشعارات
function showToast(message, type = 'info') {
    const colors = {
        success: '#10b981',
        error: '#ef4444',
        warning: '#f59e0b',
        info: '#3b82f6'
    };
    
    Toastify({
        text: message,
        duration: 3000,
        gravity: "top",
        position: "left",
        style: {
            background: colors[type] || colors.info,
            borderRadius: "8px",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)"
        },
        className: "toast-arabic",
        rtl: true
    }).showToast();
}

function showError(title, message) {
    Swal.fire({
        title: title,
        text: message,
        icon: 'error',
        confirmButtonText: 'حسناً',
        confirmButtonColor: '#3b82f6'
    });
}

// جعل الدوال متاحة عالمياً للاستخدام في HTML
window.navigateTo = navigateTo;
window.loadPageContent = loadPageContent;
window.loadDashboard = loadDashboard;
window.loadTeachersList = loadTeachersList;
window.loginAsTeacher = loginAsTeacher;

console.log('✅ script.js loaded successfully');
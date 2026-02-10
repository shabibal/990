// admin-management.js - نظام الإدارة الاحترافي الكامل
import { 
    getFirebase, 
    collection, 
    doc, 
    getDocs, 
    addDoc, 
    updateDoc, 
    deleteDoc, 
    query, 
    where, 
    serverTimestamp,
    getDoc,
    setDoc,
    orderBy,
    writeBatch,
    onSnapshot
} from './firebase-config.js';
class AdminManagement {
    constructor() {
        this.db = getFirebase().db;
        this.currentUser = null;
        this.currentPage = 1;
        this.itemsPerPage = 10;
        this.searchTerm = '';
        this.filters = {};
        this.settings = {};
        this.realtimeListeners = new Map();
        this.selectedTeachers = new Set();
        this.selectedStudents = new Set();
    }

    async initialize(user) {
        this.currentUser = user;
        console.log('🚀 Admin Management initialized for:', user.name);
        
        // تحميل الإعدادات
        await this.loadSettings();
        
        return this;
    }

    // ==================== إدارة المعلمين المحسنة ====================
    async loadEnhancedTeachersManagement(pageElement) {
        try {
            // عرض واجهة المعلمين المحسنة
            pageElement.innerHTML = await this.createEnhancedTeachersManagementUI();
            
            // تحميل البيانات
            await this.loadTeachersData();
            
            // إعداد الأحداث
            this.setupEnhancedTeachersEvents();
            
            // تحميل الإحصائيات
            await this.loadTeachersStatistics();
            
            // بدء تحديث الوقت الحقيقي
            this.setupTeachersRealtimeListener();
            
            console.log('✅ Enhanced teachers management loaded successfully');
            
        } catch (error) {
            console.error('Error loading enhanced teachers management:', error);
            pageElement.innerHTML = this.createErrorState('حدث خطأ في تحميل إدارة المعلمين', error.message);
            throw error;
        }
    }

    async createEnhancedTeachersManagementUI() {
        // تحميل الصفوف للاستخدام في الفلاتر
        const classes = await this.loadClassesForFilter();
        
        return `
            <div class="page-header animate-fadeInUp">
                <div class="header-content">
                    <h1 class="page-title">
                        <i class="fas fa-chalkboard-teacher"></i>
                        إدارة المعلمين المتقدمة
                    </h1>
                    <p class="page-subtitle">إدارة كاملة لبيانات المعلمين وتخصصاتهم وصفوفهم</p>
                </div>
                <div class="header-actions">
                    <button id="quick-add-teacher" class="btn-primary">
                        <i class="fas fa-plus-circle"></i>
                        إضافة معلم
                    </button>
                    <button id="bulk-actions" class="btn-secondary" style="display: none;">
                        <i class="fas fa-tasks"></i>
                        <span id="selected-count">0</span> إجراءات
                    </button>
                    <button id="export-teachers" class="btn-success">
                        <i class="fas fa-file-export"></i>
                        تصدير
                    </button>
                    <button id="refresh-teachers" class="btn-info">
                        <i class="fas fa-sync-alt"></i>
                        تحديث
                    </button>
                </div>
            </div>

            <div class="management-container enhanced">
                <!-- لوحة التحكم السريعة -->
                <div class="quick-controls">
                    <div class="search-box enhanced">
                        <input type="text" id="teacher-search-input" 
                               placeholder="بحث بالاسم، التخصص، البريد..." 
                               class="form-control" autocomplete="off">
                        <i class="fas fa-search"></i>
                        <div class="search-suggestions hidden" id="search-suggestions"></div>
                    </div>
                    
                    <div class="filter-controls">
                        <div class="filter-group">
                            <label for="filter-status">حالة المعلم:</label>
                            <select id="filter-status" class="form-control-sm">
                                <option value="all">الكل</option>
                                <option value="active">نشط</option>
                                <option value="inactive">غير نشط</option>
                                <option value="on-leave">في إجازة</option>
                            </select>
                        </div>
                        
                        <div class="filter-group">
                            <label for="filter-subject">التخصص:</label>
                            <select id="filter-subject" class="form-control-sm">
                                <option value="all">الكل</option>
                                <option value="arabic">اللغة العربية</option>
                                <option value="math">الرياضيات</option>
                                <option value="science">العلوم</option>
                                <option value="english">الإنجليزية</option>
                                <option value="islamic">التربية الإسلامية</option>
                            </select>
                        </div>
                        
                        <div class="filter-group">
                            <label for="filter-class">الصف الدراسي:</label>
                            <select id="filter-class" class="form-control-sm">
                                <option value="all">الكل</option>
                                ${classes.map(cls => `<option value="${cls.id}">${cls.name}</option>`).join('')}
                            </select>
                        </div>
                        
                        <button id="clear-filters" class="btn-sm btn-secondary">
                            <i class="fas fa-filter"></i> مسح الفلاتر
                        </button>
                    </div>
                </div>

                <!-- بطاقات الإحصائيات -->
                <div class="stats-cards">
                    <div class="stat-card mini primary">
                        <div class="stat-icon">
                            <i class="fas fa-users"></i>
                        </div>
                        <div class="stat-info">
                            <h3 id="total-teachers">0</h3>
                            <p>إجمالي المعلمين</p>
                        </div>
                        <div class="stat-trend up">
                            <i class="fas fa-arrow-up"></i>
                            <span>12%</span>
                        </div>
                    </div>
                    
                    <div class="stat-card mini success">
                        <div class="stat-icon">
                            <i class="fas fa-user-check"></i>
                        </div>
                        <div class="stat-info">
                            <h3 id="active-teachers">0</h3>
                            <p>معلمون نشطون</p>
                        </div>
                        <div class="stat-trend up">
                            <i class="fas fa-arrow-up"></i>
                            <span>8%</span>
                        </div>
                    </div>
                    
                    <div class="stat-card mini warning">
                        <div class="stat-icon">
                            <i class="fas fa-graduation-cap"></i>
                        </div>
                        <div class="stat-info">
                            <h3 id="total-subjects">0</h3>
                            <p>تخصص</p>
                        </div>
                        <div class="stat-trend stable">
                            <i class="fas fa-minus"></i>
                            <span>0%</span>
                        </div>
                    </div>
                    
                    <div class="stat-card mini info">
                        <div class="stat-icon">
                            <i class="fas fa-school"></i>
                        </div>
                        <div class="stat-info">
                            <h3 id="avg-experience">0</h3>
                            <p>متوسط الخبرة</p>
                        </div>
                        <div class="stat-trend up">
                            <i class="fas fa-arrow-up"></i>
                            <span>5%</span>
                        </div>
                    </div>
                </div>

                <!-- جدول المعلمين المتقدم -->
                <div class="enhanced-table-container">
                    <div class="table-header">
                        <h3><i class="fas fa-list"></i> قائمة المعلمين</h3>
                        <div class="table-actions">
                            <div class="table-info">
                                <span id="teachers-count">0</span> معلم | 
                                <span id="filtered-count">0</span> مُعرض
                            </div>
                            <div class="view-toggle">
                                <button class="view-btn active" data-view="grid" title="عرض شبكي">
                                    <i class="fas fa-th-large"></i>
                                </button>
                                <button class="view-btn" data-view="list" title="عرض جدول">
                                    <i class="fas fa-list"></i>
                                </button>
                                <button class="view-btn" data-view="compact" title="عرض مدمج">
                                    <i class="fas fa-th"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                    
                    <!-- عرض الشبكة -->
                    <div class="teachers-grid-view active" id="teachers-grid-view">
                        <div class="teachers-grid" id="teachers-grid">
                            <div class="loading-state">
                                <div class="loader"></div>
                                <p>جاري تحميل المعلمين...</p>
                            </div>
                        </div>
                    </div>
                    
                    <!-- عرض القائمة -->
                    <div class="teachers-list-view" id="teachers-list-view">
                        <div class="table-responsive">
                            <table class="enhanced-data-table">
                                <thead>
                                    <tr>
                                        <th width="50">
                                            <input type="checkbox" id="select-all-teachers">
                                        </th>
                                        <th width="80">الصورة</th>
                                        <th>الاسم</th>
                                        <th>التخصص</th>
                                        <th>البريد</th>
                                        <th>الهاتف</th>
                                        <th>الخبرة</th>
                                        <th>الصفوف</th>
                                        <th>الحالة</th>
                                        <th width="180">الإجراءات</th>
                                    </tr>
                                </thead>
                                <tbody id="teachers-table-body">
                                    <tr>
                                        <td colspan="10" class="text-center">
                                            <div class="loading-state">
                                                <div class="loader"></div>
                                                <p>جاري تحميل المعلمين...</p>
                                            </div>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                    
                    <!-- عرض المدمج -->
                    <div class="teachers-compact-view" id="teachers-compact-view">
                        <div class="compact-list" id="teachers-compact-list">
                            <!-- سيتم تعبئتها ديناميكياً -->
                        </div>
                    </div>
                    
                    <!-- الترقيم -->
                    <div class="pagination-container">
                        <div class="pagination-info">
                            عرض 
                            <select id="items-per-page" class="form-control-sm">
                                <option value="10">10</option>
                                <option value="25">25</option>
                                <option value="50">50</option>
                                <option value="100">100</option>
                            </select> 
                            عنصر في الصفحة
                        </div>
                        <div class="pagination-controls">
                            <button class="pagination-btn" id="first-page" disabled title="الصفحة الأولى">
                                <i class="fas fa-angle-double-right"></i>
                            </button>
                            <button class="pagination-btn" id="prev-page" disabled title="الصفحة السابقة">
                                <i class="fas fa-chevron-right"></i>
                            </button>
                            <span class="page-numbers" id="page-numbers">
                                <span class="page-number active">1</span>
                            </span>
                            <button class="pagination-btn" id="next-page" title="الصفحة التالية">
                                <i class="fas fa-chevron-left"></i>
                            </button>
                            <button class="pagination-btn" id="last-page" title="الصفحة الأخيرة">
                                <i class="fas fa-angle-double-left"></i>
                            </button>
                        </div>
                        <div class="pagination-stats">
                            صفحة <span id="current-page-display">1</span> من <span id="total-pages">1</span>
                        </div>
                    </div>
                </div>

                <!-- لوحة المعلومات الجانبية -->
                <div class="side-panel collapsed" id="teacher-side-panel">
                    <div class="panel-header">
                        <h4><i class="fas fa-info-circle"></i> معلومات المعلم</h4>
                        <div class="panel-actions">
                            <button class="panel-action-btn" id="toggle-panel" title="تكبير/تصغير">
                                <i class="fas fa-expand-alt"></i>
                            </button>
                            <button class="panel-action-btn close-panel" title="إغلاق">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                    </div>
                    <div class="panel-content">
                        <div class="teacher-details-preview" id="teacher-preview">
                            <div class="preview-loading">
                                <div class="loader-small"></div>
                                <p>حدد معلم لعرض التفاصيل</p>
                            </div>
                        </div>
                        
                        <div class="quick-tools">
                            <h5><i class="fas fa-tools"></i> أدوات سريعة</h5>
                            <div class="tools-grid">
                                <button class="tool-btn" onclick="adminManager.generateTeacherReport()" title="تقرير PDF">
                                    <i class="fas fa-file-pdf"></i>
                                    <span>تقرير</span>
                                </button>
                                <button class="tool-btn" onclick="adminManager.sendMessageToTeacher()" title="إرسال رسالة">
                                    <i class="fas fa-envelope"></i>
                                    <span>رسالة</span>
                                </button>
                                <button class="tool-btn" onclick="adminManager.assignClassesToSelected()" title="تعيين صفوف">
                                    <i class="fas fa-tasks"></i>
                                    <span>تعيين</span>
                                </button>
                                <button class="tool-btn" onclick="adminManager.printTeacherCard()" title="طباعة بطاقة">
                                    <i class="fas fa-print"></i>
                                    <span>بطاقة</span>
                                </button>
                                <button class="tool-btn" onclick="adminManager.viewAttendanceHistory()" title="سجل الحضور">
                                    <i class="fas fa-history"></i>
                                    <span>حضور</span>
                                </button>
                                <button class="tool-btn" onclick="adminManager.resetTeacherPassword()" title="إعادة تعيين كلمة المرور">
                                    <i class="fas fa-key"></i>
                                    <span>كلمة مرور</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- مودال إضافة/تعديل معلم متقدم -->
            <div id="enhanced-teacher-modal" class="modal enhanced hidden">
                <div class="modal-overlay"></div>
                <div class="modal-dialog">
                    <div class="modal-content enhanced">
                        <div class="modal-header">
                            <h3 id="enhanced-modal-title">
                                <i class="fas fa-chalkboard-teacher"></i>
                                <span>إضافة معلم جديد</span>
                            </h3>
                            <div class="modal-actions">
                                <button class="modal-btn save-btn">
                                    <i class="fas fa-save"></i> حفظ
                                </button>
                                <button class="modal-btn close-modal-btn">&times;</button>
                            </div>
                        </div>
                        <div class="modal-body">
                            <div class="form-wizard">
                                <div class="wizard-steps">
                                    <div class="wizard-step active" data-step="1">
                                        <div class="step-number">1</div>
                                        <div class="step-info">
                                            <i class="fas fa-user"></i>
                                            <span>المعلومات الأساسية</span>
                                        </div>
                                    </div>
                                    <div class="wizard-step" data-step="2">
                                        <div class="step-number">2</div>
                                        <div class="step-info">
                                            <i class="fas fa-graduation-cap"></i>
                                            <span>التخصص والمؤهل</span>
                                        </div>
                                    </div>
                                    <div class="wizard-step" data-step="3">
                                        <div class="step-number">3</div>
                                        <div class="step-info">
                                            <i class="fas fa-school"></i>
                                            <span>الصفوف والإعدادات</span>
                                        </div>
                                    </div>
                                </div>
                                
                                <form id="enhanced-teacher-form">
                                    <div class="wizard-content">
                                        <!-- الخطوة 1: المعلومات الأساسية -->
                                        <div class="wizard-pane active" data-step="1">
                                            <div class="form-grid">
                                                <div class="form-group">
                                                    <label for="teacher-name">
                                                        <i class="fas fa-user"></i>
                                                        الاسم الكامل *
                                                    </label>
                                                    <input type="text" id="teacher-name" class="form-control" required
                                                           placeholder="أدخل الاسم الكامل">
                                                    <div class="form-hint">الاسم كما يظهر في السجلات الرسمية</div>
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-id">
                                                        <i class="fas fa-id-card"></i>
                                                        رقم الهوية الوطنية
                                                    </label>
                                                    <input type="text" id="teacher-id" class="form-control"
                                                           placeholder="١٠٠٠٠٠٠٠٠٠" pattern="[0-9]{10}"
                                                           title="10 أرقام فقط">
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-email">
                                                        <i class="fas fa-envelope"></i>
                                                        البريد الإلكتروني *
                                                    </label>
                                                    <input type="email" id="teacher-email" class="form-control" required
                                                           placeholder="teacher@school.edu">
                                                    <div class="form-hint">سيتم استخدامه لتسجيل الدخول</div>
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-phone">
                                                        <i class="fas fa-phone"></i>
                                                        رقم الهاتف *
                                                    </label>
                                                    <div class="phone-input">
                                                        <span class="country-code">+966</span>
                                                        <input type="tel" id="teacher-phone" class="form-control" required
                                                               placeholder="٥٠١٢٣٤٥٦٧" pattern="[0-9]{9}"
                                                               title="9 أرقام فقط">
                                                    </div>
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-gender">
                                                        <i class="fas fa-venus-mars"></i>
                                                        الجنس *
                                                    </label>
                                                    <div class="gender-select">
                                                        <label class="gender-option">
                                                            <input type="radio" name="teacher-gender" value="male" checked required>
                                                            <span class="gender-label">
                                                                <i class="fas fa-male"></i>
                                                                ذكر
                                                            </span>
                                                        </label>
                                                        <label class="gender-option">
                                                            <input type="radio" name="teacher-gender" value="female" required>
                                                            <span class="gender-label">
                                                                <i class="fas fa-female"></i>
                                                                أنثى
                                                            </span>
                                                        </label>
                                                    </div>
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-birthdate">
                                                        <i class="fas fa-birthday-cake"></i>
                                                        تاريخ الميلاد
                                                    </label>
                                                    <input type="date" id="teacher-birthdate" class="form-control"
                                                           max="${new Date().toISOString().split('T')[0]}">
                                                </div>
                                                
                                                <div class="form-group full-width">
                                                    <label for="teacher-address">
                                                        <i class="fas fa-map-marker-alt"></i>
                                                        العنوان
                                                    </label>
                                                    <textarea id="teacher-address" class="form-control" rows="2"
                                                              placeholder="أدخل العنوان الكامل"></textarea>
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-photo">
                                                        <i class="fas fa-camera"></i>
                                                        صورة شخصية
                                                    </label>
                                                    <div class="photo-upload">
                                                        <div class="photo-preview" id="photo-preview">
                                                            <i class="fas fa-user-circle"></i>
                                                            <span>لم يتم اختيار صورة</span>
                                                        </div>
                                                        <div class="upload-actions">
                                                            <input type="file" id="teacher-photo" accept="image/*" 
                                                                   class="hidden" onchange="adminManager.previewPhoto(this)">
                                                            <button type="button" class="btn-sm btn-secondary" 
                                                                    onclick="document.getElementById('teacher-photo').click()">
                                                                <i class="fas fa-upload"></i> رفع صورة
                                                            </button>
                                                            <button type="button" class="btn-sm btn-danger" 
                                                                    onclick="adminManager.removePhoto()">
                                                                <i class="fas fa-trash"></i> حذف
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <!-- الخطوة 2: التخصص والمؤهل -->
                                        <div class="wizard-pane" data-step="2">
                                            <div class="form-grid">
                                                <div class="form-group">
                                                    <label for="teacher-subject">
                                                        <i class="fas fa-book"></i>
                                                        التخصص الرئيسي *
                                                    </label>
                                                    <select id="teacher-subject" class="form-control" required>
                                                        <option value="">-- اختر التخصص --</option>
                                                        <option value="arabic">اللغة العربية</option>
                                                        <option value="math">الرياضيات</option>
                                                        <option value="science">العلوم</option>
                                                        <option value="english">اللغة الإنجليزية</option>
                                                        <option value="islamic">التربية الإسلامية</option>
                                                        <option value="history">الاجتماعيات</option>
                                                        <option value="art">الفنون</option>
                                                        <option value="sport">التربية البدنية</option>
                                                        <option value="computer">الحاسب الآلي</option>
                                                        <option value="physics">الفيزياء</option>
                                                        <option value="chemistry">الكيمياء</option>
                                                    </select>
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-secondary-subject">
                                                        <i class="fas fa-book-open"></i>
                                                        تخصص ثانوي
                                                    </label>
                                                    <select id="teacher-secondary-subject" class="form-control">
                                                        <option value="">-- اختر تخصص ثانوي --</option>
                                                        <option value="arabic">اللغة العربية</option>
                                                        <option value="math">الرياضيات</option>
                                                        <option value="science">العلوم</option>
                                                        <option value="english">اللغة الإنجليزية</option>
                                                        <option value="islamic">التربية الإسلامية</option>
                                                        <option value="history">الاجتماعيات</option>
                                                        <option value="art">الفنون</option>
                                                        <option value="sport">التربية البدنية</option>
                                                        <option value="computer">الحاسب الآلي</option>
                                                        <option value="physics">الفيزياء</option>
                                                        <option value="chemistry">الكيمياء</option>
                                                    </select>
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-qualification">
                                                        <i class="fas fa-graduation-cap"></i>
                                                        المؤهل العلمي *
                                                    </label>
                                                    <select id="teacher-qualification" class="form-control" required>
                                                        <option value="">-- اختر المؤهل --</option>
                                                        <option value="bachelor">بكالوريوس</option>
                                                        <option value="master">ماجستير</option>
                                                        <option value="phd">دكتوراه</option>
                                                        <option value="diploma">دبلوم</option>
                                                        <option value="other">أخرى</option>
                                                    </select>
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-experience">
                                                        <i class="fas fa-award"></i>
                                                        سنوات الخبرة *
                                                    </label>
                                                    <div class="experience-input">
                                                        <input type="range" id="experience-range" min="0" max="40" value="0">
                                                        <div class="experience-display">
                                                            <input type="number" id="teacher-experience" class="form-control" 
                                                                   min="0" max="40" value="0" required>
                                                            <span>سنة</span>
                                                        </div>
                                                    </div>
                                                    <div class="experience-labels">
                                                        <span>0</span>
                                                        <span>10</span>
                                                        <span>20</span>
                                                        <span>30</span>
                                                        <span>40</span>
                                                    </div>
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-certifications">
                                                        <i class="fas fa-certificate"></i>
                                                        الشهادات والدورات
                                                    </label>
                                                    <div class="certifications-input">
                                                        <input type="text" id="certification-input" class="form-control" 
                                                               placeholder="أدخل شهادة ثم اضغط Enter">
                                                        <div class="certifications-tags" id="certifications-tags"></div>
                                                    </div>
                                                </div>
                                                
                                                <div class="form-group full-width">
                                                    <label for="teacher-skills">
                                                        <i class="fas fa-star"></i>
                                                        المهارات والخبرات
                                                    </label>
                                                    <div class="skills-input">
                                                        <input type="text" id="skill-input" class="form-control" 
                                                               placeholder="أضف مهارة ثم اضغط Enter">
                                                        <div class="skills-tags" id="skills-tags"></div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <!-- الخطوة 3: الصفوف والإعدادات -->
                                        <div class="wizard-pane" data-step="3">
                                            <div class="form-grid">
                                                <div class="form-group full-width">
                                                    <label for="teacher-classes">
                                                        <i class="fas fa-school"></i>
                                                        الصفوف المكلف بها
                                                    </label>
                                                    <div class="classes-selector">
                                                        <div class="available-classes">
                                                            <h5><i class="fas fa-list"></i> الصفوف المتاحة</h5>
                                                            <div class="classes-list" id="available-classes">
                                                                <div class="loading-classes">
                                                                    <div class="loader-small"></div>
                                                                    <p>جاري تحميل الصفوف...</p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div class="selection-actions">
                                                            <button type="button" class="btn-select-all" title="اختيار الكل">
                                                                <i class="fas fa-angle-double-left"></i>
                                                            </button>
                                                            <button type="button" class="btn-move-right" title="نقل المختار">
                                                                <i class="fas fa-chevron-left"></i>
                                                            </button>
                                                            <button type="button" class="btn-move-left" title="إلغاء المختار">
                                                                <i class="fas fa-chevron-right"></i>
                                                            </button>
                                                            <button type="button" class="btn-deselect-all" title="إلغاء الكل">
                                                                <i class="fas fa-angle-double-right"></i>
                                                            </button>
                                                        </div>
                                                        <div class="selected-classes">
                                                            <h5><i class="fas fa-check-circle"></i> الصفوف المختارة</h5>
                                                            <div class="classes-list" id="selected-classes">
                                                                <!-- سيتم تعبئتها -->
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-status">
                                                        <i class="fas fa-circle"></i>
                                                        الحالة *
                                                    </label>
                                                    <select id="teacher-status" class="form-control" required>
                                                        <option value="active" selected>نشط</option>
                                                        <option value="inactive">غير نشط</option>
                                                        <option value="on-leave">في إجازة</option>
                                                        <option value="suspended">موقوف</option>
                                                        <option value="retired">متقاعد</option>
                                                    </select>
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-employment-type">
                                                        <i class="fas fa-briefcase"></i>
                                                        نوع التوظيف *
                                                    </label>
                                                    <select id="teacher-employment-type" class="form-control" required>
                                                        <option value="full-time" selected>دوام كامل</option>
                                                        <option value="part-time">دوام جزئي</option>
                                                        <option value="contract">عقد</option>
                                                        <option value="substitute">بديل</option>
                                                        <option value="visiting">زيارة</option>
                                                    </select>
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-salary">
                                                        <i class="fas fa-money-bill-wave"></i>
                                                        الراتب الشهري
                                                    </label>
                                                    <div class="salary-input">
                                                        <input type="number" id="teacher-salary" class="form-control" 
                                                               min="0" step="100" placeholder="٠">
                                                        <span class="currency">ر.س</span>
                                                    </div>
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-start-date">
                                                        <i class="fas fa-calendar-plus"></i>
                                                        تاريخ البدء *
                                                    </label>
                                                    <input type="date" id="teacher-start-date" class="form-control" required>
                                                </div>
                                                
                                                <div class="form-group">
                                                    <label for="teacher-contract-end">
                                                        <i class="fas fa-calendar-times"></i>
                                                        نهاية العقد
                                                    </label>
                                                    <input type="date" id="teacher-contract-end" class="form-control">
                                                </div>
                                                
                                                <div class="form-group full-width">
                                                    <label for="teacher-notes">
                                                        <i class="fas fa-sticky-note"></i>
                                                        ملاحظات إضافية
                                                    </label>
                                                    <textarea id="teacher-notes" class="form-control" rows="3"
                                                              placeholder="ملاحظات حول المعلم..."></textarea>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <div class="wizard-navigation">
                                        <button type="button" class="btn-secondary" id="prev-step">
                                            <i class="fas fa-arrow-right"></i>
                                            السابق
                                        </button>
                                        <div class="wizard-progress">
                                            <div class="progress-bar">
                                                <div class="progress-fill" style="width: 33%"></div>
                                            </div>
                                            <span class="progress-text">الخطوة <span id="current-step">1</span> من 3</span>
                                        </div>
                                        <button type="button" class="btn-primary" id="next-step">
                                            التالي
                                            <i class="fas fa-arrow-left"></i>
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- مودال حذف متعدد -->
            <div id="bulk-delete-modal" class="modal hidden">
                <div class="modal-overlay"></div>
                <div class="modal-dialog modal-sm">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h3><i class="fas fa-trash"></i> حذف متعدد</h3>
                            <button class="modal-btn close-modal-btn">&times;</button>
                        </div>
                        <div class="modal-body">
                            <div class="delete-icon">
                                <i class="fas fa-exclamation-triangle"></i>
                            </div>
                            <h4>تأكيد الحذف</h4>
                            <p>هل أنت متأكد من حذف <span id="selected-count" class="highlight">0</span> معلم؟</p>
                            <p class="warning-text">هذا الإجراء لا يمكن التراجع عنه وسيتم حذف جميع البيانات المرتبطة.</p>
                            <div class="modal-actions">
                                <button class="btn-danger" id="confirm-bulk-delete">
                                    <i class="fas fa-trash"></i> نعم، احذف
                                </button>
                                <button class="btn-secondary close-modal-btn">إلغاء</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- مودال تعيين صفوف -->
            <div id="assign-classes-modal" class="modal hidden">
                <div class="modal-overlay"></div>
                <div class="modal-dialog">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h3><i class="fas fa-tasks"></i> تعيين صفوف لمعلم</h3>
                            <button class="modal-btn close-modal-btn">&times;</button>
                        </div>
                        <div class="modal-body">
                            <div class="assign-teacher-info">
                                <div class="teacher-avatar-small">
                                    <i class="fas fa-user"></i>
                                </div>
                                <div class="teacher-info">
                                    <h4 id="assign-teacher-name">...</h4>
                                    <p id="assign-teacher-subject">...</p>
                                </div>
                            </div>
                            
                            <div class="form-group">
                                <label>الصفوف المتاحة:</label>
                                <div class="classes-assignment">
                                    <div class="available-classes-list" id="assign-classes-list">
                                        <!-- سيتم تعبئتها -->
                                    </div>
                                </div>
                            </div>
                            
                            <div class="modal-actions">
                                <button class="btn-primary" id="save-assignment">
                                    <i class="fas fa-save"></i> حفظ التعيين
                                </button>
                                <button class="btn-secondary close-modal-btn">إلغاء</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- مودال تصدير البيانات -->
            <div id="export-modal" class="modal hidden">
                <div class="modal-overlay"></div>
                <div class="modal-dialog">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h3><i class="fas fa-file-export"></i> تصدير بيانات المعلمين</h3>
                            <button class="modal-btn close-modal-btn">&times;</button>
                        </div>
                        <div class="modal-body">
                            <div class="export-options">
                                <div class="option-group">
                                    <h4><i class="fas fa-filter"></i> نطاق التصدير</h4>
                                    <div class="radio-group">
                                        <label class="radio-option">
                                            <input type="radio" name="export-range" value="all" checked>
                                            <span class="radio-label">جميع المعلمين</span>
                                        </label>
                                        <label class="radio-option">
                                            <input type="radio" name="export-range" value="filtered">
                                            <span class="radio-label">المعلمين المطابقين للفلاتر</span>
                                        </label>
                                        <label class="radio-option">
                                            <input type="radio" name="export-range" value="selected">
                                            <span class="radio-label">المعلمين المختارين (<span id="export-selected-count">0</span>)</span>
                                        </label>
                                    </div>
                                </div>
                                
                                <div class="option-group">
                                    <h4><i class="fas fa-file-alt"></i> تنسيق الملف</h4>
                                    <div class="radio-group">
                                        <label class="radio-option">
                                            <input type="radio" name="export-format" value="csv" checked>
                                            <span class="radio-label">
                                                <i class="fas fa-file-csv"></i>
                                                CSV (Excel)
                                            </span>
                                        </label>
                                        <label class="radio-option">
                                            <input type="radio" name="export-format" value="pdf">
                                            <span class="radio-label">
                                                <i class="fas fa-file-pdf"></i>
                                                PDF (تقرير)
                                            </span>
                                        </label>
                                        <label class="radio-option">
                                            <input type="radio" name="export-format" value="json">
                                            <span class="radio-label">
                                                <i class="fas fa-file-code"></i>
                                                JSON (نسخة احتياطية)
                                            </span>
                                        </label>
                                    </div>
                                </div>
                                
                                <div class="option-group">
                                    <h4><i class="fas fa-columns"></i> الحقول المطلوبة</h4>
                                    <div class="checkbox-group">
                                        <label class="checkbox-option">
                                            <input type="checkbox" name="export-fields" value="basic" checked>
                                            <span class="checkbox-label">المعلومات الأساسية</span>
                                        </label>
                                        <label class="checkbox-option">
                                            <input type="checkbox" name="export-fields" value="contact" checked>
                                            <span class="checkbox-label">معلومات الاتصال</span>
                                        </label>
                                        <label class="checkbox-option">
                                            <input type="checkbox" name="export-fields" value="professional" checked>
                                            <span class="checkbox-label">المعلومات المهنية</span>
                                        </label>
                                        <label class="checkbox-option">
                                            <input type="checkbox" name="export-fields" value="classes">
                                            <span class="checkbox-label">الصفوف المكلف بها</span>
                                        </label>
                                        <label class="checkbox-option">
                                            <input type="checkbox" name="export-fields" value="attendance">
                                            <span class="checkbox-label">إحصائيات الحضور</span>
                                        </label>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="modal-actions">
                                <button class="btn-success" id="start-export">
                                    <i class="fas fa-download"></i> بدء التصدير
                                </button>
                                <button class="btn-secondary close-modal-btn">إلغاء</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- مودال تقرير المعلم -->
            <div id="teacher-report-modal" class="modal hidden">
                <div class="modal-overlay"></div>
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h3><i class="fas fa-file-pdf"></i> تقرير المعلم</h3>
                            <div class="modal-actions">
                                <button class="modal-btn" id="print-report">
                                    <i class="fas fa-print"></i>
                                </button>
                                <button class="modal-btn" id="download-report">
                                    <i class="fas fa-download"></i>
                                </button>
                                <button class="modal-btn close-modal-btn">&times;</button>
                            </div>
                        </div>
                        <div class="modal-body">
                            <div class="report-content" id="report-content">
                                <!-- سيتم تعبئتها -->
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    async loadClassesForFilter() {
        try {
            const classesSnapshot = await getDocs(collection(this.db, "classes"));
            const classes = [];
            
            classesSnapshot.forEach(doc => {
                classes.push({
                    id: doc.id,
                    name: doc.data().name
                });
            });
            
            return classes;
        } catch (error) {
            console.error('Error loading classes for filter:', error);
            return [];
        }
    }

    async loadTeachersData() {
        try {
            const teachersGrid = document.getElementById('teachers-grid');
            const teachersTable = document.getElementById('teachers-table-body');
            const teachersCompact = document.getElementById('teachers-compact-list');
            
            // إظهار حالة التحميل
            const loadingHTML = this.createLoadingState();
            if (teachersGrid) teachersGrid.innerHTML = loadingHTML;
            if (teachersTable) teachersTable.innerHTML = `<tr><td colspan="10">${loadingHTML}</td></tr>`;
            if (teachersCompact) teachersCompact.innerHTML = loadingHTML;
            
            // جلب البيانات مع الفلترة
            const teachersQuery = this.buildTeachersQuery();
            const teachersSnapshot = await getDocs(teachersQuery);
            
            const teachers = [];
            teachersSnapshot.forEach(doc => {
                teachers.push({
                    id: doc.id,
                    ...doc.data()
                });
            });
            
            // تطبيق البحث إذا كان موجوداً
            const filteredTeachers = this.applySearchFilter(teachers);
            
            // تطبيق الترقيم
            const paginatedTeachers = this.paginateData(filteredTeachers);
            
            // تحديث العدادات
            this.updateTeachersCount(filteredTeachers.length);
            
            // عرض البيانات
            this.displayTeachersData(paginatedTeachers, filteredTeachers.length);
            
            // تحديث الترقيم
            this.updatePagination(filteredTeachers.length);
            
            // تحديث أزرار الإجراءات الجماعية
            this.updateBulkActionsButton();
            
        } catch (error) {
            console.error('Error loading teachers:', error);
            this.showError('حدث خطأ في تحميل بيانات المعلمين', error.message);
            
            const errorHTML = this.createErrorState('فشل في تحميل البيانات', 'يرجى المحاولة مرة أخرى');
            document.getElementById('teachers-grid').innerHTML = errorHTML;
            document.getElementById('teachers-table-body').innerHTML = `<tr><td colspan="10">${errorHTML}</td></tr>`;
        }
    }

    buildTeachersQuery() {
        let constraints = [];
        
        // تطبيق فلاتر الحالة
        if (this.filters.status && this.filters.status !== 'all') {
            constraints.push(where('status', '==', this.filters.status));
        }
        
        // تطبيق فلاتر التخصص
        if (this.filters.subject && this.filters.subject !== 'all') {
            constraints.push(where('subject', '==', this.filters.subject));
        }
        
        // تطبيق فلاتر الصف
        if (this.filters.class && this.filters.class !== 'all') {
            constraints.push(where('classes', 'array-contains', this.filters.class));
        }
        
        // ترتيب حسب تاريخ الإضافة
        constraints.push(orderBy('createdAt', 'desc'));
        
        const collectionRef = collection(this.db, "teachers");
        return constraints.length > 0 ? query(collectionRef, ...constraints) : query(collectionRef);
    }

    applySearchFilter(teachers) {
        if (!this.searchTerm) return teachers;
        
        const searchLower = this.searchTerm.toLowerCase();
        return teachers.filter(teacher => {
            return (
                (teacher.name && teacher.name.toLowerCase().includes(searchLower)) ||
                (teacher.email && teacher.email.toLowerCase().includes(searchLower)) ||
                (teacher.phone && teacher.phone.includes(this.searchTerm)) ||
                (teacher.subject && this.getSubjectArabic(teacher.subject).toLowerCase().includes(searchLower)) ||
                (teacher.qualification && teacher.qualification.toLowerCase().includes(searchLower)) ||
                (teacher.idNumber && teacher.idNumber.includes(this.searchTerm))
            );
        });
    }

    paginateData(data) {
        const startIndex = (this.currentPage - 1) * this.itemsPerPage;
        const endIndex = startIndex + this.itemsPerPage;
        return data.slice(startIndex, endIndex);
    }

    displayTeachersData(teachers, totalCount) {
        // عرض الشبكة
        const teachersGrid = document.getElementById('teachers-grid');
        if (teachersGrid) {
            if (teachers.length === 0) {
                teachersGrid.innerHTML = this.createEmptyState('لا يوجد معلمون', 'لم يتم العثور على معلمين مطابقين للبحث');
            } else {
                teachersGrid.innerHTML = teachers.map(teacher => this.createTeacherCard(teacher)).join('');
            }
        }
        
        // عرض الجدول
        const teachersTable = document.getElementById('teachers-table-body');
        if (teachersTable) {
            if (teachers.length === 0) {
                teachersTable.innerHTML = `
                    <tr>
                        <td colspan="10" class="text-center">
                            ${this.createEmptyState('لا يوجد معلمون', 'لم يتم العثور على معلمين مطابقين للبحث')}
                        </td>
                    </tr>
                `;
            } else {
                teachersTable.innerHTML = teachers.map(teacher => this.createTeacherTableRow(teacher)).join('');
            }
        }
        
        // عرض المدمج
        const teachersCompact = document.getElementById('teachers-compact-list');
        if (teachersCompact) {
            if (teachers.length === 0) {
                teachersCompact.innerHTML = this.createEmptyState('لا يوجد معلمون');
            } else {
                teachersCompact.innerHTML = teachers.map(teacher => this.createTeacherCompactItem(teacher)).join('');
            }
        }
        
        // تحديث العدادات
        this.updateCounters(totalCount);
    }

    createTeacherCard(teacher) {
        const genderClass = teacher.gender === 'female' ? 'female' : 'male';
        const statusText = this.getStatusText(teacher.status);
        const subjectText = this.getSubjectArabic(teacher.subject);
        const statusClass = teacher.status === 'active' ? 'active' : 
                          teacher.status === 'inactive' ? 'inactive' : 
                          teacher.status === 'on-leave' ? 'on-leave' : 'suspended';
        
        return `
            <div class="teacher-card enhanced" data-id="${teacher.id}">
                <div class="card-header">
                    <div class="teacher-avatar ${genderClass}">
                        ${teacher.photoUrl ? 
                            `<img src="${teacher.photoUrl}" alt="${teacher.name}" onerror="this.onerror=null; this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPGNpcmNsZSBjeD0iMzAiIGN5PSIzMCIgcj0iMzAiIGZpbGw9IiM2YzQ3ZTYiLz4KPHBhdGggZD0iTTMwIDM1QzM0LjE0MjEgMzUgMzcuNSAzMS42NDIxIDM3LjUgMjcuNUMzNy41IDIzLjM1NzkgMzQuMTQyMSAyMCAzMCAyMEMyNS44NTc5IDIwIDIyLjUgMjMuMzU3OSAyMi41IDI3LjVDMjIuNSAzMS42NDIxIDI1Ljg1NzkgMzUgMzAgMzVaIiBmaWxsPSJ3aGl0ZSIvPgo8cGF0aCBkPSJNMTcuNSA0NS41QzE3LjUgNDIuMTg2MyAyMC4xODYzIDM5LjUgMjMuNSAzOS41SDM2LjVDMzkuODEzNyAzOS41IDQyLjUgNDIuMTg2MyA0Mi41IDQ1LjVWNDYuNUM0Mi41IDQ4LjcxMDcgNDAuNzEwNyA1MC41IDM4LjUgNTAuNUgyMS41QzE5LjI4OTMgNTAuNSAxNy41IDQ4LjcxMDcgMTcuNSA0Ni41VjQ1LjVaIiBmaWxsPSJ3aGl0ZSIvPgo8L3N2Zz4K';">` : 
                            `<i class="fas ${this.getSubjectIcon(teacher.subject)}"></i>`
                        }
                        <span class="online-status ${teacher.status === 'active' ? 'online' : 'offline'}"></span>
                    </div>
                    <div class="teacher-info">
                        <h4>${teacher.name || 'بدون اسم'}</h4>
                        <p class="teacher-subject">${subjectText}</p>
                        <div class="teacher-meta">
                            <span class="meta-item">
                                <i class="fas fa-award"></i>
                                ${teacher.experience || 0} سنة
                            </span>
                            <span class="meta-item">
                                <i class="fas fa-school"></i>
                                ${teacher.classes ? teacher.classes.length : 0} صف
                            </span>
                        </div>
                    </div>
                    <span class="status-badge ${statusClass}">
                        ${statusText}
                    </span>
                </div>
                
                <div class="card-body">
                    <div class="teacher-contact">
                        <p><i class="fas fa-envelope"></i> ${teacher.email || 'لا يوجد'}</p>
                        <p><i class="fas fa-phone"></i> ${teacher.phone || 'لا يوجد'}</p>
                    </div>
                    
                    <div class="teacher-stats">
                        <div class="stat">
                            <i class="fas fa-chalkboard"></i>
                            <span>${teacher.classes ? teacher.classes.length : 0} صف</span>
                        </div>
                        <div class="stat">
                            <i class="fas fa-clock"></i>
                            <span>${teacher.experience || 0} سنة</span>
                        </div>
                        <div class="stat">
                            <i class="fas fa-calendar"></i>
                            <span>${teacher.startDate ? this.formatDateShort(teacher.startDate) : 'غير محدد'}</span>
                        </div>
                    </div>
                </div>
                
                <div class="card-footer">
                    <button class="action-btn view-teacher" data-id="${teacher.id}" title="عرض التفاصيل">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="action-btn edit-teacher" data-id="${teacher.id}" title="تعديل">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="action-btn assign-teacher" data-id="${teacher.id}" title="تعيين صفوف">
                        <i class="fas fa-tasks"></i>
                    </button>
                    <button class="action-btn delete-teacher" data-id="${teacher.id}" title="حذف">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
                
                <div class="card-checkbox">
                    <input type="checkbox" class="teacher-checkbox" data-id="${teacher.id}" 
                           ${this.selectedTeachers.has(teacher.id) ? 'checked' : ''}>
                </div>
            </div>
        `;
    }

    createTeacherTableRow(teacher) {
        const genderIcon = teacher.gender === 'female' ? 'fa-female' : 'fa-male';
        const statusText = this.getStatusText(teacher.status);
        const subjectText = this.getSubjectArabic(teacher.subject);
        const statusClass = teacher.status === 'active' ? 'active' : 
                          teacher.status === 'inactive' ? 'inactive' : 
                          teacher.status === 'on-leave' ? 'on-leave' : 'suspended';
        
        return `
            <tr data-id="${teacher.id}" class="${this.selectedTeachers.has(teacher.id) ? 'selected' : ''}">
                <td>
                    <input type="checkbox" class="teacher-checkbox" data-id="${teacher.id}"
                           ${this.selectedTeachers.has(teacher.id) ? 'checked' : ''}>
                </td>
                <td>
                    <div class="table-avatar ${teacher.gender === 'female' ? 'female' : 'male'}">
                        ${teacher.photoUrl ? 
                            `<img src="${teacher.photoUrl}" alt="${teacher.name}">` : 
                            `<i class="fas ${genderIcon}"></i>`
                        }
                    </div>
                </td>
                <td>
                    <div class="table-cell-content">
                        <h5>${teacher.name || 'بدون اسم'}</h5>
                        <small>${teacher.idNumber || 'لا يوجد رقم هوية'}</small>
                    </div>
                </td>
                <td>${subjectText}</td>
                <td>
                    <a href="mailto:${teacher.email}" class="email-link">
                        <i class="fas fa-envelope"></i> ${teacher.email || '-'}
                    </a>
                </td>
                <td>
                    <a href="tel:${teacher.phone}" class="phone-link">
                        <i class="fas fa-phone"></i> ${teacher.phone || '-'}
                    </a>
                </td>
                <td>
                    <div class="experience-cell">
                        <i class="fas fa-award"></i>
                        <span>${teacher.experience || 0} سنة</span>
                    </div>
                </td>
                <td>
                    <span class="classes-count">
                        ${teacher.classes ? teacher.classes.length : 0}
                        <i class="fas fa-school"></i>
                    </span>
                </td>
                <td>
                    <span class="status-badge ${statusClass}">
                        ${statusText}
                    </span>
                </td>
                <td>
                    <div class="table-actions">
                        <button class="table-action-btn view" data-id="${teacher.id}" title="عرض">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="table-action-btn edit" data-id="${teacher.id}" title="تعديل">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="table-action-btn assign" data-id="${teacher.id}" title="تعيين">
                            <i class="fas fa-tasks"></i>
                        </button>
                        <button class="table-action-btn delete" data-id="${teacher.id}" title="حذف">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }

    createTeacherCompactItem(teacher) {
        const statusClass = teacher.status === 'active' ? 'active' : 
                          teacher.status === 'inactive' ? 'inactive' : 'on-leave';
        
        return `
            <div class="compact-item" data-id="${teacher.id}">
                <div class="compact-avatar ${teacher.gender === 'female' ? 'female' : 'male'}">
                    ${teacher.photoUrl ? 
                        `<img src="${teacher.photoUrl}" alt="${teacher.name}">` : 
                        `<i class="fas ${this.getSubjectIcon(teacher.subject)}"></i>`
                    }
                </div>
                <div class="compact-info">
                    <h5>${teacher.name}</h5>
                    <p>${this.getSubjectArabic(teacher.subject)}</p>
                    <div class="compact-meta">
                        <span class="meta-item">
                            <i class="fas fa-phone"></i> ${teacher.phone || 'لا يوجد'}
                        </span>
                        <span class="meta-item">
                            <i class="fas fa-award"></i> ${teacher.experience || 0} سنة
                        </span>
                    </div>
                </div>
                <div class="compact-actions">
                    <span class="status-badge ${statusClass}">${this.getStatusText(teacher.status)}</span>
                    <button class="action-btn view" data-id="${teacher.id}" title="عرض">
                        <i class="fas fa-eye"></i>
                    </button>
                </div>
            </div>
        `;
    }

    createEmptyState(title, message = '') {
        return `
            <div class="empty-state enhanced">
                <div class="empty-icon">
                    <i class="fas fa-chalkboard-teacher"></i>
                </div>
                <h4>${title}</h4>
                ${message ? `<p>${message}</p>` : ''}
                <button class="btn-primary" id="add-first-teacher">
                    <i class="fas fa-plus"></i>
                    إضافة أول معلم
                </button>
            </div>
        `;
    }

    createLoadingState() {
        return `
            <div class="loading-state">
                <div class="loader"></div>
                <p>جاري تحميل البيانات...</p>
            </div>
        `;
    }

    createErrorState(title, message) {
        return `
            <div class="error-state">
                <div class="error-icon">
                    <i class="fas fa-exclamation-triangle"></i>
                </div>
                <h4>${title}</h4>
                <p>${message}</p>
                <button class="btn-secondary" onclick="adminManager.loadTeachersData()">
                    <i class="fas fa-redo"></i> إعادة المحاولة
                </button>
            </div>
        `;
    }

    updateTeachersCount(count) {
        const countElement = document.getElementById('teachers-count');
        const filteredElement = document.getElementById('filtered-count');
        
        if (countElement) countElement.textContent = count;
        if (filteredElement) filteredElement.textContent = count;
    }

    updateCounters(total) {
        // في النسخة الحقيقية، سيتم حساب هذه القيم من البيانات
        document.getElementById('total-teachers').textContent = total;
        document.getElementById('active-teachers').textContent = Math.floor(total * 0.8); // مثال
        document.getElementById('total-subjects').textContent = 8; // مثال
        document.getElementById('avg-experience').textContent = '5'; // مثال
    }

    updatePagination(totalItems) {
        const totalPages = Math.ceil(totalItems / this.itemsPerPage);
        
        // تحديث أرقام الصفحات
        const pageNumbers = document.getElementById('page-numbers');
        if (pageNumbers) {
            let pagesHTML = '';
            const maxPages = 5;
            let startPage = Math.max(1, this.currentPage - Math.floor(maxPages / 2));
            let endPage = Math.min(totalPages, startPage + maxPages - 1);
            
            if (endPage - startPage + 1 < maxPages) {
                startPage = Math.max(1, endPage - maxPages + 1);
            }
            
            for (let i = startPage; i <= endPage; i++) {
                if (i === this.currentPage) {
                    pagesHTML += `<span class="page-number active">${i}</span>`;
                } else {
                    pagesHTML += `<button class="page-number" data-page="${i}">${i}</button>`;
                }
            }
            
            pageNumbers.innerHTML = pagesHTML;
        }
        
        // تحديث حالة أزرار التنقل
        document.getElementById('first-page').disabled = this.currentPage === 1;
        document.getElementById('prev-page').disabled = this.currentPage === 1;
        document.getElementById('next-page').disabled = this.currentPage === totalPages;
        document.getElementById('last-page').disabled = this.currentPage === totalPages;
        
        // تحديث عرض الصفحة الحالية
        document.getElementById('current-page-display').textContent = this.currentPage;
        document.getElementById('total-pages').textContent = totalPages;
    }

    async loadTeachersStatistics() {
        try {
            const teachersSnapshot = await getDocs(collection(this.db, "teachers"));
            
            let totalTeachers = 0;
            let activeTeachers = 0;
            let totalExperience = 0;
            const subjects = new Set();
            
            teachersSnapshot.forEach(doc => {
                const teacher = doc.data();
                totalTeachers++;
                
                if (teacher.status === 'active') activeTeachers++;
                if (teacher.subject) subjects.add(teacher.subject);
                if (teacher.experience) totalExperience += parseInt(teacher.experience);
            });
            
            const avgExperience = totalTeachers > 0 ? Math.round(totalExperience / totalTeachers) : 0;
            
            // تحديث العدادات
            document.getElementById('total-teachers').textContent = totalTeachers;
            document.getElementById('active-teachers').textContent = activeTeachers;
            document.getElementById('total-subjects').textContent = subjects.size;
            document.getElementById('avg-experience').textContent = avgExperience;
            
        } catch (error) {
            console.error('Error loading statistics:', error);
        }
    }

    setupEnhancedTeachersEvents() {
        // البحث
        const searchInput = document.getElementById('teacher-search-input');
        if (searchInput) {
            let searchTimeout;
            searchInput.addEventListener('input', (e) => {
                clearTimeout(searchTimeout);
                searchTimeout = setTimeout(() => {
                    this.searchTerm = e.target.value;
                    this.currentPage = 1;
                    this.loadTeachersData();
                }, 300);
            });
            
            searchInput.addEventListener('focus', () => {
                const suggestions = document.getElementById('search-suggestions');
                if (suggestions && this.searchTerm) {
                    suggestions.classList.remove('hidden');
                }
            });
        }
        
        // الفلاتر
        ['filter-status', 'filter-subject', 'filter-class'].forEach(id => {
            const filter = document.getElementById(id);
            if (filter) {
                filter.addEventListener('change', (e) => {
                    const filterName = id.replace('filter-', '');
                    this.filters[filterName] = e.target.value;
                    this.currentPage = 1;
                    this.loadTeachersData();
                });
            }
        });
        
        // مسح الفلاتر
        document.getElementById('clear-filters')?.addEventListener('click', () => {
            this.clearFilters();
        });
        
        // تبديل العرض
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const view = btn.dataset.view;
                
                // تحديث الأزرار النشطة
                document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                
                // إظهار العرض المحدد
                document.querySelectorAll('[id$="-view"]').forEach(viewEl => {
                    viewEl.classList.remove('active');
                });
                
                document.getElementById(`teachers-${view}-view`).classList.add('active');
            });
        });
        
        // تحديد الكل
        const selectAll = document.getElementById('select-all-teachers');
        if (selectAll) {
            selectAll.addEventListener('change', (e) => {
                const isChecked = e.target.checked;
                document.querySelectorAll('.teacher-checkbox').forEach(cb => {
                    cb.checked = isChecked;
                    const teacherId = cb.dataset.id;
                    if (isChecked) {
                        this.selectedTeachers.add(teacherId);
                    } else {
                        this.selectedTeachers.delete(teacherId);
                    }
                });
                
                // تحديث صفوف الجدول
                document.querySelectorAll('tr[data-id]').forEach(row => {
                    row.classList.toggle('selected', isChecked);
                });
                
                this.updateBulkActionsButton();
            });
        }
        
        // الترقيم
        document.getElementById('items-per-page')?.addEventListener('change', (e) => {
            this.itemsPerPage = parseInt(e.target.value);
            this.currentPage = 1;
            this.loadTeachersData();
        });
        
        // التنقل بين الصفحات
        document.getElementById('first-page')?.addEventListener('click', () => {
            this.currentPage = 1;
            this.loadTeachersData();
        });
        
        document.getElementById('prev-page')?.addEventListener('click', () => {
            if (this.currentPage > 1) {
                this.currentPage--;
                this.loadTeachersData();
            }
        });
        
        document.getElementById('next-page')?.addEventListener('click', () => {
            const totalItems = parseInt(document.getElementById('teachers-count').textContent);
            const totalPages = Math.ceil(totalItems / this.itemsPerPage);
            
            if (this.currentPage < totalPages) {
                this.currentPage++;
                this.loadTeachersData();
            }
        });
        
        document.getElementById('last-page')?.addEventListener('click', () => {
            const totalItems = parseInt(document.getElementById('teachers-count').textContent);
            const totalPages = Math.ceil(totalItems / this.itemsPerPage);
            this.currentPage = totalPages;
            this.loadTeachersData();
        });
        
        // النقر على أرقام الصفحات
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('page-number') && e.target.dataset.page) {
                this.currentPage = parseInt(e.target.dataset.page);
                this.loadTeachersData();
            }
        });
        
        // أزرار الإجراءات
        document.getElementById('quick-add-teacher')?.addEventListener('click', () => {
            this.openEnhancedTeacherModal();
        });
        
        document.getElementById('refresh-teachers')?.addEventListener('click', () => {
            this.loadTeachersData();
            this.showSuccess('تم التحديث', 'تم تحديث قائمة المعلمين');
        });
        
        document.getElementById('export-teachers')?.addEventListener('click', () => {
            this.openExportModal();
        });
        
        // اختيار معلمين فرديين
        document.addEventListener('change', (e) => {
            if (e.target.classList.contains('teacher-checkbox')) {
                const teacherId = e.target.dataset.id;
                const isChecked = e.target.checked;
                
                if (isChecked) {
                    this.selectedTeachers.add(teacherId);
                } else {
                    this.selectedTeachers.delete(teacherId);
                }
                
                // تحديث صف الجدول
                const row = e.target.closest('tr[data-id]');
                if (row) {
                    row.classList.toggle('selected', isChecked);
                }
                
                // تحديث زر تحديد الكل
                this.updateSelectAllCheckbox();
                this.updateBulkActionsButton();
            }
        });
        
        // النقر على بطاقة المعلم
        document.addEventListener('click', async (e) => {
            const teacherCard = e.target.closest('.teacher-card');
            if (teacherCard && !e.target.closest('.action-btn') && !e.target.closest('.teacher-checkbox')) {
                const teacherId = teacherCard.dataset.id;
                await this.showTeacherDetails(teacherId);
            }
            
            // أزرار الإجراءات في البطاقة
            if (e.target.closest('.view-teacher') || e.target.closest('.table-action-btn.view')) {
                const btn = e.target.closest('.view-teacher') || e.target.closest('.table-action-btn.view');
                const teacherId = btn.dataset.id;
                await this.viewTeacherDetails(teacherId);
            }
            
            if (e.target.closest('.edit-teacher') || e.target.closest('.table-action-btn.edit')) {
                const btn = e.target.closest('.edit-teacher') || e.target.closest('.table-action-btn.edit');
                const teacherId = btn.dataset.id;
                await this.editTeacher(teacherId);
            }
            
            if (e.target.closest('.assign-teacher') || e.target.closest('.table-action-btn.assign')) {
                const btn = e.target.closest('.assign-teacher') || e.target.closest('.table-action-btn.assign');
                const teacherId = btn.dataset.id;
                await this.assignClassesToTeacher(teacherId);
            }
            
            if (e.target.closest('.delete-teacher') || e.target.closest('.table-action-btn.delete')) {
                const btn = e.target.closest('.delete-teacher') || e.target.closest('.table-action-btn.delete');
                const teacherId = btn.dataset.id;
                await this.deleteTeacher(teacherId);
            }
        });
        
        // إضافة أول معلم
        document.addEventListener('click', (e) => {
            if (e.target.id === 'add-first-teacher') {
                this.openEnhancedTeacherModal();
            }
        });
        
        // إعداد مودال المعلم المحسن
        this.setupEnhancedTeacherModal();
        
        // إعداد اللوحة الجانبية
        this.setupSidePanel();
        
        console.log('✅ Enhanced teachers events setup complete');
    }

    clearFilters() {
        // إعادة تعيين الفلاتر
        this.filters = {};
        this.searchTerm = '';
        this.currentPage = 1;
        
        // إعادة تعيين واجهة المستخدم
        document.getElementById('teacher-search-input').value = '';
        document.getElementById('filter-status').value = 'all';
        document.getElementById('filter-subject').value = 'all';
        document.getElementById('filter-class').value = 'all';
        
        // إعادة تحميل البيانات
        this.loadTeachersData();
        
        this.showSuccess('تم', 'تم مسح جميع الفلاتر');
    }

    updateSelectAllCheckbox() {
        const selectAll = document.getElementById('select-all-teachers');
        if (!selectAll) return;
        
        const totalCheckboxes = document.querySelectorAll('.teacher-checkbox').length;
        const checkedCheckboxes = document.querySelectorAll('.teacher-checkbox:checked').length;
        
        selectAll.checked = checkedCheckboxes > 0;
        selectAll.indeterminate = checkedCheckboxes > 0 && checkedCheckboxes < totalCheckboxes;
    }

    updateBulkActionsButton() {
        const bulkActionsBtn = document.getElementById('bulk-actions');
        const selectedCount = this.selectedTeachers.size;
        
        if (bulkActionsBtn) {
            if (selectedCount > 0) {
                bulkActionsBtn.style.display = 'flex';
                document.getElementById('selected-count').textContent = selectedCount;
            } else {
                bulkActionsBtn.style.display = 'none';
            }
        }
    }

    async showTeacherDetails(teacherId) {
        try {
            const teacherDoc = await getDoc(doc(this.db, "teachers", teacherId));
            if (teacherDoc.exists()) {
                const teacher = teacherDoc.data();
                this.updateTeacherPreview(teacher, teacherId);
                
                // إظهار اللوحة الجانبية
                document.getElementById('teacher-side-panel').classList.remove('collapsed');
            }
        } catch (error) {
            console.error('Error loading teacher details:', error);
        }
    }

    updateTeacherPreview(teacher, teacherId) {
        const preview = document.getElementById('teacher-preview');
        if (!preview) return;
        
        const genderClass = teacher.gender === 'female' ? 'female' : 'male';
        const statusText = this.getStatusText(teacher.status);
        const subjectText = this.getSubjectArabic(teacher.subject);
        
        preview.innerHTML = `
            <div class="preview-header">
                <div class="preview-avatar ${genderClass}">
                    ${teacher.photoUrl ? 
                        `<img src="${teacher.photoUrl}" alt="${teacher.name}">` : 
                        `<i class="fas ${this.getSubjectIcon(teacher.subject)}"></i>`
                    }
                </div>
                <div class="preview-info">
                    <h4>${teacher.name}</h4>
                    <p>${subjectText}</p>
                    <span class="status-badge ${teacher.status}">${statusText}</span>
                </div>
            </div>
            <div class="preview-details">
                <div class="detail-item">
                    <i class="fas fa-envelope"></i>
                    <span>${teacher.email || 'لا يوجد'}</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-phone"></i>
                    <span>${teacher.phone || 'لا يوجد'}</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-award"></i>
                    <span>${teacher.experience || 0} سنة خبرة</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-school"></i>
                    <span>${teacher.classes?.length || 0} صف</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-graduation-cap"></i>
                    <span>${teacher.qualification || 'غير محدد'}</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-calendar"></i>
                    <span>تاريخ الإضافة: ${teacher.createdAt ? this.formatDate(teacher.createdAt) : 'غير محدد'}</span>
                </div>
            </div>
            <div class="preview-actions">
                <button class="btn-sm btn-primary" onclick="adminManager.editTeacher('${teacherId}')">
                    <i class="fas fa-edit"></i> تعديل
                </button>
                <button class="btn-sm btn-success" onclick="adminManager.assignClassesToTeacher('${teacherId}')">
                    <i class="fas fa-tasks"></i> تعيين
                </button>
                <button class="btn-sm btn-danger" onclick="adminManager.deleteTeacher('${teacherId}')">
                    <i class="fas fa-trash"></i> حذف
                </button>
            </div>
        `;
    }

    setupSidePanel() {
        // إغلاق اللوحة الجانبية
        document.querySelector('.close-panel')?.addEventListener('click', () => {
            document.getElementById('teacher-side-panel').classList.add('collapsed');
        });
        
        // تبديل حجم اللوحة
        document.getElementById('toggle-panel')?.addEventListener('click', () => {
            const panel = document.getElementById('teacher-side-panel');
            panel.classList.toggle('expanded');
            
            const icon = document.querySelector('#toggle-panel i');
            if (panel.classList.contains('expanded')) {
                icon.classList.remove('fa-expand-alt');
                icon.classList.add('fa-compress-alt');
            } else {
                icon.classList.remove('fa-compress-alt');
                icon.classList.add('fa-expand-alt');
            }
        });
    }

    async viewTeacherDetails(teacherId) {
        try {
            const teacherDoc = await getDoc(doc(this.db, "teachers", teacherId));
            if (teacherDoc.exists()) {
                const teacher = teacherDoc.data();
                const teacherWithId = { id: teacherId, ...teacher };
                
                // عرض تفاصيل المعلم في مودال
                this.showTeacherDetailsModal(teacherWithId);
            }
        } catch (error) {
            console.error('Error viewing teacher details:', error);
            this.showError('حدث خطأ في عرض التفاصيل');
        }
    }

    showTeacherDetailsModal(teacher) {
        const genderText = teacher.gender === 'female' ? 'أنثى' : 'ذكر';
        const statusText = this.getStatusText(teacher.status);
        const subjectText = this.getSubjectArabic(teacher.subject);
        const employmentType = this.getEmploymentTypeText(teacher.employmentType);
        
        const modalHTML = `
            <div class="teacher-details-modal">
                <div class="teacher-header">
                    <div class="teacher-avatar-large ${teacher.gender === 'female' ? 'female' : 'male'}">
                        ${teacher.photoUrl ? 
                            `<img src="${teacher.photoUrl}" alt="${teacher.name}">` : 
                            `<i class="fas ${this.getSubjectIcon(teacher.subject)}"></i>`
                        }
                    </div>
                    <div class="teacher-basic-info">
                        <h3>${teacher.name}</h3>
                        <div class="teacher-tags">
                            <span class="tag subject">${subjectText}</span>
                            <span class="tag status ${teacher.status}">${statusText}</span>
                            <span class="tag gender">${genderText}</span>
                        </div>
                        <p class="teacher-email">
                            <i class="fas fa-envelope"></i>
                            ${teacher.email || 'لا يوجد بريد إلكتروني'}
                        </p>
                    </div>
                </div>
                
                <div class="teacher-details-grid">
                    <div class="detail-section">
                        <h4><i class="fas fa-info-circle"></i> المعلومات الشخصية</h4>
                        <div class="detail-row">
                            <span class="detail-label">رقم الهوية:</span>
                            <span class="detail-value">${teacher.idNumber || 'غير محدد'}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">الجنس:</span>
                            <span class="detail-value">${genderText}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">تاريخ الميلاد:</span>
                            <span class="detail-value">${teacher.birthdate || 'غير محدد'}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">الهاتف:</span>
                            <span class="detail-value">${teacher.phone || 'غير محدد'}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">العنوان:</span>
                            <span class="detail-value">${teacher.address || 'غير محدد'}</span>
                        </div>
                    </div>
                    
                    <div class="detail-section">
                        <h4><i class="fas fa-graduation-cap"></i> المعلومات المهنية</h4>
                        <div class="detail-row">
                            <span class="detail-label">التخصص:</span>
                            <span class="detail-value">${subjectText}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">المؤهل العلمي:</span>
                            <span class="detail-value">${teacher.qualification || 'غير محدد'}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">سنوات الخبرة:</span>
                            <span class="detail-value">${teacher.experience || 0} سنة</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">نوع التوظيف:</span>
                            <span class="detail-value">${employmentType}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">تاريخ البدء:</span>
                            <span class="detail-value">${teacher.startDate || 'غير محدد'}</span>
                        </div>
                    </div>
                    
                    <div class="detail-section">
                        <h4><i class="fas fa-school"></i> الصفوف المكلف بها</h4>
                        ${teacher.classes && teacher.classes.length > 0 ? 
                            `<div class="classes-list">
                                ${teacher.classes.map(cls => `<span class="class-tag">${cls}</span>`).join('')}
                            </div>` : 
                            '<p class="no-data">لم يتم تعيين أي صفوف</p>'
                        }
                    </div>
                    
                    <div class="detail-section">
                        <h4><i class="fas fa-chart-line"></i> الإحصائيات</h4>
                        <div class="stats-grid">
                            <div class="stat-item">
                                <div class="stat-value">${teacher.loginCount || 0}</div>
                                <div class="stat-label">مرات الدخول</div>
                            </div>
                            <div class="stat-item">
                                <div class="stat-value">${teacher.attendanceRecords || 0}</div>
                                <div class="stat-label">تسجيلات حضور</div>
                            </div>
                            <div class="stat-item">
                                <div class="stat-value">${teacher.lastLogin ? this.formatDate(teacher.lastLogin) : 'لم يسجل'}</div>
                                <div class="stat-label">آخر دخول</div>
                            </div>
                        </div>
                    </div>
                </div>
                
                ${teacher.notes ? `
                    <div class="detail-section">
                        <h4><i class="fas fa-sticky-note"></i> الملاحظات</h4>
                        <div class="notes-content">${teacher.notes}</div>
                    </div>
                ` : ''}
                
                <div class="modal-actions">
                    <button class="btn btn-primary" onclick="adminManager.editTeacher('${teacher.id}')">
                        <i class="fas fa-edit"></i> تعديل البيانات
                    </button>
                    <button class="btn btn-success" onclick="adminManager.assignClassesToTeacher('${teacher.id}')">
                        <i class="fas fa-tasks"></i> تعيين صفوف
                    </button>
                    <button class="btn btn-danger" onclick="adminManager.deleteTeacher('${teacher.id}')">
                        <i class="fas fa-trash"></i> حذف المعلم
                    </button>
                </div>
            </div>
        `;
        
        // استخدام SweetAlert2 لعرض التفاصيل
        Swal.fire({
            title: teacher.name,
            html: modalHTML,
            width: '800px',
            showCloseButton: true,
            showConfirmButton: false,
            customClass: {
                popup: 'teacher-details-popup'
            }
        });
    }

    async editTeacher(teacherId) {
        try {
            const teacherDoc = await getDoc(doc(this.db, "teachers", teacherId));
            if (teacherDoc.exists()) {
                const teacher = {
                    id: teacherId,
                    ...teacherDoc.data()
                };
                await this.openEnhancedTeacherModal(teacher);
            }
        } catch (error) {
            console.error('Error loading teacher for edit:', error);
            this.showError('حدث خطأ في تحميل بيانات المعلم');
        }
    }

    async deleteTeacher(teacherId) {
        const result = await Swal.fire({
            title: 'تأكيد الحذف',
            text: 'هل أنت متأكد من حذف هذا المعلم؟ هذا الإجراء لا يمكن التراجع عنه.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'نعم، احذف',
            cancelButtonText: 'إلغاء',
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#6b7280',
            reverseButtons: true,
            customClass: {
                confirmButton: 'swal2-confirm-delete'
            }
        });
        
        if (result.isConfirmed) {
            try {
                await deleteDoc(doc(this.db, "teachers", teacherId));
                this.showSuccess('تم الحذف', 'تم حذف المعلم بنجاح');
                await this.loadTeachersData();
            } catch (error) {
                console.error('Error deleting teacher:', error);
                this.showError('حدث خطأ', 'حدث خطأ في حذف المعلم');
            }
        }
    }

    async assignClassesToTeacher(teacherId) {
        try {
            const teacherDoc = await getDoc(doc(this.db, "teachers", teacherId));
            if (!teacherDoc.exists()) {
                this.showError('المعلم غير موجود');
                return;
            }
            
            const teacher = teacherDoc.data();
            
            // جلب جميع الصفوف
            const classesSnapshot = await getDocs(collection(this.db, "classes"));
            const classes = [];
            classesSnapshot.forEach(doc => {
                classes.push({
                    id: doc.id,
                    ...doc.data()
                });
            });
            
            // عرض المودال
            const modal = document.getElementById('assign-classes-modal');
            const teacherNameSpan = document.getElementById('assign-teacher-name');
            const teacherSubjectSpan = document.getElementById('assign-teacher-subject');
            const classesList = document.getElementById('assign-classes-list');
            
            teacherNameSpan.textContent = teacher.name;
            teacherSubjectSpan.textContent = this.getSubjectArabic(teacher.subject);
            
            classesList.innerHTML = classes.map(cls => `
                <div class="class-assignment-item">
                    <label class="checkbox-label">
                        <input type="checkbox" value="${cls.id}" 
                               ${teacher.classes?.includes(cls.id) ? 'checked' : ''}>
                        <span class="checkbox-custom"></span>
                        <span class="class-name">${cls.name}</span>
                    </label>
                </div>
            `).join('');
            
            modal.classList.remove('hidden');
            
            // حفظ التعيين
            document.getElementById('save-assignment').onclick = async () => {
                const selectedClasses = Array.from(classesList.querySelectorAll('input:checked'))
                    .map(input => input.value);
                
                try {
                    await updateDoc(doc(this.db, "teachers", teacherId), {
                        classes: selectedClasses,
                        updatedAt: serverTimestamp()
                    });
                    
                    modal.classList.add('hidden');
                    this.showSuccess('تم التعيين', 'تم تعيين الصفوف للمعلم بنجاح');
                    await this.loadTeachersData();
                    
                } catch (error) {
                    console.error('Error assigning classes:', error);
                    this.showError('حدث خطأ', 'حدث خطأ في تعيين الصفوف');
                }
            };
            
        } catch (error) {
            console.error('Error in assign classes:', error);
            this.showError('حدث خطأ', 'حدث خطأ في تحميل البيانات');
        }
    }

    openEnhancedTeacherModal(teacher = null) {
        const modal = document.getElementById('enhanced-teacher-modal');
        const title = document.getElementById('enhanced-modal-title');
        const form = document.getElementById('enhanced-teacher-form');
        
        if (teacher) {
            title.innerHTML = `<i class="fas fa-chalkboard-teacher"></i><span>تعديل بيانات المعلم</span>`;
            form.dataset.id = teacher.id;
            this.populateTeacherForm(teacher);
        } else {
            title.innerHTML = `<i class="fas fa-chalkboard-teacher"></i><span>إضافة معلم جديد</span>`;
            form.reset();
            delete form.dataset.id;
            this.resetWizard();
        }
        
        modal.classList.remove('hidden');
    }

    populateTeacherForm(teacher) {
        // الخطوة 1: المعلومات الأساسية
        document.getElementById('teacher-name').value = teacher.name || '';
        document.getElementById('teacher-id').value = teacher.idNumber || '';
        document.getElementById('teacher-email').value = teacher.email || '';
        document.getElementById('teacher-phone').value = teacher.phone || '';
        
        if (teacher.gender) {
            const genderRadio = document.querySelector(`input[name="teacher-gender"][value="${teacher.gender}"]`);
            if (genderRadio) genderRadio.checked = true;
        }
        
        document.getElementById('teacher-birthdate').value = teacher.birthdate || '';
        document.getElementById('teacher-address').value = teacher.address || '';
        
        // تحديث معاينة الصورة
        if (teacher.photoUrl) {
            const photoPreview = document.getElementById('photo-preview');
            photoPreview.innerHTML = `<img src="${teacher.photoUrl}" alt="صورة المعلم">`;
        }
        
        // الخطوة 2: التخصص والمؤهل
        document.getElementById('teacher-subject').value = teacher.subject || '';
        document.getElementById('teacher-secondary-subject').value = teacher.secondarySubject || '';
        document.getElementById('teacher-qualification').value = teacher.qualification || '';
        document.getElementById('teacher-experience').value = teacher.experience || 0;
        document.getElementById('experience-range').value = teacher.experience || 0;
        document.getElementById('teacher-certifications').value = teacher.certifications || '';
        
        // المهارات
        if (teacher.skills) {
            const skillsTags = document.getElementById('skills-tags');
            skillsTags.innerHTML = teacher.skills.map(skill => `
                <span class="skill-tag">${skill}<i class="fas fa-times"></i></span>
            `).join('');
        }
        
        // الشهادات
        if (teacher.certifications) {
            const certsTags = document.getElementById('certifications-tags');
            const certsArray = teacher.certifications.split(',').map(c => c.trim());
            certsTags.innerHTML = certsArray.map(cert => `
                <span class="certification-tag">${cert}<i class="fas fa-times"></i></span>
            `).join('');
        }
        
        // الخطوة 3: الصفوف والإعدادات
        document.getElementById('teacher-status').value = teacher.status || 'active';
        document.getElementById('teacher-employment-type').value = teacher.employmentType || 'full-time';
        document.getElementById('teacher-salary').value = teacher.salary || '';
        document.getElementById('teacher-start-date').value = teacher.startDate || '';
        document.getElementById('teacher-contract-end').value = teacher.contractEnd || '';
        document.getElementById('teacher-notes').value = teacher.notes || '';
        
        // تحميل الصفوف
        this.loadClassesForAssignment(teacher.classes || []);
    }

    setupEnhancedTeacherModal() {
        const modal = document.getElementById('enhanced-teacher-modal');
        
        // إغلاق المودال
        modal.querySelectorAll('.close-modal-btn, .modal-overlay').forEach(btn => {
            btn.addEventListener('click', () => {
                modal.classList.add('hidden');
            });
        });
        
        // حفظ المعلم
        modal.querySelector('.save-btn').addEventListener('click', () => {
            this.saveEnhancedTeacher();
        });
        
        // منع إغلاق المودال عند النقر داخله
        modal.querySelector('.modal-dialog').addEventListener('click', (e) => {
            e.stopPropagation();
        });
        
        // التنقل بين الخطوات
        const nextStepBtn = document.getElementById('next-step');
        const prevStepBtn = document.getElementById('prev-step');
        const wizardSteps = document.querySelectorAll('.wizard-step');
        const wizardPanes = document.querySelectorAll('.wizard-pane');
        const progressFill = document.querySelector('.progress-fill');
        const currentStepSpan = document.getElementById('current-step');
        
        let currentStep = 1;
        
        nextStepBtn.addEventListener('click', () => {
            if (currentStep < 3) {
                // التحقق من صحة البيانات في الخطوة الحالية
                if (this.validateStep(currentStep)) {
                    currentStep++;
                    updateWizard();
                }
            } else {
                // التحقق من الخطوة الأخيرة ثم الحفظ
                if (this.validateStep(currentStep)) {
                    this.saveEnhancedTeacher();
                }
            }
        });
        
        prevStepBtn.addEventListener('click', () => {
            if (currentStep > 1) {
                currentStep--;
                updateWizard();
            }
        });
        
        const updateWizard = () => {
            // تحديث الخطوات
            wizardSteps.forEach((step, index) => {
                if (index + 1 <= currentStep) {
                    step.classList.add('active');
                } else {
                    step.classList.remove('active');
                }
            });
            
            // تحديث المحتوى
            wizardPanes.forEach((pane, index) => {
                pane.classList.toggle('active', index + 1 === currentStep);
            });
            
            // تحديث شريط التقدم
            const progress = (currentStep / 3) * 100;
            progressFill.style.width = `${progress}%`;
            currentStepSpan.textContent = currentStep;
            
            // تحديث نص زر التالي
            nextStepBtn.innerHTML = currentStep === 3 ? 
                '<i class="fas fa-save"></i> حفظ' : 
                'التالي <i class="fas fa-arrow-left"></i>';
            
            // تحديث حالة أزرار التنقل
            prevStepBtn.disabled = currentStep === 1;
        };
        
        // نطاق الخبرة
        const experienceRange = document.getElementById('experience-range');
        const experienceInput = document.getElementById('teacher-experience');
        
        experienceRange.addEventListener('input', () => {
            experienceInput.value = experienceRange.value;
        });
        
        experienceInput.addEventListener('input', () => {
            experienceRange.value = experienceInput.value;
        });
        
        // المهارات
        const skillInput = document.getElementById('skill-input');
        const skillsTags = document.getElementById('skills-tags');
        
        skillInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && skillInput.value.trim()) {
                e.preventDefault();
                const skill = skillInput.value.trim();
                
                const skillTag = document.createElement('span');
                skillTag.className = 'skill-tag';
                skillTag.innerHTML = `${skill}<i class="fas fa-times"></i>`;
                
                skillTag.querySelector('i').addEventListener('click', () => {
                    skillTag.remove();
                });
                
                skillsTags.appendChild(skillTag);
                skillInput.value = '';
            }
        });
        
        // الشهادات
        const certificationInput = document.getElementById('certification-input');
        const certificationsTags = document.getElementById('certifications-tags');
        
        certificationInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && certificationInput.value.trim()) {
                e.preventDefault();
                const certification = certificationInput.value.trim();
                
                const certTag = document.createElement('span');
                certTag.className = 'certification-tag';
                certTag.innerHTML = `${certification}<i class="fas fa-times"></i>`;
                
                certTag.querySelector('i').addEventListener('click', () => {
                    certTag.remove();
                });
                
                certificationsTags.appendChild(certTag);
                certificationInput.value = '';
            }
        });
        
        // تحميل الصفوف عند فتح المودال
        modal.addEventListener('modal:open', () => {
            this.loadAvailableClasses();
        });
    }

    validateStep(step) {
        let isValid = true;
        let errorMessage = '';
        
        switch (step) {
            case 1:
                const name = document.getElementById('teacher-name').value.trim();
                const email = document.getElementById('teacher-email').value.trim();
                const phone = document.getElementById('teacher-phone').value.trim();
                
                if (!name) {
                    errorMessage = 'الاسم الكامل مطلوب';
                    isValid = false;
                } else if (!email || !this.validateEmail(email)) {
                    errorMessage = 'البريد الإلكتروني غير صالح';
                    isValid = false;
                } else if (!phone) {
                    errorMessage = 'رقم الهاتف مطلوب';
                    isValid = false;
                }
                break;
                
            case 2:
                const subject = document.getElementById('teacher-subject').value;
                const qualification = document.getElementById('teacher-qualification').value;
                
                if (!subject) {
                    errorMessage = 'التخصص مطلوب';
                    isValid = false;
                } else if (!qualification) {
                    errorMessage = 'المؤهل العلمي مطلوب';
                    isValid = false;
                }
                break;
                
            case 3:
                const startDate = document.getElementById('teacher-start-date').value;
                if (!startDate) {
                    errorMessage = 'تاريخ البدء مطلوب';
                    isValid = false;
                }
                break;
        }
        
        if (!isValid) {
            this.showError('خطأ في التحقق', errorMessage);
        }
        
        return isValid;
    }

    async saveEnhancedTeacher() {
        try {
            const form = document.getElementById('enhanced-teacher-form');
            const teacherId = form.dataset.id;
            
            // جمع البيانات من جميع الخطوات
            const teacherData = {
                // الخطوة 1
                name: document.getElementById('teacher-name').value.trim(),
                idNumber: document.getElementById('teacher-id').value.trim(),
                email: document.getElementById('teacher-email').value.trim(),
                phone: document.getElementById('teacher-phone').value.trim(),
                gender: document.querySelector('input[name="teacher-gender"]:checked').value,
                birthdate: document.getElementById('teacher-birthdate').value,
                address: document.getElementById('teacher-address').value,
                
                // الخطوة 2
                subject: document.getElementById('teacher-subject').value,
                secondarySubject: document.getElementById('teacher-secondary-subject').value,
                qualification: document.getElementById('teacher-qualification').value,
                experience: parseInt(document.getElementById('teacher-experience').value) || 0,
                certifications: document.getElementById('teacher-certifications').value,
                skills: Array.from(document.querySelectorAll('.skill-tag')).map(tag => 
                    tag.textContent.replace('×', '').trim()
                ),
                
                // الخطوة 3
                status: document.getElementById('teacher-status').value,
                employmentType: document.getElementById('teacher-employment-type').value,
                salary: document.getElementById('teacher-salary').value ? 
                    parseInt(document.getElementById('teacher-salary').value) : null,
                startDate: document.getElementById('teacher-start-date').value,
                contractEnd: document.getElementById('teacher-contract-end').value,
                notes: document.getElementById('teacher-notes').value,
                
                // الصفوف المختارة
                classes: Array.from(document.querySelectorAll('#selected-classes .class-item')).map(
                    item => item.dataset.id
                ),
                
                // معلومات النظام
                updatedAt: serverTimestamp(),
                updatedBy: this.currentUser.id
            };
            
            if (teacherId) {
                // تحديث المعلم الموجود
                await updateDoc(doc(this.db, "teachers", teacherId), teacherData);
                this.showSuccess('تم التحديث', 'تم تحديث بيانات المعلم بنجاح');
            } else {
                // إضافة معلم جديد
                teacherData.createdAt = serverTimestamp();
                teacherData.createdBy = this.currentUser.id;
                teacherData.loginCount = 0;
                teacherData.attendanceRecords = 0;
                
                await addDoc(collection(this.db, "teachers"), teacherData);
                this.showSuccess('تم الإضافة', 'تم إضافة المعلم بنجاح');
            }
            
            // إغلاق المودال
            document.getElementById('enhanced-teacher-modal').classList.add('hidden');
            
            // إعادة تحميل البيانات
            await this.loadTeachersData();
            
        } catch (error) {
            console.error('Error saving teacher:', error);
            this.showError('حدث خطأ', 'حدث خطأ في حفظ البيانات: ' + error.message);
        }
    }

    async loadAvailableClasses() {
        try {
            const availableClassesDiv = document.getElementById('available-classes');
            const selectedClassesDiv = document.getElementById('selected-classes');
            
            const classesSnapshot = await getDocs(collection(this.db, "classes"));
            
            availableClassesDiv.innerHTML = '';
            selectedClassesDiv.innerHTML = '';
            
            classesSnapshot.forEach(doc => {
                const cls = doc.data();
                const classItem = this.createClassItem(doc.id, cls.name);
                availableClassesDiv.appendChild(classItem.cloneNode(true));
            });
            
            // إضافة أحداث السحب والإفلات
            this.setupDragAndDrop();
            
        } catch (error) {
            console.error('Error loading classes:', error);
        }
    }

    async loadClassesForAssignment(selectedClassIds) {
        try {
            const availableClassesDiv = document.getElementById('available-classes');
            const selectedClassesDiv = document.getElementById('selected-classes');
            
            const classesSnapshot = await getDocs(collection(this.db, "classes"));
            
            availableClassesDiv.innerHTML = '';
            selectedClassesDiv.innerHTML = '';
            
            classesSnapshot.forEach(doc => {
                const cls = doc.data();
                const classItem = this.createClassItem(doc.id, cls.name);
                
                if (selectedClassIds.includes(doc.id)) {
                    selectedClassesDiv.appendChild(classItem);
                } else {
                    availableClassesDiv.appendChild(classItem);
                }
            });
            
            // إضافة أحداث السحب والإفلات
            this.setupDragAndDrop();
            
        } catch (error) {
            console.error('Error loading classes for assignment:', error);
        }
    }

    createClassItem(classId, className) {
        const div = document.createElement('div');
        div.className = 'class-item';
        div.dataset.id = classId;
        div.draggable = true;
        div.innerHTML = `
            <i class="fas fa-school"></i>
            <span>${className}</span>
            <i class="fas fa-times remove-class"></i>
        `;
        
        // حدث الإزالة
        div.querySelector('.remove-class').addEventListener('click', (e) => {
            e.stopPropagation();
            this.moveClassItem(div, false);
        });
        
        // حدث النقر لنقل العنصر
        div.addEventListener('click', () => {
            const isSelected = div.parentElement.id === 'selected-classes';
            this.moveClassItem(div, !isSelected);
        });
        
        return div;
    }

    moveClassItem(item, toSelected) {
        const sourceDiv = item.parentElement;
        const targetDiv = toSelected ? 
            document.getElementById('selected-classes') : 
            document.getElementById('available-classes');
        
        if (sourceDiv !== targetDiv) {
            targetDiv.appendChild(item);
        }
    }

    setupDragAndDrop() {
        const classItems = document.querySelectorAll('.class-item');
        const containers = document.querySelectorAll('.classes-list');
        
        classItems.forEach(item => {
            item.addEventListener('dragstart', () => {
                item.classList.add('dragging');
            });
            
            item.addEventListener('dragend', () => {
                item.classList.remove('dragging');
            });
        });
        
        containers.forEach(container => {
            container.addEventListener('dragover', (e) => {
                e.preventDefault();
                const afterElement = this.getDragAfterElement(container, e.clientX);
                const draggable = document.querySelector('.dragging');
                
                if (afterElement == null) {
                    container.appendChild(draggable);
                } else {
                    container.insertBefore(draggable, afterElement);
                }
            });
        });
    }

    getDragAfterElement(container, x) {
        const draggableElements = [...container.querySelectorAll('.class-item:not(.dragging)')];
        
        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = x - box.right;
            
            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    resetWizard() {
        // إعادة تعيين الخطوات
        document.querySelectorAll('.wizard-step').forEach((step, index) => {
            step.classList.toggle('active', index === 0);
        });
        
        document.querySelectorAll('.wizard-pane').forEach((pane, index) => {
            pane.classList.toggle('active', index === 0);
        });
        
        // إعادة تعيين شريط التقدم
        document.querySelector('.progress-fill').style.width = '33%';
        document.getElementById('current-step').textContent = '1';
        
        // إعادة تعيين أزرار التنقل
        document.getElementById('next-step').innerHTML = 'التالي <i class="fas fa-arrow-left"></i>';
        document.getElementById('prev-step').disabled = true;
        
        // إعادة تعيين معاينة الصورة
        document.getElementById('photo-preview').innerHTML = `
            <i class="fas fa-user-circle"></i>
            <span>لم يتم اختيار صورة</span>
        `;
        
        // إعادة تعيين المهارات والشهادات
        document.getElementById('skills-tags').innerHTML = '';
        document.getElementById('certifications-tags').innerHTML = '';
    }

    setupTeachersRealtimeListener() {
        try {
            const teachersQuery = query(collection(this.db, "teachers"), orderBy("updatedAt", "desc"));
            
            const unsubscribe = onSnapshot(teachersQuery, (snapshot) => {
                console.log('📡 Teachers updated in realtime');
                // تحديث العدادات فقط، البيانات ستتم تحديثها عند التفاعل
                this.loadTeachersStatistics();
            });
            
            // تخزين المستمع للإلغاء لاحقاً
            this.realtimeListeners.set('teachers', unsubscribe);
            
        } catch (error) {
            console.error('Error setting up realtime listener:', error);
        }
    }

    openExportModal() {
        const modal = document.getElementById('export-modal');
        const selectedCount = document.getElementById('export-selected-count');
        
        // تحديث عدد المختارين
        selectedCount.textContent = this.selectedTeachers.size;
        
        // إظهار المودال
        modal.classList.remove('hidden');
        
        // بدء التصدير
        document.getElementById('start-export').onclick = () => {
            this.exportTeachersData();
        };
    }

    async exportTeachersData() {
        try {
            const exportRange = document.querySelector('input[name="export-range"]:checked').value;
            const exportFormat = document.querySelector('input[name="export-format"]:checked').value;
            const selectedFields = Array.from(document.querySelectorAll('input[name="export-fields"]:checked'))
                .map(input => input.value);
            
            let teachersToExport = [];
            
            if (exportRange === 'selected') {
                // تصدير المختارين
                for (const teacherId of this.selectedTeachers) {
                    const teacherDoc = await getDoc(doc(this.db, "teachers", teacherId));
                    if (teacherDoc.exists()) {
                        teachersToExport.push({
                            id: teacherDoc.id,
                            ...teacherDoc.data()
                        });
                    }
                }
            } else if (exportRange === 'filtered') {
                // تصدير المفلترين
                const teachersQuery = this.buildTeachersQuery();
                const teachersSnapshot = await getDocs(teachersQuery);
                
                teachersSnapshot.forEach(doc => {
                    teachersToExport.push({
                        id: doc.id,
                        ...doc.data()
                    });
                });
            } else {
                // تصدير الجميع
                const teachersSnapshot = await getDocs(collection(this.db, "teachers"));
                
                teachersSnapshot.forEach(doc => {
                    teachersToExport.push({
                        id: doc.id,
                        ...doc.data()
                    });
                });
            }
            
            // التحويل للتنسيق المطلوب
            let data, filename, mimeType;
            
            switch (exportFormat) {
                case 'csv':
                    data = this.convertToCSV(teachersToExport, selectedFields);
                    filename = `teachers_${new Date().toISOString().split('T')[0]}.csv`;
                    mimeType = 'text/csv;charset=utf-8;';
                    break;
                    
                case 'json':
                    data = JSON.stringify(teachersToExport, null, 2);
                    filename = `teachers_${new Date().toISOString().split('T')[0]}.json`;
                    mimeType = 'application/json';
                    break;
                    
                case 'pdf':
                    // في النسخة الكاملة، سيتم إنشاء PDF
                    this.generatePDFReport(teachersToExport);
                    return;
            }
            
            // تنزيل الملف
            const blob = new Blob([data], { type: mimeType });
            const link = document.createElement('a');
            const url = URL.createObjectURL(blob);
            
            link.setAttribute('href', url);
            link.setAttribute('download', filename);
            link.style.visibility = 'hidden';
            
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            // إغلاق المودال
            document.getElementById('export-modal').classList.add('hidden');
            
            this.showSuccess('تم التصدير', `تم تصدير ${teachersToExport.length} معلم`);
            
        } catch (error) {
            console.error('Error exporting teachers:', error);
            this.showError('حدث خطأ', 'حدث خطأ في تصدير البيانات');
        }
    }

    convertToCSV(teachers, selectedFields) {
        // تحديد الحقول المطلوبة
        const fields = this.getExportFields(selectedFields);
        
        // إنشاء رأس CSV
        const headers = fields.map(field => field.label);
        const csvRows = [headers.join(',')];
        
        // إضافة الصفوف
        teachers.forEach(teacher => {
            const row = fields.map(field => {
                let value = this.getNestedValue(teacher, field.key);
                
                // تنسيق القيم الخاصة
                if (field.type === 'date' && value) {
                    value = this.formatDate(value);
                } else if (field.type === 'array') {
                    value = Array.isArray(value) ? value.join('; ') : '';
                }
                
                // تنظيف القيمة للCSV
                value = String(value || '').replace(/"/g, '""');
                return `"${value}"`;
            });
            
            csvRows.push(row.join(','));
        });
        
        return csvRows.join('\n');
    }

    getExportFields(selectedFields) {
        const allFields = [
            // المعلومات الأساسية
            { key: 'name', label: 'الاسم', group: 'basic' },
            { key: 'idNumber', label: 'رقم الهوية', group: 'basic' },
            { key: 'gender', label: 'الجنس', group: 'basic' },
            { key: 'birthdate', label: 'تاريخ الميلاد', group: 'basic', type: 'date' },
            
            // معلومات الاتصال
            { key: 'email', label: 'البريد الإلكتروني', group: 'contact' },
            { key: 'phone', label: 'الهاتف', group: 'contact' },
            { key: 'address', label: 'العنوان', group: 'contact' },
            
            // المعلومات المهنية
            { key: 'subject', label: 'التخصص', group: 'professional' },
            { key: 'qualification', label: 'المؤهل', group: 'professional' },
            { key: 'experience', label: 'الخبرة (سنوات)', group: 'professional' },
            { key: 'employmentType', label: 'نوع التوظيف', group: 'professional' },
            { key: 'status', label: 'الحالة', group: 'professional' },
            { key: 'startDate', label: 'تاريخ البدء', group: 'professional', type: 'date' },
            
            // الصفوف
            { key: 'classes', label: 'الصفوف', group: 'classes', type: 'array' },
            
            // الحضور
            { key: 'attendanceRecords', label: 'تسجيلات الحضور', group: 'attendance' },
            { key: 'loginCount', label: 'مرات الدخول', group: 'attendance' },
            { key: 'lastLogin', label: 'آخر دخول', group: 'attendance', type: 'date' }
        ];
        
        return allFields.filter(field => selectedFields.includes(field.group));
    }

    getNestedValue(obj, path) {
        return path.split('.').reduce((current, key) => {
            return current && current[key] !== undefined ? current[key] : '';
        }, obj);
    }

    generatePDFReport(teachers) {
        // في النسخة الكاملة، سيتم تنفيذ إنشاء PDF
        console.log('Generating PDF report for', teachers.length, 'teachers');
        this.showSuccess('تقرير PDF', 'سيتم إنشاء التقرير في نافذة جديدة');
        
        // افتح نافذة جديدة للتقرير
        const reportWindow = window.open('', '_blank');
        reportWindow.document.write(`
            <!DOCTYPE html>
            <html dir="rtl" lang="ar">
            <head>
                <title>تقرير المعلمين - مدرسة أنس بن مالك</title>
                <style>
                    body { font-family: 'Tajawal', sans-serif; padding: 20px; }
                    .report-header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 20px; }
                    .teacher-table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                    .teacher-table th { background: #6c47e6; color: white; padding: 12px; text-align: right; }
                    .teacher-table td { padding: 10px; border: 1px solid #ddd; }
                    .stats { display: flex; justify-content: space-around; margin: 20px 0; }
                    .stat-item { text-align: center; padding: 15px; background: #f5f5f5; border-radius: 8px; }
                </style>
            </head>
            <body>
                <div class="report-header">
                    <h1>تقرير المعلمين</h1>
                    <h3>مدرسة أنس بن مالك</h3>
                    <p>تاريخ التقرير: ${new Date().toLocaleDateString('ar-EG')}</p>
                </div>
                <div class="stats">
                    <div class="stat-item">
                        <h3>${teachers.length}</h3>
                        <p>إجمالي المعلمين</p>
                    </div>
                    <div class="stat-item">
                        <h3>${teachers.filter(t => t.status === 'active').length}</h3>
                        <p>معلمون نشطون</p>
                    </div>
                </div>
                <table class="teacher-table">
                    <thead>
                        <tr>
                            <th>الاسم</th>
                            <th>التخصص</th>
                            <th>الهاتف</th>
                            <th>الحالة</th>
                            <th>الخبرة</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${teachers.map(teacher => `
                            <tr>
                                <td>${teacher.name}</td>
                                <td>${this.getSubjectArabic(teacher.subject)}</td>
                                <td>${teacher.phone || '-'}</td>
                                <td>${this.getStatusText(teacher.status)}</td>
                                <td>${teacher.experience || 0} سنة</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <div style="margin-top: 30px; text-align: center; color: #666;">
                    <p>تم إنشاء التقرير بواسطة نظام إدارة الحضور - مدرسة أنس بن مالك</p>
                </div>
            </body>
            </html>
        `);
        reportWindow.document.close();
        
        // إغلاق مودال التصدير
        document.getElementById('export-modal').classList.add('hidden');
    }

    // ==================== دوال المساعدة العامة ====================
    
    getSubjectIcon(subject) {
        const icons = {
            'arabic': 'fa-book',
            'math': 'fa-calculator',
            'science': 'fa-flask',
            'english': 'fa-language',
            'islamic': 'fa-mosque',
            'history': 'fa-landmark',
            'art': 'fa-palette',
            'sport': 'fa-running',
            'computer': 'fa-laptop',
            'physics': 'fa-atom',
            'chemistry': 'fa-vial'
        };
        return icons[subject] || 'fa-chalkboard-teacher';
    }

    getSubjectArabic(subject) {
        const subjects = {
            'arabic': 'اللغة العربية',
            'math': 'الرياضيات',
            'science': 'العلوم',
            'english': 'الإنجليزية',
            'islamic': 'التربية الإسلامية',
            'history': 'الاجتماعيات',
            'art': 'الفنون',
            'sport': 'التربية البدنية',
            'computer': 'الحاسب الآلي',
            'physics': 'الفيزياء',
            'chemistry': 'الكيمياء'
        };
        return subjects[subject] || subject;
    }

    getStatusText(status) {
        const statuses = {
            'active': 'نشط',
            'inactive': 'غير نشط',
            'on-leave': 'في إجازة',
            'suspended': 'موقوف',
            'retired': 'متقاعد'
        };
        return statuses[status] || 'نشط';
    }

    getEmploymentTypeText(type) {
        const types = {
            'full-time': 'دوام كامل',
            'part-time': 'دوام جزئي',
            'contract': 'عقد',
            'substitute': 'بديل',
            'visiting': 'زيارة'
        };
        return types[type] || type;
    }

    formatDate(date) {
        if (!date) return '-';
        try {
            const d = date.toDate ? date.toDate() : new Date(date);
            return d.toLocaleDateString('ar-EG', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        } catch (error) {
            return '-';
        }
    }

    formatDateShort(date) {
        if (!date) return '-';
        try {
            const d = date.toDate ? date.toDate() : new Date(date);
            return d.toLocaleDateString('ar-EG');
        } catch (error) {
            return '-';
        }
    }

    validateEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    }

    showSuccess(title, message) {
        Toastify({
            text: message,
            duration: 3000,
            gravity: "top",
            position: "left",
            style: { 
                background: "#10b981",
                borderRadius: "8px",
                boxShadow: "0 4px 12px rgba(16, 185, 129, 0.3)"
            },
            className: "toast-arabic",
            rtl: true
        }).showToast();
    }

    showError(title, message) {
        Toastify({
            text: message,
            duration: 4000,
            gravity: "top",
            position: "left",
            style: { 
                background: "#ef4444",
                borderRadius: "8px",
                boxShadow: "0 4px 12px rgba(239, 68, 68, 0.3)"
            },
            className: "toast-arabic",
            rtl: true
        }).showToast();
    }

    showWarning(title, message) {
        Toastify({
            text: message,
            duration: 3000,
            gravity: "top",
            position: "left",
            style: { 
                background: "#f59e0b",
                borderRadius: "8px",
                boxShadow: "0 4px 12px rgba(245, 158, 11, 0.3)"
            },
            className: "toast-arabic",
            rtl: true
        }).showToast();
    }

    async loadSettings() {
        try {
            const settingsDoc = await getDoc(doc(this.db, "settings", "system"));
            if (settingsDoc.exists()) {
                this.settings = settingsDoc.data();
            }
        } catch (error) {
            console.error('Error loading settings:', error);
        }
    }

    // ==================== إدارة الطلاب المحسنة ====================
    async loadEnhancedStudentsManagement(pageElement) {
        try {
            pageElement.innerHTML = await this.createEnhancedStudentsManagementUI();
            await this.loadStudentsData();
            this.setupEnhancedStudentsEvents();
            await this.loadStudentsStatistics();
        } catch (error) {
            console.error('Error loading students management:', error);
            pageElement.innerHTML = this.createErrorState('حدث خطأ في تحميل إدارة الطلاب', error.message);
            throw error;
        }
    }

    async createEnhancedStudentsManagementUI() {
        const classes = await this.loadClassesForFilter();
        
        return `
            <div class="page-header animate-fadeInUp">
                <div class="header-content">
                    <h1 class="page-title">
                        <i class="fas fa-user-graduate"></i>
                        إدارة الطلاب المتقدمة
                    </h1>
                    <p class="page-subtitle">إدارة كاملة لبيانات الطلاب وتتبع حضورهم</p>
                </div>
                <div class="header-actions">
                    <button id="quick-add-student" class="btn-primary">
                        <i class="fas fa-plus-circle"></i>
                        إضافة طالب
                    </button>
                    <button id="import-students" class="btn-secondary">
                        <i class="fas fa-file-import"></i>
                        استيراد
                    </button>
                    <button id="export-students" class="btn-success">
                        <i class="fas fa-file-export"></i>
                        تصدير
                    </button>
                    <button id="refresh-students" class="btn-info">
                        <i class="fas fa-sync-alt"></i>
                        تحديث
                    </button>
                </div>
            </div>

            <div class="management-container enhanced">
                <!-- ستضاف واجهة إدارة الطلاب الكاملة هنا -->
                <div class="students-container">
                    <p>إدارة الطلاب قيد التطوير...</p>
                </div>
            </div>
        `;
    }

    async loadStudentsData() {
        // سيتم تنفيذها في النسخة الكاملة
    }

    setupEnhancedStudentsEvents() {
        // سيتم تنفيذها في النسخة الكاملة
    }

    async loadStudentsStatistics() {
        // سيتم تنفيذها في النسخة الكاملة
    }
}

// تعيين الكائن للنافذة للوصول إليه من ملفات أخرى
window.adminManager = AdminManagement.prototype;

// تصدير الكلاس
export default AdminManagement;
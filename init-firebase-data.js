// init-firebase-data.js - تهيئة البيانات الأولية في Firebase
import { getFirebase, initialize } from './firebase-config.js';

async function initializeFirebaseData() {
    console.log('🔄 Starting Firebase data initialization...');
    
    try {
        // 1. تهيئة Firebase
        const initResult = await initialize();
        if (!initResult.success) {
            throw new Error(`Firebase initialization failed: ${initResult.error}`);
        }
        
        // 2. الحصول على خدمات Firebase
        const firebase = getFirebase();
        const db = firebase.db;
        const { collection, doc, setDoc, getDocs, serverTimestamp } = 
            await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js");
        
        console.log('✅ Firebase ready for data initialization');
        
        // 3. التحقق من وجود بيانات النظام الأساسية
        await checkAndCreateBasicData(db, collection, doc, setDoc, getDocs);
        
        // 4. إنشاء بيانات تجريبية (للتطوير فقط)
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            await createSampleData(db, collection, doc, setDoc, serverTimestamp);
        }
        
        console.log('✅ Firebase data initialization complete');
        return { success: true, message: 'Data initialized successfully' };
        
    } catch (error) {
        console.error('❌ Firebase data initialization failed:', error);
        return { success: false, error: error.message };
    }
}

// التحقق وإنشاء البيانات الأساسية
async function checkAndCreateBasicData(db, collection, doc, setDoc, getDocs) {
    const collectionsToCheck = ['classes', 'teachers', 'students', 'users', 'settings'];
    
    for (const colName of collectionsToCheck) {
        try {
            const snapshot = await getDocs(collection(db, colName));
            console.log(`📊 ${colName}: ${snapshot.size} documents`);
            
            // إذا كانت المجموعة فارغة، أنشئ بيانات افتراضية
            if (snapshot.empty && colName === 'settings') {
                await createDefaultSettings(db, doc, setDoc);
            }
            
        } catch (error) {
            console.log(`ℹ️ Collection ${colName} doesn't exist yet`);
        }
    }
}

// إنشاء الإعدادات الافتراضية
async function createDefaultSettings(db, doc, setDoc) {
    const defaultSettings = {
        schoolName: 'مدرسة أنس بن مالك',
        schoolMotto: 'نظام إدارة الحضور والغياب المطور',
        contactEmail: 'info@ansbinmalik.edu',
        contactPhone: '1234-5678',
        attendanceStartTime: '08:00',
        attendanceEndTime: '08:30',
        lateThreshold: 15, // دقائق
        systemVersion: '3.0.0',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    
    await setDoc(doc(db, "settings", "system"), defaultSettings);
    console.log('✅ Default settings created');
}

// إنشاء بيانات تجريبية (للتطوير فقط)
async function createSampleData(db, collection, doc, setDoc, serverTimestamp) {
    console.log('🛠 Creating sample data for development...');
    
    // 1. إنشاء الصفوف الدراسية
    const classes = [
        { id: 'class1', name: 'الصف الأول الابتدائي', level: 1, section: 'أ', capacity: 25 },
        { id: 'class2', name: 'الصف الثاني الابتدائي', level: 2, section: 'أ', capacity: 25 },
        { id: 'class3', name: 'الصف الثالث الابتدائي', level: 3, section: 'أ', capacity: 25 },
        { id: 'class4', name: 'الصف الرابع الابتدائي', level: 4, section: 'أ', capacity: 25 },
        { id: 'class5', name: 'الصف الخامس الابتدائي', level: 5, section: 'أ', capacity: 25 },
        { id: 'class6', name: 'الصف السادس الابتدائي', level: 6, section: 'أ', capacity: 25 }
    ];
    
    for (const classData of classes) {
        await setDoc(doc(db, "classes", classData.id), {
            ...classData,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        });
    }
    console.log(`✅ Created ${classes.length} classes`);
    
    // 2. إنشاء المعلمين
    const teachers = [
        { id: 'teacher1', name: 'أحمد محمد', subject: 'اللغة العربية', email: 'ahmed@ansbinmalik.edu' },
        { id: 'teacher2', name: 'فاطمة علي', subject: 'الرياضيات', email: 'fatima@ansbinmalik.edu' },
        { id: 'teacher3', name: 'خالد حسن', subject: 'العلوم', email: 'khaled@ansbinmalik.edu' },
        { id: 'teacher4', name: 'سارة عبدالله', subject: 'التربية الإسلامية', email: 'sara@ansbinmalik.edu' }
    ];
    
    for (const teacher of teachers) {
        await setDoc(doc(db, "teachers", teacher.id), {
            ...teacher,
            classes: ['class1', 'class2', 'class3', 'class4', 'class5', 'class6'],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        });
    }
    console.log(`✅ Created ${teachers.length} teachers`);
    
    // 3. إنشاء الطلاب
    const studentNames = [
        'محمد أحمد', 'فاطمة خالد', 'علي حسن', 'سارة محمد', 'خالد علي',
        'نورة عبدالله', 'عبدالرحمن سعيد', 'ريم فارس', 'ياسر ناصر', 'لينا وليد'
    ];
    
    for (let i = 0; i < studentNames.length; i++) {
        const studentId = `student${i + 1}`;
        const classIndex = i % classes.length;
        
        await setDoc(doc(db, "students", studentId), {
            name: studentNames[i],
            classId: classes[classIndex].id,
            className: classes[classIndex].name,
            gender: i % 2 === 0 ? 'male' : 'female',
            studentId: `2024${1000 + i}`,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        });
    }
    console.log(`✅ Created ${studentNames.length} students`);
    
    // 4. إنشاء حساب المدير
    await setDoc(doc(db, "users", "admin_account"), {
        uid: "admin_account",
        name: "مدير النظام",
        email: "admin@ansbinmalik.edu",
        role: "admin",
        permissions: ["all"],
        createdAt: serverTimestamp(),
        lastLogin: serverTimestamp()
    });
    console.log('✅ Created admin account');
    
    // 5. إنشاء بعض سجلات الحضور للتدريب
    const today = new Date().toISOString().split('T')[0];
    const attendanceRecords = [];
    
    for (let i = 1; i <= 5; i++) {
        const record = {
            studentId: `student${i}`,
            studentName: studentNames[i - 1],
            classId: 'class1',
            className: 'الصف الأول الابتدائي',
            teacherId: 'teacher1',
            teacherName: 'أحمد محمد',
            status: i % 3 === 0 ? 'غائب' : (i % 3 === 1 ? 'حاضر' : 'متأخر'),
            date: today,
            time: '08:' + (10 + i).toString().padStart(2, '0'),
            timestamp: new Date(),
            createdAt: serverTimestamp()
        };
        
        attendanceRecords.push(record);
    }
    
    for (const record of attendanceRecords) {
        await setDoc(doc(collection(db, "attendance")), record);
    }
    console.log(`✅ Created ${attendanceRecords.length} attendance records`);
    
    console.log('🎉 Sample data creation complete!');
}

// التهيئة التلقائية عند تحميل الملف
initializeFirebaseData().then(result => {
    if (result.success) {
        console.log('🔥 Firebase Data Initializer: Ready');
        console.log('📦 Data status: INITIALIZED');
        
        // إرسال حدث نجاح التهيئة
        window.dispatchEvent(new CustomEvent('firebaseDataInitialized', {
            detail: { success: true }
        }));
    } else {
        console.error('🔥 Firebase Data Initializer: Failed');
        console.error('📦 Error:', result.error);
        
        window.dispatchEvent(new CustomEvent('firebaseDataInitialized', {
            detail: { success: false, error: result.error }
        }));
    }
}).catch(error => {
    console.error('🔥 Firebase Data Initializer: Critical Error');
    console.error('📦 Error:', error);
});

// تصدير الدالة الرئيسية
export { initializeFirebaseData };

// التصدير كافتراضي
export default { initializeFirebaseData };
// firebase-config.js - النسخة المحدثة مع Firebase SDK v9+
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
    getAuth, 
    onAuthStateChanged, 
    signInWithEmailAndPassword, 
    createUserWithEmailAndPassword, 
    signOut 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { 
    getFirestore, 
    collection, 
    doc, 
    setDoc, 
    getDoc, 
    getDocs, 
    updateDoc, 
    deleteDoc, 
    query, 
    where, 
    orderBy, 
    onSnapshot, 
    serverTimestamp, 
    writeBatch,
    addDoc
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";
import { getAnalytics, logEvent } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-analytics.js";
import { getMessaging } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging.js";
import { getFunctions } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-functions.js";

// تكوين Firebase - استخدم بياناتك هنا
const firebaseConfig = {
    apiKey: "AIzaSyBQq7MNNfe9ZvDeqW5Vkzw_pcRXXJVuLtg",
    authDomain: "anas-ibn-malik-a80b1.firebaseapp.com",
    projectId: "anas-ibn-malik-a80b1",
    storageBucket: "anas-ibn-malik-a80b1.firebasestorage.app",
    messagingSenderId: "607107808246",
    appId: "1:607107808246:web:d4c6401f53450d046e65d7",
    measurementId: "G-FLT9HJSBMB"
};

// تهيئة Firebase
let app;
let auth;
let db;
let storage;
let analytics;
let messaging;
let functions;

// مصفوفة المستمعين للوقت الحقيقي
const realtimeListeners = new Map();

// حالة التهيئة
let isInitialized = false;
let initializationPromise = null;

// تهيئة Firebase
async function initializeFirebase() {
    try {
        if (isInitialized && app) {
            console.log('✅ Firebase already initialized');
            return { success: true, app };
        }
        
        console.log('🔄 Initializing Firebase...');
        
        // تهيئة التطبيق
        app = initializeApp(firebaseConfig);
        
        // تهيئة الخدمات
        auth = getAuth(app);
        db = getFirestore(app);
        storage = getStorage(app);
        analytics = getAnalytics(app);
        messaging = getMessaging(app);
        functions = getFunctions(app);
        
        // إعداد التحليلات
        logEvent(analytics, 'firebase_initialized');
        
        // حفظ حالة التهيئة
        isInitialized = true;
        localStorage.setItem('firebase_initialized', 'true');
        localStorage.setItem('last_init', new Date().toISOString());
        
        console.log('✅ Firebase initialized successfully');
        
        // إرسال حدث التهيئة
        dispatchEvent(new CustomEvent('firebaseInitialized', {
            detail: { success: true, app }
        }));
        
        return { success: true, app };
        
    } catch (error) {
        console.error('❌ Firebase initialization error:', error);
        isInitialized = false;
        
        return {
            success: false,
            error: error.message
        };
    }
}

// الحصول على مثيلات Firebase
function getFirebase() {
    if (!isInitialized || !app) {
        throw new Error('Firebase not initialized. Call initializeFirebase() first.');
    }
    
    return {
        app,
        auth,
        db,
        storage,
        analytics,
        messaging,
        functions
    };
}

// اختبار الاتصال
async function testConnection() {
    try {
        const { db } = getFirebase();
        
        // محاولة قراءة مجموعة اختبارية
        const testRef = collection(db, '_connection_test');
        const snapshot = await getDocs(testRef);
        
        return {
            success: true,
            message: '✅ Connection successful',
            timestamp: new Date().toISOString()
        };
        
    } catch (error) {
        console.log('Connection test failed:', error.message);
        
        // حاول إعادة التهيئة
        console.log('Attempting to reinitialize Firebase...');
        const result = await initializeFirebase();
        
        if (result.success) {
            return {
                success: true,
                message: '✅ Reinitialized and connected',
                timestamp: new Date().toISOString()
            };
        }
        
        return {
            success: false,
            message: '❌ Connection failed',
            error: error.message
        };
    }
}

// الاستماع للتغييرات في الوقت الحقيقي
function setupRealtimeListener(collectionName, callback, queryConstraints = []) {
    try {
        const { db } = getFirebase();
        
        let q;
        const collectionRef = collection(db, collectionName);
        
        if (queryConstraints.length > 0) {
            q = query(collectionRef, ...queryConstraints);
        } else {
            q = query(collectionRef);
        }
        
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = [];
            snapshot.forEach((doc) => {
                data.push({
                    id: doc.id,
                    ...doc.data()
                });
            });
            
            callback(data, snapshot);
        }, (error) => {
            console.error(`Error listening to ${collectionName}:`, error);
        });
        
        // تخزين المستمع للإلغاء لاحقاً
        const listenerId = `${collectionName}_${Date.now()}`;
        realtimeListeners.set(listenerId, unsubscribe);
        
        return listenerId;
        
    } catch (error) {
        console.error(`Error setting up listener for ${collectionName}:`, error);
        return null;
    }
}

// الاستماع لمستند واحد في الوقت الحقيقي
function setupRealtimeDocumentListener(collectionName, documentId, callback) {
    try {
        const { db } = getFirebase();
        const documentRef = doc(db, collectionName, documentId);
        
        const unsubscribe = onSnapshot(documentRef, (doc) => {
            if (doc.exists()) {
                callback({
                    id: doc.id,
                    ...doc.data()
                }, doc);
            } else {
                callback(null, doc);
            }
        }, (error) => {
            console.error(`Error listening to document ${collectionName}/${documentId}:`, error);
        });
        
        // تخزين المستمع للإلغاء لاحقاً
        const listenerId = `${collectionName}_${documentId}_${Date.now()}`;
        realtimeListeners.set(listenerId, unsubscribe);
        
        return listenerId;
        
    } catch (error) {
        console.error(`Error setting up document listener for ${collectionName}/${documentId}:`, error);
        return null;
    }
}

// إلغاء مستمع معين
function removeRealtimeListener(listenerId) {
    if (realtimeListeners.has(listenerId)) {
        try {
            const unsubscribe = realtimeListeners.get(listenerId);
            unsubscribe();
            realtimeListeners.delete(listenerId);
            console.log(`Removed listener: ${listenerId}`);
            return true;
        } catch (error) {
            console.error(`Error removing listener ${listenerId}:`, error);
            return false;
        }
    }
    return false;
}

// إلغاء جميع المستمعين
function cleanupRealtimeListeners() {
    realtimeListeners.forEach((unsubscribe, id) => {
        try {
            unsubscribe();
            console.log(`Cleaned up listener: ${id}`);
        } catch (error) {
            console.error(`Error cleaning up listener ${id}:`, error);
        }
    });
    realtimeListeners.clear();
}

// إضافة إشعار في الوقت الحقيقي
async function addRealtimeNotification(title, message, type = 'info', userId = null) {
    try {
        const { db } = getFirebase();
        
        const notificationData = {
            title,
            message,
            type,
            read: false,
            createdAt: serverTimestamp(),
            userId: userId
        };
        
        await addDoc(collection(db, "notifications"), notificationData);
        
        // تسجيل الحدث في التحليلات
        logEvent(analytics, 'notification_added', {
            notification_type: type
        });
        
        return { success: true };
    } catch (error) {
        console.error('Error adding notification:', error);
        return { success: false, error: error.message };
    }
}

// تحديث الإحصائيات في الوقت الحقيقي
async function updateRealtimeStatistics() {
    try {
        const { db } = getFirebase();
        
        // عد الطلاب
        const studentsSnapshot = await getDocs(collection(db, "students"));
        const totalStudents = studentsSnapshot.size;
        
        // عد المعلمين
        const teachersSnapshot = await getDocs(collection(db, "teachers"));
        const totalTeachers = teachersSnapshot.size;
        
        // سجلات اليوم
        const today = new Date().toISOString().split('T')[0];
        const attendanceSnapshot = await getDocs(collection(db, "attendance"));
        let todayAttendance = 0;
        attendanceSnapshot.forEach(doc => {
            const data = doc.data();
            if (data.date === today) {
                todayAttendance++;
            }
        });
        
        // تحديث إحصائيات النظام
        const statisticsData = {
            totalStudents,
            totalTeachers,
            todayAttendance,
            lastUpdated: serverTimestamp(),
            updatedBy: 'system'
        };
        
        await setDoc(doc(db, "statistics", "system"), statisticsData, { merge: true });
        
        return { success: true, data: statisticsData };
        
    } catch (error) {
        console.error('Error updating statistics:', error);
        return { success: false, error: error.message };
    }
}

// تسجيل حدث في التحليلات
function logAnalyticsEvent(eventName, eventParams = {}) {
    try {
        if (analytics) {
            logEvent(analytics, eventName, eventParams);
        }
    } catch (error) {
        console.error('Error logging analytics event:', error);
    }
}

// الدالة الرئيسية للتهيئة
async function initialize() {
    if (!initializationPromise) {
        initializationPromise = initializeFirebase();
    }
    
    const result = await initializationPromise;
    
    if (result.success) {
        // اختبار الاتصال بعد التهيئة
        setTimeout(async () => {
            const testResult = await testConnection();
            console.log('Connection test:', testResult.success ? '✅ Success' : '❌ Failed');
        }, 1000);
    }
    
    return result;
}

// تصدير جميع الدوال والخدمات
export {
    // الخدمات
    auth,
    db,
    storage,
    analytics,
    
    // الدوال الأساسية
    initializeFirebase,
    getFirebase,
    testConnection,
    initialize,
    
    // التوثيق
    onAuthStateChanged,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut,
    
    // قاعدة البيانات
    collection,
    doc,
    setDoc,
    getDoc,
    getDocs,
    updateDoc,
    deleteDoc,
    query,
    where,
    orderBy,
    onSnapshot,
    serverTimestamp,
    writeBatch,
    addDoc,
    
    // إدارة المستمعين للوقت الحقيقي
    setupRealtimeListener,
    setupRealtimeDocumentListener,
    removeRealtimeListener,
    cleanupRealtimeListeners,
    
    // الدوال المضافة
    addRealtimeNotification,
    updateRealtimeStatistics,
    logAnalyticsEvent
};

// التهيئة التلقائية عند تحميل الملف
initialize().then(result => {
    console.log('🔥 Firebase Config Manager loaded');
    console.log('📊 Initialization:', result.success ? 'SUCCESS' : 'FAILED');
    
    if (!result.success) {
        console.error('Initialization error:', result.error);
    }
}).catch(error => {
    console.error('Auto-initialization failed:', error);
});

// التصدير الافتراضي
export default {
    initialize,
    getFirebase,
    auth,
    db,
    storage,
    analytics
};
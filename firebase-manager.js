export const fbManager = {
    app: null,
    auth: null,
    db: null,
    user: null,

    // Config
    configKey: 'firebase_config_v1',

    init() {
        const configStr = localStorage.getItem(this.configKey);
        if (!configStr) return false;

        try {
            const config = JSON.parse(configStr);
            this.app = firebase.initializeApp(config);
            this.auth = firebase.auth();
            this.db = firebase.firestore();
            return true;
        } catch (e) {
            console.error("Firebase Init Error:", e);
            return false;
        }
    },

    saveConfig(config) {
        localStorage.setItem(this.configKey, JSON.stringify(config));
    },

    // Auth
    async login(email, password) {
        return this.auth.signInWithEmailAndPassword(email, password);
    },

    async signup(email, password) {
        return this.auth.createUserWithEmailAndPassword(email, password);
    },

    logout() {
        return this.auth.signOut();
    },

    onAuthStateChanged(callback) {
        if (!this.auth) return;
        this.auth.onAuthStateChanged(user => {
            this.user = user;
            callback(user);
        });
    },

    // Database - Realtime Sync
    subscribeToInventory(callback) {
        if (!this.db || !this.user) return;

        // Listen to 'books' collection
        // We use a global collection for simplicity, but in production, 
        // you might want user-specific or group-specific collections.
        return this.db.collection('books')
            // .orderBy('title') // Removing server-side sort to prevent Index errors for new projects
            .onSnapshot(snapshot => {
                const books = [];
                snapshot.forEach(doc => {
                    books.push({ id: doc.id, ...doc.data() });
                });
                callback(books);
            }, error => {
                console.error("Sync Error:", error);
                alert("שגיאה בטעינת נתונים: " + error.message + "\n\nהאם יצרתם את ה-Database ב-Firebase Console?");
            });
    },

    // DB Operations
    async addBook(book) {
        // We use the book.id (timestamp) as the doc ID to keep it consistent
        // Convert ID to string for Firestore doc key
        const docId = String(book.id || Date.now());
        book.id = docId; // Ensure ID is part of data
        await this.db.collection('books').doc(docId).set(book);
    },

    async updateBook(book) {
        const docId = String(book.id);
        await this.db.collection('books').doc(docId).set(book, { merge: true });
    },

    async deleteBook(id) {
        await this.db.collection('books').doc(String(id)).delete();
    }
};

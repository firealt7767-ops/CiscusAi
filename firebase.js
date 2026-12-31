
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
    getAuth,
    GoogleAuthProvider
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    getFirestore
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyAA1iSv8kUkABVKe_bJTzMjJs21Mj5CRw4",
    authDomain: "ciscusai-72075.firebaseapp.com",
    projectId: "ciscusai-72075",
    storageBucket: "ciscusai-72075.firebasestorage.app",
    messagingSenderId: "348303183047",
    appId: "1:348303183047:web:de92c10ad605838ae6c2e2"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
